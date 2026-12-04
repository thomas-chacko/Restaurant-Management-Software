import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import { createCategorySchema, updateCategorySchema } from '../schemas/menu.schema';
import { CategoryService } from '../services/category.service';
import { getClientIp } from '../utils';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Categories
 *   description: Menu category management
 */

/**
 * @swagger
 * /api/categories:
 *   get:
 *     summary: List all active categories (public)
 *     tags: [Categories]
 *     security: []
 *     responses:
 *       200:
 *         description: List of active categories ordered by display_order
 */
router.get(
  '/',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await CategoryService.listCategories();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/categories/all:
 *   get:
 *     summary: List all categories including inactive (admin/manager)
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All categories
 *       403:
 *         description: Forbidden
 */
router.get(
  '/all',
  authenticate,
  authorize(['admin', 'manager']),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await CategoryService.getAllCategories();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/categories:
 *   post:
 *     summary: Create a new category (admin only)
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Starters
 *               displayOrder:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       201:
 *         description: Category created
 *       409:
 *         description: Category name already in use
 */
router.post(
  '/',
  authenticate,
  authorize(['admin']),
  validate(createCategorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await CategoryService.createCategory(req.body, req.user!.id, getClientIp(req) ?? undefined);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/categories/{id}:
 *   patch:
 *     summary: Update a category (admin only)
 *     tags: [Categories]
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
 *               displayOrder:
 *                 type: integer
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Category updated
 *       404:
 *         description: Category not found
 */
router.patch(
  '/:id',
  authenticate,
  authorize(['admin']),
  validate(updateCategorySchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const data = await CategoryService.updateCategory(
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
 * /api/categories/{id}:
 *   delete:
 *     summary: Delete a category (admin only)
 *     tags: [Categories]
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
 *         description: Category deleted
 *       400:
 *         description: Category has menu items — remove them first
 *       404:
 *         description: Category not found
 */
router.delete(
  '/:id',
  authenticate,
  authorize(['admin']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      await CategoryService.deleteCategory(req.params.id, req.user!.id, getClientIp(req) ?? undefined);
      res.status(200).json({ success: true, message: 'Category deleted successfully' });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
