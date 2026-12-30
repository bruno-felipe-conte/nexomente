/**
 * zipCodec.js — Codec ZIP minimalista client-side zero-dependência (E26 / RF-E26-01).
 *
 * - Escrita: modo STORED (method 0) com UTF-8 flag (0x0800) e CRC32.
 * - Leitura: suporta STORED (method 0) e DEFLATE (method 8) via DecompressionStream('deflate-raw').
 * - Segurança: limites anti-zip-bomb (MAX_ZIP_ENTRIES, MAX_ENTRY_BYTES) e bloqueio de path traversal.
 */

export const MAX_ZIP_ENTRIES = 200;
export const MAX_ENTRY_BYTES = 100 * 1024 * 1024; // 100 MB

const LOCAL_FILE_SIG = 0x04034b50;
const CENTRAL_DIR_SIG = 0x02014b50;
const EOCD_SIG = 0x06054b50;
const UTF8_FLAG = 0x0800;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let j = 0; j < 8; j += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function assertSafeZipEntryName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('Nome de arquivo vazio dentro do ZIP.');
  }
  if (name.includes('\0') || name.includes('\\')) {
    throw new Error(`Nome de entrada inválido no ZIP: ${name}`);
  }
  if (name.startsWith('/') || /^[A-Za-z]:/.test(name)) {
    throw new Error(`Caminho absoluto não permitido no ZIP: ${name}`);
  }
  const parts = name.split('/');
  if (parts.some((p) => p === '..')) {
    throw new Error(`Path traversal não permitido no ZIP: ${name}`);
  }
  return name;
}

function toDosDateTime(date = new Date()) {
  const year = Math.max(1980, date.getFullYear());
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  return { dosDate, dosTime };
}

function concatUint8(chunks) {
  const total = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Cria um arquivo ZIP (STORED) em memória a partir de [{ name, data }].
 */
export function createZipArchive(entries, { now = new Date() } = {}) {
  if (!Array.isArray(entries)) {
    throw new Error('entries deve ser um array.');
  }
  if (entries.length > MAX_ZIP_ENTRIES) {
    throw new Error(`Limite de entradas ZIP excedido (${MAX_ZIP_ENTRIES}).`);
  }

  const encoder = new TextEncoder();
  const { dosDate, dosTime } = toDosDateTime(now);
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const entry of entries) {
    const safeName = assertSafeZipEntryName(entry.name);
    const nameBytes = encoder.encode(safeName);
    const dataBytes =
      typeof entry.data === 'string'
        ? encoder.encode(entry.data)
        : entry.data instanceof Uint8Array
          ? entry.data
          : new Uint8Array(entry.data || 0);

    if (dataBytes.byteLength > MAX_ENTRY_BYTES) {
      throw new Error(`Entrada excede limite máximo permitido: ${safeName}`);
    }

    const checksum = crc32(dataBytes);

    // Local File Header (30 bytes + name)
    const localHeader = new Uint8Array(30);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, LOCAL_FILE_SIG, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, UTF8_FLAG, true);
    lv.setUint16(8, 0, true); // STORED
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.byteLength, true);
    lv.setUint32(22, dataBytes.byteLength, true);
    lv.setUint16(26, nameBytes.byteLength, true);
    lv.setUint16(28, 0, true); // extra len

    localParts.push(localHeader, nameBytes, dataBytes);

    // Central Directory Header (46 bytes + name)
    const centralHeader = new Uint8Array(46);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, CENTRAL_DIR_SIG, true);
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, UTF8_FLAG, true);
    cv.setUint16(10, 0, true); // STORED
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.byteLength, true);
    cv.setUint32(24, dataBytes.byteLength, true);
    cv.setUint16(28, nameBytes.byteLength, true);
    cv.setUint16(30, 0, true); // extra len
    cv.setUint16(32, 0, true); // comment len
    cv.setUint16(34, 0, true); // disk number
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, localOffset, true);

    centralParts.push(centralHeader, nameBytes);
    localOffset += 30 + nameBytes.byteLength + dataBytes.byteLength;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.byteLength, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, EOCD_SIG, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, localOffset, true);
  ev.setUint16(20, 0, true);

  return concatUint8([...localParts, ...centralParts, eocd]);
}

