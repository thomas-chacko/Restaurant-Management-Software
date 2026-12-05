import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware';
import { CustomerService } from '../services/customer.service';
import { PERMISSIONS } from '../utils';
import { ValidationError } from '../utils/errors';

const router = Router();

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
});

/**
 * @swagger
 * tags:
 *   name: Customers
 *   description: Customer directory derived from delivery and takeaway orders
 */

/**
 * @swagger
 * /api/customers:
 *   get:
 *     summary: List unique customers aggregated from orders (paginated, admin/manager)
 *     tags: [Customers]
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
 *         description: Paginated customers list
 */
router.get(
  '/',
  authenticate,
  authorize([...PERMISSIONS['reports:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = listQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }
      const result = await CustomerService.listCustomers({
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
 * /api/customers/{phone}/orders:
 *   get:
 *     summary: List paginated order history for a customer phone (admin/manager)
 *     tags: [Customers]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: phone
 *         required: true
 *         schema:
 *           type: string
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
 *         description: Paginated customer orders
 */
router.get(
  '/:phone/orders',
  authenticate,
  authorize([...PERMISSIONS['reports:read']]),
  async (req: Request<{ phone: string }>, res: Response, next: NextFunction) => {
    try {
      const parsed = listQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }
      const result = await CustomerService.getCustomerOrders(req.params.phone, {
        page: parsed.data.page,
        limit: parsed.data.limit,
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

export default router;
