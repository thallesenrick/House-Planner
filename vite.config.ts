import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function casaLocalDbPlugin(): Plugin {
  const dbDir = path.resolve(__dirname, 'data');
  const dbFile = path.join(dbDir, 'casa-db.json');
  const revision = () => fs.existsSync(dbFile)
    ? createHash('sha256').update(fs.readFileSync(dbFile)).digest('hex')
    : 'missing';

  const attachMiddleware = (middlewares: {
    use: (
      route: string,
      handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void
    ) => void;
  }) => {
    middlewares.use('/api/db', (req, res, next) => {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');

      if (req.method === 'GET') {
        try {
          res.setHeader('ETag', revision());
          if (!fs.existsSync(dbFile)) {
            res.statusCode = 200;
            res.end(JSON.stringify({ exists: false, data: null }));
            return;
          }
          const raw = fs.readFileSync(dbFile, 'utf-8');
          const parsed = JSON.parse(raw);
          res.statusCode = 200;
          res.end(JSON.stringify({ exists: true, data: parsed }));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: String(err) }));
        }
        return;
      }

      if (req.method === 'PUT' || req.method === 'POST') {
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          try {
            if (req.headers['if-match'] !== revision()) {
              res.statusCode = 409;
              res.end(JSON.stringify({ ok: false, error: 'Dados atualizados em outra sessão. Recarregue a página antes de salvar.' }));
              return;
            }
            const bodyStr = Buffer.concat(chunks).toString('utf-8');
            const parsed = JSON.parse(bodyStr);
            if (!fs.existsSync(dbDir)) {
              fs.mkdirSync(dbDir, { recursive: true });
            }
            const tmpFile = `${dbFile}.tmp`;
            fs.writeFileSync(tmpFile, JSON.stringify(parsed, null, 2), 'utf-8');
            fs.renameSync(tmpFile, dbFile);
            res.setHeader('ETag', revision());
            res.statusCode = 200;
            res.end(JSON.stringify({ ok: true, savedAt: new Date().toISOString() }));
          } catch (err) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: String(err) }));
          }
        });
        return;
      }

      next();
    });
  };

  return {
    name: 'casa-local-db',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), casaLocalDbPlugin()],
  server: {
    host: true,
    watch: {
      ignored: ['**/data/**'],
    },
  },
});
