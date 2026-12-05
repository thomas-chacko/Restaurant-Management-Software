import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../middleware';
import { validate } from '../middleware/validate.middleware';
import { updateTaxSettingsSchema } from '../schemas/settings.schema';
import { SettingsService } from '../services/settings.service';
import { ROLES } from '../constants';
import { getClientIp } from '../utils';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Settings
 *   description: Tax, GST, and billing configuration
 */

/**
 * @swagger
 * /api/settings/tax:
 *   get:
 *     summary: Get current tax and billing settings
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current tax and billing configuration
 */
router.get(
  '/tax',
  authenticate,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await SettingsService.getTaxSettings();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * @swagger
 * /api/settings/tax:
 *   patch:
 *     summary: Update tax, GST, and invoice template settings (admin only)
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               taxEnabled:
 *                 type: boolean
 *               taxRatePercent:
 *                 type: number
 *                 example: 5
 *               gstNumber:
 *                 type: string
 *                 nullable: true
 *               restaurantName:
 *                 type: string
 *                 nullable: true
 *               invoiceFooter:
 *                 type: string
 *                 nullable: true
 *     responses:
 *       200:
 *         description: Tax settings updated
 */
router.patch(
  '/tax',
  authenticate,
  authorize([ROLES.ADMIN]),
  validate(updateTaxSettingsSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await SettingsService.updateTaxSettings(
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

export default router;
