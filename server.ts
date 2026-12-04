import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { createApiRouter } from './server/routes.ts';

const PORT = Number(process.env.PORT) || 3000;

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '1mb' }));
  app.use('/api', createApiRouter());

  // Clean JSON error handler preventing stack traces from leaking to clients
  app.use((err: Error & { status?: number; statusCode?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
      res.status(413).json({ error: 'Request payload exceeds the 1 MB size limit.' });
      return;
    }
    if (err instanceof SyntaxError && (err.status === 400 || err.statusCode === 400)) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    const status = err.statusCode || err.status || 500;
    const safeStatus = status >= 400 && status < 600 ? status : 500;
    res.status(safeStatus).json({
      error: safeStatus >= 500 ? 'An unexpected server error occurred. Please try again.' : err.message,
    });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CAREER OS server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VITEST) {
  startServer().catch((err) => {
    console.error('Failed to start CAREER OS server:', err);
    process.exit(1);
  });
}
