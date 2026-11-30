import { Router, Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { db } from '../db';
import { env } from '../config';

const router = Router();

/**
 * @swagger
 * /api/health:
 *   get:
 *     summary: Health check
 *     description: Returns server and database health status
 *     tags: [System]
 *     security: []
 *     responses:
 *       200:
 *         description: Server is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 timestamp:
 *                   type: string
 *                   example: 2024-01-01T00:00:00.000Z
 *                 environment:
 *                   type: string
 *                   example: development
 *                 version:
 *                   type: string
 *                   example: 1.0.0
 *                 uptime:
 *                   type: string
 *                   example: 120s
 *                 checks:
 *                   type: object
 *                   properties:
 *                     database:
 *                       type: object
 *                       properties:
 *                         status:
 *                           type: string
 *                           example: healthy
 *                         responseMs:
 *                           type: number
 *                           example: 12
 *                 responseMs:
 *                   type: number
 *                   example: 15
 *       503:
 *         description: Server is degraded (database unreachable)
 */
router.get('/', async (_req: Request, res: Response) => {
  const start = Date.now();

  let dbStatus: 'healthy' | 'unhealthy' = 'unhealthy';
  let dbResponseMs = 0;
  let dbError: string | undefined;

  try {
    const dbStart = Date.now();
    await db.execute(sql`SELECT 1`);
    dbResponseMs = Date.now() - dbStart;
    dbStatus = 'healthy';
  } catch (err) {
    dbError = err instanceof Error ? err.message : 'Unknown error';
  }

  const isHealthy = dbStatus === 'healthy';
  const totalMs = Date.now() - start;

  const payload = {
    status: isHealthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    version: process.env.npm_package_version ?? '1.0.0',
    uptime: `${Math.floor(process.uptime())}s`,
    checks: {
      database: {
        status: dbStatus,
        responseMs: dbResponseMs,
        ...(dbError && { error: dbError }),
      },
    },
    responseMs: totalMs,
  };

  res.status(isHealthy ? 200 : 503).json(payload);
});

export default router;
