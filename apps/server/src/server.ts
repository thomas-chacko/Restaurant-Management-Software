import app from './app';
import { env } from './config';
import { logger } from './utils';
import { bootstrapAdmin } from './db';

const PORT = parseInt(env.PORT);

async function start(): Promise<void> {
  // Create first admin user if none exists
  await bootstrapAdmin();

  const server = app.listen(PORT, () => {
    logger.info(`🚀 Server running on http://localhost:${PORT}`);
    logger.info(`📝 Environment: ${env.NODE_ENV}`);
    logger.info(`💾 Database: Connected`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, closing server...');
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    logger.info('SIGINT received, closing server...');
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
  });
}

start();
