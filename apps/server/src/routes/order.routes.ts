import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  applyDiscountSchema,
  processPaymentSchema,
  voidOrderSchema,
} from '../schemas/order.schema';
import { OrderService } from '../services/order.service';
import { ORDER_STATUS, ORDER_TYPE, type OrderStatus } from '../constants';
import { getClientIp, PERMISSIONS } from '../utils';
import { ValidationError } from '../utils/errors';

const router = Router();

const uuidParamSchema = z.string().uuid('Invalid order ID');

const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
  type: z.enum([ORDER_TYPE.DINE_IN, ORDER_TYPE.DELIVERY, ORDER_TYPE.TAKEAWAY]).optional(),
  tableId: z.string().uuid('Invalid table ID').optional(),
  search: z.string().trim().optional(),
});

const validOrderStatuses = new Set<string>(Object.values(ORDER_STATUS));

function parseOrderId(id: string): string {
  const result = uuidParamSchema.safeParse(id);
  if (!result.success) {
    throw new ValidationError('Invalid order ID', result.error.errors);
  }
  return result.data;
}

/**
 * @swagger
 * tags:
 *   name: Orders
 *   description: Order creation, listing, and status workflow
 */

/**
 * @swagger
 * /api/orders:
 *   get:
 *     summary: List orders (paginated, role-scoped)
 *     tags: [Orders]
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
 *         description: Comma-separated statuses (e.g. pending,cooking,ready)
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [dine-in, delivery, takeaway]
 *       - in: query
 *         name: tableId
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Paginated list of orders
 */
router.get(
  '/',
  authenticate,
  authorize([...PERMISSIONS['orders:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = listOrdersQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }

      let statusList: OrderStatus[] | undefined;
      if (parsed.data.status) {
        const raw = parsed.data.status
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        for (const s of raw) {
          if (!validOrderStatuses.has(s)) {
            throw new ValidationError(`Invalid status filter: ${s}`);
          }
        }
        statusList = raw as OrderStatus[];
      }

      const result = await OrderService.listOrders(
        {
          page: parsed.data.page,
          limit: parsed.data.limit,
          status: statusList,
          type: parsed.data.type,
          tableId: parsed.data.tableId,
          search: parsed.data.search || undefined,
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
 * /api/orders/{id}:
 *   get:
 *     summary: Get single order details
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Order details with items
 *       404:
 *         description: Order not found
 */
router.get(
  '/:id',
  authenticate,
  authorize([...PERMISSIONS['orders:read']]),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseOrderId(req.params.id);
      const data = await OrderService.getOrderById(id, req.user!);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/orders:
 *   post:
 *     summary: Create a new order (admin/manager/waiter)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: header
 *         name: Idempotency-Key
 *         schema:
 *           type: string
 *         description: Optional idempotency key to prevent duplicate order creation
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [type, items]
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [dine-in, delivery, takeaway]
 *               tableId:
 *                 type: string
 *                 format: uuid
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [menuItemId, quantity]
 *                   properties:
 *                     menuItemId:
 *                       type: string
 *                       format: uuid
 *                     quantity:
 *                       type: integer
 *                     notes:
 *                       type: string
 *               notes:
 *                 type: string
 *     responses:
 *       201:
 *         description: Order created
 */
router.post(
  '/',
  authenticate,
  authorize([...PERMISSIONS['orders:create']]),
  validate(createOrderSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idempotencyKey = req.header('Idempotency-Key') ?? undefined;
      const data = await OrderService.createOrder(
        req.body,
        req.user!,
        idempotencyKey,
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
 * /api/orders/{id}/status:
 *   patch:
 *     summary: Update order status using state machine & optimistic locking
 *     tags: [Orders]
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
 *             required: [status, version]
 *             properties:
 *               status:
 *                 type: string
 *               version:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Order status updated
 *       409:
 *         description: Version conflict
 */
router.patch(
  '/:id/status',
  authenticate,
  authorize([...PERMISSIONS['orders:read']]),
  validate(updateOrderStatusSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseOrderId(req.params.id);
      const data = await OrderService.updateOrderStatus(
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

/**
 * @swagger
 * /api/orders/{id}/discount:
 *   post:
 *     summary: Apply discount to an order (admin/manager)
 *     tags: [Orders]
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
 *             required: [discountAmount, discountReason, version]
 *             properties:
 *               discountAmount:
 *                 type: integer
 *               discountReason:
 *                 type: string
 *               version:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Discount applied
 */
router.post(
  '/:id/discount',
  authenticate,
  authorize([...PERMISSIONS['orders:discount']]),
  validate(applyDiscountSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseOrderId(req.params.id);
      const data = await OrderService.applyDiscount(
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

/**
 * @swagger
 * /api/orders/{id}/payment:
 *   post:
 *     summary: Process payment and complete order (admin/manager)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: header
 *         name: Idempotency-Key
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [paymentMethod, version]
 *             properties:
 *               paymentMethod:
 *                 type: string
 *                 enum: [cash, card, upi, online]
 *               version:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Payment processed and order completed
 */
router.post(
  '/:id/payment',
  authenticate,
  authorize([...PERMISSIONS['orders:payment']]),
  validate(processPaymentSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseOrderId(req.params.id);
      const idempotencyKey = req.header('Idempotency-Key') ?? undefined;
      const data = await OrderService.processPayment(
        id,
        req.body,
        req.user!,
        idempotencyKey,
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
 * /api/orders/{id}/void:
 *   post:
 *     summary: Void a completed order (admin only)
 *     tags: [Orders]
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
 *             required: [reason, version]
 *             properties:
 *               reason:
 *                 type: string
 *               version:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Order voided
 */
router.post(
  '/:id/void',
  authenticate,
  authorize([...PERMISSIONS['orders:void']]),
  validate(voidOrderSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseOrderId(req.params.id);
      const data = await OrderService.voidOrder(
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
