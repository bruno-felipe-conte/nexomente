import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { visualizer } from 'rollup-plugin-visualizer';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEV_API_MAX_BODY_BYTES = 256 * 1024;
const DEV_ALLOWED_HOSTS = new Set(['localhost:5174', '127.0.0.1:5174', 'localhost:5173', '127.0.0.1:5173']);
const DEV_ALLOWED_ORIGINS = new Set([
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);

function isTrustedDevApiRequest(req, { requireJson = false } = {}) {
  const host = String(req.headers?.host || '').toLowerCase();
  if (!DEV_ALLOWED_HOSTS.has(host)) {
    return { ok: false, status: 403, error: 'Host não autorizado' };
  }
  const origin = req.headers?.origin;
  if (origin && !DEV_ALLOWED_ORIGINS.has(String(origin).toLowerCase())) {
    return { ok: false, status: 403, error: 'Origem cross-site bloqueada' };
  }
  if (requireJson) {
    const contentType = String(req.headers?.['content-type'] || '').toLowerCase();
    if (!contentType.startsWith('application/json')) {
      return { ok: false, status: 415, error: 'Content-Type deve ser application/json' };
    }
  }
  return { ok: true };
}

function readBoundedJsonBody(req, maxBytes = DEV_API_MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let aborted = false;
    req.on('data', (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > maxBytes) {
        aborted = true;
        const err = new Error(`Payload excede o limite de ${maxBytes} bytes`);
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw || '{}'));
      } catch {
        const err = new Error('JSON inválido');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function embeddedAiDevPlugin() {
  return {
    name: 'nexomente-embedded-ai-bridge',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url === '/api/embedded/status' && req.method === 'GET') {
          const guard = isTrustedDevApiRequest(req);
          if (!guard.ok) {
            res.statusCode = guard.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'offline', error: guard.error, models: [] }));
            return;
          }
          try {
            const { resolveEmbeddedModelPath, DEFAULT_GEMMA_DIR, warmupEmbeddedModel } = await import('./electron/ipc/aiHandlers.js');
            const info = resolveEmbeddedModelPath(DEFAULT_GEMMA_DIR);
            if (info.modelPath) {
              warmupEmbeddedModel(info.modelPath);
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              status: info.modelPath ? 'online' : 'offline',
              modelName: info.modelName || 'gemma-4-E2B-it (Motor Interno)',
              hasModel: Boolean(info.modelPath),
              downloadingPartDetected: Boolean(info.downloadingPartDetected),
              models: [
                'gemma-4-E2B-it (Motor Interno)',
                ...(info.modelName && !info.modelName.includes('gemma-4-E2B') ? [`${info.modelName} (Motor Interno)`] : []),
              ]
            }));
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'offline', error: err.message, models: [] }));
          }
          return;
        }

        if (req.url === '/api/embedded/chat' && req.method === 'POST') {
          const guard = isTrustedDevApiRequest(req, { requireJson: true });
          if (!guard.ok) {
            res.statusCode = guard.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: guard.error }));
            return;
          }
          try {
            const payload = await readBoundedJsonBody(req);
            const { runEmbeddedInference } = await import('./electron/ipc/aiHandlers.js');
            const shouldStream = Boolean(payload.stream || payload.options?.stream);

            if (shouldStream) {
              res.writeHead(200, {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                'Connection': 'keep-alive',
              });
              payload.options = payload.options || {};
              payload.options.onChunk = (chunk) => {
                res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
              };
              const result = await runEmbeddedInference(payload);
              res.write(`data: ${JSON.stringify({ done: true, result })}\n\n`);
              res.end();
              return;
            }

            const result = await runEmbeddedInference(payload);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(result));
          } catch (err) {
            res.statusCode = err.statusCode || 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
          return;
        }

        if (req.url === '/api/tts/synthesize' && req.method === 'POST') {
          const guard = isTrustedDevApiRequest(req, { requireJson: true });
          if (!guard.ok) {
            res.statusCode = guard.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: guard.error }));
            return;
          }
          try {
            const payload = await readBoundedJsonBody(req);
            const cleanText = typeof payload.text === 'string' ? payload.text.trim() : '';
            if (!cleanText || cleanText.length > 4000) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Texto inválido ou acima de 4000 caracteres' }));
              return;
            }
            const { MsEdgeTTS, OUTPUT_FORMAT } = await import('msedge-tts');
            const tts = new MsEdgeTTS();
            const voiceMap = {
              'pt-BR-FranciscaNeural': 'pt-BR-FranciscaNeural',
              'pt-BR-AntonioNeural': 'pt-BR-AntonioNeural',
              'pt-BR-ThalitaMultilingualNeural': 'pt-BR-ThalitaMultilingualNeural',
              'pt-BR-ThalitaNeural': 'pt-BR-ThalitaMultilingualNeural',
              'pt-BR-ManuelaNeural': 'pt-BR-FranciscaNeural',
              'pt-BR-BrendaNeural': 'pt-BR-ThalitaMultilingualNeural',
              'pt-BR-ElzaNeural': 'pt-BR-FranciscaNeural',
              'pt-BR-NicolauNeural': 'pt-BR-AntonioNeural',
              'pt-BR-DonatoNeural': 'pt-BR-AntonioNeural',
              'pt-BR-FabioNeural': 'pt-BR-AntonioNeural',
            };
            const voice = voiceMap[payload.voice] || 'pt-BR-FranciscaNeural';
            await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
            const numericRate = typeof payload.rate === 'number' && Number.isFinite(payload.rate)
              ? Math.min(2.0, Math.max(0.5, payload.rate))
              : 1.0;
            const pct = Math.round((numericRate - 1.0) * 100);
            const rate = pct >= 0 ? `+${pct}%` : `${pct}%`;
            const { audioStream } = await tts.toStream(cleanText, { rate, pitch: '+0Hz' });
            const chunks = [];
            audioStream.on('data', c => chunks.push(c));
            audioStream.on('end', () => {
              const buffer = Buffer.concat(chunks);
              const audioBase64 = `data:audio/mp3;base64,${buffer.toString('base64')}`;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true, audioBase64, mimeType: 'audio/mp3' }));
            });
            audioStream.on('error', (err) => {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: err.message }));
            });
          } catch (err) {
            res.statusCode = err.statusCode || 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: err.message }));
          }
          return;
        }

        next();
      });
    }
  };
}

