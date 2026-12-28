import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { financeRoutes } from './src/server/financeRoutes.ts';
import { marketplaceRoutes } from './src/server/marketplaceRoutes.ts';
import { cmsRoutes } from './src/server/cmsRoutes.ts';
import { promotionRoutes } from './src/server/promotionRoutes.ts';
import { p2pChatRoutes } from './src/server/p2pChatRoutes.ts';
import { safetyAmenitiesRoutes } from './src/server/safetyAmenitiesRoutes.ts';
import { reviewsRoutes } from './src/server/reviewsRoutes.ts';
import { promotionService } from './src/server/promotionService.ts';
import { realtimeHub } from './src/server/realtimeHub.ts';
import { automatedRentReminderService } from './src/server/automatedRentReminderService.ts';
import {
  corsAndCsrfProtection,
  createRateLimiter,
  httpsEnforcementMiddleware,
  isProductionRuntime,
  securityHeadersMiddleware,
} from './src/server/securityMiddleware.ts';

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(httpsEnforcementMiddleware);
  app.use(securityHeadersMiddleware);
  app.use(corsAndCsrfProtection);

  app.use(
    express.json({
      limit: '10mb',
      verify: (req: express.Request & { rawBody?: string }, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  const loginRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 25,
    message: 'Too many authentication attempts from this connection. Please try again in 15 minutes.',
    keyGenerator: (req) => `login:${String(req.body?.identifier || req.body?.phone || 'ip').toLowerCase()}`,
  });

  const otpSendLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    maxRequests: 10,
    message: 'Too many OTP requests. Please wait a few minutes before requesting another code.',
    keyGenerator: (req) => `otp:${String(req.body?.phone || 'ip')}`,
  });

  const passwordResetLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 15,
    message: 'Too many password reset requests. Please try again later.',
    keyGenerator: (req) => `reset:${String(req.body?.email || req.body?.phone || 'ip').toLowerCase()}`,
  });

  const contactFormLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 12,
    message: 'Too many contact submissions. Please wait before sending another message.',
  });

  app.use('/api/auth/login', loginRateLimiter);
  app.use('/api/auth/claim-credential', loginRateLimiter);
  app.use('/api/auth/register', loginRateLimiter);
  app.use('/api/auth/otp/send', otpSendLimiter);
  app.use('/api/auth/otp/verify', loginRateLimiter);
  app.use('/api/auth/password-reset/request', passwordResetLimiter);
  app.use('/api/auth/password-reset/authorize-otp', passwordResetLimiter);
  app.use('/api/auth/password-reset/confirm', passwordResetLimiter);
  app.use('/api/auth/verify-email/resend', otpSendLimiter);
  app.use('/api/cms/contact', contactFormLimiter);

  // Mount Marketplace, Finance, CMS & Paid Promotions API Routes
  app.use(marketplaceRoutes);
  app.use(financeRoutes);
  app.use(cmsRoutes);
  app.use(promotionRoutes);
  app.use(p2pChatRoutes);
  app.use(safetyAmenitiesRoutes);
  app.use(reviewsRoutes);

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Roomee Real Estate & Financial Services',
      timestamp: new Date().toISOString(),
    });
  });

  // Ensure unmatched /api/* routes return JSON (never Vite SPA HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      error: 'API endpoint not found.',
    });
  });

  // Ensure API errors always serialize as JSON rather than HTML error pages
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = typeof err?.status === 'number' ? err.status : typeof err?.statusCode === 'number' ? err.statusCode : 500;
    const isServerFault = status >= 500;
    const message =
      isServerFault && isProductionRuntime()
        ? 'Unexpected internal server error.'
        : err?.message || 'Unexpected internal server error.';
    res.status(status).json({
      success: false,
      error: message,
    });
  });

  // Serve prebuilt SPA bundle in production when available; otherwise use Vite dev middleware
  const distPath = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distPath, 'index.html');
  if (isProductionRuntime() && fs.existsSync(distIndexPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);
  realtimeHub.initialize(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Roomee Dev Server live at http://localhost:${PORT}`);
    automatedRentReminderService.startScheduler();
    promotionService.startScheduler();
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
