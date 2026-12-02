import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import { createCategorySchema, updateCategorySchema } from '../schemas/menu.schema';
import { CategoryService } from '../services/category.service';

const router = Router();

// GET /api/categories — public, active categories only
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

// GET /api/categories/all — admin/manager, all categories including inactive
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

// POST /api/categories — admin only
router.post(
  '/',
  authenticate,
  authorize(['admin']),
  validate(createCategorySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await CategoryService.createCategory(req.body, req.user!.id, req.ip);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/categories/:id — admin only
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
        req.ip,
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/categories/:id — admin only
router.delete(
  '/:id',
  authenticate,
  authorize(['admin']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      await CategoryService.deleteCategory(req.params.id, req.user!.id, req.ip);
      res.status(200).json({ success: true, message: 'Category deleted successfully' });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
