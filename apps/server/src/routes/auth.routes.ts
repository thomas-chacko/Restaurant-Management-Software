import { Router, Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { UserService } from '../services/user.service';
import { authenticate, authRateLimit } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import { loginSchema, createUserSchema, changePasswordSchema, updateProfileSchema } from '../schemas';
import { UnauthorizedError } from '../utils/errors';
import { getClientIp } from '../utils';

const router = Router();

// Cookie config for refresh token
const REFRESH_COOKIE = 'refreshToken';
const COOKIE_OPTIONS = {
  httpOnly: true,                                    // JS cannot read it
  secure: process.env.NODE_ENV === 'production',     // HTTPS only in production
  sameSite: (process.env.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,                  // 7 days in ms
  path: '/api/auth',                                 // Only sent to auth routes
};

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication endpoints
 */

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new staff account (admin only)
 *     tags: [Auth]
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
 *                 example: john@restaurant.com
 *               password:
 *                 type: string
 *                 example: SecurePass123!
 *               name:
 *                 type: string
 *                 example: John Doe
 *               role:
 *                 type: string
 *                 enum: [admin, manager, waiter, kitchen, delivery]
 *               phone:
 *                 type: string
 *                 example: "9876543210"
 *     responses:
 *       201:
 *         description: Account created successfully
 *       409:
 *         description: Email already in use
 */
router.post(
  '/register',
  authenticate,
  validate(createUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await AuthService.register(req.body);
      res.cookie(REFRESH_COOKIE, result.tokens.refreshToken, COOKIE_OPTIONS);
      res.status(201).json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.tokens.accessToken,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login with email and password
 *     tags: [Auth]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 example: admin@restaurant.com
 *               password:
 *                 type: string
 *                 example: Admin@1234
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid email or password
 */
router.post(
  '/login',
  authRateLimit,
  validate(loginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await AuthService.login(req.body, getClientIp(req) ?? undefined);
      // Refresh token → httpOnly cookie (JS can't read it)
      res.cookie(REFRESH_COOKIE, result.tokens.refreshToken, COOKIE_OPTIONS);
      // Access token → JSON body (client stores in memory)
      res.status(200).json({
        success: true,
        data: {
          user: result.user,
          accessToken: result.tokens.accessToken,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/refresh:
 *   post:
 *     summary: Get new access token using refresh token cookie
 *     tags: [Auth]
 *     security: []
 *     responses:
 *       200:
 *         description: New access token issued
 *       401:
 *         description: Invalid or expired refresh token
 */
router.post(
  '/refresh',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const refreshToken = req.cookies?.[REFRESH_COOKIE];

      if (!refreshToken) {
        throw new UnauthorizedError('No refresh token provided');
      }

      const result = await AuthService.refresh(refreshToken);

      // Only set a new cookie if the token was rotated
      if (result.refreshToken !== refreshToken) {
        res.cookie(REFRESH_COOKIE, result.refreshToken, COOKIE_OPTIONS);
      }

      res.status(200).json({
        success: true,
        data: { accessToken: result.accessToken, user: result.user },
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/logout:
 *   post:
 *     summary: Logout and invalidate session
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logged out successfully
 */
router.post(
  '/logout',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const refreshToken = req.cookies?.[REFRESH_COOKIE];

      if (refreshToken) {
        await AuthService.logout(refreshToken, req.user!.id, getClientIp(req) ?? undefined);
      }

      // Clear the cookie
      res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
      res.status(200).json({ success: true, message: 'Logged out successfully' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get current logged-in user's full profile (sensitive fields only for admins)
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user profile
 */
router.get(
  '/me',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await AuthService.getMe(req.user!.id);
      res.status(200).json({ success: true, data: user });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/me:
 *   patch:
 *     summary: Update own profile (name, phone, photo, personal and emergency contact details)
 *     description: Role, employment, identity and bank fields can only be changed by an admin via PATCH /api/users/{id}.
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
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
 *                 example: "9876543210"
 *               profileImageUrl:
 *                 type: string
 *                 nullable: true
 *                 description: Cloudinary URL returned by POST /api/upload/profile-image, or null to remove
 *               dateOfBirth:
 *                 type: string
 *                 nullable: true
 *                 example: "1990-05-21"
 *               gender:
 *                 type: string
 *                 nullable: true
 *                 enum: [male, female, other]
 *               maritalStatus:
 *                 type: string
 *                 nullable: true
 *                 enum: [single, married, divorced, widowed]
 *               bloodGroup:
 *                 type: string
 *                 nullable: true
 *                 enum: [A+, A-, B+, B-, AB+, AB-, O+, O-]
 *               address:
 *                 type: string
 *                 nullable: true
 *               city:
 *                 type: string
 *                 nullable: true
 *               state:
 *                 type: string
 *                 nullable: true
 *               pincode:
 *                 type: string
 *                 nullable: true
 *                 example: "560001"
 *               emergencyContactName:
 *                 type: string
 *                 nullable: true
 *               emergencyContactPhone:
 *                 type: string
 *                 nullable: true
 *               emergencyContactRelation:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Profile updated
 *       400:
 *         description: Validation error
 *       401:
 *         description: Not authenticated
 */
router.patch(
  '/me',
  authenticate,
  validate(updateProfileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await UserService.updateOwnProfile(
        req.user!.id,
        req.body,
        getClientIp(req) ?? undefined,
      );
      res.status(200).json({ success: true, data: profile });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * @swagger
 * /api/auth/change-password:
 *   post:
 *     summary: Change own password
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [oldPassword, newPassword]
 *             properties:
 *               oldPassword:
 *                 type: string
 *               newPassword:
 *                 type: string
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Current password is incorrect
 */
router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await AuthService.changePassword(
        req.user!.id,
        req.body.oldPassword,
        req.body.newPassword,
        getClientIp(req) ?? undefined
      );
      // Clear refresh token cookie — force re-login after password change
      res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
      res.status(200).json({ success: true, message: 'Password changed successfully' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
