import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { env, swaggerSpec } from './config';
import { errorHandler, notFoundHandler } from './middleware';
import { helmetMiddleware, globalRateLimit } from './middleware/security.middleware';
import { logger } from './utils';
import healthRouter from './routes/health.routes';
import authRouter from './routes/auth.routes';
import userRouter from './routes/user.routes';
import auditRouter from './routes/audit.routes';
import categoryRouter from './routes/category.routes';
import menuRouter from './routes/menu.routes';
import uploadRouter from './routes/upload.routes';
import tableRouter from './routes/table.routes';
import orderRouter from './routes/order.routes';
import deliveryRouter from './routes/delivery.routes';
import stockRouter from './routes/stock.routes';
import customerRouter from './routes/customer.routes';
import reportRouter from './routes/report.routes';
import settingsRouter from './routes/settings.routes';

const app = express();

// Trust proxy - required to get real client IP when behind reverse proxy
// In production (Nginx, Cloudflare, Vercel, etc.), the proxy sets X-Forwarded-For
app.set('trust proxy', true);

// 1. Helmet - secure HTTP headers
// Skip CSP for Swagger UI route in development (Swagger needs inline scripts)
app.use((req, res, next) => {
  if (env.NODE_ENV === 'development' && req.path.startsWith('/api/docs')) {
    return next();
  }
  return helmetMiddleware(req, res, next);
});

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
app.use(cookieParser());

// Request logging
app.use((req, _res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Swagger UI (development only)
if (env.NODE_ENV === 'development') {
  // Serve raw swagger JSON (UI fetches this)
  app.get('/api/docs.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(swaggerSpec);
  });

  app.use('/api/docs', swaggerUi.serve);
  app.get('/api/docs', swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'Restaurant API Docs',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      url: `http://localhost:${env.PORT}/api/docs.json`,
    },
  }));
  logger.info(`📚 Swagger docs: http://localhost:${env.PORT}/api/docs`);
}

// Routes
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', userRouter);
app.use('/api/audit-logs', auditRouter);
app.use('/api/categories', categoryRouter);
app.use('/api/menu', menuRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/tables', tableRouter);
app.use('/api/orders', orderRouter);
app.use('/api/delivery', deliveryRouter);
app.use('/api/stock', stockRouter);
app.use('/api/customers', customerRouter);
app.use('/api/reports', reportRouter);
app.use('/api/settings', settingsRouter);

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
