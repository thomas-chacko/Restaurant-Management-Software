import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import { createMenuItemSchema, updateMenuItemSchema } from '../schemas/menu.schema';
import { MenuService } from '../services/menu.service';
import { getClientIp } from '../utils';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Menu
 *   description: Menu item management
 */

/**
 * @swagger
 * /api/menu:
 *   get:
 *     summary: List menu items (public, paginated)
 *     tags: [Menu]
 *     security: []
 *     parameters:
 *       - in: query
 *         name: categoryId
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Filter by category
 *       - in: query
 *         name: isAvailable
 *         schema:
 *           type: boolean
 *         description: Filter by availability
 *       - in: query
 *         name: isVeg
 *         schema:
 *           type: boolean
 *         description: Filter by veg/non-veg
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by name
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
 *         description: Paginated list of menu items
 */
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { categoryId, isAvailable, isVeg, search, page, limit } = req.query;
      const result = await MenuService.listMenuItems({
        categoryId: categoryId as string | undefined,
        isAvailable: isAvailable !== undefined ? isAvailable === 'true' : undefined,
        isVeg: isVeg !== undefined ? isVeg === 'true' : undefined,
        search: search as string | undefined,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/menu/{id}:
 *   get:
 *     summary: Get a menu item by ID (public)
 *     tags: [Menu]
 *     security: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Menu item found
 *       404:
 *         description: Menu item not found
 */
router.get(
  '/:id',
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const data = await MenuService.getMenuItemById(req.params.id);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/menu:
 *   post:
 *     summary: Create a menu item (admin/manager)
 *     tags: [Menu]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, price, categoryId, isVeg]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Paneer Tikka
 *               description:
 *                 type: string
 *                 example: Grilled paneer with spices
 *               price:
 *                 type: integer
 *                 description: Price in paise (₹250 = 25000)
 *                 example: 25000
 *               categoryId:
 *                 type: string
 *                 format: uuid
 *               imageUrl:
 *                 type: string
 *                 example: https://res.cloudinary.com/...
 *               isVeg:
 *                 type: boolean
 *                 example: true
 *               isAvailable:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Menu item created
 *       400:
 *         description: Validation error (e.g. price must be integer)
 */
router.post(
  '/',
  authenticate,
  authorize(['admin', 'manager']),
  validate(createMenuItemSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await MenuService.createMenuItem(req.body, req.user!.id, getClientIp(req) ?? undefined);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/menu/{id}/toggle-availability:
 *   patch:
 *     summary: Toggle menu item availability (admin/manager)
 *     tags: [Menu]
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
 *         description: Availability toggled
 *       404:
 *         description: Menu item not found
 */
router.patch(
  '/:id/toggle-availability',
  authenticate,
  authorize(['admin', 'manager']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const data = await MenuService.toggleAvailability(req.params.id, req.user!.id, getClientIp(req) ?? undefined);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/menu/{id}:
 *   patch:
 *     summary: Update a menu item (admin/manager)
 *     tags: [Menu]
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
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               price:
 *                 type: integer
 *                 description: Price in paise
 *               categoryId:
 *                 type: string
 *                 format: uuid
 *               imageUrl:
 *                 type: string
 *               isVeg:
 *                 type: boolean
 *               isAvailable:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Menu item updated
 *       404:
 *         description: Menu item not found
 */
router.patch(
  '/:id',
  authenticate,
  authorize(['admin', 'manager']),
  validate(updateMenuItemSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const data = await MenuService.updateMenuItem(
        req.params.id,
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
 * /api/menu/{id}:
 *   delete:
 *     summary: Delete a menu item (admin only)
 *     tags: [Menu]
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
 *         description: Deleted or soft-deleted (if has order references)
 *       404:
 *         description: Menu item not found
 */
router.delete(
  '/:id',
  authenticate,
  authorize(['admin']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const result = await MenuService.deleteMenuItem(req.params.id, req.user!.id, getClientIp(req) ?? undefined);
      res.status(200).json({
        success: true,
        message: result.softDeleted
          ? 'Menu item deactivated (has order references)'
          : 'Menu item deleted successfully',
        softDeleted: result.softDeleted,
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