export default defineConfig({
  plugins: [
    react(),
    embeddedAiDevPlugin(),
    // Ativa bundle visualizer com: ANALYZE=true npm run build
    process.env.ANALYZE && visualizer({ open: true, filename: 'reports/bundle-stats.html', gzipSize: true }),
  ].filter(Boolean),
  base: './',
  root: '.',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) {
              return 'react-vendor';
            }
            if (id.includes('/framer-motion/')) {
              return 'motion-vendor';
            }
            if (id.includes('/lucide-react/')) {
              return 'ui-icons';
            }
            if (id.includes('/sql.js/')) {
              return 'sql-vendor';
            }
          }
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './app/src'),
      '@app': path.resolve(__dirname, './app/src/app'),
      '@core': path.resolve(__dirname, './app/src/core'),
      '@infra': path.resolve(__dirname, './app/src/infra'),
      '@shared': path.resolve(__dirname, './app/src/shared'),
      '@features': path.resolve(__dirname, './app/src/features'),
    },
  },
  esbuild: {
    loader: 'jsx',
    include: /src\/.*\.jsx?$/,
  },
  server: {
    port: 5174,
    strictPort: true,
    watch: {
      usePolling: true,
      interval: 300,
      ignored: ['**/electron/models/**', '**/*.gguf', '**/*.part'],
    },
  },
});