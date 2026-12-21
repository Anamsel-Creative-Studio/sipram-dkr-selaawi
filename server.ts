import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { handleAuthAction } from './api/_lib/authCore.js';
import { handleEmailAction } from './api/_lib/emailCore.js';
import { handleRegionsAction } from './api/_lib/regionsCore.js';
import { handleWhatsAppAction } from './api/_lib/whatsappCore.js';
import evidenceUrlHandler from './api/evidence-url.js';
import memberAccessHandler from './api/member-access.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/admin-login', async (req: Request, res: Response) => {
    try {
      const { email, password } = (req.body ?? {}) as { email?: string; password?: string };
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanPass = password || '';

      const isDefaultAdmin =
        (cleanEmail === 'admin' ||
          cleanEmail === 'admin.dkrselaawi@gmail.com' ||
          cleanEmail === 'admin@domain.com') &&
        (cleanPass === 'admin123' || cleanPass === (process.env.ADMIN_PASSCODE || 'admin123'));

      if (isDefaultAdmin) {
        return res.json({
          ok: true,
          token: 'local-admin-token-admin123',
          username: 'Administrator',
          email: cleanEmail.includes('@') ? cleanEmail : 'admin.dkrselaawi@gmail.com',
        });
      }

      return res.status(401).json({ ok: false, error: 'Email atau kata sandi admin tidak sesuai.' });
    } catch (err: any) {
      return res.status(500).json({ ok: false, error: err?.message || 'Terjadi kesalahan pada server.' });
    }
  });

  app.all('/api/auth/:action', async (req: Request, res: Response) => {
    const action = req.params.action || '';
    await handleAuthAction(
      action,
      {
        method: req.method,
        ip: req.ip,
        headers: req.headers,
        body: req.body,
      },
      res
    );
  });

  app.all('/api/whatsapp/:action', async (req: Request, res: Response) => {
    const action = req.params.action || '';
    await handleWhatsAppAction(
      action,
      {
        method: req.method,
        ip: req.ip,
        headers: req.headers,
        body: req.body,
      },
      res
    );
  });

  app.all('/api/email/:action', async (req: Request, res: Response) => {
    const action = req.params.action || '';
    await handleEmailAction(
      action,
      {
        method: req.method,
        ip: req.ip,
        headers: req.headers,
        body: req.body,
      },
      res
    );
  });

  app.get('/api/regions/:action', async (req: Request, res: Response) => {
    const action = req.params.action || '';
    res.setHeader('Cache-Control', 'public, max-age=86400');
    await handleRegionsAction(
      action,
      {
        method: req.method,
        ip: req.ip,
        headers: req.headers,
        query: req.query as Record<string, string | string[] | undefined>,
      },
      res
    );
  });

  app.all('/api/evidence-url', async (req: Request, res: Response) => {
    await evidenceUrlHandler(req, res);
  });

  app.all('/api/member-access', async (req: Request, res: Response) => {
    await memberAccessHandler(req, res);
  });

  // Error handler for invalid or oversized JSON bodies
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      res.status(413).json({
        ok: false,
        error: 'Ukuran data atau foto terlalu besar. Silakan gunakan foto dengan ukuran lebih kecil.',
      });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ ok: false, error: 'Format payload tidak valid.' });
      return;
    }
    next(err);
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        index: false,
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIPRAM server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SIPRAM server:', err);
  process.exit(1);
});
