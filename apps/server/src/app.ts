import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { env, swaggerSpec } from './config';
import { errorHandler, notFoundHandler } from './middleware';
import { logger } from './utils';
import healthRouter from './routes/health.routes';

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

// Swagger UI (development only)
if (env.NODE_ENV === 'development') {
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'Restaurant API Docs',
    swaggerOptions: {
      persistAuthorization: true, // remembers your JWT token between page refreshes
    },
  }));
  logger.info('📚 Swagger docs available at http://localhost:3001/api/docs');
}

// Routes
app.use('/api/health', healthRouter);

app.get('/api', (_req, res) => {
  res.json({
    message: 'Restaurant Management API',
    version: '1.0.0',
    docs: env.NODE_ENV === 'development' ? 'http://localhost:3001/api/docs' : null,
  });
});

// Error handlers (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
