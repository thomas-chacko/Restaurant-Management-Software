import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import {
  createTableSchema,
  updateTableSchema,
  updateTableStatusSchema,
} from '../schemas/table.schema';
import { TableService } from '../services/table.service';
import { getClientIp, PERMISSIONS } from '../utils';
import { ValidationError } from '../utils/errors';

const router = Router();

const uuidParamSchema = z.string().uuid('Invalid table ID');
const listTablesQuerySchema = z.object({
  status: z.enum(['available', 'occupied', 'reserved']).optional(),
});

function parseTableId(id: string): string {
  const result = uuidParamSchema.safeParse(id);
  if (!result.success) {
    throw new ValidationError('Invalid table ID', result.error.errors);
  }
  return result.data;
}

/**
 * @swagger
 * tags:
 *   name: Tables
 *   description: Restaurant table management
 */

/**
 * @swagger
 * /api/tables:
 *   get:
 *     summary: List all restaurant tables
 *     tags: [Tables]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [available, occupied, reserved]
 *     responses:
 *       200:
 *         description: List of tables ordered by table number
 */
router.get(
  '/',
  authenticate,
  authorize([...PERMISSIONS['tables:read']]),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = listTablesQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        throw new ValidationError('Invalid query parameters', parsed.error.errors);
      }
      const data = await TableService.listTables(parsed.data.status);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/tables/{id}:
 *   get:
 *     summary: Get a single table by ID
 *     tags: [Tables]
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
 *         description: Table details
 *       404:
 *         description: Table not found
 */
router.get(
  '/:id',
  authenticate,
  authorize([...PERMISSIONS['tables:read']]),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseTableId(req.params.id);
      const data = await TableService.getTableById(id);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/tables:
 *   post:
 *     summary: Create a new restaurant table (admin/manager)
 *     tags: [Tables]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [tableNumber, capacity]
 *             properties:
 *               tableNumber:
 *                 type: string
 *                 example: T1
 *               capacity:
 *                 type: integer
 *                 example: 4
 *               status:
 *                 type: string
 *                 enum: [available, occupied, reserved]
 *     responses:
 *       201:
 *         description: Table created
 *       409:
 *         description: Table number already in use
 */
router.post(
  '/',
  authenticate,
  authorize([...PERMISSIONS['tables:create']]),
  validate(createTableSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await TableService.createTable(
        req.body,
        req.user!.id,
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
 * /api/tables/{id}:
 *   patch:
 *     summary: Update a table (admin/manager)
 *     tags: [Tables]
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
 *             properties:
 *               tableNumber:
 *                 type: string
 *               capacity:
 *                 type: integer
 *               status:
 *                 type: string
 *                 enum: [available, occupied, reserved]
 *     responses:
 *       200:
 *         description: Table updated
 *       404:
 *         description: Table not found
 *       409:
 *         description: Table number already in use
 */
router.patch(
  '/:id',
  authenticate,
  authorize([...PERMISSIONS['tables:update']]),
  validate(updateTableSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseTableId(req.params.id);
      const data = await TableService.updateTable(
        id,
        req.body,
        req.user!.id,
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
 * /api/tables/{id}/status:
 *   patch:
 *     summary: Update table status (admin/manager/waiter)
 *     tags: [Tables]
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
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [available, occupied, reserved]
 *     responses:
 *       200:
 *         description: Table status updated
 *       404:
 *         description: Table not found
 */
router.patch(
  '/:id/status',
  authenticate,
  authorize([...PERMISSIONS['tables:update_status']]),
  validate(updateTableStatusSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseTableId(req.params.id);
      const data = await TableService.updateTableStatus(
        id,
        req.body.status,
        req.user!.id,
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
 * /api/tables/{id}:
 *   delete:
 *     summary: Delete a table (admin/manager)
 *     tags: [Tables]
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
 *         description: Table deleted
 *       400:
 *         description: Cannot delete table with active orders
 *       404:
 *         description: Table not found
 */
router.delete(
  '/:id',
  authenticate,
  authorize([...PERMISSIONS['tables:delete']]),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const id = parseTableId(req.params.id);
      await TableService.deleteTable(id, req.user!.id, getClientIp(req) ?? undefined);
      res.status(200).json({ success: true, message: 'Table deleted successfully' });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
