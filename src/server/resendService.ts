import { Resend } from 'resend';
import type { WebhookEventPayload } from 'resend';

export type ResendPreferredProvider = 'AUTO' | 'RESEND' | 'SMTP';

export interface ResendRuntimeConfig {
  apiKey: string;
  from: string;
  replyTo: string;
  webhookSecret: string;
  preferredProvider: ResendPreferredProvider;
  enableIdempotency: boolean;
}

export interface ResendDomainSummary {
  id: string;
  name: string;
  status: string;
  region?: string;
}

export interface ResendPublicStatus {
  configured: boolean;
  source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  preferredProvider: ResendPreferredProvider;
  apiKeyMasked: string;
  hasApiKey: boolean;
  senderFrom: string;
  senderDomain: string;
  replyTo: string;
  webhookSecretMasked: string;
  hasWebhookSecret: boolean;
  enableIdempotency: boolean;
  verifiedAt: string | null;
  lastVerifyOk: boolean | null;
  lastVerifyError: string | null;
  keyType: 'FULL_ACCESS' | 'SENDING_ONLY' | 'UNKNOWN' | 'UNCONFIGURED';
  domainStatus: 'verified' | 'pending' | 'unregistered' | 'unknown';
  domains: ResendDomainSummary[];
  recentWebhooks: ResendWebhookEventSummary[];
}

export interface ResendSendOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  category: string;
  from?: string;
  replyTo?: string;
  idempotencyKey?: string;
  tags?: Array<{ name: string; value: string }>;
}

export interface ResendSendResult {
  sent: boolean;
  messageId?: string;
  error?: string;
  statusCode?: number;
}

export interface ResendVerifyResult {
  verified: boolean;
  keyType: 'FULL_ACCESS' | 'SENDING_ONLY' | 'UNKNOWN' | 'UNCONFIGURED';
  senderFrom: string;
  senderDomain: string;
  domainStatus: 'verified' | 'pending' | 'unregistered' | 'unknown';
  domains: ResendDomainSummary[];
  error?: string;
}

export interface ResendWebhookEventSummary {
  id: string;
  type: string;
  emailId?: string;
  receivedAt: string;
}

const DEFAULT_FROM_ADDRESS = 'Roomee <no-reply@mail.roomee.co.ke>';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeHeaderValue(value: string): string {
  return String(value || '').replace(/[\r\n\0]+/g, ' ').trim();
}

function sanitizeTagValue(value: string): string {
  return (
    String(value || '')
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 256) || 'general'
  );
}

function extractEmailDomain(fromHeader: string): string {
  const match = fromHeader.match(/<([^>]+)>/);
  const addr = (match ? match[1] : fromHeader).trim().toLowerCase();
  const parts = addr.split('@');
  return parts[1] || '';
}

function extractEmailAddress(headerOrEmail: string): string {
  const match = headerOrEmail.match(/<([^>]+)>/);
  return (match ? match[1] : headerOrEmail).trim();
}

function maskSecret(val: string): string {
  const clean = String(val || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 5)}••••${clean.slice(-4)}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatusCode(statusCode: number | null | undefined): boolean {
  return (
    statusCode === 429 ||
    (typeof statusCode === 'number' && statusCode >= 500 && statusCode < 600)
  );
}

class ResendService {
  private runtimeOverride: Partial<ResendRuntimeConfig> | null = null;
  private cachedClient: Resend | null = null;
  private cachedApiKey = '';
  private verifiedAt: string | null = null;
  private lastVerifyOk: boolean | null = null;
  private lastVerifyError: string | null = null;
  private lastKeyType: ResendVerifyResult['keyType'] = 'UNCONFIGURED';
  private lastDomainStatus: ResendVerifyResult['domainStatus'] = 'unknown';
  private lastDomains: ResendDomainSummary[] = [];
  private recentWebhookEvents: ResendWebhookEventSummary[] = [];

  private readEnvConfig(): ResendRuntimeConfig {
    const envProvider = String(process.env.EMAIL_PROVIDER || '')
      .trim()
      .toLowerCase();
    const preferredProvider: ResendPreferredProvider =
      envProvider === 'resend'
        ? 'RESEND'
        : envProvider === 'smtp'
        ? 'SMTP'
        : 'AUTO';

    return {
      apiKey: String(process.env.RESEND_API_KEY || '').trim(),
      from: sanitizeHeaderValue(
        process.env.EMAIL_FROM?.trim() ||
          process.env.SMTP_FROM?.trim() ||
          DEFAULT_FROM_ADDRESS
      ),
      replyTo: sanitizeHeaderValue(process.env.RESEND_REPLY_TO || ''),
      webhookSecret: String(process.env.RESEND_WEBHOOK_SECRET || '').trim(),
      preferredProvider,
      enableIdempotency:
        String(process.env.RESEND_IDEMPOTENCY_ENABLED || 'true')
          .trim()
          .toLowerCase() !== 'false',
    };
  }

