import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import {
  assignDeliverySchema,
  updateDeliveryStatusSchema,
  cashHandoverSchema,
  verifyCashHandoverSchema,
} from '../schemas/delivery.schema';
import { DeliveryService } from '../services/delivery.service';
import { ORDER_STATUS, type OrderStatus } from '../constants';
import { getClientIp, PERMISSIONS } from '../utils';
import { ValidationError } from '../utils/errors';

const router = Router();

const uuidSchema = z.string().uuid('Invalid ID');
const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z
    .enum([
      ORDER_STATUS.PENDING,
      ORDER_STATUS.COOKING,
      ORDER_STATUS.READY,
      ORDER_STATUS.ASSIGNED,
      ORDER_STATUS.OUT_FOR_DELIVERY,
      ORDER_STATUS.DELIVERED,
      ORDER_STATUS.COMPLETED,
      ORDER_STATUS.CANCELLED,
    ])
    .optional(),
});

function parseUuid(value: string, label = 'ID'): string {
  const result = uuidSchema.safeParse(value);
  if (!result.success) {
    throw new ValidationError(`Invalid ${label}`, result.error.errors);
  }
  return result.data;
}

/**
 * @swagger
 * tags:
 *   name: Delivery
 *   description: Delivery rider assignment and cash handover
 */

/**
 * @swagger
 * /api/delivery/riders:
 *   get:
 *     summary: List active delivery riders with active delivery counts (admin/manager)
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of active riders
 */
router.get(
  '/riders',
  authenticate,
  authorize([...PERMISSIONS['delivery:assign']]),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await DeliveryService.listRiders();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/delivery/orders:
 *   get:
 *     summary: List delivery orders (paginated, scoped to assigned rider for delivery role)
 *     tags: [Delivery]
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
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Paginated delivery orders
 */
router.get(
  '/orders',
  authenticate,
  authorize([...PERMISSIONS['delivery:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = paginationQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }
      const result = await DeliveryService.listDeliveryOrders(
        {
          page: parsed.data.page,
          limit: parsed.data.limit,
          status: parsed.data.status as OrderStatus | undefined,
        },
        req.user!,
      );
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
 * /api/delivery/assign:
 *   post:
 *     summary: Assign or reassign a delivery rider to an order (admin/manager)
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [orderId, deliveryUserId]
 *             properties:
 *               orderId:
 *                 type: string
 *                 format: uuid
 *               deliveryUserId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Rider assigned
 */
router.post(
  '/assign',
  authenticate,
  authorize([...PERMISSIONS['delivery:assign']]),
  validate(assignDeliverySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await DeliveryService.assignRider(
        req.body,
        req.user!,
        getClientIp(req) ?? undefined,
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/delivery/{orderId}/status:
 *   patch:
 *     summary: Update delivery status (pickedUp / delivered)
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orderId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               pickedUp:
 *                 type: boolean
 *               delivered:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Delivery status updated
 */
router.patch(
  '/:orderId/status',
  authenticate,
  authorize([...PERMISSIONS['delivery:update']]),
  validate(updateDeliveryStatusSchema),
  async (req: Request<{ orderId: string }>, res: Response, next: NextFunction) => {
    try {
      const orderId = parseUuid(req.params.orderId, 'order ID');
      const data = await DeliveryService.updateDeliveryStatus(
        orderId,
        req.body,
        req.user!,
        getClientIp(req) ?? undefined,
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/delivery/cash-handover:
 *   post:
 *     summary: Submit COD cash handover
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount, orderIds]
 *             properties:
 *               amount:
 *                 type: integer
 *               orderIds:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: uuid
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Cash handover submitted
 */
router.post(
  '/cash-handover',
  authenticate,
  authorize([...PERMISSIONS['delivery:update']]),
  validate(cashHandoverSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await DeliveryService.createCashHandover(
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
 * /api/delivery/cash-handover:
 *   get:
 *     summary: List cash handovers (paginated)
 *     tags: [Delivery]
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
 *     responses:
 *       200:
 *         description: Paginated cash handovers
 */
router.get(
  '/cash-handover',
  authenticate,
  authorize([...PERMISSIONS['delivery:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = paginationQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }
      const result = await DeliveryService.listCashHandovers(
        { page: parsed.data.page, limit: parsed.data.limit },
        req.user!,
      );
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
 * /api/delivery/cash-handover/{id}/verify:
 *   patch:
 *     summary: Verify a cash handover (admin/manager)
 *     tags: [Delivery]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [verified]
 *             properties:
 *               verified:
 *                 type: boolean
 *               notes:
 *                 type: string
 *     responses:
 *       200:
 *         description: Cash handover verified
 */
router.patch(
  '/cash-handover/:id/verify',
  authenticate,
  authorize([...PERMISSIONS['delivery:assign']]),
  validate(verifyCashHandoverSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id, 'cash handover ID');
      const data = await DeliveryService.verifyCashHandover(
        id,
        req.body,
        req.user!,
        getClientIp(req) ?? undefined,
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
