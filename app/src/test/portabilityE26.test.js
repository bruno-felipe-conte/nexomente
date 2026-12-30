import { describe, it, expect } from 'vitest';
import {
  crc32,
  createZipArchive,
  extractZipEntries,
  assertSafeZipEntryName,
  MAX_ZIP_ENTRIES,
} from '../lib/storage/zipCodec';
import {
  htmlToMarkdown,
  sanitizeFileSegment,
  buildNoteMarkdown,
  buildVaultMarkdownZip,
} from '../lib/storage/markdownExport';

describe('E26 — zipCodec & markdownExport (RF-E26-01 / RF-E26-02)', () => {
  it('calcula CRC32 conhecido corretamente', () => {
    const bytes = new TextEncoder().encode('123456789');
    expect(crc32(bytes)).toBe(0xcbf43926);
  });

  it('faz round-trip createZipArchive <-> extractZipEntries preservando UTF-8', async () => {
    const archive = createZipArchive([
      { name: 'Filosofia/Sócrates.md', data: '# Sócrates\n\nDiscípulo: [[Platão]]' },
      { name: 'bin.dat', data: new Uint8Array([0, 1, 2, 255]) },
    ]);

    const extracted = await extractZipEntries(archive);
    expect(extracted.size).toBe(2);
    expect(new TextDecoder().decode(extracted.get('Filosofia/Sócrates.md'))).toBe(
      '# Sócrates\n\nDiscípulo: [[Platão]]'
    );
    expect(Array.from(extracted.get('bin.dat'))).toEqual([0, 1, 2, 255]);
  });

  it('bloqueia path traversal e excesso de entradas no ZIP', () => {
    expect(() => assertSafeZipEntryName('../evil.md')).toThrow(/traversal/i);
    expect(() => assertSafeZipEntryName('/etc/passwd')).toThrow(/absoluto/i);
    expect(() => assertSafeZipEntryName('a\\b.md')).toThrow(/inválido/i);

    const tooMany = Array.from({ length: MAX_ZIP_ENTRIES + 1 }, (_, i) => ({
      name: `f${i}.txt`,
      data: 'x',
    }));
    expect(() => createZipArchive(tooMany)).toThrow(/limite/i);
  });

  it('converte HTML do TipTap para Markdown preservando [[WikiLinks]], listas, código e títulos', () => {
    const html = `
      <h2>Teoria das Ideias</h2>
      <p>Veja também [[Sócrates]] e <strong>Platão</strong> com <em>rigor</em>.</p>
      <ul><li><p>Item A</p></li><li><p>Item B</p></li></ul>
      <blockquote><p>Conhece-te a ti mesmo</p></blockquote>
      <pre><code>const x = 1 &lt; 2;</code></pre>
      <p>Link: <a href="https://example.com">Fonte</a></p>
    `;
    const md = htmlToMarkdown(html);
    expect(md).toContain('## Teoria das Ideias');
    expect(md).toContain('[[Sócrates]]');
    expect(md).toContain('**Platão**');
    expect(md).toContain('*rigor*');
    expect(md).toContain('- Item A');
    expect(md).toContain('- Item B');
    expect(md).toContain('> Conhece-te a ti mesmo');
    expect(md).toContain('```\nconst x = 1 < 2;\n```');
    expect(md).toContain('[Fonte](https://example.com)');
  });

  it('gera frontmatter YAML seguro e resolve colisões de nomes no ZIP do Vault', async () => {
    expect(sanitizeFileSegment('CON')).toBe('nota');
    expect(sanitizeFileSegment('a/b:c*d?')).toBe('abcd');

    const md = buildNoteMarkdown(
      { titulo: 'Nota: "Teste"', tipo: 'estudo', tags: ['a', 'b:c'], conteudo: '<p>Oi</p>' },
      'Filosofia'
    );
    expect(md).toContain('titulo: "Nota: \\"Teste\\""');
    expect(md).toContain('pasta: "Filosofia"');
    expect(md).toContain('tags: ["a","b:c"]');

    const result = buildVaultMarkdownZip({
      pastas: [{ id: 'p1', nome: 'Filosofia Antiga' }],
      notas: [
        { id: 'n1', pasta_id: 'p1', titulo: 'Sócrates', conteudo: '<p>Um [[Platão]]</p>', tags: ['fil'] },
        { id: 'n2', pasta_id: 'p1', titulo: 'Sócrates', conteudo: '<p>Dois</p>', tags: [] },
        { id: 'n3', pasta_id: 'p1', titulo: 'Apagada', status: 'lixeira', conteudo: '<p>X</p>' },
      ],
      now: new Date('2026-12-30T12:00:00Z'),
    });

    expect(result.fileCount).toBe(2);
    expect(result.filename).toBe('nexomente-vault-2026-12-30.zip');
    expect(result.paths).toContain('README.md');
    expect(result.paths).toContain('Filosofia Antiga/Sócrates.md');
    expect(result.paths).toContain('Filosofia Antiga/Sócrates-2.md');

    const unzipped = await extractZipEntries(result.bytes);
    const first = new TextDecoder().decode(unzipped.get('Filosofia Antiga/Sócrates.md'));
    expect(first).toContain('[[Platão]]');
  });
});