  private getEffectiveConfig(): {
    config: ResendRuntimeConfig;
    source: 'ENVIRONMENT' | 'ADMIN_RUNTIME' | 'UNCONFIGURED';
  } {
    const envCfg = this.readEnvConfig();
    if (this.runtimeOverride) {
      return {
        config: {
          apiKey:
            this.runtimeOverride.apiKey !== undefined
              ? this.runtimeOverride.apiKey
              : envCfg.apiKey,
          from: this.runtimeOverride.from || envCfg.from,
          replyTo:
            this.runtimeOverride.replyTo !== undefined
              ? this.runtimeOverride.replyTo
              : envCfg.replyTo,
          webhookSecret:
            this.runtimeOverride.webhookSecret !== undefined
              ? this.runtimeOverride.webhookSecret
              : envCfg.webhookSecret,
          preferredProvider:
            this.runtimeOverride.preferredProvider ?? envCfg.preferredProvider,
          enableIdempotency:
            this.runtimeOverride.enableIdempotency ?? envCfg.enableIdempotency,
        },
        source: 'ADMIN_RUNTIME',
      };
    }

    if (envCfg.apiKey || envCfg.webhookSecret) {
      return { config: envCfg, source: 'ENVIRONMENT' };
    }

    return { config: envCfg, source: 'UNCONFIGURED' };
  }

  private getApiKey(): string {
    return this.getEffectiveConfig().config.apiKey;
  }

  private getWebhookSecret(): string {
    return this.getEffectiveConfig().config.webhookSecret;
  }

