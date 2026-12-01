import crypto from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';

const isProduction = process.env.NODE_ENV === 'production';

export const CSRF_COOKIE = 'csrf_token';
export const CSRF_HEADER = 'x-csrf-token';

/**
 * Security headers. The CSP allows only the CDNs the pages use. 'unsafe-inline' is needed because
 * every page has inline scripts and the Tailwind Play CDN injects styles; it can go once Tailwind
 * is built locally and the page scripts move to files.
 */
export function securityHeaders(): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdn.tailwindcss.com'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        // Would break plain-http localhost; only upgrade in production.
        upgradeInsecureRequests: isProduction ? [] : null,
      },
    },
  });
}

/**
 * Per-IP rate limiter answering 429 JSON.
 * TODO: uses the in-memory store, which is per instance and resets on restart. Before deploying to
 * Vercel, pass a Redis-backed `store` (rate-limit-redis) so limits are shared and persistent.
 * `trust proxy` is intentionally off so X-Forwarded-For can't be spoofed; set it when deploying behind a proxy.
 */
export function createLimiter(options: { windowMs: number; limit: number; message?: string }): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: options.message ?? 'Too many requests. Please try again later.' });
    },
  });
}

const CSRF_TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/;

/** Cookie the browser script copies into the X-CSRF-Token header (double-submit). Not httpOnly on purpose. */
function csrfCookieOptions() {
  return { httpOnly: false, secure: isProduction, sameSite: 'lax' as const, path: '/' };
}

/** Gives every client a CSRF token cookie, including on the static pages, so the sign-in page has one. */
export function issueCsrfCookie(req: Request, res: Response, next: NextFunction) {
  // Replace anything that isn't the 43-char base64url token this server issues (e.g. a planted value).
  if (!CSRF_TOKEN_FORMAT.test(req.cookies?.[CSRF_COOKIE] ?? '')) {
    const token = crypto.randomBytes(32).toString('base64url');
    res.cookie(CSRF_COOKIE, token, csrfCookieOptions());
    // Make it visible to the check below if this same request is state-changing.
    req.cookies = { ...req.cookies, [CSRF_COOKIE]: token };
  }
  next();
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function sameOrigin(req: Request): boolean {
  // Browsers send Sec-Fetch-Site on every request; reject anything cross-site.
  const site = req.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = req.get('origin');
  if (origin) {
    try {
      return new URL(origin).host === req.get('host');
    } catch {
      return false;
    }
  }
  return true;
}

function tokensMatch(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

/** CSRF protection for state-changing requests: Origin / Sec-Fetch-Site check plus a double-submit token. */
export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (!sameOrigin(req) || !tokensMatch(req.get(CSRF_HEADER), req.cookies?.[CSRF_COOKIE])) {
    res.status(403).json({ error: 'Invalid or missing CSRF token. Reload the page and try again.' });
    return;
  }
  next();
}
