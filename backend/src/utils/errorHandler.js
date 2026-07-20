import { env } from '../config/env.js';
import { logError } from './logger.js';

export function errorHandler(error, req, res, _next) {
  const statusCode = error.statusCode ?? 500;

  logError('error.handler', 'request ended with error', {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    message: error.message
  });

  res.status(statusCode).json({
    message: error.message ?? 'Internal server error',
    ...(env.nodeEnv === 'development' ? { stack: error.stack } : {})
  });
}
