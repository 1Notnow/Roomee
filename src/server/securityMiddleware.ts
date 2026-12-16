import type { Request, Response, NextFunction } from 'express';

export function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function getClientIp(req: Request): string {
  const raw = req.headers['x-forwarded-for'];
  const first = Array.isArray(raw) ? raw[0] : raw;
  const candidate = String(first || req.ip || req.socket?.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
  return candidate || 'unknown';
}

function isLocalhostHost(host: string): boolean {
  const lower = host.toLowerCase();
  return (
    lower.startsWith('localhost') ||
    lower.startsWith('127.0.0.1') ||
    lower.startsWith('[::1]')
  );
}

/**
 * Forces HTTPS in production when terminated behind an HTTP proxy,
 * while preserving local development over localhost / 127.0.0.1.
 */
export function httpsEnforcementMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!isProductionRuntime()) {
    return next();
  }
  const host = String(req.get('x-forwarded-host') || req.get('host') || '');
  if (!host || isLocalhostHost(host)) {
    return next();
  }
  const forwardedProto = String(req.get('x-forwarded-proto') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (forwardedProto === 'http') {
    return res.redirect(301, `https://${host}${req.originalUrl}`);
  }
  return next();
}

/**
 * Sets defensive browser security headers without setting X-Frame-Options
 * (preserving AI Studio preview iframe compatibility).
 */
export function securityHeadersMiddleware(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=*, camera=(), microphone=(), payment=*');
  res.setHeader('X-DNS-Prefetch-Control', 'off');

  const proto = String(req.get('x-forwarded-proto') || req.protocol || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (isProductionRuntime() || req.secure || proto === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return next();
}

function getAllowedOrigins(req: Request): Set<string> {
  const origins = new Set<string>();

  const envOrigins = String(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const origin of envOrigins) {
    origins.add(origin.replace(/\/+$/, ''));
  }

  const appUrl = String(process.env.APP_URL || '').trim();
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      origins.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid APP_URL placeholder
    }
  }

  const host = String(req.get('x-forwarded-host') || req.get('host') || '').trim();
  if (host && /^[a-z0-9.:[\]-]+$/i.test(host)) {
    origins.add(`http://${host}`);
    origins.add(`https://${host}`);
  }

  return origins;
}

const WEBHOOK_EXEMPT_PREFIXES = [
  '/api/mpesa/callback',
  '/api/payment/callback',
  '/api/paystack/webhook',
  '/api/dpopay/callback',
  '/api/payments/webhook/',
  '/api/webhooks/resend',
];

function isWebhookExemptPath(path: string): boolean {
  return WEBHOOK_EXEMPT_PREFIXES.some((prefix) =>
    prefix.endsWith('/') ? path.startsWith(prefix) : path === prefix
  );
}

/**
 * Explicit CORS allowlist (never wildcard) + CSRF defense for state-changing /api/* routes.
 * Blocks cross-origin POST/PUT/PATCH/DELETE requests and form-based CSRF attacks while
 * exempting signed third-party payment gateway webhooks.
 */
export function corsAndCsrfProtection(req: Request, res: Response, next: NextFunction) {
  const path = req.originalUrl.split('?')[0] || req.path || '';
  if (!path.startsWith('/api')) {
    return next();
  }

  const allowedOrigins = getAllowedOrigins(req);
  const requestOrigin = req.get('origin')?.trim();

  if (requestOrigin) {
    if (allowedOrigins.has(requestOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', requestOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With, X-Roomee-Role'
      );
    } else if (!isWebhookExemptPath(path)) {
      return res.status(403).json({
        success: false,
        code: 'CSRF_ORIGIN_DENIED',
        error: 'Blocked by CORS/CSRF origin policy.',
      });
    }
  }

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const method = req.method.toUpperCase();
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    return next();
  }

  if (isWebhookExemptPath(path)) {
    return next();
  }

  // Verify Referer origin if Origin header was omitted by older browsers
  const referer = req.get('referer')?.trim();
  if (!requestOrigin && referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!allowedOrigins.has(refOrigin)) {
        return res.status(403).json({
          success: false,
          code: 'CSRF_REFERER_DENIED',
          error: 'Cross-site request blocked: invalid Referer origin.',
        });
      }
    } catch {
      return res.status(403).json({
        success: false,
        code: 'CSRF_REFERER_INVALID',
        error: 'Malformed Referer header on state-changing request.',
      });
    }
  }

  // Require custom AJAX header or Bearer Authorization so cross-site HTML <form> submissions fail closed
  const requestedWith = String(req.get('x-requested-with') || '').trim();
  const hasBearer = String(req.get('authorization') || '').startsWith('Bearer ');
  if (!requestedWith && !hasBearer) {
    return res.status(403).json({
      success: false,
      code: 'CSRF_HEADER_REQUIRED',
      error: 'CSRF verification failed: missing X-Requested-With header or Bearer session.',
    });
  }

  return next();
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  message?: string;
  keyGenerator?: (req: Request) => string;
}

export function createRateLimiter(options: RateLimiterOptions) {
  const hits = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const ip = getClientIp(req);
    const extraKey = options.keyGenerator ? options.keyGenerator(req) : req.path;
    const bucketKey = `${ip}:${extraKey}`;

    const existing = (hits.get(bucketKey) || []).filter((ts) => ts > cutoff);
    if (existing.length >= options.maxRequests) {
      const oldest = existing[0] || now;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', '0');
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        retryAfterSeconds,
        error:
          options.message ||
          `Too many requests. Please wait ${retryAfterSeconds} second(s) and try again.`,
      });
    }

    existing.push(now);
    hits.set(bucketKey, existing);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - existing.length)));
    return next();
  };
}

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
]);

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB per file

