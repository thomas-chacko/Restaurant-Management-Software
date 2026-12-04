import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import { createUserSchema, updateUserSchema, resetPasswordSchema } from '../schemas';
import { UserService } from '../services/user.service';
import { type Role } from '../constants';
import { getClientIp } from '../utils';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Users
 *   description: User management endpoints (admin only)
 */

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: List all users
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [admin, manager, waiter, kitchen, delivery]
 *         description: Filter by role
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *     responses:
 *       200:
 *         description: List of users
 *       403:
 *         description: Forbidden
 */
router.get(
  '/',
  authenticate,
  authorize(['admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { role, isActive, search, page, limit } = req.query;
      const result = await UserService.listUsers({
        role: role as Role | undefined,
        isActive: isActive !== undefined ? isActive === 'true' : undefined,
        search: search as string | undefined,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      });
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Get a user by ID
 *     tags: [Users]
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
 *         description: User found
 *       404:
 *         description: User not found
 */
router.get(
  '/:id',
  authenticate,
  authorize(['admin']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const data = await UserService.getUserById(req.params.id);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/users:
 *   post:
 *     summary: Create a new staff user
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password, name, role, phone]
 *             properties:
 *               email:
 *                 type: string
 *                 example: jane@restaurant.com
 *               password:
 *                 type: string
 *                 example: SecurePass123
 *               name:
 *                 type: string
 *                 example: Jane Doe
 *               role:
 *                 type: string
 *                 enum: [admin, manager, waiter, kitchen, delivery]
 *               phone:
 *                 type: string
 *                 example: "9876543210"
 *     responses:
 *       201:
 *         description: User created
 *       409:
 *         description: Email already in use
 */
router.post(
  '/',
  authenticate,
  authorize(['admin']),
  validate(createUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await UserService.createUser(
        req.body,
        req.user!.id,
        getClientIp(req) ?? undefined,
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/users/{id}:
 *   patch:
 *     summary: Update a user's profile, employment, bank, or role (admin only)
 *     tags: [Users]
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
 *               phone:
 *                 type: string
 *               role:
 *                 type: string
 *                 enum: [admin, manager, waiter, kitchen, delivery]
 *     responses:
 *       200:
 *         description: User updated
 *       404:
 *         description: User not found
 */
router.patch(
  '/:id',
  authenticate,
  authorize(['admin']),
  validate(updateUserSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      const data = await UserService.updateUser(
        req.params.id,
        req.body,
        req.user!.id,
        getClientIp(req) ?? undefined,
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/users/{id}/deactivate:
 *   patch:
 *     summary: Deactivate a user account
 *     tags: [Users]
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
 *         description: User deactivated
 *       400:
 *         description: Cannot deactivate own account
 *       404:
 *         description: User not found
 */
router.patch(
  '/:id/deactivate',
  authenticate,
  authorize(['admin']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      await UserService.deactivateUser(req.params.id, req.user!.id, getClientIp(req) ?? undefined);
      res.status(200).json({ success: true, message: 'User deactivated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/users/{id}/activate:
 *   patch:
 *     summary: Activate a user account
 *     tags: [Users]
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
 *         description: User activated
 *       404:
 *         description: User not found
 */
router.patch(
  '/:id/activate',
  authenticate,
  authorize(['admin']),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      await UserService.activateUser(req.params.id, req.user!.id, getClientIp(req) ?? undefined);
      res.status(200).json({ success: true, message: 'User activated successfully' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/users/{id}/reset-password:
 *   post:
 *     summary: Reset a user's password (admin action, invalidates all sessions)
 *     tags: [Users]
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
 *             required: [newPassword]
 *             properties:
 *               newPassword:
 *                 type: string
 *                 example: NewSecure456
 *     responses:
 *       200:
 *         description: Password reset successfully
 *       404:
 *         description: User not found
 */
router.post(
  '/:id/reset-password',
  authenticate,
  authorize(['admin']),
  validate(resetPasswordSchema),
  async (req: Request<{ id: string }>, res: Response, next: NextFunction) => {
    try {
      await UserService.resetPassword(
        req.params.id,
        req.body.newPassword,
        req.user!.id,
        getClientIp(req) ?? undefined,
      );
      res.status(200).json({ success: true, message: 'Password reset successfully' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
