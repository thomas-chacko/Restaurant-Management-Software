import { Request } from 'express';

/**
 * Extract the real client IP address from a request.
 * Handles various proxy configurations (Cloudflare, Nginx, AWS, etc.)
 * 
 * Priority order:
 * 1. CF-Connecting-IP (Cloudflare)
 * 2. X-Real-IP (Nginx)
 * 3. X-Forwarded-For (Standard proxy header - returns first IP)
 * 4. req.ip (Express default, works with trust proxy)
 * 5. req.socket.remoteAddress (Direct connection fallback)
 * 
 * @param req - Express request object
 * @returns Client IP address or null if unavailable
 */
export function getClientIp(req: Request): string | null {
  // Cloudflare sets this header with the actual client IP
  const cfIp = req.headers['cf-connecting-ip'];
  if (cfIp && typeof cfIp === 'string') {
    return cfIp;
  }

  // Nginx proxy_pass sets this
  const realIp = req.headers['x-real-ip'];
  if (realIp && typeof realIp === 'string') {
    return realIp;
  }

  // X-Forwarded-For can contain multiple IPs: "client, proxy1, proxy2"
  // The first one is the original client
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const forwardedIp = typeof forwarded === 'string' 
      ? forwarded.split(',')[0].trim()
      : forwarded[0];
    if (forwardedIp) {
      return forwardedIp;
    }
  }

  // Express req.ip (works when trust proxy is enabled)
  if (req.ip) {
    return req.ip;
  }

  // Direct connection fallback
  return req.socket?.remoteAddress ?? null;
}
