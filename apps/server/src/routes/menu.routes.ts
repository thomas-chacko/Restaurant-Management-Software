import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import { createMenuItemSchema, updateMenuItemSchema } from '../schemas/menu.schema';
import { MenuService } from '../services/menu.service';

const router = Router();

// GET /api/menu — public, paginated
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

// GET /api/menu/:id — public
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

// POST /api/menu — admin/manager only
router.post(
  '/',
  authenticate,
  authorize(['admin', 'manager']),
  validate(createMenuItemSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await MenuService.createMenuItem(req.body, req.user!.id, req.ip);
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/menu/:id/toggle-availability — admin/manager only
// NOTE: registered before /:id to avoid route conflict
router.patch(
  '/:id/toggle-availability',
  authenticate,
  authorize(['admin', 'manager']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const data = await MenuService.toggleAvailability(req.params.id, req.user!.id, req.ip);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

// PATCH /api/menu/:id — admin/manager only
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
        req.ip,
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

// DELETE /api/menu/:id — admin only
router.delete(
  '/:id',
  authenticate,
  authorize(['admin']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const result = await MenuService.deleteMenuItem(req.params.id, req.user!.id, req.ip);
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
