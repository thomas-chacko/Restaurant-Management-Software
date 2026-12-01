import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { env, swaggerSpec } from './config';
import { errorHandler, notFoundHandler } from './middleware';
import { helmetMiddleware, globalRateLimit } from './middleware/security.middleware';
import { logger } from './utils';
import healthRouter from './routes/health.routes';

const app = express();

// 1. Helmet - secure HTTP headers
app.use(helmetMiddleware);

// 2. Global rate limit - 100 requests per 15 min per IP
app.use(globalRateLimit);

// 3. CORS
app.use(cors({
  origin: env.CORS_ORIGIN,
  credentials: true,
}));

// 4. Request size limit - reject bodies larger than 10kb
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Request logging
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Swagger UI (development only)
if (env.NODE_ENV === 'development') {
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'Restaurant API Docs',
    swaggerOptions: {
      persistAuthorization: true,
    },
  }));
  logger.info(`📚 Swagger docs: http://localhost:${env.PORT}/api/docs`);
}

// Routes
app.use('/api/health', healthRouter);

app.get('/api', (_req, res) => {
  res.json({
    message: 'Restaurant Management API',
    version: '1.0.0',
    docs: env.NODE_ENV === 'development' ? `http://localhost:${env.PORT}/api/docs` : null,
  });
});

// Error handlers (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
