import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  analyzeDatasetProfileWithGemini,
  GeminiServiceError,
  generateBusinessInsightsWithGemini,
  recommendMlAlgorithmsWithGemini,
  recommendStatisticalTechniquesWithGemini,
  validateAnalyzeRequestBody,
} from './server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'datamind-ai',
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY &&
          process.env.GEMINI_API_KEY.trim().length > 0 &&
          process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY',
      ),
    });
  });

  app.post('/api/gemini/analyze', async (req: Request, res: Response) => {
    try {
      const payload = validateAnalyzeRequestBody(req.body);
      const result = await analyzeDatasetProfileWithGemini(payload);
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }

      res.status(500).json({
        error: 'Unexpected server error while executing dataset analysis.',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  app.post('/api/gemini/ml-recommendations', async (req: Request, res: Response) => {
    try {
      const payload = validateAnalyzeRequestBody(req.body);
      const result = await recommendMlAlgorithmsWithGemini(payload);
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }

      res.status(500).json({
        error: 'Unexpected server error while generating ML algorithm recommendations.',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  app.post('/api/gemini/statistics', async (req: Request, res: Response) => {
    try {
      const payload = validateAnalyzeRequestBody(req.body);
      const result = await recommendStatisticalTechniquesWithGemini(payload);
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }

      res.status(500).json({
        error: 'Unexpected server error while generating statistical technique recommendations.',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  app.post('/api/gemini/insights', async (req: Request, res: Response) => {
    try {
      const payload = validateAnalyzeRequestBody(req.body);
      const result = await generateBusinessInsightsWithGemini(payload);
      res.json(result);
    } catch (err) {
      if (err instanceof GeminiServiceError) {
        res.status(err.statusCode).json({
          error: err.message,
          code: err.code,
        });
        return;
      }

      res.status(500).json({
        error: 'Unexpected server error while generating business intelligence insights.',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.parse.failed'
    ) {
      res.status(400).json({
        error: 'Invalid JSON payload in request body.',
        code: 'INVALID_JSON',
      });
      return;
    }
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({
        error: 'Request payload exceeds the 1 MB maximum size.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
    next(err);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DataMind AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DataMind AI server:', err);
  process.exit(1);
});