  private getClient(): Resend | null {
    const apiKey = this.getApiKey();
    if (!apiKey) return null;
    if (this.cachedClient && this.cachedApiKey === apiKey) {
      return this.cachedClient;
    }
    this.cachedClient = new Resend(apiKey);
    this.cachedApiKey = apiKey;
    return this.cachedClient;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  getPreferredProvider(): ResendPreferredProvider {
    return this.getEffectiveConfig().config.preferredProvider;
  }

  isIdempotencyEnabled(): boolean {
    return this.getEffectiveConfig().config.enableIdempotency;
  }

  getDefaultFrom(): string {
    return this.getEffectiveConfig().config.from || DEFAULT_FROM_ADDRESS;
  }

  getDefaultReplyTo(): string {
    return this.getEffectiveConfig().config.replyTo;
  }

  getRecentWebhookEvents(): ResendWebhookEventSummary[] {
    return [...this.recentWebhookEvents];
  }

  getSanitizedStatus(): ResendPublicStatus {
    const { config, source } = this.getEffectiveConfig();
    const senderFrom = config.from || DEFAULT_FROM_ADDRESS;
    const senderDomain = extractEmailDomain(senderFrom);
    return {
      configured: Boolean(config.apiKey),
      source,
      preferredProvider: config.preferredProvider,
      apiKeyMasked: maskSecret(config.apiKey),
      hasApiKey: Boolean(config.apiKey),
      senderFrom,
      senderDomain,
      replyTo: config.replyTo,
      webhookSecretMasked: maskSecret(config.webhookSecret),
      hasWebhookSecret: Boolean(config.webhookSecret),
      enableIdempotency: config.enableIdempotency,
      verifiedAt: this.verifiedAt,
      lastVerifyOk: this.lastVerifyOk,
      lastVerifyError: this.lastVerifyError,
      keyType: config.apiKey ? this.lastKeyType : 'UNCONFIGURED',
      domainStatus: this.lastDomainStatus,
      domains: [...this.lastDomains],
      recentWebhooks: [...this.recentWebhookEvents].slice(0, 20),
    };
  }

  updateRuntimeConfig(input: {
    apiKey?: string;
    clearApiKey?: boolean;
    from?: string;
    replyTo?: string;
    webhookSecret?: string;
    clearWebhookSecret?: boolean;
    preferredProvider?: ResendPreferredProvider;
    enableIdempotency?: boolean;
  }): ResendPublicStatus {
    const existing = this.getEffectiveConfig().config;

    let apiKey = existing.apiKey;
    if (input.clearApiKey) {
      apiKey = '';
    } else if (input.apiKey !== undefined && input.apiKey.trim().length > 0) {
      const candidate = input.apiKey.trim();
      if (!candidate.startsWith('re_') || candidate.length < 12 || /\s/.test(candidate)) {
        const err: any = new Error(
          'Resend API key must start with "re_" and contain no whitespace.'
        );
        err.statusCode = 400;
        throw err;
      }
      apiKey = candidate;
    }

    const from = sanitizeHeaderValue(input.from ?? existing.from ?? DEFAULT_FROM_ADDRESS);
    const extractedFrom = extractEmailAddress(from);
    if (!EMAIL_REGEX.test(extractedFrom)) {
      const err: any = new Error(
        'Sender (From) must be a valid email address (e.g. Roomee <no-reply@mail.roomee.co.ke>).'
      );
      err.statusCode = 400;
      throw err;
    }

    let replyTo = existing.replyTo;
    if (input.replyTo !== undefined) {
      const cleanedReply = sanitizeHeaderValue(input.replyTo);
      if (cleanedReply && !EMAIL_REGEX.test(extractEmailAddress(cleanedReply))) {
        const err: any = new Error('Reply-To must be a valid email address or left blank.');
        err.statusCode = 400;
        throw err;
      }
      replyTo = cleanedReply;
    }

    let webhookSecret = existing.webhookSecret;
    if (input.clearWebhookSecret) {
      webhookSecret = '';
    } else if (input.webhookSecret !== undefined && input.webhookSecret.trim().length > 0) {
      const cleanedWh = input.webhookSecret.trim();
      if (cleanedWh.length < 12 || /\s/.test(cleanedWh)) {
        const err: any = new Error('Webhook signing secret appears invalid.');
        err.statusCode = 400;
        throw err;
      }
      webhookSecret = cleanedWh;
    }

    const preferredProvider: ResendPreferredProvider =
      input.preferredProvider && ['AUTO', 'RESEND', 'SMTP'].includes(input.preferredProvider)
        ? input.preferredProvider
        : existing.preferredProvider;

    const enableIdempotency =
      typeof input.enableIdempotency === 'boolean'
        ? input.enableIdempotency
        : existing.enableIdempotency;

    this.runtimeOverride = {
      apiKey,
      from,
      replyTo,
      webhookSecret,
      preferredProvider,
      enableIdempotency,
    };

    // Reset client & previous verification state on config change
    this.cachedClient = null;
    this.cachedApiKey = '';
    this.verifiedAt = null;
    this.lastVerifyOk = null;
    this.lastVerifyError = null;
    this.lastKeyType = apiKey ? 'UNKNOWN' : 'UNCONFIGURED';
    this.lastDomainStatus = 'unknown';
    this.lastDomains = [];

    return this.getSanitizedStatus();
  }

  clearRuntimeConfig(): ResendPublicStatus {
    this.runtimeOverride = null;
    this.cachedClient = null;
    this.cachedApiKey = '';
    this.verifiedAt = null;
    this.lastVerifyOk = null;
    this.lastVerifyError = null;
    this.lastKeyType = this.getApiKey() ? 'UNKNOWN' : 'UNCONFIGURED';
    this.lastDomainStatus = 'unknown';
    this.lastDomains = [];
    return this.getSanitizedStatus();
  }

  async sendEmail(options: ResendSendOptions): Promise<ResendSendResult> {
    const resend = this.getClient();
    if (!resend) {
      return {
        sent: false,
        error: 'Resend API key is not configured on the server.',
      };
    }

    const from = sanitizeHeaderValue(options.from || this.getDefaultFrom());
    const to = sanitizeHeaderValue(options.to).toLowerCase();
    const subject = sanitizeHeaderValue(options.subject);
    const resolvedReply = options.replyTo || this.getDefaultReplyTo();
    const replyTo = resolvedReply ? sanitizeHeaderValue(resolvedReply) : undefined;
    const idempotencyKey =
      this.isIdempotencyEnabled() && options.idempotencyKey
        ? sanitizeHeaderValue(options.idempotencyKey).slice(0, 256)
        : undefined;

    const tags = [
      { name: 'category', value: sanitizeTagValue(options.category) },
      ...(options.tags || []).map((t) => ({
        name: sanitizeTagValue(t.name),
        value: sanitizeTagValue(t.value),
      })),
    ];

    const maxAttempts = idempotencyKey ? 3 : 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const { data, error } = await resend.emails.send(
        {
          from,
          to: [to],
          subject,
          html: options.html,
          text: options.text,
          ...(replyTo ? { replyTo } : {}),
          tags,
        },
        idempotencyKey ? { idempotencyKey } : undefined
      );

      if (!error && data?.id) {
        return {
          sent: true,
          messageId: data.id,
        };
      }

      const statusCode =
        error && 'statusCode' in error && typeof error.statusCode === 'number'
          ? error.statusCode
          : undefined;
      const errorMessage = sanitizeHeaderValue(
        error?.message || 'Resend API rejected the request.'
      );

      if (attempt < maxAttempts && isRetryableStatusCode(statusCode)) {
        await sleep(300 * Math.pow(2, attempt - 1));
        continue;
      }

      return {
        sent: false,
        error: errorMessage,
        statusCode,
      };
    }

    return {
      sent: false,
      error: 'Resend delivery exhausted retries.',
    };
  }

