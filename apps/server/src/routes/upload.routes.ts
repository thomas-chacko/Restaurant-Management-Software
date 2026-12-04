import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { authenticate, authorize } from '../middleware';
import { UploadService } from '../services/upload.service';
import { BadRequestError } from '../utils/errors';
import { env } from '../config';

const router = Router();

// Memory storage — buffer streamed directly to Cloudinary
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new BadRequestError('Only JPG, PNG, and WebP images are allowed') as unknown as null, false);
    }
  },
});

/**
 * @swagger
 * tags:
 *   name: Upload
 *   description: File upload endpoints
 */

/**
 * @swagger
 * /api/upload/image:
 *   post:
 *     summary: Upload an image to Cloudinary (admin/manager)
 *     tags: [Upload]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [image]
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: JPG, PNG, or WebP image — max 5MB
 *     responses:
 *       200:
 *         description: Image uploaded successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     url:
 *                       type: string
 *                       example: https://res.cloudinary.com/your-cloud/image/upload/v123/restaurant/menu/abc.jpg
 *       400:
 *         description: No file provided, invalid file type, or Cloudinary not configured
 *       403:
 *         description: Forbidden
 */
router.post(
  '/image',
  authenticate,
  authorize(['admin', 'manager']),
  upload.single('image'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new BadRequestError('No image file provided');
      }

      if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
        throw new BadRequestError(
          'Image upload is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
        );
      }

      const secureUrl = await UploadService.uploadImage(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname,
      );

      res.status(200).json({ success: true, data: { url: secureUrl } });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
