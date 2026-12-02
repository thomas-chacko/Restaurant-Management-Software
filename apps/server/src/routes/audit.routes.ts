import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../middleware';
import { AuditService } from '../services/audit.service';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Audit
 *   description: Audit log endpoints (admin only)
 */

/**
 * @swagger
 * /api/audit-logs:
 *   get:
 *     summary: List audit logs (paginated)
 *     tags: [Audit]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *         description: Filter by action
 *       - in: query
 *         name: resourceType
 *         schema:
 *           type: string
 *         description: Filter by resource type
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *           format: date
 *         description: From date (ISO 8601)
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *           format: date
 *         description: To date (ISO 8601)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by action name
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
 *         description: Paginated audit logs
 *       403:
 *         description: Forbidden
 */
router.get(
  '/',
  authenticate,
  authorize(['admin']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId, action, resourceType, from, to, search, page, limit } = req.query;

      const result = await AuditService.listAuditLogs({
        userId: userId as string | undefined,
        action: action as string | undefined,
        resourceType: resourceType as string | undefined,
        from: from ? new Date(from as string) : undefined,
        to: to ? new Date(to as string) : undefined,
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

export default router;