  async verifyConfiguration(): Promise<ResendVerifyResult> {
    const resend = this.getClient();
    const senderFrom = this.getDefaultFrom();
    const senderDomain = extractEmailDomain(senderFrom);
    const nowIso = new Date().toISOString();

    if (!resend) {
      this.verifiedAt = nowIso;
      this.lastVerifyOk = false;
      this.lastVerifyError = 'RESEND_API_KEY is not configured.';
      this.lastKeyType = 'UNCONFIGURED';
      this.lastDomainStatus = 'unknown';
      this.lastDomains = [];
      return {
        verified: false,
        keyType: 'UNCONFIGURED',
        senderFrom,
        senderDomain,
        domainStatus: 'unknown',
        domains: [],
        error: 'RESEND_API_KEY is not configured.',
      };
    }

    const { data, error } = await resend.domains.list();
    if (error) {
      const msg = sanitizeHeaderValue(error.message || 'Unable to verify Resend API key.');
      if (error.name === 'restricted_api_key' || /restricted to only send/i.test(msg)) {
        this.verifiedAt = nowIso;
        this.lastVerifyOk = true;
        this.lastVerifyError = null;
        this.lastKeyType = 'SENDING_ONLY';
        this.lastDomainStatus = senderDomain === 'resend.dev' ? 'verified' : 'unknown';
        this.lastDomains = [];
        return {
          verified: true,
          keyType: 'SENDING_ONLY',
          senderFrom,
          senderDomain,
          domainStatus: this.lastDomainStatus,
          domains: [],
        };
      }

      this.verifiedAt = nowIso;
      this.lastVerifyOk = false;
      this.lastVerifyError = msg;
      this.lastKeyType = 'UNKNOWN';
      this.lastDomainStatus = 'unknown';
      this.lastDomains = [];
      return {
        verified: false,
        keyType: 'UNKNOWN',
        senderFrom,
        senderDomain,
        domainStatus: 'unknown',
        domains: [],
        error: msg,
      };
    }

    const rawDomains = Array.isArray(data?.data) ? data.data : [];
    const domains: ResendDomainSummary[] = rawDomains.map((d) => ({
      id: String(d.id || ''),
      name: String(d.name || ''),
      status: String(d.status || 'unknown'),
      region: 'region' in d && d.region ? String(d.region) : undefined,
    }));

    const matchedDomain = domains.find(
      (d) => d.name.trim().toLowerCase() === senderDomain
    );

    const domainStatus: ResendVerifyResult['domainStatus'] = !matchedDomain
      ? senderDomain === 'resend.dev'
        ? 'verified'
        : 'unregistered'
      : matchedDomain.status === 'verified'
      ? 'verified'
      : 'pending';

    const domainWarning =
      domainStatus === 'unregistered'
        ? `API key is valid, but sending domain "${senderDomain}" has not been added/verified in Resend yet.`
        : domainStatus === 'pending'
        ? `API key is valid, and domain "${senderDomain}" is awaiting DNS verification in Resend.`
        : undefined;

    this.verifiedAt = nowIso;
    this.lastVerifyOk = !domainWarning;
    this.lastVerifyError = domainWarning || null;
    this.lastKeyType = 'FULL_ACCESS';
    this.lastDomainStatus = domainStatus;
    this.lastDomains = domains;

    return {
      verified: true,
      keyType: 'FULL_ACCESS',
      senderFrom,
      senderDomain,
      domainStatus,
      domains,
      ...(domainWarning ? { error: domainWarning } : {}),
    };
  }

  verifyAndParseWebhook(params: {
    payload: string;
    headers: {
      id: string;
      timestamp: string;
      signature: string;
    };
  }): WebhookEventPayload {
    const webhookSecret = this.getWebhookSecret();
    if (!webhookSecret) {
      const err: any = new Error('RESEND_WEBHOOK_SECRET is not configured on the server.');
      err.statusCode = 503;
      throw err;
    }

    // Use active Resend client or non-sending verifier instance (webhooks.verify only validates webhookSecret)
    const verifier = this.getClient() || new Resend('webhook_verifier_only');
    const event = verifier.webhooks.verify({
      payload: params.payload,
      headers: params.headers,
      webhookSecret,
    });

    const emailId =
      event &&
      typeof event === 'object' &&
      'data' in event &&
      event.data &&
      typeof event.data === 'object' &&
      'email_id' in event.data
        ? String((event.data as { email_id?: unknown }).email_id || '') || undefined
        : undefined;

    this.recentWebhookEvents.unshift({
      id: params.headers.id || `wh_${Date.now()}`,
      type: String(event?.type || 'unknown'),
      emailId,
      receivedAt: new Date().toISOString(),
    });
    if (this.recentWebhookEvents.length > 100) {
      this.recentWebhookEvents = this.recentWebhookEvents.slice(0, 100);
    }

    return event;
  }
}

export const resendService = new ResendService();
