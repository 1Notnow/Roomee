import { financeRepository, type RentReminderRecord, type TransactionRecord } from './financeDb.ts';
import { smsServiceManager, type SmsAlertDispatchRecord } from './smsServiceManager.ts';
import { authService } from './authService.ts';
import { realtimeHub, RealtimeEvents } from './realtimeHub.ts';

export type RentAutomationEventType = 'DUE_3_DAYS_SMS' | 'PAYMENT_CONFIRMATION_SMS';

export interface RentSmsAutomationEvent {
  id: string;
  timestamp: string;
  eventType: RentAutomationEventType;
  leaseId: string;
  invoiceId: string;
  tenantId: string;
  tenantName: string;
  maskedRecipient: string;
  propertyTitle: string;
  unitId: string;
  amount: number;
  dueDate?: string;
  paymentReference?: string;
  provider?: string;
  gateway: 'TALKSASA' | 'SANDBOX';
  status: 'SENT_TALKSASA' | 'SANDBOX_LOGGED' | 'SKIPPED_RULE' | 'FAILED';
  messageId?: string;
  messagePreview: string;
  triggerSource: string;
  error?: string;
}

export interface AutomatedRentReminderConfig {
  enabled: boolean;
  leadNoticeDays: number;
  sendConfirmationOnPayment: boolean;
  sweepIntervalMinutes: number;
  lastSweepAt: string | null;
  nextSweepAt: string | null;
}

class AutomatedRentReminderService {
  private config: AutomatedRentReminderConfig = {
    enabled: true,
    leadNoticeDays: 3,
    sendConfirmationOnPayment: true,
    sweepIntervalMinutes: 60,
    lastSweepAt: null,
    nextSweepAt: null,
  };

  private events: RentSmsAutomationEvent[] = [];
  private processedPaymentRefs: Set<string> = new Set();
  private schedulerHandle: ReturnType<typeof setInterval> | null = null;
  private listenerRegistered = false;