export function sanitizeSafeFilename(rawName: unknown): string {
  const base = String(rawName || 'attachment')
    .replace(/\\/g, '/')
    .split('/')
    .pop() || 'attachment';
  const cleaned = base
    .replace(/\0/g, '')
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 120);
  return cleaned || 'attachment';
}

function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

function estimateBase64Bytes(base64Payload: string): number {
  const clean = base64Payload.replace(/\s+/g, '');
  const padding = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((clean.length * 3) / 4) - padding);
}

export function validateUploadedAttachments(
  items: unknown,
  options: { maxCount?: number; maxBytesPerFile?: number; fieldName?: string } = {}
): { valid: boolean; error?: string; sanitizedItems?: any[] } {
  if (items === undefined || items === null) {
    return { valid: true, sanitizedItems: [] };
  }
  if (!Array.isArray(items)) {
    return {
      valid: false,
      error: `${options.fieldName || 'attachments'} must be a valid list of files.`,
    };
  }

  const maxCount = options.maxCount ?? 10;
  const maxBytes = options.maxBytesPerFile ?? MAX_UPLOAD_BYTES;
  if (items.length > maxCount) {
    return {
      valid: false,
      error: `Too many files uploaded in ${options.fieldName || 'attachments'} (maximum ${maxCount} files allowed).`,
    };
  }

  const sanitizedItems: any[] = [];

  for (let i = 0; i < items.length; i++) {
    const entry = items[i];
    if (typeof entry === 'string') {
      const check = validateMediaString(entry, maxBytes);
      if (!check.valid) {
        return { valid: false, error: check.error };
      }
      sanitizedItems.push(entry);
      continue;
    }

    if (!entry || typeof entry !== 'object') {
      return { valid: false, error: 'Unsupported file upload metadata entry.' };
    }

    const obj: Record<string, any> = { ...(entry as Record<string, any>) };
    if (obj.fileName || obj.filename || obj.name) {
      const rawName = obj.fileName || obj.filename || obj.name;
      const safeName = sanitizeSafeFilename(rawName);
      const ext = getFileExtension(safeName);
      if (ext && !ALLOWED_UPLOAD_EXTENSIONS.has(ext)) {
        return {
          valid: false,
          error: `Blocked file type '${ext}'. Only PNG, JPG, WEBP, GIF, and PDF files are permitted.`,
        };
      }
      if ('fileName' in obj) obj.fileName = safeName;
      if ('filename' in obj) obj.filename = safeName;
      if ('name' in obj) obj.name = safeName;
    }

    if (obj.mimeType || obj.type) {
      const mime = String(obj.mimeType || obj.type).toLowerCase().split(';')[0].trim();
      if (mime && !ALLOWED_UPLOAD_MIME_TYPES.has(mime)) {
        return {
          valid: false,
          error: `Unsupported MIME type '${mime}'. Only PNG, JPG, WEBP, GIF, and PDF uploads are allowed.`,
        };
      }
    }

    if (typeof obj.sizeBytes === 'number' && obj.sizeBytes > maxBytes) {
      return {
        valid: false,
        error: `Uploaded file exceeds the ${Math.round(maxBytes / (1024 * 1024))}MB size limit.`,
      };
    }

    const mediaCandidate = obj.dataUrl || obj.url || obj.src || obj.previewUrl;
    if (mediaCandidate !== undefined) {
      if (typeof mediaCandidate !== 'string') {
        return { valid: false, error: 'Invalid attachment URL payload.' };
      }
      const check = validateMediaString(mediaCandidate, maxBytes);
      if (!check.valid) {
        return { valid: false, error: check.error };
      }
    }

    sanitizedItems.push(obj);
  }

  return { valid: true, sanitizedItems };
}

function validateMediaString(value: string, maxBytes: number): { valid: boolean; error?: string } {
  const trimmed = value.trim();
  if (!trimmed) return { valid: true };

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/html') ||
    lower.startsWith('data:application/javascript') ||
    lower.startsWith('data:image/svg+xml')
  ) {
    return {
      valid: false,
      error: 'Unsafe script, HTML, or SVG file payloads are strictly prohibited.',
    };
  }

  if (lower.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx === -1) {
      return { valid: false, error: 'Malformed data URL attachment.' };
    }
    const header = lower.slice(5, commaIdx);
    const mime = header.split(';')[0].trim();
    if (!ALLOWED_UPLOAD_MIME_TYPES.has(mime)) {
      return {
        valid: false,
        error: `Disallowed upload MIME type '${mime || 'unknown'}'. Allowed types: PNG, JPG, WEBP, GIF, PDF.`,
      };
    }
    const payload = trimmed.slice(commaIdx + 1);
    const byteLength = header.includes(';base64')
      ? estimateBase64Bytes(payload)
      : Buffer.byteLength(payload, 'utf8');
    if (byteLength > maxBytes) {
      return {
        valid: false,
        error: `File exceeds the maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))}MB.`,
      };
    }
    return { valid: true };
  }

  if (lower.startsWith('/assets/') || lower.startsWith('https://') || lower.startsWith('http://')) {
    return { valid: true };
  }

  return {
    valid: false,
    error: 'Attachment reference must be an approved image/PDF data payload or HTTPS/asset URL.',
  };
}