function findEocdOffset(view) {
  const minOffset = Math.max(0, view.byteLength - 65557);
  for (let i = view.byteLength - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      return i;
    }
  }
  return -1;
}

async function inflateRawWithLimit(compressedBytes, maxBytes) {
  if (typeof globalThis.DecompressionStream !== 'function') {
    throw new Error('DecompressionStream não disponível neste ambiente para descompactar DEFLATE.');
  }

  const stream = new Blob([compressedBytes])
    .stream()
    .pipeThrough(new globalThis.DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Entrada descomprimida excede o limite de segurança (possível zip bomb).');
      }
      chunks.push(value);
    }
  }

  return concatUint8(chunks);
}

/**
 * Extrai entradas de um arquivo ZIP com validação contra path traversal e zip bomb.
 * Suporta métodos STORED (0) e DEFLATE (8).
 */
export async function extractZipEntries(
  inputBytes,
  {
    maxEntries = MAX_ZIP_ENTRIES,
    maxEntryBytes = MAX_ENTRY_BYTES,
    filter = null,
  } = {}
) {
  const bytes = inputBytes instanceof Uint8Array ? inputBytes : new Uint8Array(inputBytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (bytes.byteLength < 22) {
    throw new Error('Arquivo ZIP inválido ou truncado.');
  }

  const eocdOffset = findEocdOffset(view);
  if (eocdOffset === -1) {
    throw new Error('Assinatura EOCD não encontrada — arquivo não é um ZIP válido.');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  if (totalEntries > maxEntries) {
    throw new Error(`ZIP contém ${totalEntries} arquivos (limite permitido: ${maxEntries}).`);
  }

  const decoder = new TextDecoder('utf-8');
  const result = new Map();
  let offset = cdOffset;

  for (let i = 0; i < totalEntries; i += 1) {
    if (offset + 46 > bytes.byteLength || view.getUint32(offset, true) !== CENTRAL_DIR_SIG) {
      throw new Error('Diretório central do ZIP corrompido.');
    }

    const method = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);

    const nameBytes = bytes.subarray(offset + 46, offset + 46 + nameLen);
    const entryName = assertSafeZipEntryName(decoder.decode(nameBytes));

    offset += 46 + nameLen + extraLen + commentLen;

    if (entryName.endsWith('/')) continue;
    if (typeof filter === 'function' && !filter(entryName)) continue;

    if (uncompressedSize > maxEntryBytes) {
      throw new Error(`Entrada "${entryName}" excede limite máximo de ${maxEntryBytes} bytes.`);
    }

    if (localHeaderOffset + 30 > bytes.byteLength || view.getUint32(localHeaderOffset, true) !== LOCAL_FILE_SIG) {
      throw new Error(`Cabeçalho local inválido para entrada "${entryName}".`);
    }

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const dataEnd = dataStart + compressedSize;

    if (dataEnd > bytes.byteLength) {
      throw new Error(`Dados truncados para entrada "${entryName}".`);
    }

    const rawSlice = bytes.subarray(dataStart, dataEnd);
    let outputBytes;

    if (method === 0) {
      if (rawSlice.byteLength > maxEntryBytes) {
        throw new Error(`Entrada "${entryName}" excede limite máximo de segurança.`);
      }
      outputBytes = new Uint8Array(rawSlice);
    } else if (method === 8) {
      outputBytes = await inflateRawWithLimit(rawSlice, maxEntryBytes);
    } else {
      throw new Error(`Método de compressão ZIP não suportado (${method}) em "${entryName}".`);
    }

    result.set(entryName, outputBytes);
  }

  return result;
}
