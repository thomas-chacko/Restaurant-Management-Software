import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

// Helmet: sets secure HTTP headers on every response
export const helmetMiddleware = helmet();

// Global rate limiter: applies to all routes
// Allows 100 requests per 15 minutes per IP
export const globalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests, please try again later.',
  },
});

// Strict rate limiter: for auth routes only (login, register)
// Allows only 5 attempts per 15 minutes per IP
export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many attempts, please try again after 15 minutes.',
  },
});
