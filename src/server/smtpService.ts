import { createHash } from 'crypto';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  emailTemplateService,
  type EmailTemplateKey,
  type SmtpCategory,
} from './emailTemplateService.ts';
import { resendService } from './resendService.ts';

export interface SmtpRuntimeConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface SmtpDeliveryRecord {
  id: string;
  timestamp: string;
  maskedRecipient: string;
  subject: string;
  category: SmtpCategory;
  transport: 'SMTP' | 'RESEND';
  status: 'SENT' | 'FAILED';
  webhookStatus?: string;
  messageId?: string;
  error?: string;
}

export interface SmtpPublicStatus {
  configured: boolean;
  transportType: 'SMTP' | 'RESEND' | 'NONE';
  source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  host: string;
  port: number;
  secure: boolean;
  userMasked: string;
  from: string;
  hasPassword: boolean;
  verifiedAt: string | null;
  lastVerifyOk: boolean | null;
  lastVerifyError: string | null;
  recentDeliveries: SmtpDeliveryRecord[];
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOST_REGEX = /^[a-zA-Z0-9.-]{1,253}$/;

function sanitizeHeaderValue(value: string): string {
  return String(value || '').replace(/[\r\n\0]+/g, ' ').trim();
}

export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function maskEmailAddress(email: string): string {
  const clean = sanitizeHeaderValue(email).toLowerCase();
  const [local = '', domain = ''] = clean.split('@');
  if (!domain) return clean.length <= 2 ? '***' : `${clean.slice(0, 2)}***`;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function maskIdentity(val: string): string {
  const clean = String(val || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) return maskEmailAddress(clean);
  if (clean.length <= 3) return '***';
  return `${clean.slice(0, 2)}***${clean.slice(-1)}`;
}

class SmtpService {
  private runtimeOverride: Partial<SmtpRuntimeConfig> | null = null;
  private cachedTransporter: Transporter | null = null;
  private cachedSignature = '';
  private verifiedAt: string | null = null;
  private lastVerifyOk: boolean | null = null;
  private lastVerifyError: string | null = null;
  private deliveries: SmtpDeliveryRecord[] = [];

  private readEnvConfig(): SmtpRuntimeConfig {
    const rawPort = parseInt(process.env.SMTP_PORT || '587', 10);
    const port = Number.isFinite(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 587;
    const rawSecure = String(process.env.SMTP_SECURE || '').trim().toLowerCase();
    const secure = rawSecure === 'true' || rawSecure === '1' || port === 465;

    return {
      host: sanitizeHeaderValue(process.env.SMTP_HOST || ''),
      port,
      secure,
      user: sanitizeHeaderValue(process.env.SMTP_USER || ''),
      pass: String(process.env.SMTP_PASS || '').trim(),
      from: sanitizeHeaderValue(
        process.env.SMTP_FROM || process.env.EMAIL_FROM || 'Roomee <no-reply@mail.roomee.co.ke>'
      ),
    };
  }

  private getEffectiveConfig(): {
    config: SmtpRuntimeConfig;
    source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  } {
    const envCfg = this.readEnvConfig();
    if (this.runtimeOverride && this.runtimeOverride.host) {
      return {
        config: {
          host: this.runtimeOverride.host,
          port: this.runtimeOverride.port ?? envCfg.port,
          secure: this.runtimeOverride.secure ?? envCfg.secure,
          user: this.runtimeOverride.user ?? envCfg.user,
          pass: this.runtimeOverride.pass ?? envCfg.pass,
          from: this.runtimeOverride.from || envCfg.from,
        },
        source: 'ADMIN_RUNTIME',
      };
    }

    if (envCfg.host) {
      return { config: envCfg, source: 'ENVIRONMENT' };
    }

    return { config: envCfg, source: 'UNCONFIGURED' };
  }

  private getOrCreateTransporter(cfg: SmtpRuntimeConfig): Transporter {
    const signature = `${cfg.host}|${cfg.port}|${cfg.secure}|${cfg.user}|${cfg.pass.length}`;
    if (this.cachedTransporter && this.cachedSignature === signature) {
      return this.cachedTransporter;
    }

    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth:
        cfg.user && cfg.pass
          ? {
              user: cfg.user,
              pass: cfg.pass,
            }
          : undefined,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });

    this.cachedTransporter = transporter;
    this.cachedSignature = signature;
    return transporter;
  }

  private recordDelivery(entry: SmtpDeliveryRecord) {
    this.deliveries.unshift(entry);
    if (this.deliveries.length > 100) {
      this.deliveries = this.deliveries.slice(0, 100);
    }
  }

  getTransportType(): 'SMTP' | 'RESEND' | 'NONE' {
    const { config, source } = this.getEffectiveConfig();
    const preferred = resendService.getPreferredProvider();
    if (preferred === 'RESEND' && resendService.isConfigured()) {
      return 'RESEND';
    }
    if (preferred === 'SMTP' && config.host) {
      return 'SMTP';
    }
    if (source === 'ADMIN_RUNTIME' && config.host) return 'SMTP';
    if (config.host) return 'SMTP';
    if (resendService.isConfigured()) return 'RESEND';
    return 'NONE';
  }

  isConfigured(): boolean {
    return this.getTransportType() !== 'NONE';
  }

  getSanitizedStatus(): SmtpPublicStatus {
    const { config, source } = this.getEffectiveConfig();
    const transportType = this.getTransportType();
    const effectiveFrom =
      transportType === 'RESEND' ? resendService.getDefaultFrom() : config.from;
    return {
      configured: transportType !== 'NONE',
      transportType,
      source:
        transportType === 'RESEND' && source === 'UNCONFIGURED'
          ? 'ENVIRONMENT'
          : source,
      host: transportType === 'RESEND' ? 'api.resend.com' : config.host,
      port: transportType === 'RESEND' ? 443 : config.port,
      secure: transportType === 'RESEND' ? true : config.secure,
      userMasked:
        transportType === 'RESEND'
          ? 'RESEND_API_KEY'
          : maskIdentity(config.user),
      from: effectiveFrom,
      hasPassword: transportType === 'RESEND' ? resendService.isConfigured() : Boolean(config.pass),
      verifiedAt: this.verifiedAt,
      lastVerifyOk: this.lastVerifyOk,
      lastVerifyError: this.lastVerifyError,
      recentDeliveries: [...this.deliveries],
    };
  }

  applyWebhookEvent(params: { emailId?: string; type: string }) {
    if (!params.emailId) return;
    const target = this.deliveries.find((d) => d.messageId === params.emailId);
    if (!target) return;
    const normalized = String(params.type || '')
      .replace(/^email\./i, '')
      .toUpperCase();
    target.webhookStatus = normalized;
    if (normalized === 'BOUNCED' || normalized === 'COMPLAINED' || normalized === 'FAILED') {
      target.status = 'FAILED';
      target.error = `Resend webhook: ${params.type}`;
    }
  }

  updateRuntimeConfig(input: {
    host: string;
    port: number;
    secure?: boolean;
    user?: string;
    pass?: string;
    from?: string;
  }): SmtpPublicStatus {
    const host = sanitizeHeaderValue(input.host || '');
    if (!host || !HOST_REGEX.test(host)) {
      const err: any = new Error('Please enter a valid SMTP hostname (e.g. smtp.gmail.com).');
      err.statusCode = 400;
      throw err;
    }

    const port = Number(input.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      const err: any = new Error('SMTP port must be an integer between 1 and 65535.');
      err.statusCode = 400;
      throw err;
    }

    const existing = this.getEffectiveConfig().config;
    const from = sanitizeHeaderValue(input.from || existing.from || 'Roomee Notifications <no-reply@roomee.co.ke>');
    const fromEmailMatch = from.match(/<([^>]+)>/);
    const extractedFromEmail = (fromEmailMatch ? fromEmailMatch[1] : from).trim();
    if (!EMAIL_REGEX.test(extractedFromEmail)) {
      const err: any = new Error('From address must be a valid email (e.g. Roomee <no-reply@roomee.co.ke>).');
      err.statusCode = 400;
      throw err;
    }

    const user = input.user !== undefined ? sanitizeHeaderValue(input.user) : existing.user;
    // Keep existing password if blank/undefined on edit unless explicitly cleared
    const pass =
      input.pass !== undefined && input.pass.trim().length > 0
        ? input.pass.trim()
        : existing.pass;

    this.runtimeOverride = {
      host,
      port,
      secure: typeof input.secure === 'boolean' ? input.secure : port === 465,
      user,
      pass,
      from,
    };

    // Force fresh transporter & clear previous verify state
    this.cachedTransporter = null;
    this.cachedSignature = '';
    this.verifiedAt = null;
    this.lastVerifyOk = null;
    this.lastVerifyError = null;

    return this.getSanitizedStatus();
  }

  clearRuntimeConfig(): SmtpPublicStatus {
    this.runtimeOverride = null;
    this.cachedTransporter = null;
    this.cachedSignature = '';
    this.verifiedAt = null;
    this.lastVerifyOk = null;
    this.lastVerifyError = null;
    return this.getSanitizedStatus();
  }

  async verifyConnection(): Promise<{
    verified: boolean;
    verifiedAt: string;
    transportType: 'SMTP' | 'RESEND' | 'NONE';
    error?: string;
  }> {
    const { config } = this.getEffectiveConfig();
    const transportType = this.getTransportType();
    const nowIso = new Date().toISOString();

    if (transportType === 'RESEND') {
      const resendCheck = await resendService.verifyConfiguration();
      this.verifiedAt = nowIso;
      this.lastVerifyOk = resendCheck.verified && !resendCheck.error;
      this.lastVerifyError = resendCheck.error || null;
      return {
        verified: resendCheck.verified,
        verifiedAt: nowIso,
        transportType: 'RESEND',
        ...(resendCheck.error ? { error: resendCheck.error } : {}),
      };
    }

    if (!config.host) {
      this.verifiedAt = nowIso;
      this.lastVerifyOk = false;
      this.lastVerifyError = 'SMTP host or RESEND_API_KEY is not configured.';
      return {
        verified: false,
        verifiedAt: nowIso,
        transportType: 'NONE',
        error: 'SMTP host or RESEND_API_KEY is not configured.',
      };
    }

    try {
      const transporter = this.getOrCreateTransporter(config);
      await transporter.verify();
      this.verifiedAt = nowIso;
      this.lastVerifyOk = true;
      this.lastVerifyError = null;
      return {
        verified: true,
        verifiedAt: nowIso,
        transportType: 'SMTP',
      };
    } catch (err: any) {
      const msg = sanitizeHeaderValue(err?.message || 'SMTP handshake failed.');
      this.verifiedAt = nowIso;
      this.lastVerifyOk = false;
      this.lastVerifyError = msg;
      return {
        verified: false,
        verifiedAt: nowIso,
        transportType: 'SMTP',
        error: msg,
      };
    }
  }

  async sendMail(params: {
    to: string;
    subject: string;
    html: string;
    text: string;
    category: SmtpDeliveryRecord['category'];
    replyTo?: string;
    idempotencyKey?: string;
    tags?: Array<{ name: string; value: string }>;
  }): Promise<{
    sent: boolean;
    transport: 'SMTP' | 'RESEND' | 'NONE';
    messageId?: string;
    error?: string;
  }> {
    const cleanTo = sanitizeHeaderValue(params.to).toLowerCase();
    const cleanSubject = sanitizeHeaderValue(params.subject);

    if (!EMAIL_REGEX.test(cleanTo)) {
      const err: any = new Error('Valid recipient email address is required.');
      err.statusCode = 400;
      throw err;
    }

    const { config } = this.getEffectiveConfig();
    const activeTransport = this.getTransportType();
    const deliveryId = `mail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    // 1. Official Resend SDK Transport (when selected or configured without SMTP host)
    if (activeTransport === 'RESEND') {
      const resendRes = await resendService.sendEmail({
        to: cleanTo,
        subject: cleanSubject,
        html: params.html,
        text: params.text,
        category: params.category,
        replyTo: params.replyTo,
        idempotencyKey: params.idempotencyKey,
        tags: params.tags,
      });

      this.recordDelivery({
        id: deliveryId,
        timestamp: new Date().toISOString(),
        maskedRecipient: maskEmailAddress(cleanTo),
        subject: cleanSubject,
        category: params.category,
        transport: 'RESEND',
        status: resendRes.sent ? 'SENT' : 'FAILED',
        messageId: resendRes.messageId,
        error: resendRes.error,
      });

      return {
        sent: resendRes.sent,
        transport: 'RESEND',
        messageId: resendRes.messageId,
        error: resendRes.error,
      };
    }

    // 2. Nodemailer SMTP Transport
    if (config.host) {
      try {
        const transporter = this.getOrCreateTransporter(config);
        const info = await transporter.sendMail({
          from: config.from,
          to: cleanTo,
          subject: cleanSubject,
          html: params.html,
          text: params.text,
          ...(params.replyTo ? { replyTo: sanitizeHeaderValue(params.replyTo) } : {}),
          ...(params.idempotencyKey
            ? { headers: { 'Resend-Idempotency-Key': sanitizeHeaderValue(params.idempotencyKey) } }
            : {}),
        });

        this.recordDelivery({
          id: deliveryId,
          timestamp: new Date().toISOString(),
          maskedRecipient: maskEmailAddress(cleanTo),
          subject: cleanSubject,
          category: params.category,
          transport: 'SMTP',
          status: 'SENT',
          messageId: info.messageId,
        });

        return {
          sent: true,
          transport: 'SMTP',
          messageId: info.messageId,
        };
      } catch (err: any) {
        const errorMsg = sanitizeHeaderValue(err?.message || 'SMTP send failed');
        this.recordDelivery({
          id: deliveryId,
          timestamp: new Date().toISOString(),
          maskedRecipient: maskEmailAddress(cleanTo),
          subject: cleanSubject,
          category: params.category,
          transport: 'SMTP',
          status: 'FAILED',
          error: errorMsg,
        });
        return {
          sent: false,
          transport: 'SMTP',
          error: errorMsg,
        };
      }
    }

    return {
      sent: false,
      transport: 'NONE',
      error: 'No SMTP host or Resend API key configured.',
    };
  }

  async sendTemplatedEmail(params: {
    to: string;
    templateKey: EmailTemplateKey;
    variables: Record<string, unknown>;
    useSampleFallback?: boolean;
    categoryOverride?: SmtpCategory;
    replyTo?: string;
    idempotencyKey?: string;
    tags?: Array<{ name: string; value: string }>;
  }) {
    const rendered = emailTemplateService.renderTemplate(
      params.templateKey,
      params.variables,
      { useSampleFallback: params.useSampleFallback ?? false }
    );
    return this.sendMail({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      category: params.categoryOverride ?? rendered.smtpCategory,
      replyTo: params.replyTo,
      idempotencyKey: params.idempotencyKey,
      tags: params.tags,
    });
  }

  async sendPasswordResetEmail(params: {
    to: string;
    fullName: string;
    role: string;
    resetUrl: string;
  }) {
    const resetHash = createHash('sha256')
      .update(`${params.to.toLowerCase()}|${params.resetUrl}`)
      .digest('hex')
      .slice(0, 24);
    return this.sendTemplatedEmail({
      to: params.to,
      templateKey: 'PASSWORD_RESET',
      variables: {
        fullName: params.fullName,
        role: params.role,
        resetUrl: params.resetUrl,
      },
      categoryOverride: 'PASSWORD_RESET',
      idempotencyKey: `password-reset/${resetHash}`,
      tags: [{ name: 'role', value: params.role }],
    });
  }

  async sendVerificationEmail(params: {
    to: string;
    fullName: string;
    role: string;
    verifyUrl: string;
    rawToken: string;
    expiresInSeconds?: number;
    expiresInHours?: number;
  }) {
    const ttlSeconds =
      typeof params.expiresInSeconds === 'number'
        ? params.expiresInSeconds
        : (params.expiresInHours ?? 24) * 3600;
    const ttlLabel =
      ttlSeconds >= 3600
        ? `${Math.round(ttlSeconds / 3600)} hour${Math.round(ttlSeconds / 3600) === 1 ? '' : 's'}`
        : ttlSeconds >= 60
        ? `${Math.round(ttlSeconds / 60)} minute${Math.round(ttlSeconds / 60) === 1 ? '' : 's'}`
        : `${ttlSeconds} second${ttlSeconds === 1 ? '' : 's'}`;
    const tokenHash = createHash('sha256').update(params.rawToken).digest('hex').slice(0, 24);

    return this.sendTemplatedEmail({
      to: params.to,
      templateKey: 'EMAIL_VERIFICATION',
      variables: {
        fullName: params.fullName,
        role: params.role,
        verifyUrl: params.verifyUrl,
        rawToken: params.rawToken,
        ttlLabel,
      },
      categoryOverride: 'EMAIL_VERIFICATION',
      idempotencyKey: `email-verification/${tokenHash}`,
      tags: [{ name: 'role', value: params.role }],
    });
  }

  async sendTestEmail(params: { to: string; requestedBy: string }) {
    const cleanTo = sanitizeHeaderValue(params.to).toLowerCase();
    if (!EMAIL_REGEX.test(cleanTo)) {
      const err: any = new Error('Please enter a valid recipient email address.');
      err.statusCode = 400;
      throw err;
    }

    const safeActor = escapeHtml(params.requestedBy);
    const timestamp = new Date().toISOString();

    return this.sendMail({
      to: cleanTo,
      subject: 'Roomee SMTP Transport Verification Test',
      html: `
        <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin:0 0 12px;color:#0f766e;">Roomee Outbound SMTP Verified</h2>
          <p style="margin:0 0 12px;">This test email confirms your Roomee platform SMTP server is configured and delivering messages cleanly.</p>
          <p style="margin:0 0 8px;font-size:13px;color:#475569;"><strong>Initiated by:</strong> ${safeActor}</p>
          <p style="margin:0;font-size:13px;color:#475569;"><strong>Timestamp (UTC):</strong> ${escapeHtml(timestamp)}</p>
        </div>
      `,
      text: `Roomee Outbound SMTP Verified.\nInitiated by: ${params.requestedBy}\nTimestamp (UTC): ${timestamp}`,
      category: 'TEST_EMAIL',
    });
  }

  async sendResendTestEmail(params: { to: string; requestedBy: string }) {
    const cleanTo = sanitizeHeaderValue(params.to).toLowerCase();
    if (!EMAIL_REGEX.test(cleanTo)) {
      const err: any = new Error('Please enter a valid recipient email address.');
      err.statusCode = 400;
      throw err;
    }

    const safeActor = escapeHtml(params.requestedBy);
    const timestamp = new Date().toISOString();
    const deliveryId = `mail_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const subject = 'Roomee Resend SDK Delivery Verification Test';

    const res = await resendService.sendEmail({
      to: cleanTo,
      subject,
      html: `
        <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="margin:0 0 12px;color:#0f766e;">Roomee Resend API Connected</h2>
          <p style="margin:0 0 12px;">This verification email confirms your Resend SDK transport and sender identity are configured cleanly.</p>
          <p style="margin:0 0 8px;font-size:13px;color:#475569;"><strong>Sender:</strong> ${escapeHtml(resendService.getDefaultFrom())}</p>
          <p style="margin:0 0 8px;font-size:13px;color:#475569;"><strong>Initiated by:</strong> ${safeActor}</p>
          <p style="margin:0;font-size:13px;color:#475569;"><strong>Timestamp (UTC):</strong> ${escapeHtml(timestamp)}</p>
        </div>
      `,
      text: `Roomee Resend API Connected.\nSender: ${resendService.getDefaultFrom()}\nInitiated by: ${params.requestedBy}\nTimestamp (UTC): ${timestamp}`,
      category: 'TEST_EMAIL',
    });

    this.recordDelivery({
      id: deliveryId,
      timestamp,
      maskedRecipient: maskEmailAddress(cleanTo),
      subject,
      category: 'TEST_EMAIL',
      transport: 'RESEND',
      status: res.sent ? 'SENT' : 'FAILED',
      messageId: res.messageId,
      error: res.error,
    });

    return {
      sent: res.sent,
      transport: 'RESEND' as const,
      messageId: res.messageId,
      error: res.error,
    };
  }
}

export const smtpService = new SmtpService();
