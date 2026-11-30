import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { ValidationError } from '../utils/errors';

export function validate(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const result = schema.safeParse(req.body);
      
      if (!result.success) {
        throw new ValidationError('Validation failed', result.error.errors);
      }
      
      req.body = result.data;
      next();
    } catch (error) {
      next(error);
    }
  };
}
