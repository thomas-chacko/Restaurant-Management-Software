import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware';
import { ReportService } from '../services/report.service';
import { PERMISSIONS } from '../utils';
import { ValidationError } from '../utils/errors';

const router = Router();

const dateRangeQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/**
 * @swagger
 * tags:
 *   name: Reports
 *   description: Dashboard metrics and sales reports
 */

/**
 * @swagger
 * /api/reports/dashboard:
 *   get:
 *     summary: Get today's dashboard metrics and recent orders (admin/manager)
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard statistics
 */
router.get(
  '/dashboard',
  authenticate,
  authorize([...PERMISSIONS['reports:read']]),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await ReportService.getDashboardStats();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/reports/sales:
 *   get:
 *     summary: Get sales report for a date range (admin/manager)
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *     responses:
 *       200:
 *         description: Sales summary and breakdowns
 */
router.get(
  '/sales',
  authenticate,
  authorize([...PERMISSIONS['reports:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = dateRangeQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid date range', parsed.error.errors);
      }
      const data = await ReportService.getSalesReport({
        from: parsed.data.from,
        to: parsed.data.to,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/reports/items:
 *   get:
 *     summary: Get top-selling menu items (admin/manager)
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date-time
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Top-selling menu items
 */
router.get(
  '/items',
  authenticate,
  authorize([...PERMISSIONS['reports:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = dateRangeQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }
      const data = await ReportService.getTopItemsReport({
        from: parsed.data.from,
        to: parsed.data.to,
        limit: parsed.data.limit,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
