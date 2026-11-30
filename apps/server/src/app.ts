import express from 'express';
import cors from 'cors';
import { env } from './config';
import { errorHandler, notFoundHandler } from './middleware';
import { logger } from './utils';

const app = express();

// Middleware
app.use(cors({
  origin: env.CORS_ORIGIN,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// API root
app.get('/api', (_req, res) => {
  res.json({
    message: 'Restaurant Management API',
    version: '1.0.0',
    documentation: '/api/docs',
  });
});

// Routes will be added here
// app.use('/api/auth', authRoutes);
// app.use('/api/users', userRoutes);
// app.use('/api/orders', orderRoutes);

// Error handlers (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
