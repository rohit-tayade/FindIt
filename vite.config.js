import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function apiUnavailableFallback() {
  return {
    name: 'api-proxy-fallback',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || (!req.url.startsWith('/api/') && req.url !== '/api' && !req.url.startsWith('/uploads/'))) {
          return next();
        }

        try {
          const target = `http://127.0.0.1:5000${req.url}`;
          const headers = { ...req.headers };
          delete headers.host;
          const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
          const body = hasBody
            ? await new Promise((resolve) => {
                const chunks = [];
                req.on('data', (chunk) => chunks.push(chunk));
                req.on('end', () => resolve(Buffer.concat(chunks)));
              })
            : undefined;

          const upstream = await fetch(target, {
            method: req.method,
            headers,
            body,
            signal: AbortSignal.timeout(1500),
          });

          res.statusCode = upstream.status;
          upstream.headers.forEach((value, key) => {
            if (key.toLowerCase() !== 'transfer-encoding') {
              res.setHeader(key, value);
            }
          });
          const buf = Buffer.from(await upstream.arrayBuffer());
          res.end(buf);
        } catch {
          if (req.url.startsWith('/uploads/')) {
            res.statusCode = 404;
            res.end('Image not found');
            return;
          }
          res.statusCode = 503;
          res.setHeader('Content-Type', 'application/json');
          res.end(
            JSON.stringify({
              error: 'Backend API server is not running. Start server/server.js with PostgreSQL configured.',
              code: 'BACKEND_UNAVAILABLE',
            })
          );
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      apiUnavailableFallback(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error) {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'client/src/assets');
          const distAssets = path.resolve(distDir, 'client/src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'client/src'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