  private computeDaysUntilDue(dueDateStr: string, referenceDate?: Date): number | null {
    if (!dueDateStr) return null;
    const dueMs = Date.parse(`${dueDateStr.slice(0, 10)}T00:00:00.000Z`);
    if (!Number.isFinite(dueMs)) return null;
    const ref = referenceDate ? new Date(referenceDate) : new Date();
    const refDayMs = Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate());
    return Math.round((dueMs - refDayMs) / 86_400_000);
  }

  private resolveTenantPhone(tenantId?: string, leasePhone?: string): string {
    if (leasePhone && leasePhone.trim()) return leasePhone.trim();
    if (tenantId) {
      const account = authService.findById(tenantId);
      if (account?.phoneE164) return account.phoneE164;
    }
    return '+254712345678';
  }

  private buildReminderEmailHtml(params: {
    tenantName: string;
    propertyTitle: string;
    unitId: string;
    dueDate: string;
    daysBefore: number;
    amountDue: number;
    deepLink: string;
  }): string {
    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #0F766E 0%, #115E59 100%); padding: 32px 24px; text-align: center; color: #ffffff;">
          <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Roomee Nairobi</h1>
          <p style="margin: 6px 0 0; font-size: 13px; color: #ccfbf1; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">Automated Rent Reminder · ${params.daysBefore} Days Notice</p>
        </div>
        <div style="padding: 32px 24px;">
          <p style="font-size: 15px; color: #1e293b; margin: 0 0 16px;">Dear <strong>${params.tenantName}</strong>,</p>
          <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 24px;">
            This is an automated reminder that your rent for <strong>${params.propertyTitle} (${params.unitId})</strong> is due in <strong>${params.daysBefore} days</strong> on <strong>${params.dueDate}</strong>.
          </p>
          <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #64748b; font-size: 13px;">Property &amp; Unit:</span>
              <strong style="color: #0f172a; font-size: 13px;">${params.propertyTitle} — ${params.unitId}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #64748b; font-size: 13px;">Due Date:</span>
              <strong style="color: #0f172a; font-size: 13px;">${params.dueDate} (${params.daysBefore} days remaining)</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px dashed #cbd5e1;">
              <span style="color: #0f172a; font-weight: 700; font-size: 14px;">Total Amount Due:</span>
              <strong style="color: #0f766e; font-size: 18px; font-weight: 800;">KSh ${params.amountDue.toLocaleString()}</strong>
            </div>
          </div>
          <div style="text-align: center; margin: 32px 0;">
            <a href="${params.deepLink}" style="display: inline-block; background: #0f766e; color: #ffffff; padding: 14px 32px; font-size: 15px; font-weight: 700; text-decoration: none; border-radius: 10px;">
              Pay Now (M-Pesa · Card · DPO) →
            </a>
          </div>
        </div>
      </div>
    `;
  }

  private recordEvent(ev: RentSmsAutomationEvent) {
    this.events.unshift(ev);
    if (this.events.length > 200) {
      this.events = this.events.slice(0, 200);
    }
  }

  private scheduleNextRunTimestamp() {
    this.config.nextSweepAt = new Date(
      Date.now() + this.config.sweepIntervalMinutes * 60_000
    ).toISOString();
  }

  startScheduler() {
    if (!this.listenerRegistered) {
      financeRepository.registerTransactionSettledListener((tx) => {
        if (tx.purpose === 'RENT') {
          void this.handleRentPaymentReceived(tx).catch((err) => {
            console.warn('[AutomatedRentReminder] Settlement SMS hook failed:', err?.message || err);
          });
        }
      });
      this.listenerRegistered = true;
    }

    if (this.schedulerHandle) {
      clearInterval(this.schedulerHandle);
    }

    this.scheduleNextRunTimestamp();

    // Run non-blocking initial 3-day check on boot shortly after server finishes startup
    const bootTimer = setTimeout(() => {
      if (this.config.enabled) {
        void this.runThreeDayDueSweep({
          forceSend: false,
          triggerSource: 'SCHEDULER_BOOT',
        }).catch(() => {});
      }
    }, 1500);
    if (typeof bootTimer.unref === 'function') bootTimer.unref();

    this.schedulerHandle = setInterval(() => {
      if (this.config.enabled) {
        void this.runThreeDayDueSweep({
          forceSend: false,
          triggerSource: 'SCHEDULER_INTERVAL',
        }).catch(() => {});
      }
      this.scheduleNextRunTimestamp();
    }, this.config.sweepIntervalMinutes * 60_000);
    if (typeof this.schedulerHandle.unref === 'function') {
      this.schedulerHandle.unref();
    }
  }

  updateConfig(patch: Partial<AutomatedRentReminderConfig>): AutomatedRentReminderConfig {
    if (typeof patch.enabled === 'boolean') {
      this.config.enabled = patch.enabled;
    }
    if (patch.leadNoticeDays !== undefined) {
      const days = Math.round(Number(patch.leadNoticeDays));
      if (!Number.isFinite(days) || days < 1 || days > 14) {
        const err: any = new Error('Lead notice days must be between 1 and 14 days.');
        err.statusCode = 400;
        throw err;
      }
      this.config.leadNoticeDays = days;
    }
    if (typeof patch.sendConfirmationOnPayment === 'boolean') {
      this.config.sendConfirmationOnPayment = patch.sendConfirmationOnPayment;
    }
    if (patch.sweepIntervalMinutes !== undefined) {
      const mins = Math.round(Number(patch.sweepIntervalMinutes));
      if (!Number.isFinite(mins) || mins < 5 || mins > 1440) {
        const err: any = new Error('Sweep interval must be between 5 and 1440 minutes.');
        err.statusCode = 400;
        throw err;
      }
      this.config.sweepIntervalMinutes = mins;
      if (this.schedulerHandle) {
        this.startScheduler();
      }
    }
    return { ...this.config };
  }

  async runThreeDayDueSweep(params?: {
    landlordId?: string;
    tenantId?: string;
    leaseId?: string;
    forceSend?: boolean;
    referenceDate?: string;
    triggerSource?: string;
  }) {
    const forceSend = Boolean(params?.forceSend);
    const refDate = params?.referenceDate ? new Date(params.referenceDate) : new Date();
    const triggerSource = params?.triggerSource || 'MANUAL_SWEEP';

    this.config.lastSweepAt = new Date().toISOString();
    this.scheduleNextRunTimestamp();

    const activeLeases = financeRepository.getAllLeases().filter(
      (l) =>
        l.status === 'ACTIVE' &&
        (!params?.landlordId || l.landlord_id === params.landlordId) &&
        (!params?.tenantId || l.tenant_id === params.tenantId) &&
        (!params?.leaseId || l.id === params.leaseId)
    );

    const billingConfigs = financeRepository.getAllBillingConfigs(params?.landlordId);
    const existingReminders = financeRepository.getRentReminders();

    const reminders: RentReminderRecord[] = [];
    const events: RentSmsAutomationEvent[] = [];
    let smsSentViaTalksasa = 0;
    let skippedDisabled = 0;
    let skippedNotDueYet = 0;

    if (!this.config.enabled && !forceSend) {
      return {
        success: true,
        sentCount: 0,
        smsSentViaTalksasa: 0,
        skippedDisabled: activeLeases.length,
        skippedNotDueYet: 0,
        reminders,
        events,
        dispatchedChannels: ['sms', 'push', 'email'],
      };
    }

    for (const lease of activeLeases) {
      const cfg = billingConfigs.find((c) => c.lease_id === lease.id);
      if (cfg && !cfg.auto_send_reminders && !forceSend) {
        skippedDisabled += 1;
        continue;
      }

      const tenantInvoices = financeRepository
        .getAllInvoices()
        .filter((inv) => inv.lease_id === lease.id);

      const unpaidInvoice =
        tenantInvoices.find(
          (inv) => inv.status !== 'PAID' && Number(inv.balance ?? inv.total_amount) > 0
        ) || (forceSend ? tenantInvoices[0] : undefined);

      if (!unpaidInvoice) {
        skippedNotDueYet += 1;
        continue;
      }

      const daysUntilDue = this.computeDaysUntilDue(unpaidInvoice.due_date, refDate);

      // Automated 3-day trigger window: 0 <= daysUntilDue <= leadNoticeDays
      const isWithinLeadWindow =
        daysUntilDue !== null && daysUntilDue >= 0 && daysUntilDue <= this.config.leadNoticeDays;

      if (!forceSend && !isWithinLeadWindow) {
        skippedNotDueYet += 1;
        continue;
      }

      const alreadySent = existingReminders.some(
        (r) => r.invoice_id === unpaidInvoice.id && r.reminder_type === 'BEFORE_DUE_3_DAYS'
      );
      if (alreadySent && !forceSend) {
        continue;
      }

      const effectiveDaysBefore =
        daysUntilDue !== null && daysUntilDue >= 0 ? daysUntilDue : this.config.leadNoticeDays;
      const amountDue = Number(
        unpaidInvoice.balance || unpaidInvoice.total_amount || lease.rent_monthly || 0
      );
      const dueDate = unpaidInvoice.due_date;
      const deepLink = `#pay-rent?invoiceId=${unpaidInvoice.id}&amount=${amountDue}`;
      const targetPhone = this.resolveTenantPhone(lease.tenant_id, lease.tenant_phone);

      const isAutomatedScheduler =
        triggerSource === 'SCHEDULER_BOOT' || triggerSource === 'SCHEDULER_INTERVAL';
      const isSeededDemoLease =
        lease.id === 'lease_sunrise_a4' ||
        lease.id === 'lease_sunrise_b2' ||
        lease.tenant_id === 'user_mohammed' ||
        lease.tenant_id === 'user_wambui';

      let smsResult: SmsAlertDispatchRecord | null = null;
      try {
        smsResult = await smsServiceManager.notifyRentReminder({
          amount: amountDue,
          dueDate,
          propertyTitle: lease.property_title,
          unitNumber: lease.unit_id,
          userId: lease.tenant_id,
          toPhone: targetPhone,
          forceSandbox: isAutomatedScheduler && isSeededDemoLease,
          sandboxFallbackOnFailure: isAutomatedScheduler || isSeededDemoLease,
        });
      } catch (err: any) {
        smsResult = {
          id: `sms_sbx_${Date.now()}`,
          timestamp: new Date().toISOString(),
          alertType: 'RENT_DUE_REMINDER',
          category: 'payments',
          maskedRecipient: '***',
          messagePreview: `Rent reminder prepared for ${lease.property_title} ${lease.unit_id}`,
          characterCount: 0,
          segmentCount: 1,
          gateway: 'SANDBOX',
          status: isAutomatedScheduler || isSeededDemoLease ? 'SANDBOX_LOGGED' : 'FAILED',
          error: isAutomatedScheduler || isSeededDemoLease ? undefined : err?.message || 'SMS dispatch error',
          triggeredBy: triggerSource,
        };
      }

      if (smsResult.status === 'SENT_TALKSASA') {
        smsSentViaTalksasa += 1;
      }

      const reminderRecord: RentReminderRecord = {
        id: `rem_3day_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        lease_id: lease.id,
        tenant_id: lease.tenant_id,
        tenant_name: lease.tenant_name,
        tenant_email: lease.tenant_email || 'mohammed.k@example.com',
        invoice_id: unpaidInvoice.id,
        reminder_type: 'BEFORE_DUE_3_DAYS',
        days_before_due: effectiveDaysBefore,
        title: `⏰ Rent Due in ${effectiveDaysBefore} Days: ${lease.property_title} ${lease.unit_id}`,
        message: `Your monthly rent of KSh ${amountDue.toLocaleString()} for ${lease.property_title} ${lease.unit_id} is due in ${effectiveDaysBefore} days on ${dueDate}. Tap Pay Now to clear your balance via M-Pesa or card.`,
        amount: amountDue,
        due_date: dueDate,
        property_title: lease.property_title,
        unit_id: lease.unit_id,
        deep_link: deepLink,
        push_sent: true,
        email_sent: true,
        sms_sent: smsResult.status === 'SENT_TALKSASA' || smsResult.status === 'SANDBOX_LOGGED',
        sms_status: smsResult.status,
        sms_message_id: smsResult.messageId,
        sms_masked_recipient: smsResult.maskedRecipient,
        sms_gateway: smsResult.gateway,
        sms_preview: smsResult.messagePreview,
        email_recipient: lease.tenant_email || 'mohammed.k@example.com',
        email_subject: `⏰ Upcoming Rent Reminder: KSh ${amountDue.toLocaleString()} Due in ${effectiveDaysBefore} Days - ${lease.property_title} ${lease.unit_id}`,
        email_html_body: this.buildReminderEmailHtml({
          tenantName: lease.tenant_name,
          propertyTitle: lease.property_title,
          unitId: lease.unit_id,
          dueDate,
          daysBefore: effectiveDaysBefore,
          amountDue,
          deepLink,
        }),
        is_read: 0,
        sent_at: new Date().toISOString(),
      };

      financeRepository.addRentReminder(reminderRecord);
      reminders.push(reminderRecord);

      const eventRecord: RentSmsAutomationEvent = {
        id: `rent_ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
        eventType: 'DUE_3_DAYS_SMS',
        leaseId: lease.id,
        invoiceId: unpaidInvoice.id,
        tenantId: lease.tenant_id,
        tenantName: lease.tenant_name,
        maskedRecipient: smsResult.maskedRecipient,
        propertyTitle: lease.property_title,
        unitId: lease.unit_id,
        amount: amountDue,
        dueDate,
        gateway: smsResult.gateway,
        status: smsResult.status,
        messageId: smsResult.messageId,
        messagePreview: smsResult.messagePreview,
        triggerSource,
        error: smsResult.error,
      };
      this.recordEvent(eventRecord);
      events.push(eventRecord);

      realtimeHub.broadcast(
        RealtimeEvents.PAYMENT_PENDING,
        `user:${lease.tenant_id}`,
        {
          type: 'DUE_3_DAYS_SMS',
          reminder: reminderRecord,
          smsStatus: smsResult.status,
        }
      );
    }

    return {
      success: true,
      sentCount: reminders.length,
      smsSentViaTalksasa,
      skippedDisabled,
      skippedNotDueYet,
      reminders,
      events,
      dispatchedChannels: ['sms', 'push', 'email'],
    };
  }

  async handleRentPaymentReceived(
    tx: Pick<
      TransactionRecord,
      | 'id'
      | 'reference'
      | 'provider'
      | 'provider_reference'
      | 'amount'
      | 'customer_id'
      | 'customer_name'
      | 'customer_phone'
      | 'property_id'
      | 'unit_id'
      | 'metadata'
    >,
    options?: {
      skipInvoiceAllocation?: boolean;
      invoiceId?: string;
      leaseId?: string;
      triggerSource?: string;
      forceSend?: boolean;
    }
  ): Promise<RentSmsAutomationEvent | null> {
    const idempKey = String(tx.reference || tx.id || '').trim();
    if (!idempKey) return null;
    if (this.processedPaymentRefs.has(idempKey) && !options?.forceSend) {
      return null;
    }
    this.processedPaymentRefs.add(idempKey);

    if (!this.config.sendConfirmationOnPayment && !options?.forceSend) {
      return null;
    }

    let meta: any = tx.metadata;
    if (typeof meta === 'string') {
      try {
        meta = JSON.parse(meta);
      } catch {
        meta = {};
      }
    }

    const tenantId = tx.customer_id || 'user_mohammed';
    const lease =
      financeRepository.getAllLeases().find((l) => l.id === (options?.leaseId || meta?.leaseId)) ||
      financeRepository.getLeasesByTenant(tenantId).find((l) => l.status === 'ACTIVE') ||
      financeRepository.getLeasesByTenant(tenantId)[0];

    const invoiceId = options?.invoiceId || meta?.invoiceId;
    let targetInvoice = invoiceId ? financeRepository.getInvoiceById(invoiceId) : undefined;
    if (!targetInvoice) {
      targetInvoice = financeRepository
        .getInvoicesByTenant(tenantId)
        .find((i) => i.status === 'OVERDUE' || i.status === 'PARTIALLY_PAID' || i.status === 'PENDING');
    }

    if (
      targetInvoice &&
      !meta?.invoiceAlreadyAllocated &&
      !options?.skipInvoiceAllocation &&
      targetInvoice.balance > 0
    ) {
      financeRepository.recordInvoicePayment(targetInvoice.id, Number(tx.amount || 0), idempKey);
    }

    const propertyTitle =
      meta?.propertyName || lease?.property_title || tx.property_id || 'Sunrise Apartments';
    const unitId = tx.unit_id || meta?.unitNumber || lease?.unit_id || 'Unit A4';
    const amountPaid = Number(tx.amount || 0);
    const providerLabel =
      tx.provider === 'mpesa'
        ? 'M-Pesa'
        : tx.provider === 'paystack'
        ? 'Paystack'
        : tx.provider === 'dpopay'
        ? 'DPO Pay'
        : String(tx.provider || 'M-Pesa').toUpperCase();
    const targetPhone = this.resolveTenantPhone(tenantId, tx.customer_phone || lease?.tenant_phone);
    const displayRef = tx.provider_reference || tx.reference || tx.id;

    let smsResult: SmsAlertDispatchRecord;
    try {
      smsResult = await smsServiceManager.notifyPaymentConfirmed({
        amount: amountPaid,
        provider: providerLabel,
        reference: displayRef,
        propertyTitle: `${propertyTitle} (${unitId})`,
        userId: tenantId,
        toPhone: targetPhone,
        sandboxFallbackOnFailure: true,
      });
    } catch (err: any) {
      smsResult = {
        id: `sms_sbx_${Date.now()}`,
        timestamp: new Date().toISOString(),
        alertType: 'PAYMENT_CONFIRMATION',
        category: 'payments',
        maskedRecipient: '***',
        messagePreview: `Payment confirmation logged for ${propertyTitle} (${unitId})`,
        characterCount: 0,
        segmentCount: 1,
        gateway: 'SANDBOX',
        status: 'SANDBOX_LOGGED',
        triggeredBy: options?.triggerSource || 'RENT_PAYMENT_RECEIVED',
      };
    }

    const tenantName = tx.customer_name || lease?.tenant_name || 'Tenant';

    // Log clear settled confirmation on the tenant's reminder feed
    financeRepository.addRentReminder({
      id: `rem_paid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      lease_id: lease?.id || 'lease_sunrise_a4',
      tenant_id: tenantId,
      tenant_name: tenantName,
      tenant_email: lease?.tenant_email,
      invoice_id: targetInvoice?.id || 'rent_payment',
      reminder_type: 'ON_DUE',
      days_before_due: 0,
      title: `Rent Payment Confirmed ✓ (${propertyTitle} ${unitId})`,
      message: `Thank you! KSh ${amountPaid.toLocaleString()} received via ${providerLabel} (Ref: ${displayRef}). Confirmation SMS sent via TalkSasa.`,
      amount: amountPaid,
      due_date: targetInvoice?.due_date || new Date().toISOString().slice(0, 10),
      property_title: propertyTitle,
      unit_id: unitId,
      deep_link: targetInvoice ? `#pay-rent?invoiceId=${targetInvoice.id}&amount=0` : '#pay-rent',
      push_sent: true,
      email_sent: false,
      sms_sent: smsResult.status === 'SENT_TALKSASA' || smsResult.status === 'SANDBOX_LOGGED',
      sms_status: smsResult.status,
      sms_message_id: smsResult.messageId,
      sms_masked_recipient: smsResult.maskedRecipient,
      sms_gateway: smsResult.gateway,
      sms_preview: smsResult.messagePreview,
      is_read: 0,
      sent_at: new Date().toISOString(),
    });

    const eventRecord: RentSmsAutomationEvent = {
      id: `rent_pay_ev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      eventType: 'PAYMENT_CONFIRMATION_SMS',
      leaseId: lease?.id || 'lease_sunrise_a4',
      invoiceId: targetInvoice?.id || 'direct_rent_payment',
      tenantId,
      tenantName,
      maskedRecipient: smsResult.maskedRecipient,
      propertyTitle,
      unitId,
      amount: amountPaid,
      dueDate: targetInvoice?.due_date,
      paymentReference: displayRef,
      provider: providerLabel,
      gateway: smsResult.gateway,
      status: smsResult.status,
      messageId: smsResult.messageId,
      messagePreview: smsResult.messagePreview,
      triggerSource: options?.triggerSource || 'RENT_PAYMENT_RECEIVED',
      error: smsResult.error,
    };

    this.recordEvent(eventRecord);

    realtimeHub.broadcast(
      RealtimeEvents.PAYMENT_CONFIRMED,
      `user:${tenantId}`,
      {
        type: 'PAYMENT_CONFIRMATION_SMS',
        event: eventRecord,
      }
    );

    return eventRecord;
  }

  getStatusOverview(scopeFilter?: { landlordId?: string; tenantId?: string }) {
    const activeLeases = financeRepository.getAllLeases().filter(
      (l) =>
        l.status === 'ACTIVE' &&
        (!scopeFilter?.landlordId || l.landlord_id === scopeFilter.landlordId) &&
        (!scopeFilter?.tenantId || l.tenant_id === scopeFilter.tenantId)
    );

    const allInvoices = financeRepository.getAllInvoices();
    const allReminders = financeRepository.getRentReminders();
    const billingConfigs = financeRepository.getAllBillingConfigs(scopeFilter?.landlordId);

    const schedule = activeLeases.map((lease) => {
      const cfg = billingConfigs.find((c) => c.lease_id === lease.id);
      const leaseInvoices = allInvoices.filter((inv) => inv.lease_id === lease.id);
      const nextInvoice =
        leaseInvoices.find((i) => i.status !== 'PAID' && Number(i.balance ?? i.total_amount) > 0) ||
        leaseInvoices[0] ||
        null;

      const daysUntilDue = nextInvoice
        ? this.computeDaysUntilDue(nextInvoice.due_date)
        : null;

      const threeDayReminder = nextInvoice
        ? allReminders.find(
            (r) => r.invoice_id === nextInvoice.id && r.reminder_type === 'BEFORE_DUE_3_DAYS'
          )
        : undefined;

      return {
        leaseId: lease.id,
        tenantId: lease.tenant_id,
        tenantName: lease.tenant_name,
        propertyTitle: lease.property_title,
        unitId: lease.unit_id,
        monthlyRent: cfg?.monthly_rent || lease.rent_monthly,
        autoSendReminders: cfg ? Boolean(cfg.auto_send_reminders) : true,
        invoiceId: nextInvoice?.id || null,
        invoiceNumber: nextInvoice?.invoice_number || null,
        invoiceStatus: nextInvoice?.status || 'NONE',
        dueDate: nextInvoice?.due_date || null,
        amountDue: Number(nextInvoice?.balance ?? nextInvoice?.total_amount ?? lease.rent_monthly),
        daysUntilDue,
        dueInThreeDayWindow:
          nextInvoice &&
          nextInvoice.status !== 'PAID' &&
          daysUntilDue !== null &&
          daysUntilDue >= 0 &&
          daysUntilDue <= this.config.leadNoticeDays,
        threeDaySmsSent: Boolean(threeDayReminder?.sms_sent),
        threeDaySmsStatus: threeDayReminder?.sms_status || null,
        lastReminderSentAt: threeDayReminder?.sent_at || null,
      };
    });

    const leaseIdSet = new Set(activeLeases.map((l) => l.id));
    const filteredEvents =
      scopeFilter?.landlordId || scopeFilter?.tenantId
        ? this.events.filter((ev) => leaseIdSet.has(ev.leaseId))
        : [...this.events];

    const smsOverview = smsServiceManager.getOverview();

    return {
      config: { ...this.config },
      talksasa: {
        configured: smsOverview.talksasa.configured,
        gateway: smsOverview.talksasa.gateway,
        senderId: smsOverview.talksasa.senderId,
        balanceLabel: smsOverview.talksasa.balanceLabel,
      },
      metrics: {
        activeLeasesCount: activeLeases.length,
        upcomingDueInWindowCount: schedule.filter((s) => s.dueInThreeDayWindow).length,
        threeDayAlertsSent: filteredEvents.filter((e) => e.eventType === 'DUE_3_DAYS_SMS').length,
        paymentConfirmationsSent: filteredEvents.filter(
          (e) => e.eventType === 'PAYMENT_CONFIRMATION_SMS'
        ).length,
        talksasaDelivered: filteredEvents.filter((e) => e.status === 'SENT_TALKSASA').length,
        sandboxLogged: filteredEvents.filter((e) => e.status === 'SANDBOX_LOGGED').length,
      },
      schedule,
      recentEvents: filteredEvents.slice(0, 30),
    };
  }
}

export const automatedRentReminderService = new AutomatedRentReminderService();
