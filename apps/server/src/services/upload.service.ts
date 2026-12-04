import { cloudinary } from '../config/cloudinary.config';
import { BadRequestError } from '../utils/errors';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export const UPLOAD_FOLDERS = {
  MENU: 'restaurant/menu',
  PROFILES: 'restaurant/profiles',
} as const;

export const UploadService = {
  async uploadImage(
    fileBuffer: Buffer,
    mimeType: string,
    _originalName: string,
    folder: string = UPLOAD_FOLDERS.MENU,
  ): Promise<string> {
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new BadRequestError('Only JPG, PNG, and WebP images are allowed');
    }
    if (fileBuffer.length > MAX_SIZE_BYTES) {
      throw new BadRequestError('Image must be under 5MB');
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          use_filename: false,
          unique_filename: true,
        },
        (error, result) => {
          if (error || !result) {
            reject(new BadRequestError('Image upload failed'));
            return;
          }
          resolve(result.secure_url);
        },
      );
      uploadStream.end(fileBuffer);
    });
  },
};
