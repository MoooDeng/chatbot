import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { chatRoutes } from './routes/chatRoutes.js';
import { orderRoutes } from './routes/orderRoutes.js';
import { notFoundHandler } from './utils/notFoundHandler.js';
import { errorHandler } from './utils/errorHandler.js';
import { logInfo } from './utils/logger.js';

export function createApp() {
  const app = express();

  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use((req, res, next) => {
    const startedAt = Date.now();

    res.on('finish', () => {
      logInfo('http', `${req.method} ${req.originalUrl}`, {
        status: res.statusCode,
        durationMs: Date.now() - startedAt
      });
    });

    next();
  });

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'tiffany-chatbot-api' });
  });

  app.use('/api/chat', chatRoutes);
  app.use('/api/order', orderRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
