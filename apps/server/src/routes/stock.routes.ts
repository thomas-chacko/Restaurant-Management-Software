import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import {
  recordStockMovementSchema,
  bulkStockUpdateSchema,
} from '../schemas/stock.schema';
import { StockService, type StockMovementType } from '../services/stock.service';
import { getClientIp, PERMISSIONS } from '../utils';
import { ValidationError } from '../utils/errors';

const router = Router();

const listStockQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
});

const listMovementsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  menuItemId: z.string().uuid('Invalid menu item ID').optional(),
  type: z.enum(['purchase', 'consumption', 'waste', 'adjustment']).optional(),
});

/**
 * @swagger
 * tags:
 *   name: Stock
 *   description: Movement-based inventory management
 */

/**
 * @swagger
 * /api/stock:
 *   get:
 *     summary: List current stock levels per menu item (paginated, admin/manager)
 *     tags: [Stock]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Paginated stock levels
 */
router.get(
  '/',
  authenticate,
  authorize([...PERMISSIONS['stock:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = listStockQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }
      const result = await StockService.listStockLevels({
        page: parsed.data.page,
        limit: parsed.data.limit,
        search: parsed.data.search || undefined,
      });
      res.status(200).json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/stock/low:
 *   get:
 *     summary: List menu items at or below stock threshold (admin/manager)
 *     tags: [Stock]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: threshold
 *         schema:
 *           type: integer
 *           default: 10
 *     responses:
 *       200:
 *         description: Low-stock items
 */
router.get(
  '/low',
  authenticate,
  authorize([...PERMISSIONS['stock:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const threshold = z.coerce.number().int().min(0).default(10).safeParse(req.query.threshold);
      if (!threshold.success) {
        throw new ValidationError('Invalid threshold', threshold.error.errors);
      }
      const data = await StockService.listLowStock(threshold.data);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/stock/movements:
 *   get:
 *     summary: List stock movement ledger (paginated, admin/manager)
 *     tags: [Stock]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: menuItemId
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [purchase, consumption, waste, adjustment]
 *     responses:
 *       200:
 *         description: Paginated stock movements
 */
router.get(
  '/movements',
  authenticate,
  authorize([...PERMISSIONS['stock:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = listMovementsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }
      const result = await StockService.listMovements({
        page: parsed.data.page,
        limit: parsed.data.limit,
        menuItemId: parsed.data.menuItemId,
        type: parsed.data.type as StockMovementType | undefined,
      });
      res.status(200).json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/stock/movements:
 *   post:
 *     summary: Record a stock movement (admin/manager)
 *     tags: [Stock]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [menuItemId, type, quantity]
 *             properties:
 *               menuItemId:
 *                 type: string
 *                 format: uuid
 *               type:
 *                 type: string
 *                 enum: [purchase, consumption, waste, adjustment]
 *               quantity:
 *                 type: integer
 *               reason:
 *                 type: string
 *     responses:
 *       201:
 *         description: Stock movement recorded
 */
router.post(
  '/movements',
  authenticate,
  authorize([...PERMISSIONS['stock:create']]),
  validate(recordStockMovementSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await StockService.recordMovement(
        req.body,
        req.user!,
        getClientIp(req) ?? undefined,
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/stock/movements/bulk:
 *   post:
 *     summary: Record multiple stock movements in one transaction (admin/manager)
 *     tags: [Stock]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [movements]
 *             properties:
 *               movements:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [menuItemId, type, quantity]
 *                   properties:
 *                     menuItemId:
 *                       type: string
 *                       format: uuid
 *                     type:
 *                       type: string
 *                       enum: [purchase, consumption, waste, adjustment]
 *                     quantity:
 *                       type: integer
 *                     reason:
 *                       type: string
 *     responses:
 *       201:
 *         description: Bulk stock movements recorded
 */
router.post(
  '/movements/bulk',
  authenticate,
  authorize([...PERMISSIONS['stock:create']]),
  validate(bulkStockUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await StockService.recordBulkMovements(
        req.body.movements,
        req.user!,
        getClientIp(req) ?? undefined,
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
