import { createHash } from 'node:crypto';
import { commissionEngine } from './commissionEngine.ts';
import { phoneService } from './phoneService.ts';

export type GatewayProvider = 'mpesa' | 'payhero' | 'paystack' | 'dpopay' | 'stripe' | 'airtel' | 'bank_transfer' | 'card';
export type PaymentPurpose =
  | 'RESERVATION'
  | 'RENT'
  | 'DEPOSIT'
  | 'SECURITY_DEPOSIT'
  | 'PROPERTY_SALE'
  | 'AGENCY_SERVICE'
  | 'HOST_EARNINGS'
  | 'HOST_PAYOUT'
  | 'MAINTENANCE'
  | 'SUBSCRIPTION'
  | 'LANDLORD_SUBSCRIPTION'
  | 'AGENCY_SUBSCRIPTION'
  | 'FEATURED_LISTING'
  | 'LISTING_PROMOTION'
  | 'PROMOTION'
  | 'VIEWING_FEE'
  | 'PLATFORM_SERVICE'
  | 'SERVICE_CHARGE'
  | 'REFUND'
  | 'REIMBURSEMENT'
  | 'LANDLORD_REFUND';
export type PaymentRail = 'mpesa' | 'payhero' | 'paystack' | 'dpopay' | 'stripe' | 'airtel' | 'bank_transfer' | 'card';
export type LeaseStatus =
  | 'DRAFT'
  | 'SENT'
  | 'VIEWED'
  | 'SIGNED'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'TERMINATED'
  | 'PENDING_SIGNATURE';

export interface LeaseSignatureData {
  signatureType: 'DRAWN' | 'TYPED';
  signatureData?: string;
  signatureValue?: string;
  signerName: string;
  signerIdNumber: string;
  signerEmail?: string;
  signerPhone?: string;
  consentAccepted?: boolean;
  legalConsent?: boolean;
  legalDeclaration?: string;
  tamperProofHash?: string;
  witnessName?: string;
  ipAddress?: string;
  userAgent?: string;
  consentTimestamp?: string;
  signedAt?: string;
}

export interface LeaseAuditEventRecord {
  id: string;
  lease_id: string;
  action: 'CREATED' | 'SENT' | 'VIEWED' | 'LANDLORD_SIGNED' | 'SIGNED' | 'ACTIVATED' | 'REJECTED' | 'TERMINATED' | 'DOWNLOADED';
  actor_role: string;
  actor_name: string;
  ip_address: string;
  user_agent: string;
  details: string;
  timestamp: string;
}

export interface LeaseRecord {
  id: string;
  template_id?: string;
  template_name?: string;
  property_id: string;
  property_title: string;
  property_address?: string;
  property_type?: string;
  unit_id: string;
  landlord_id: string;
  landlord_name: string;
  landlord_id_number?: string;
  tenant_id: string;
  tenant_name: string;
  tenant_email: string;
  tenant_phone: string;
  tenant_id_number?: string;
  rent_monthly: number;
  deposit_amount: number;
  start_date: string;
  end_date: string;
  terms: string;
  payment_terms?: string;
  additional_conditions?: string;
  agreement_document?: string;
  status: LeaseStatus;
  viewed_at?: string | null;
  signed_at?: string | null;
  signature_data?: string | null;
  signature_data_parsed?: any;
  signature_hash?: string | null;
  landlord_signed_at?: string | null;
  landlord_signature_data?: string | null;
  landlord_signature_data_parsed?: any;
  landlord_signature_hash?: string | null;
  rejection_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GatewayConfig {
  provider_id: GatewayProvider;
  name: string;
  is_enabled: any;
  is_sandbox: any;
  public_key?: string;
  secret_key?: string;
  secret_key_encrypted?: string;
  webhook_secret_encrypted?: string;
  merchant_id?: string;
  passkey?: string;
  company_token?: string;
  service_type?: string;
  supported_currencies: any;
  supported_methods?: any;
  allowed_purposes?: any;
  supported_purposes?: any;
  routing_priority: number;
  callback_url?: string;
  notification_url?: string;
  webhook_status?: 'active' | 'inactive' | 'verified';
  last_successful_transaction?: any;
  last_connection_check?: any;
  last_tested_at?: string;
  connection_status?: 'HEALTHY' | 'WARNING' | 'FAILED';
}

export type LedgerAccountCategory =
  | 'CUSTOMER_PAYMENTS'
  | 'LANDLORD_LIABILITIES'
  | 'HOST_EARNINGS'
  | 'AGENCY_EARNINGS'
  | 'ROOMEE_COMMISSION_REVENUE'
  | 'REFUNDS'
  | 'PAYOUTS'
  | 'PROVIDER_CHARGES'
  | 'RECONCILIATION_ADJUSTMENTS';

export interface DoubleEntryLedgerPosting {
  id: string;
  entry_group_id: string;
  transaction_id: string;
  reference: string;
  account_code: string;
  account_name: string;
  account_category: LedgerAccountCategory;
  debit: number;
  credit: number;
  currency: string;
  description: string;
  created_at: string;
}

export type FinanceAuditCategory =
  | 'BENEFICIARY_PAYOUT'
  | 'COMMISSION_DEDUCTION'
  | 'RECONCILIATION_ADJUSTMENT';

export interface FinanceAuditTrailEntry {
  id: string;
  category: FinanceAuditCategory;
  reference: string;
  source_reference?: string;
  beneficiary_or_entity: string;
  beneficiary_type?: string;
  rail_or_account: string;
  amount: number;
  fee_or_rate_note?: string;
  currency: string;
  direction?: 'CREDIT' | 'DEBIT' | 'DEDUCTION' | 'DISBURSEMENT';
  status: string;
  actor: string;
  description: string;
  property_context?: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export interface TransactionRecord {
  id: string;
  reference?: string;
  internal_reference?: string;
  provider: GatewayProvider;
  provider_reference?: string;
  purpose: PaymentPurpose;
  customer_id: string;
  customer_name: string;
  customer_phone?: string;
  customer_email?: string;
  property_id?: string;
  unit_id?: string;
  reservation_id?: string;
  host_id?: string;
  property_type?: string;
  agency_id?: string;
  amount: number;
  currency: string;
  processing_fee?: number;
  platform_fee?: number;
  disclosed_customer_fee?: number;
  net_amount?: number;
  commission_rate_snapshot?: number;
  commission_rule_id?: string;
  commission_rule_version?: number;
  commission_method?: string;
  commission_payer?: 'PAYER' | 'BENEFICIARY' | 'SPLIT';
  settlement_method?: string;
  beneficiary_id?: string;
  beneficiary_type?: 'LANDLORD' | 'HOST' | 'HUNTER' | 'AGENCY' | 'PLATFORM';
  beneficiary_name?: string;
  beneficiary_account?: string;
  beneficiary_verification_status?: string;
  settlement_status?: 'PLATFORM_DIRECT' | 'PENDING_SETTLEMENT' | 'ESCROW_HELD' | 'SETTLED' | 'FAILED';
  receipt_number?: string;
  checkout_url?: string | null;
  error_message?: string | null;
  idempotency_key?: string | null;
  status: 'PENDING' | 'SUCCESSFUL' | 'SUCCESS' | 'FAILED' | 'REFUNDED' | 'UNMATCHED' | 'CANCELLED' | 'TIMED_OUT' | 'SETTLED';
  verified_at?: string;
  created_at: string;
  updated_at: string;
  metadata?: any;
}

export interface PaymentAttemptRecord {
  id?: string;
  transaction_id?: string;
  internal_reference?: string;
  reference?: string;
  attempt_number?: number;
  provider: GatewayProvider | string;
  request_payload?: string;
  response_payload?: string;
  purpose?: PaymentPurpose;
  amount?: number;
  currency?: string;
  customer_id?: string;
  status: any;
  error_code?: string | null;
  error_message?: string | null;
  ip_address?: string;
  user_agent?: string;
  created_at?: string;
}

export interface InvoiceRecord {
  id: string;
  invoice_number: string;
  lease_id: string;
  tenant_id: string;
  tenant_name: string;
  property_id: string;
  unit_id: string;
  billing_month: string;
  due_date: string;
  amount: number;
  amount_due: number;
  service_charges: number;
  referral_credit_applied?: number;
  total_amount: number;
  amount_paid: number;
  balance: number;
  status: 'PENDING' | 'PAID' | 'PARTIALLY_PAID' | 'OVERDUE';
  paid_at?: string;
  created_at: string;
}

export interface PayoutRecord {
  id: string;
  reference: string;
  recipient_type: 'LANDLORD' | 'HOST' | 'AGENCY' | 'HUNTER' | 'SERVICE_PARTNER';
  recipient_id: string;
  recipient_name: string;
  recipient_phone: string;
  recipient_bank?: string;
  recipient_account?: string;
  amount: number;
  currency: string;
  purpose:
    | 'RENT_DISBURSEMENT'
    | 'VIEWING_COMMISSION'
    | 'MAINTENANCE_PAYOUT'
    | 'SECURITY_DEPOSIT_RETURN'
    | 'AGENCY_SETTLEMENT'
    | 'HUNTER_REIMBURSEMENT'
    | 'REFUND_DISBURSEMENT'
    | 'PROPERTY_SALE_SETTLEMENT';
  source_transaction_ref?: string;
  property_title?: string;
  unit_id?: string;
  platform_fee_deducted: number;
  status: 'COMPLETED' | 'PENDING' | 'PROCESSING' | 'FAILED';
  provider: 'mpesa_b2c' | 'bank_transfer' | 'paystack_payout';
  provider_reference?: string;
  failure_reason?: string;
  verification_status?: string;
  idempotency_key?: string;
  initiated_by?: string;
  initiated_at: string;
  settled_at?: string;
}

export interface RefundRecord {
  id: string;
  refund_reference: string;
  original_transaction_ref: string;
  customer_id: string;
  customer_name: string;
  customer_phone?: string;
  amount: number;
  currency: string;
  reason: string;
  authorized_by: string;
  status: 'COMPLETED' | 'PENDING' | 'REJECTED';
  provider: GatewayProvider;
  created_at: string;
  settled_at?: string;
}

export interface RentReminderRecord {
  id: string;
  lease_id: string;
  tenant_id: string;
  tenant_name?: string;
  tenant_email?: string;
  invoice_id: string;
  reminder_type: 'BEFORE_DUE' | 'BEFORE_DUE_3_DAYS' | 'ON_DUE' | 'AFTER_DUE';
  days_before_due?: number;
  title: string;
  message: string;
  amount?: number;
  due_date?: string;
  property_title?: string;
  unit_id?: string;
  deep_link?: string;
  push_sent?: boolean;
  email_sent?: boolean;
  sms_sent?: boolean;
  sms_status?: string;
  sms_message_id?: string;
  sms_masked_recipient?: string;
  sms_gateway?: string;
  sms_preview?: string;
  email_recipient?: string;
  email_subject?: string;
  email_html_body?: string;
  is_read: number;
  sent_at: string;
}

export type MaintenanceCategory =
  | 'Plumbing'
  | 'Electricity'
  | 'Water'
  | 'Security'
  | 'Doors/Windows'
  | 'Internet'
  | 'Other';

export type MaintenancePriority = 'Low' | 'Medium' | 'High' | 'Emergency';

export type MaintenanceStatus = 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export type MaintenanceAssigneeRole = 'Caretaker' | 'Technician' | 'Property Manager';

export interface MaintenanceCostTracking {
  labor_cost: number;
  parts_cost: number;
  total_cost: number;
  vendor_name?: string;
  invoice_number?: string;
  is_paid?: boolean;
  payment_method?: string;
  recorded_at?: string;
}

export interface MaintenanceMessageRecord {
  id: string;
  ticket_id: string;
  sender_role: 'TENANT' | 'LANDLORD' | 'CARETAKER' | 'TECHNICIAN' | 'PROPERTY_MANAGER' | string;
  sender_name: string;
  sender_avatar?: string;
  content: string;
  attachments?: string[];
  created_at: string;
}

export interface MaintenanceHistoryEvent {
  id: string;
  ticket_id: string;
  action: 'CREATED' | 'CARETAKER_NOTIFIED' | 'ASSIGNED' | 'STATUS_UPDATED' | 'MESSAGE_SENT' | 'COST_RECORDED' | 'RESOLVED' | 'COMPLETION_CONFIRMED' | 'CLOSED';
  actor_name: string;
  actor_role: string;
  details: string;
  timestamp: string;
}

export interface MaintenancePhotoEvidence {
  id: string;
  url: string;
  caption?: string;
  source?: 'CAMERA' | 'UPLOAD';
  captured_at: string;
}

export interface AssignedCaretakerInfo {
  id: string;
  name: string;
  role: string;
  phone: string;
  responseTime?: string;
  on_call_active?: boolean;
  active_shift_id?: string;
  active_shift_window?: string;
}

export interface CaretakerRosterEntry {
  id: string;
  name: string;
  role: string;
  phone: string;
  property_ids: string[];
  avatar?: string;
}

export interface CaretakerOnCallShift {
  id: string;
  caretaker_id: string;
  caretaker_name: string;
  caretaker_role: string;
  caretaker_phone: string;
  property_id: string;
  property_title: string;
  date_iso: string; // YYYY-MM-DD
  start_hour: number; // 0..23
  end_hour: number; // 1..24 (exclusive)
  shift_label?: string;
  is_on_call: boolean;
  instant_emergency_sms: boolean;
  instant_emergency_push: boolean;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface MaintenanceNotificationRecord {
  id: string;
  ticket_id: string;
  recipient_role: 'TENANT' | 'LANDLORD' | 'CARETAKER';
  recipient_id: string;
  title: string;
  message: string;
  type:
    | 'STATUS_CHANGE'
    | 'ASSIGNED'
    | 'NEW_MESSAGE'
    | 'RESOLVED'
    | 'CLOSED'
    | 'COMPLETION_CONFIRMED'
    | 'CARETAKER_ALERT'
    | 'EMERGENCY_SOS'
    | 'VISITOR_PARKING';
  is_read: boolean;
  metadata?: {
    property_title?: string;
    unit_id?: string;
    room_or_area?: string;
    broken_item?: string;
    priority?: string;
    photo_count?: number;
    thumbnail_url?: string;
    tenant_name?: string;
    tenant_phone?: string;
    emergency_routed?: boolean;
    shift_window?: string;
    emergency_sos?: boolean;
    sos_id?: string;
    emergency_type?: string;
    lat?: number;
    lng?: number;
    accuracy_meters?: number;
    map_url?: string;
  };
  created_at: string;
}

export interface MaintenanceRecord {
  id: string;
  property_id: string;
  property_title: string;
  unit_id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone?: string;
  category: MaintenanceCategory | string;
  priority: MaintenancePriority | string;
  room_or_area?: string;
  broken_item?: string;
  title: string;
  description: string;
  status: MaintenanceStatus | string;
  photos: string[];
  photo_evidence?: MaintenancePhotoEvidence[];
  assigned_caretaker?: AssignedCaretakerInfo;
  caretaker_notified?: boolean;
  caretaker_notified_at?: string;
  caretaker_notification_id?: string;
  emergency_routed_via_shift_id?: string;
  on_call_shift_window?: string;
  assigned_role?: MaintenanceAssigneeRole | string;
  assigned_to_id?: string;
  assigned_to_name?: string;
  assigned_to_phone?: string;
  scheduled_date?: string;
  estimated_completion?: string;
  resolution_notes?: string | null;
  completion_confirmed_by_tenant?: boolean;
  completion_confirmed_at?: string;
  tenant_rating?: number;
  tenant_feedback?: string;
  cost_tracking?: MaintenanceCostTracking;
  created_at: string;
  updated_at?: string;
}

export interface TenantMessageRecord {
  id: string;
  tenant_id: string;
  sender_role: string;
  sender_name: string;
  sender_avatar?: string;
  text?: string;
  content?: string;
  created_at: string;
}

export interface MoveInUtilityItem {
  id: string;
  key: 'electricity' | 'water' | 'fibre_wifi' | 'smart_lock' | 'waste_recycling';
  label: string;
  provider: string;
  account_ref: string;
  meter_reading?: string;
  status: 'CONNECTED' | 'PENDING';
  auto_checked: boolean;
  checked_at?: string;
  notes?: string;
}

export interface NeighborhoodGuideSpot {
  id: string;
  category: 'GROCERY' | 'CLINIC' | 'TRANSIT' | 'SAFETY' | 'SERVICES';
  name: string;
  distance_walk: string;
  hours: string;
  contact?: string;
  note: string;
}

export interface MoveInConciergeRecord {
  id: string;
  tenant_id: string;
  lease_id: string;
  property_id: string;
  property_title: string;
  property_address: string;
  unit_id: string;
  move_in_date: string;
  utilities: MoveInUtilityItem[];
  neighborhood_guide: {
    area_name: string;
    caretaker_name: string;
    caretaker_phone: string;
    garbage_schedule: string;
    gate_policy: string;
    wifi_ready_note: string;
    spots: NeighborhoodGuideSpot[];
  };
  key_handover_completed: boolean;
  last_auto_sync_at: string;
  updated_at: string;
}

export type TenantEmergencySosType = 'SECURITY' | 'MEDICAL' | 'FIRE' | 'UTILITY_HAZARD' | 'GENERAL_SOS';
export type TenantEmergencySosStatus = 'ACTIVE_SOS' | 'CARETAKER_RESPONDING' | 'RESOLVED' | 'CANCELLED';

export interface TenantEmergencySosLocation {
  lat: number;
  lng: number;
  accuracyMeters: number;
  addressLabel: string;
  mapUrl: string;
  source: 'GPS_LIVE' | 'PROPERTY_FALLBACK';
  capturedAt: string;
}

export interface TenantEmergencySosRecord {
  id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  property_id: string;
  property_title: string;
  property_address: string;
  unit_id: string;
  emergency_type: TenantEmergencySosType;
  notes: string;
  location: TenantEmergencySosLocation;
  caretaker_id: string;
  caretaker_name: string;
  caretaker_phone: string;
  caretaker_on_call: boolean;
  caretaker_shift_window?: string;
  property_manager_id: string;
  property_manager_name: string;
  status: TenantEmergencySosStatus;
  dispatched_channels: string[];
  caretaker_notification_id: string;
  manager_notification_id: string;
  acknowledged_by?: string;
  acknowledged_at?: string;
  resolved_at?: string;
  response_note?: string;
  created_at: string;
  updated_at: string;
}

export type VisitorParkingStatus =
  | 'PENDING_APPROVAL'
  | 'PERMIT_ISSUED'
  | 'CHECKED_IN'
  | 'CHECKED_OUT'
  | 'REVOKED';

export interface ParkingBayRecord {
  id: string;
  slot_code: string;
  property_id: string;
  property_title: string;
  zone_label: string;
  status: 'AVAILABLE' | 'RESERVED' | 'OCCUPIED';
  current_permit_id?: string | null;
  current_permit_code?: string | null;
  current_vehicle_plate?: string | null;
}

export interface VisitorParkingPermitRecord {
  id: string;
  permit_code: string;
  property_id: string;
  property_title: string;
  unit_id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone: string;
  visitor_name: string;
  visitor_phone: string;
  vehicle_plate: string;
  vehicle_model: string;
  arrival_date: string;
  arrival_time: string;
  duration_hours: number;
  valid_until_label: string;
  requested_slot_id?: string;
  assigned_slot_id?: string;
  assigned_slot_code?: string;
  status: VisitorParkingStatus;
  sms_dispatched: boolean;
  sms_gateway?: 'TALKSASA' | 'SANDBOX';
  sms_status?: string;
  sms_message_id?: string;
  sms_preview?: string;
  sms_sent_at?: string;
  sms_send_count: number;
  approved_by?: string;
  approved_at?: string;
  checked_in_at?: string;
  checked_out_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export type TenantReferralStatus = 'INVITED' | 'TOUR_BOOKED' | 'MOVE_IN_VERIFIED';

export interface TenantReferralInviteRecord {
  id: string;
  referrer_tenant_id: string;
  referral_code: string;
  referee_name: string;
  referee_phone: string;
  referee_email?: string;
  target_property_title: string;
  unit_assigned?: string;
  status: TenantReferralStatus;
  credit_amount: number;
  credit_applied: boolean;
  credit_ledger_id?: string;
  applied_invoice_id?: string;
  created_at: string;
  verified_at?: string;
}

export interface TenantRentDiscountCreditRecord {
  id: string;
  tenant_id: string;
  referral_id: string;
  referee_name: string;
  amount: number;
  currency: 'KES';
  status: 'APPLIED_TO_INVOICE' | 'AVAILABLE_CREDIT';
  applied_invoice_id?: string;
  applied_invoice_number?: string;
  credit_reference: string;
  description: string;
  created_at: string;
}

export interface TenantAutoPayMandateRecord {
  tenant_id: string;
  enabled: boolean;
  payment_method: 'mpesa' | 'card';
  mpesa_phone?: string;
  card_brand?: 'Visa' | 'Mastercard';
  card_last4?: string;
  card_expiry?: string;
  cardholder_name?: string;
  debit_day_of_month: number;
  apply_referral_credits: boolean;
  monthly_rent_cap: number;
  mandate_reference: string;
  next_debit_date: string;
  authorization_consent: boolean;
  authorized_at?: string;
  updated_at: string;
}

export interface BillingConfigRecord {
  id: string;
  lease_id: string;
  monthly_rent: number;
  due_day_of_month: number;
  billing_start_date: string;
  service_charges: any;
  grace_period_days: number;
  late_fee_type?: string;
  late_fee_amount: number;
  auto_invoicing?: boolean;
  auto_generate_invoices?: boolean;
  auto_send_reminders?: boolean;
  is_active?: boolean;
}

export type MoveInDefectSeverity = 'Minor' | 'Moderate' | 'Urgent';
export type MoveInDefectStatus = 'OPEN' | 'ACKNOWLEDGED' | 'REPAIR_DISPATCHED' | 'RESOLVED';
export type MoveInRoomConditionStatus = 'PENDING' | 'GOOD' | 'FAIR' | 'DEFECT_FOUND';
export type MoveInConditionReportStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'ACKNOWLEDGED';

export interface MoveInRoomPhoto {
  id: string;
  url: string;
  caption?: string;
  captured_at: string;
}

export interface MoveInDefectRecord {
  id: string;
  room_id: string;
  room_name: string;
  title: string;
  category: string;
  severity: MoveInDefectSeverity;
  description: string;
  photos: string[];
  status: MoveInDefectStatus;
  landlord_note?: string;
  linked_ticket_id?: string;
  reported_at: string;
  updated_at: string;
}

export interface MoveInRoomChecklistItem {
  id: string;
  label: string;
  ok: boolean;
}

export interface MoveInRoomInspection {
  id: string;
  room_name: string;
  icon_key: string;
  condition_status: MoveInRoomConditionStatus;
  checklist_items: MoveInRoomChecklistItem[];
  notes: string;
  photos: MoveInRoomPhoto[];
  defects: MoveInDefectRecord[];
  last_updated_at?: string;
}

export interface MoveInConditionReportRecord {
  id: string;
  lease_id: string;
  property_id: string;
  property_title: string;
  unit_id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone?: string;
  landlord_id: string;
  landlord_name: string;
  inspection_date: string;
  meter_readings?: {
    electricity?: string;
    water?: string;
    keys_handed_over?: number;
  };
  general_notes: string;
  status: MoveInConditionReportStatus;
  tenant_signed_at?: string | null;
  landlord_acknowledged_at?: string | null;
  landlord_review_notes?: string | null;
  rooms: MoveInRoomInspection[];
  created_at: string;
  updated_at: string;
}

const MAX_SAFE_PHOTO_BYTES = 2_000_000;
const SAFE_DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;

export function isSafeConditionImageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_SAFE_PHOTO_BYTES) return false;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return true;
  }
  return SAFE_DATA_IMAGE_RE.test(trimmed);
}

export function sanitizeSafeConditionImageUrls(input: unknown, maxCount = 8): string[] {
  if (!Array.isArray(input)) return [];
  const cleaned: string[] = [];
  for (const item of input) {
    if (isSafeConditionImageUrl(item) && !cleaned.includes(item.trim())) {
      cleaned.push(item.trim());
    }
    if (cleaned.length >= maxCount) break;
  }
  return cleaned;
}

export function createDefaultMoveInRooms(): MoveInRoomInspection[] {
  return [
    {
      id: 'room_living',
      room_name: 'Living Room & Entry',
      icon_key: 'sofa',
      condition_status: 'PENDING',
      checklist_items: [
        { id: 'chk_liv_walls', label: 'Paint & plastered walls clean', ok: true },
        { id: 'chk_liv_floor', label: 'Tiled floor & skirting intact', ok: true },
        { id: 'chk_liv_sockets', label: 'Power sockets & light switches tested', ok: true },
      ],
      notes: '',
      photos: [],
      defects: [],
    },
    {
      id: 'room_kitchen',
      room_name: 'Kitchen & Cabinetry',
      icon_key: 'utensils',
      condition_status: 'PENDING',
      checklist_items: [
        { id: 'chk_kit_sink', label: 'Sink tap & drainage pressure tested', ok: true },
        { id: 'chk_kit_cabinets', label: 'Cabinet hinges, drawers & worktop clean', ok: true },
        { id: 'chk_kit_cooker', label: 'Cooker hood / extractor & socket operational', ok: true },
      ],
      notes: '',
      photos: [],
      defects: [],
    },
    {
      id: 'room_bedroom',
      room_name: 'Primary Bedroom',
      icon_key: 'bed',
      condition_status: 'PENDING',
      checklist_items: [
        { id: 'chk_bed_wardrobe', label: 'Built-in wardrobes & tracks aligned', ok: true },
        { id: 'chk_bed_windows', label: 'Window panes, curtain rods & latches functional', ok: true },
        { id: 'chk_bed_lighting', label: 'Ceiling fixture & bedside sockets operational', ok: true },
      ],
      notes: '',
      photos: [],
      defects: [],
    },
    {
      id: 'room_bathroom',
      room_name: 'Bathroom & Plumbing',
      icon_key: 'bath',
      condition_status: 'PENDING',
      checklist_items: [
        { id: 'chk_bath_shower', label: 'Instant shower & mixer valve working safely', ok: true },
        { id: 'chk_bath_wc', label: 'Cistern flush & basin seal leak-free', ok: true },
        { id: 'chk_bath_grout', label: 'Tile grout & extractor vent clean', ok: true },
      ],
      notes: '',
      photos: [],
      defects: [],
    },
    {
      id: 'room_doors_security',
      room_name: 'Doors, Windows & Smart Lock',
      icon_key: 'lock',
      condition_status: 'PENDING',
      checklist_items: [
        { id: 'chk_sec_smartlock', label: 'Main door smart lock PIN / keypad responsive', ok: true },
        { id: 'chk_sec_grille', label: 'Security grille, peephole & deadbolt intact', ok: true },
        { id: 'chk_sec_intercom', label: 'Estate intercom & buzzer functional', ok: true },
      ],
      notes: '',
      photos: [],
      defects: [],
    },
    {
      id: 'room_balcony_meters',
      room_name: 'Balcony & Utility Meters',
      icon_key: 'gauge',
      condition_status: 'PENDING',
      checklist_items: [
        { id: 'chk_bal_railing', label: 'Balcony railing & dhobi sink drain clear', ok: true },
        { id: 'chk_bal_kplc', label: 'Prepaid KPLC token meter readable', ok: true },
        { id: 'chk_bal_water', label: 'Sub-water meter valve & reading verified', ok: true },
      ],
      notes: '',
      photos: [],
      defects: [],
    },
  ];
}

export type RoommatePaymentChannel = 'mpesa' | 'paystack' | 'dpopay' | 'bank_transfer';
export type RoommateShareStatus = 'NOT_REQUESTED' | 'REQUEST_SENT' | 'PROCESSING' | 'PAID' | 'FAILED';
export type ConsolidatedSplitStatus = 'DRAFT' | 'COLLECTING' | 'PARTIAL' | 'CONSOLIDATED_PAID';

export interface RoommateParticipant {
  id: string;
  name: string;
  phone: string;
  email?: string;
  split_percentage: number;
  calculated_amount: number;
  preferred_channel: RoommatePaymentChannel;
  linked_account_label: string;
  is_primary_tenant?: boolean;
  share_status: RoommateShareStatus;
  payment_reference?: string;
  provider_reference?: string;
  paid_amount?: number;
  last_requested_at?: string;
  paid_at?: string;
  sms_dispatched?: boolean;
}

export interface RoommateSplitActivityItem {
  id: string;
  actor: string;
  message: string;
  timestamp: string;
}

export interface RoommateRentSplitGroup {
  id: string;
  tenant_id: string;
  lease_id: string;
  invoice_id?: string;
  property_id: string;
  property_title: string;
  unit_id: string;
  billing_month: string;
  total_rent: number;
  currency: 'KES';
  auto_remind_enabled: boolean;
  consolidated_status: ConsolidatedSplitStatus;
  total_collected: number;
  settled_to_landlord_ref?: string;
  settled_at?: string;
  participants: RoommateParticipant[];
  activity_log: RoommateSplitActivityItem[];
  created_at: string;
  updated_at: string;
}

export function allocateRentAmountsByPercentage(totalRent: number, percentages: number[]): number[] {
  const safeTotal = Math.max(0, Math.round(Number(totalRent) || 0));
  if (percentages.length === 0) return [];
  const rawAmounts = percentages.map((pct) => (safeTotal * pct) / 100);
  const floored = rawAmounts.map((val) => Math.floor(val));
  let remainder = safeTotal - floored.reduce((acc, v) => acc + v, 0);
  const remainders = rawAmounts
    .map((val, index) => ({ index, frac: val - floored[index] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainders.length && remainder > 0; i++) {
    floored[remainders[i].index] += 1;
    remainder -= 1;
  }
  return floored;
}

// Agreement Document Generator helper
export function generateStandardAgreementDocument(params: {
  id: string;
  templateName?: string;
  propertyTitle: string;
  propertyAddress?: string;
  propertyType?: string;
  unitId: string;
  landlordName: string;
  landlordIdNumber?: string;
  tenantName: string;
  tenantPhone: string;
  tenantEmail: string;
  tenantIdNumber?: string;
  rentMonthly: number;
  depositAmount: number;
  startDate: string;
  endDate: string;
  paymentTerms?: string;
  noticePeriodDays?: number;
  additionalConditions?: string[];
}): string {
  const address = params.propertyAddress || '14 Parklands Avenue, Nairobi';
  const unitType = params.propertyType || 'Residential Apartment';
  const noticeDays = params.noticePeriodDays || 30;
  const templateTitle = params.templateName || 'Standard Residential Tenancy Agreement';
  const extraRules = Array.isArray(params.additionalConditions) && params.additionalConditions.length > 0
    ? `\n8. SPECIAL CONDITIONS & HOUSE RULES:\n${params.additionalConditions.map((c, idx) => `(${idx + 1}) ${c}`).join('\n')}\n`
    : '';

  return `REPUBLIC OF KENYA
${templateTitle.toUpperCase()}
Under the Landlord and Tenant Act & Registered Land Act (Cap 300)
Reference ID: ${params.id}

1. PARTIES:
LANDLORD / LESSOR: ${params.landlordName}${params.landlordIdNumber ? ` (ID/Reg: ${params.landlordIdNumber})` : ''}.
TENANT / LESSEE: ${params.tenantName}, National ID/Passport: ${params.tenantIdNumber || 'Pending Verification'}, Phone: ${params.tenantPhone}, Email: ${params.tenantEmail}.

2. DEMISED PREMISES:
${unitType} designated as ${params.unitId} situated at ${params.propertyTitle} (${address}), together with dedicated ingress/egress access, sanitary fittings, and fixtures.

3. TERM & ESCROW DEPOSIT:
Commencement: ${params.startDate} | Expiration: ${params.endDate}.
Monthly Rent: KSh ${Number(params.rentMonthly || 0).toLocaleString()} payable strictly in advance.
Refundable Escrow Deposit: KSh ${Number(params.depositAmount || 0).toLocaleString()} held safely under Roomee Fiduciary Escrow.

4. PAYMENT TERMS:
${params.paymentTerms || 'Rent payable on or before 5th of each month through Roomee approved channels (M-Pesa STK Push, Paystack, or DPO Pay by Network). 5-day grace period applies.'}

5. LANDLORD COVENANTS:
- Guarantee quiet enjoyment of the demised premises without arbitrary entry.
- Maintain main structural exterior walls, roof, drains, and common services in tenantable order.
- Promptly settle all municipal rates, ground taxes, and property insurance assessments.

6. TENANT COVENANTS:
- Remit monthly rent punctually through verified Roomee payment rails.
- Keep the demised premises in a clean, hygienic, and tenantable state.
- Settle individual metered electricity and water service accounts on consumption.
- Promptly alert property management of any plumbing or electrical defects.

7. TERMINATION & STATUTORY EXECUTION (KICA CAP 411A SEC 83B):
Either party may determine this tenancy by giving ${noticeDays} calendar days written notice via the Roomee Portal.${extraRules}
Executed electronically in accordance with Section 83B of the Kenya Information and Communications Act (Cap 411A).`;
}

// In-Memory Repository
class FinanceRepositoryInMemory {
  private gatewayConfigs: Map<GatewayProvider, GatewayConfig> = new Map();
  private transactions: TransactionRecord[] = [];
  private paymentAttempts: PaymentAttemptRecord[] = [];
  private leases: LeaseRecord[] = [];
  private leaseAuditEvents: LeaseAuditEventRecord[] = [];
  private invoices: InvoiceRecord[] = [];
  private rentReminders: RentReminderRecord[] = [];
  private maintenanceRequests: MaintenanceRecord[] = [];
  private maintenanceMessages: MaintenanceMessageRecord[] = [];
  private maintenanceHistory: MaintenanceHistoryEvent[] = [];
  private maintenanceNotifications: MaintenanceNotificationRecord[] = [];
  private caretakerRoster: CaretakerRosterEntry[] = [];
  private caretakerShifts: CaretakerOnCallShift[] = [];
  private conditionReports: MoveInConditionReportRecord[] = [];
  private roommateSplitGroups: RoommateRentSplitGroup[] = [];
  private moveInConcierges: Map<string, MoveInConciergeRecord> = new Map();
  private emergencySosAlerts: TenantEmergencySosRecord[] = [];
  private visitorParkingBays: ParkingBayRecord[] = [];
  private visitorParkingRequests: VisitorParkingPermitRecord[] = [];
  private tenantReferralCodes: Map<string, string> = new Map();
  private tenantReferrals: TenantReferralInviteRecord[] = [];
  private tenantRentCredits: TenantRentDiscountCreditRecord[] = [];
  private tenantAutoPayMandates: Map<string, TenantAutoPayMandateRecord> = new Map();
  private tenantMessages: TenantMessageRecord[] = [];
  private billingConfigs: BillingConfigRecord[] = [];
  private gatewayAuditLogs: any[] = [];
  private ledgerEntries: any[] = [];
  private doubleEntryPostings: DoubleEntryLedgerPosting[] = [];
  private reconciliationAdjustmentLogs: Array<{
    id: string;
    entry_group_id: string;
    reference: string;
    amount: number;
    currency: string;
    direction: 'DEBIT_CLEARING' | 'CREDIT_CLEARING';
    description: string;
    authorized_by: string;
    account_code: string;
    status: 'APPLIED' | 'REVERSED';
    created_at: string;
  }> = [];
  private committedLedgerTxIds: Set<string> = new Set();
  private payouts: PayoutRecord[] = [];
  private payoutIdempotencyKeys: Set<string> = new Set();
  private refunds: RefundRecord[] = [];
  private transactionSettledListeners: Array<(tx: TransactionRecord) => void> = [];
  private liveListenersArmed = false;

  constructor() {
    this.seedInitialData();
    this.seedDoubleEntryBackfill();
    this.liveListenersArmed = true;
  }

  registerTransactionSettledListener(listener: (tx: TransactionRecord) => void): () => void {
    this.transactionSettledListeners.push(listener);
    return () => {
      this.transactionSettledListeners = this.transactionSettledListeners.filter((fn) => fn !== listener);
    };
  }

  addRentReminder(record: RentReminderRecord) {
    this.rentReminders.unshift(record);
    return record;
  }

  private seedInitialData() {
    this.gatewayConfigs.set('mpesa', {
      provider_id: 'mpesa',
      name: 'M-Pesa Daraja 2.0',
      is_enabled: 1,
      is_sandbox: 1,
      public_key: process.env.MPESA_CONSUMER_KEY || '',
      secret_key: process.env.MPESA_CONSUMER_SECRET || '',
      secret_key_encrypted: '••••••••[PROTECTED_BACKEND_SECRET]',
      merchant_id: process.env.MPESA_SHORTCODE || '174379',
      passkey: process.env.MPESA_PASSKEY || '',
      supported_currencies: '["KES"]',
      supported_methods: '["STK_PUSH", "PAYBILL", "BUY_GOODS"]',
      allowed_purposes: '["RESERVATION", "RENT", "DEPOSIT", "MAINTENANCE", "FEATURED_LISTING", "LISTING_PROMOTION", "PROMOTION", "SUBSCRIPTION"]',
      supported_purposes: ['RESERVATION', 'RENT', 'DEPOSIT', 'MAINTENANCE', 'FEATURED_LISTING', 'LISTING_PROMOTION', 'PROMOTION', 'SUBSCRIPTION'],
      routing_priority: 1,
      callback_url: 'https://roomee.co.ke/api/mpesa/callback',
      webhook_status: 'active',
      last_successful_transaction: '2026-11-04T14:30:00.000Z',
      last_connection_check: '2026-11-05T08:00:00.000Z',
      last_tested_at: '2026-11-05T08:00:00.000Z',
      connection_status: 'HEALTHY',
    });

    this.gatewayConfigs.set('payhero', {
      provider_id: 'payhero',
      name: 'Pay Hero Kenya (M-Pesa / PesaLink)',
      is_enabled: 1,
      is_sandbox: 1,
      merchant_id: process.env.PAYHERO_CHANNEL_ID || '3481',
      public_key: process.env.PAYHERO_API_USERNAME || '',
      secret_key: process.env.PAYHERO_API_PASSWORD || '',
      secret_key_encrypted: '••••••••[PROTECTED_BACKEND_SECRET]',
      supported_currencies: '["KES"]',
      supported_methods: '["STK_PUSH", "PAYHERO_WALLET", "PESALINK"]',
      allowed_purposes: '["RESERVATION", "RENT", "DEPOSIT", "FEATURED_LISTING", "LISTING_PROMOTION", "PROMOTION", "SUBSCRIPTION"]',
      supported_purposes: ['RESERVATION', 'RENT', 'DEPOSIT', 'FEATURED_LISTING', 'LISTING_PROMOTION', 'PROMOTION', 'SUBSCRIPTION'],
      routing_priority: 2,
      callback_url: 'https://roomee.co.ke/api/payhero/webhook',
      webhook_status: 'active',
      last_successful_transaction: '2026-11-04T15:10:00.000Z',
      last_connection_check: '2026-11-05T08:00:00.000Z',
      last_tested_at: '2026-11-05T08:00:00.000Z',
      connection_status: 'HEALTHY',
    });

    this.gatewayConfigs.set('paystack', {
      provider_id: 'paystack',
      name: 'Paystack Checkout',
      is_enabled: 1,
      is_sandbox: 1,
      public_key: process.env.PAYSTACK_PUBLIC_KEY || '',
      secret_key: process.env.PAYSTACK_SECRET_KEY || '',
      secret_key_encrypted: '••••••••[PROTECTED_BACKEND_SECRET]',
      supported_currencies: '["KES", "USD", "NGN", "GHS"]',
      supported_methods: '["CARD", "MOBILE_MONEY", "BANK_TRANSFER"]',
      allowed_purposes: '["RESERVATION", "RENT", "DEPOSIT", "FEATURED_LISTING", "LISTING_PROMOTION", "PROMOTION", "SUBSCRIPTION"]',
      supported_purposes: ['RESERVATION', 'RENT', 'DEPOSIT', 'FEATURED_LISTING', 'LISTING_PROMOTION', 'PROMOTION', 'SUBSCRIPTION'],
      routing_priority: 3,
      callback_url: 'https://roomee.co.ke/api/paystack/callback',
      webhook_status: 'verified',
      last_successful_transaction: '2026-11-04T16:15:00.000Z',
      last_connection_check: '2026-11-05T08:00:00.000Z',
      last_tested_at: '2026-11-05T08:00:00.000Z',
      connection_status: 'HEALTHY',
    });

    this.gatewayConfigs.set('dpopay', {
      provider_id: 'dpopay',
      name: 'DPO Pay by Network',
      is_enabled: 1,
      is_sandbox: 1,
      company_token: process.env.DPO_COMPANY_TOKEN || '',
      merchant_id: process.env.DPO_COMPANY_TOKEN || '',
      public_key: process.env.DPO_COMPANY_TOKEN || '',
      secret_key_encrypted: '••••••••[PROTECTED_BACKEND_SECRET]',
      service_type: process.env.DPO_SERVICE_TYPE || '3854',
      supported_currencies: '["KES", "USD", "EUR", "GBP", "TZS", "UGX"]',
      supported_methods: '["NETWORK_CHECKOUT", "3G_DIRECT_PAY", "AIRTEL_MONEY", "MTN"]',
      allowed_purposes: '["RESERVATION", "RENT", "DEPOSIT", "SUBSCRIPTION"]',
      supported_purposes: ['RESERVATION', 'RENT', 'DEPOSIT', 'SUBSCRIPTION'],
      routing_priority: 4,
      callback_url: 'https://roomee.co.ke/api/dpopay/callback',
      webhook_status: 'active',
      last_successful_transaction: '2026-11-03T11:20:00.000Z',
      last_connection_check: '2026-11-05T08:00:00.000Z',
      last_tested_at: '2026-11-05T08:00:00.000Z',
      connection_status: 'HEALTHY',
    });

    // Seed Leases
    const activeLeaseDoc = generateStandardAgreementDocument({
      id: 'lease_sunrise_a4',
      propertyTitle: 'Sunrise Apartments',
      unitId: 'Unit A4',
      landlordName: 'Peter Mwangi (Sunrise Properties Ltd)',
      tenantName: 'Mohammed Kamau',
      tenantPhone: '+254 712 345 678',
      tenantEmail: 'mohammed.k@example.com',
      tenantIdNumber: '28491024',
      rentMonthly: 18000,
      depositAmount: 18000,
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      paymentTerms: 'Rent payable on or before 5th of every month via M-Pesa STK Push, Paystack, or DPO Pay by Network. 5-day grace period applies.',
    });

    const activeHash = createHash('sha256')
      .update(activeLeaseDoc + '28491024' + '2026-01-01T09:00:00.000Z')
      .digest('hex');

    const seededLandlordSig = (leaseId: string, signedIso: string) => {
      const sigSvg = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80"><path d="M12 52 Q 65 18, 120 42 T 230 28 T 275 44" fill="none" stroke="%230f766e" stroke-width="3" stroke-linecap="round"/></svg>';
      const hash = `SIG-LL-SHA256-${createHash('sha256').update(`${leaseId}:landlord_peter:${signedIso}`).digest('hex').toUpperCase()}`;
      return {
        signedAt: signedIso,
        hash,
        payload: {
          signatureType: 'DRAWN',
          signatureData: sigSvg,
          signatureValue: sigSvg,
          signerRole: 'LANDLORD',
          signerName: 'Peter Mwangi',
          signerIdNumber: '22194011',
          consentTimestamp: signedIso,
          tamperProofHash: hash,
          consentAccepted: true,
        },
      };
    };

    const llSigA4 = seededLandlordSig('lease_sunrise_a4', '2026-01-01T08:10:00.000Z');
    const llSigRenewal = seededLandlordSig('lease_sunrise_a4_2027', '2026-11-04T09:50:00.000Z');
    const llSigB2 = seededLandlordSig('lease_sunrise_b2', '2026-02-01T07:50:00.000Z');

    this.leases.push({
      id: 'lease_sunrise_a4',
      template_id: 'STANDARD_12_MONTH',
      template_name: 'Standard 12-Month Fixed Residential Lease',
      property_id: 'prop_sunrise',
      property_title: 'Sunrise Apartments',
      property_address: '14 Parklands Avenue, Parklands, Nairobi',
      property_type: '1 Bedroom Apartment',
      unit_id: 'Unit A4',
      landlord_id: 'landlord_peter',
      landlord_name: 'Peter Mwangi (Sunrise Properties Ltd)',
      landlord_id_number: '22194011',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      tenant_email: 'mohammed.k@example.com',
      tenant_phone: '+254 712 345 678',
      tenant_id_number: '28491024',
      rent_monthly: 18000,
      deposit_amount: 18000,
      start_date: '2026-01-01',
      end_date: '2026-12-31',
      terms: 'Standard 12-month residential tenancy agreement for Unit A4 at Sunrise Apartments. Monthly rent KSh 18,000 inclusive of 24/7 security and garbage.',
      payment_terms: 'Rent payable on or before 5th of every month via M-Pesa STK Push, Paystack, or DPO Pay by Network. 5-day grace period applies.',
      additional_conditions: JSON.stringify([
        'Residential occupation only by registered tenant.',
        'No subletting without prior written landlord approval.',
        'Quiet hours from 10:00 PM to 6:00 AM.',
        'One domestic pet permitted upon registration.',
      ]),
      agreement_document: activeLeaseDoc,
      status: 'ACTIVE',
      viewed_at: '2026-01-01T08:30:00.000Z',
      signed_at: '2026-01-01T09:00:00.000Z',
      signature_data: JSON.stringify({
        signatureType: 'DRAWN',
        signatureData: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80"><path d="M10 50 Q 80 10, 150 40 T 280 30" fill="none" stroke="%23042f2e" stroke-width="3"/></svg>',
        signatureValue: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80"><path d="M10 50 Q 80 10, 150 40 T 280 30" fill="none" stroke="%23042f2e" stroke-width="3"/></svg>',
        signerRole: 'TENANT',
        signerName: 'Mohammed Kamau',
        signerIdNumber: '28491024',
        consentAccepted: true,
        signedAt: '2026-01-01T09:00:00.000Z',
      }),
      signature_hash: activeHash,
      landlord_signed_at: llSigA4.signedAt,
      landlord_signature_data: JSON.stringify(llSigA4.payload),
      landlord_signature_data_parsed: llSigA4.payload,
      landlord_signature_hash: llSigA4.hash,
      rejection_reason: null,
      created_at: '2026-01-01T08:00:00.000Z',
      updated_at: '2026-01-01T09:00:00.000Z',
    });

    const renewalDoc = generateStandardAgreementDocument({
      id: 'lease_sunrise_a4_2027',
      templateName: 'Standard 12-Month Fixed Residential Lease',
      propertyTitle: 'Sunrise Apartments',
      propertyAddress: '14 Parklands Avenue, Parklands, Nairobi',
      propertyType: '1 Bedroom Apartment',
      unitId: 'Unit A4',
      landlordName: 'Peter Mwangi (Sunrise Properties Ltd)',
      landlordIdNumber: '22194011',
      tenantName: 'Mohammed Kamau',
      tenantPhone: '+254 712 345 678',
      tenantEmail: 'mohammed.k@example.com',
      tenantIdNumber: '28491024',
      rentMonthly: 19000,
      depositAmount: 19000,
      startDate: '2027-01-01',
      endDate: '2027-12-31',
      paymentTerms: 'Rent payable on or before 5th of every month via M-Pesa STK Push or Paystack. 5-day grace period with statutory KSh 1,000 late fee.',
    });

    this.leases.push({
      id: 'lease_sunrise_a4_2027',
      template_id: 'STANDARD_12_MONTH',
      template_name: 'Standard 12-Month Fixed Residential Lease',
      property_id: 'prop_sunrise',
      property_title: 'Sunrise Apartments',
      property_address: '14 Parklands Avenue, Parklands, Nairobi',
      property_type: '1 Bedroom Apartment',
      unit_id: 'Unit A4',
      landlord_id: 'landlord_peter',
      landlord_name: 'Peter Mwangi (Sunrise Properties Ltd)',
      landlord_id_number: '22194011',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      tenant_email: 'mohammed.k@example.com',
      tenant_phone: '+254 712 345 678',
      tenant_id_number: '28491024',
      rent_monthly: 19000,
      deposit_amount: 19000,
      start_date: '2027-01-01',
      end_date: '2027-12-31',
      terms: 'Annual renewal agreement for Unit A4 at Sunrise Apartments for calendar year 2027. Monthly rent revised to KSh 19,000 inclusive of security, water & parking bay #4.',
      payment_terms: 'Rent payable on or before 5th of every month via M-Pesa STK Push or Paystack. 5-day grace period with statutory KSh 1,000 late fee.',
      additional_conditions: JSON.stringify([
        'Residential occupation only by registered tenant and immediate family.',
        'No subletting without prior written landlord consent.',
        'Quiet hours from 10:00 PM to 6:00 AM.',
        'Dedicated parking slot P-04 allocated exclusively.',
      ]),
      agreement_document: renewalDoc,
      status: 'SENT',
      viewed_at: null,
      signed_at: null,
      signature_data: null,
      signature_hash: null,
      landlord_signed_at: llSigRenewal.signedAt,
      landlord_signature_data: JSON.stringify(llSigRenewal.payload),
      landlord_signature_data_parsed: llSigRenewal.payload,
      landlord_signature_hash: llSigRenewal.hash,
      rejection_reason: null,
      created_at: '2026-11-04T10:00:00.000Z',
      updated_at: '2026-11-04T10:00:00.000Z',
    });

    this.leases.push({
      id: 'lease_sunrise_b2',
      template_id: 'STANDARD_12_MONTH',
      template_name: 'Standard 12-Month Fixed Residential Lease',
      property_id: 'prop_sunrise',
      property_title: 'Sunrise Apartments',
      property_address: '14 Parklands Avenue, Parklands, Nairobi',
      property_type: '2 Bedroom Apartment',
      unit_id: 'Unit B2',
      landlord_id: 'landlord_peter',
      landlord_name: 'Peter Mwangi (Sunrise Properties Ltd)',
      landlord_id_number: '22194011',
      tenant_id: 'user_wambui',
      tenant_name: 'Grace Wambui',
      tenant_email: 'grace.w@example.com',
      tenant_phone: '+254 722 889 012',
      tenant_id_number: '27189034',
      rent_monthly: 22000,
      deposit_amount: 22000,
      start_date: '2026-02-01',
      end_date: '2027-01-31',
      terms: 'Standard 12-month residential tenancy for 2-bedroom Unit B2.',
      status: 'ACTIVE',
      landlord_signed_at: llSigB2.signedAt,
      landlord_signature_data: JSON.stringify(llSigB2.payload),
      landlord_signature_data_parsed: llSigB2.payload,
      landlord_signature_hash: llSigB2.hash,
      created_at: '2026-02-01T08:00:00.000Z',
      updated_at: '2026-02-01T08:00:00.000Z',
    });

    const draftDoc = generateStandardAgreementDocument({
      id: 'lease_draft_urban_3b',
      templateName: 'Standard 12-Month Fixed Residential Lease',
      propertyTitle: 'Urban Heights Residence',
      propertyAddress: '14 Parklands Avenue, Westlands, Nairobi',
      propertyType: '1 Bedroom Apartment',
      unitId: 'Unit 3B',
      landlordName: 'Peter Mwangi (Mwangi Properties Ltd)',
      tenantName: 'Brian Ochieng',
      tenantPhone: '+254 733 456 789',
      tenantEmail: 'brian.o@example.com',
      tenantIdNumber: '29871045',
      rentMonthly: 25000,
      depositAmount: 25000,
      startDate: '2026-12-01',
      endDate: '2027-11-30',
    });

    this.leases.push({
      id: 'lease_draft_urban_3b',
      template_id: 'STANDARD_12_MONTH',
      template_name: 'Standard 12-Month Fixed Residential Lease',
      property_id: 'prop_18k',
      property_title: 'Urban Heights Residence',
      property_address: '14 Parklands Avenue, Westlands, Nairobi',
      property_type: '1 Bedroom Apartment',
      unit_id: 'Unit 3B',
      landlord_id: 'landlord_peter',
      landlord_name: 'Peter Mwangi (Mwangi Properties Ltd)',
      tenant_id: 'user_ochieng',
      tenant_name: 'Brian Ochieng',
      tenant_email: 'brian.o@example.com',
      tenant_phone: '+254 733 456 789',
      tenant_id_number: '29871045',
      rent_monthly: 25000,
      deposit_amount: 25000,
      start_date: '2026-12-01',
      end_date: '2027-11-30',
      terms: 'Draft residential agreement awaiting landlord signature and dispatch.',
      agreement_document: draftDoc,
      status: 'DRAFT',
      landlord_signed_at: null,
      landlord_signature_data: null,
      landlord_signature_hash: null,
      signed_at: null,
      signature_data: null,
      signature_hash: null,
      created_at: '2026-11-05T09:00:00.000Z',
      updated_at: '2026-11-05T09:00:00.000Z',
    });

    // Invoices
    this.invoices.push({
      id: 'inv_nov_a4',
      invoice_number: 'INV-2026-11-A4',
      lease_id: 'lease_sunrise_a4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      property_id: 'prop_sunrise',
      unit_id: 'Unit A4',
      billing_month: '2026-11',
      due_date: '2026-11-01',
      amount: 18000,
      amount_due: 18000,
      service_charges: 0,
      total_amount: 18000,
      amount_paid: 18000,
      balance: 0,
      status: 'PAID',
      paid_at: '2026-10-31T14:23:00.000Z',
      created_at: '2026-10-25T00:00:00.000Z',
    });

    this.invoices.push({
      id: 'inv_oct_a4',
      invoice_number: 'INV-2026-10-A4',
      lease_id: 'lease_sunrise_a4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      property_id: 'prop_sunrise',
      unit_id: 'Unit A4',
      billing_month: '2026-10',
      due_date: '2026-10-01',
      amount: 18000,
      amount_due: 18000,
      service_charges: 0,
      total_amount: 18000,
      amount_paid: 18000,
      balance: 0,
      status: 'PAID',
      paid_at: '2026-09-30T10:11:00.000Z',
      created_at: '2026-09-25T00:00:00.000Z',
    });

    const threeDaysFromNowIso = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const currentBillingMonth = threeDaysFromNowIso.slice(0, 7);

    this.invoices.push({
      id: 'inv_dec_a4',
      invoice_number: `INV-${currentBillingMonth.replace('-', '')}-A4`,
      lease_id: 'lease_sunrise_a4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      property_id: 'prop_sunrise',
      unit_id: 'Unit A4',
      billing_month: currentBillingMonth,
      due_date: threeDaysFromNowIso,
      amount: 18000,
      amount_due: 18000,
      service_charges: 0,
      total_amount: 18000,
      amount_paid: 0,
      balance: 18000,
      status: 'PENDING',
      created_at: new Date().toISOString(),
    });

    this.invoices.push({
      id: 'inv_dec_b2',
      invoice_number: `INV-${currentBillingMonth.replace('-', '')}-B2`,
      lease_id: 'lease_sunrise_b2',
      tenant_id: 'user_wambui',
      tenant_name: 'Grace Wambui',
      property_id: 'prop_sunrise',
      unit_id: 'Unit B2',
      billing_month: currentBillingMonth,
      due_date: threeDaysFromNowIso,
      amount: 22000,
      amount_due: 22000,
      service_charges: 0,
      total_amount: 22000,
      amount_paid: 0,
      balance: 22000,
      status: 'PENDING',
      created_at: new Date().toISOString(),
    });

    // Reminders (Scene 87 & Automated Notifications)
    this.rentReminders.push({
      id: 'rem_nov_3days_due',
      lease_id: 'lease_sunrise_a4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      tenant_email: 'mohammed.k@example.com',
      invoice_id: 'inv_nov_a4',
      reminder_type: 'BEFORE_DUE_3_DAYS',
      days_before_due: 3,
      title: '⏰ Rent Due in 3 Days: Sunrise Apartments Unit A4',
      message: 'Your monthly rent of KSh 18,000 for Sunrise Apartments Unit A4 is due in 3 days on 1 November 2026. Avoid late fees by paying now.',
      amount: 18000,
      due_date: '2026-11-01',
      property_title: 'Sunrise Apartments',
      unit_id: 'Unit A4',
      deep_link: '#pay-rent?invoiceId=inv_nov_a4&amount=18000',
      push_sent: true,
      email_sent: true,
      email_recipient: 'mohammed.k@example.com',
      email_subject: '⏰ Upcoming Rent Reminder: KSh 18,000 Due in 3 Days - Sunrise Apartments Unit A4',
      email_html_body: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #0F766E 0%, #115E59 100%); padding: 32px 24px; text-align: center; color: #ffffff;">
            <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Roomee Nairobi</h1>
            <p style="margin: 6px 0 0; font-size: 13px; color: #ccfbf1; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">Automated Rent Reminder · 3 Days Notice</p>
          </div>
          <div style="padding: 32px 24px;">
            <p style="font-size: 15px; color: #1e293b; margin: 0 0 16px;">Dear <strong>Mohammed Kamau</strong>,</p>
            <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 24px;">
              This is an automated reminder that your rent for <strong>Sunrise Apartments (Unit A4)</strong> is due in <strong>3 days</strong> on <strong>1 November 2026</strong>.
            </p>
            <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                <span style="color: #64748b; font-size: 13px;">Property & Unit:</span>
                <strong style="color: #0f172a; font-size: 13px;">Sunrise Apartments — Unit A4</strong>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                <span style="color: #64748b; font-size: 13px;">Due Date:</span>
                <strong style="color: #0f172a; font-size: 13px;">1 November 2026 (3 days remaining)</strong>
              </div>
              <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px dashed #cbd5e1;">
                <span style="color: #0f172a; font-weight: 700; font-size: 14px;">Total Amount Due:</span>
                <strong style="color: #0f766e; font-size: 18px; font-weight: 800;">KSh 18,000</strong>
              </div>
            </div>
            <div style="text-align: center; margin: 32px 0;">
              <a href="#pay-rent?invoiceId=inv_nov_a4&amount=18000" style="display: inline-block; background: #0f766e; color: #ffffff; padding: 14px 32px; font-size: 15px; font-weight: 700; text-decoration: none; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(15, 118, 110, 0.3);">
                Pay Now (M-Pesa · Card · DPO) →
              </a>
              <p style="font-size: 11px; color: #94a3b8; margin-top: 10px;">
                Instant automated receipt generation & ledger confirmation upon payment.
              </p>
            </div>
          </div>
        </div>
      `,
      is_read: 0,
      sent_at: '2026-10-29T08:00:00.000Z',
    });

    this.rentReminders.push({
      id: 'rem_nov_due',
      lease_id: 'lease_sunrise_a4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      tenant_email: 'mohammed.k@example.com',
      invoice_id: 'inv_nov_a4',
      reminder_type: 'ON_DUE',
      days_before_due: 0,
      title: 'November 2026 Rent Settled ✓',
      message: 'Your November rent of KSh 18,000 for Sunrise Apartments Unit A4 is fully cleared. Thank you for timely payment!',
      amount: 18000,
      due_date: '2026-11-01',
      property_title: 'Sunrise Apartments',
      unit_id: 'Unit A4',
      deep_link: '#pay-rent?invoiceId=inv_nov_a4&amount=18000',
      push_sent: true,
      email_sent: true,
      is_read: 0,
      sent_at: '2026-11-01T08:00:00.000Z',
    });

    // Maintenance (Scene 89)
    this.maintenanceRequests.push({
      id: 'maint_01',
      property_id: 'prop_sunrise',
      property_title: 'Sunrise Apartments',
      unit_id: 'Unit A4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      tenant_phone: '+254 712 345 678',
      category: 'Plumbing',
      priority: 'Low',
      title: 'Kitchen Sink Tap Aerator & Valve Seepage',
      description: 'Scheduled semi-annual kitchen sink RO filter cartridge replacement and pressure regulator check.',
      status: 'CLOSED',
      photos: [
        'https://images.unsplash.com/photo-1585704032915-c3400ca199e7?auto=format&fit=crop&w=800&q=80',
      ],
      assigned_role: 'Caretaker',
      assigned_to_id: 'host_james',
      assigned_to_name: 'James K. (Building Caretaker)',
      assigned_to_phone: '+254 722 000 111',
      resolution_notes: 'New ceramic cartridge installed and flow tested at 4.2L/min without leaks.',
      completion_confirmed_by_tenant: true,
      completion_confirmed_at: '2026-10-16T12:00:00.000Z',
      tenant_rating: 5,
      tenant_feedback: 'Caretaker James was very responsive and resolved the issue neatly.',
      cost_tracking: {
        labor_cost: 800,
        parts_cost: 2400,
        total_cost: 3200,
        vendor_name: 'Nairobi Water Works Supplies',
        invoice_number: 'INV-NWW-8821',
        is_paid: true,
        payment_method: 'M-PESA',
        recorded_at: '2026-10-16T11:30:00.000Z',
      },
      created_at: '2026-10-15T10:00:00.000Z',
      updated_at: '2026-10-16T12:00:00.000Z',
    });

    this.maintenanceRequests.push({
      id: 'maint_02',
      property_id: 'prop_sunrise',
      property_title: 'Sunrise Apartments',
      unit_id: 'Unit A4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      tenant_phone: '+254 712 345 678',
      category: 'Electricity',
      priority: 'High',
      title: 'Instant Shower Water Heater Breaker Tripping',
      description: '32A MCB breaker on the sub-distribution panel trips intermittently when instant shower temperature knob is set to high.',
      status: 'IN_PROGRESS',
      photos: [
        'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80',
      ],
      assigned_role: 'Technician',
      assigned_to_id: 'tech_erick',
      assigned_to_name: 'Erick O. (Certified EPRA Electrician)',
      assigned_to_phone: '+254 733 444 555',
      scheduled_date: '2026-11-07 10:00 AM',
      resolution_notes: 'Inspected terminal blocks. Found loosened neutral connection and undersized 4mm cable run; replacing with 6mm flame-retardant cable.',
      cost_tracking: {
        labor_cost: 2500,
        parts_cost: 4800,
        total_cost: 7300,
        vendor_name: 'Kenya Electrical Distributors',
        invoice_number: 'KED-2026-4412',
        is_paid: false,
        payment_method: 'PENDING',
        recorded_at: '2026-11-05T15:00:00.000Z',
      },
      created_at: '2026-11-04T08:30:00.000Z',
      updated_at: '2026-11-05T14:20:00.000Z',
    });

    this.maintenanceRequests.push({
      id: 'maint_03',
      property_id: 'prop_sunrise',
      property_title: 'Sunrise Apartments',
      unit_id: 'Unit A4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      tenant_phone: '+254 712 345 678',
      category: 'Security',
      priority: 'Medium',
      room_or_area: 'Entry Door',
      broken_item: 'Smart Keypad Lock',
      title: 'Main Security Door Keypad Battery Indicator Flashing',
      description: 'Digital smart lock emits yellow battery alert chime on unlocking. Requires fresh lithium batteries.',
      status: 'OPEN',
      photos: [
        'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=800&q=80',
      ],
      assigned_caretaker: {
        id: 'host_james',
        name: 'James K.',
        role: 'Resident Caretaker',
        phone: '+254 722 000 111',
        responseTime: '15 mins',
      },
      caretaker_notified: true,
      caretaker_notified_at: '2026-11-06T09:15:00.000Z',
      caretaker_notification_id: 'mnotif_03',
      created_at: '2026-11-06T09:15:00.000Z',
      updated_at: '2026-11-06T09:15:00.000Z',
    });

    // Seed Ticket Messages
    this.maintenanceMessages.push({
      id: 'mmsg_01',
      ticket_id: 'maint_02',
      sender_role: 'TENANT',
      sender_name: 'Mohammed Kamau',
      content: 'Jambo, the breaker tripped twice this morning when warming bath water.',
      created_at: '2026-11-04T08:35:00.000Z',
    });

    this.maintenanceMessages.push({
      id: 'mmsg_02',
      ticket_id: 'maint_02',
      sender_role: 'LANDLORD',
      sender_name: 'Peter Mwangi (Landlord)',
      content: 'Received Mohammed. Assigning EPRA technician Erick O. to upgrade the line to heavy-duty 6mm cabling.',
      created_at: '2026-11-04T09:10:00.000Z',
    });

    this.maintenanceMessages.push({
      id: 'mmsg_03',
      ticket_id: 'maint_02',
      sender_role: 'TECHNICIAN',
      sender_name: 'Erick O. (Technician)',
      content: 'Hi Mohammed, I will arrive at Unit A4 tomorrow Saturday at 10:00 AM with the replacement cable spool and 40A isolator switch.',
      created_at: '2026-11-05T14:25:00.000Z',
    });

    // Seed History Events
    this.maintenanceHistory.push({
      id: 'mhist_01',
      ticket_id: 'maint_02',
      action: 'CREATED',
      actor_name: 'Mohammed Kamau',
      actor_role: 'TENANT',
      details: 'Reported issue: Instant Shower Water Heater Breaker Tripping (Priority: High)',
      timestamp: '2026-11-04T08:30:00.000Z',
    });

    this.maintenanceHistory.push({
      id: 'mhist_02',
      ticket_id: 'maint_02',
      action: 'ASSIGNED',
      actor_name: 'Peter Mwangi',
      actor_role: 'LANDLORD',
      details: 'Assigned to Technician Erick O. (+254 733 444 555) for inspection on 2026-11-07 10:00 AM',
      timestamp: '2026-11-04T09:10:00.000Z',
    });

    this.maintenanceHistory.push({
      id: 'mhist_03',
      ticket_id: 'maint_02',
      action: 'STATUS_UPDATED',
      actor_name: 'Erick O.',
      actor_role: 'TECHNICIAN',
      details: 'Status updated to IN_PROGRESS. Cable sizing diagnostic completed.',
      timestamp: '2026-11-05T14:20:00.000Z',
    });

    this.maintenanceHistory.push({
      id: 'mhist_04',
      ticket_id: 'maint_02',
      action: 'COST_RECORDED',
      actor_name: 'Peter Mwangi',
      actor_role: 'LANDLORD',
      details: 'Estimated cost recorded: Labor KSh 2,500 + Parts KSh 4,800 = Total KSh 7,300 (Vendor: Kenya Electrical Distributors)',
      timestamp: '2026-11-05T15:00:00.000Z',
    });

    // Seed Notifications
    this.maintenanceNotifications.push({
      id: 'mnotif_01',
      ticket_id: 'maint_02',
      recipient_role: 'TENANT',
      recipient_id: 'user_mohammed',
      title: 'Technician Assigned',
      message: 'Technician Erick O. was assigned to your Instant Shower ticket. Visit: Sat 10:00 AM.',
      type: 'ASSIGNED',
      is_read: false,
      created_at: '2026-11-04T09:10:00.000Z',
    });

    this.maintenanceNotifications.push({
      id: 'mnotif_02',
      ticket_id: 'maint_03',
      recipient_role: 'LANDLORD',
      recipient_id: 'landlord_peter',
      title: 'New Maintenance Request',
      message: 'Mohammed Kamau reported "Main Security Door Keypad Battery Indicator Flashing" for Unit A4.',
      type: 'STATUS_CHANGE',
      is_read: false,
      created_at: '2026-11-06T09:15:00.000Z',
    });

    this.maintenanceNotifications.push({
      id: 'mnotif_03',
      ticket_id: 'maint_03',
      recipient_role: 'CARETAKER',
      recipient_id: 'host_james',
      title: 'Unit A4 Maintenance Alert · Smart Keypad Lock',
      message: 'Mohammed Kamau reported a Security issue in Entry Door (Unit A4): Main Security Door Keypad Battery Indicator Flashing.',
      type: 'CARETAKER_ALERT',
      is_read: false,
      metadata: {
        property_title: 'Sunrise Apartments',
        unit_id: 'Unit A4',
        room_or_area: 'Entry Door',
        broken_item: 'Smart Keypad Lock',
        priority: 'Medium',
        photo_count: 1,
        thumbnail_url: 'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=800&q=80',
        tenant_name: 'Mohammed Kamau',
        tenant_phone: '+254 712 345 678',
      },
      created_at: '2026-11-06T09:15:00.000Z',
    });

    // Seed Move-In Condition Intake Report (Sunrise Apartments Unit A4)
    const seededRooms = createDefaultMoveInRooms();
    seededRooms[0] = {
      ...seededRooms[0],
      condition_status: 'GOOD',
      notes: 'Freshly painted walls and clean porcelain floor tiles documented during move-in key handover.',
      photos: [
        {
          id: 'cphoto_liv_01',
          url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
          caption: 'Living room walls, natural light & floor finish at intake',
          captured_at: '2026-11-05T09:15:00.000Z',
        },
      ],
      last_updated_at: '2026-11-05T09:15:00.000Z',
    };
    seededRooms[3] = {
      ...seededRooms[3],
      condition_status: 'DEFECT_FOUND',
      checklist_items: [
        { id: 'chk_bath_shower', label: 'Instant shower & mixer valve working safely', ok: true },
        { id: 'chk_bath_wc', label: 'Cistern flush & basin seal leak-free', ok: false },
        { id: 'chk_bath_grout', label: 'Tile grout & extractor vent clean', ok: true },
      ],
      notes: 'Noted slow moisture bead under washbasin P-trap nut when running cold tap continuously.',
      photos: [
        {
          id: 'cphoto_bath_01',
          url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=900&q=80',
          caption: 'Washbasin trap & tile surround photo',
          captured_at: '2026-11-05T09:22:00.000Z',
        },
      ],
      defects: [
        {
          id: 'def_bath_ptrap_01',
          room_id: 'room_bathroom',
          room_name: 'Bathroom & Plumbing',
          title: 'Washbasin P-trap washer weeping slightly',
          category: 'Plumbing',
          severity: 'Minor',
          description: 'Slow drip from lower slip-nut washer under bathroom sink during intake water test.',
          photos: [
            'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=900&q=80',
          ],
          status: 'OPEN',
          reported_at: '2026-11-05T09:24:00.000Z',
          updated_at: '2026-11-05T09:24:00.000Z',
        },
      ],
      last_updated_at: '2026-11-05T09:24:00.000Z',
    };

    this.conditionReports.push({
      id: 'cond_sunrise_a4_2026',
      lease_id: 'lease_sunrise_a4',
      property_id: 'prop_sunrise',
      property_title: 'Sunrise Apartments',
      unit_id: 'Unit A4',
      tenant_id: 'user_mohammed',
      tenant_name: 'Mohammed Kamau',
      tenant_phone: '+254 712 345 678',
      landlord_id: 'landlord_peter',
      landlord_name: 'Peter Mwangi (Sunrise Properties Ltd)',
      inspection_date: new Date().toISOString().slice(0, 10),
      meter_readings: {
        electricity: 'KPLC-1420988 (42.5 kWh)',
        water: 'NWSC-A4-0194',
        keys_handed_over: 3,
      },
      general_notes: 'Living room and bathroom inspected; remaining rooms ready for photo capture before final sign-off.',
      status: 'IN_PROGRESS',
      tenant_signed_at: null,
      landlord_acknowledged_at: null,
      landlord_review_notes: null,
      rooms: seededRooms,
      created_at: '2026-11-05T09:10:00.000Z',
      updated_at: '2026-11-05T09:24:00.000Z',
    });

    // Messages
    this.tenantMessages.push({
      id: 'msg_01',
      tenant_id: 'user_mohammed',
      sender_role: 'CARETAKER',
      sender_name: 'Caretaker James K.',
      content: 'Jambo Mohammed! Confirming the backup generator servicing for Sunrise Apartments is complete.',
      text: 'Jambo Mohammed! Confirming the backup generator servicing for Sunrise Apartments is complete.',
      created_at: '2026-11-03T09:15:00.000Z',
    });

    // Seed Caretaker Roster & Initial On-Call Emergency Shift Calendar
    this.caretakerRoster = [
      {
        id: 'host_james',
        name: 'James K.',
        role: 'Resident Caretaker',
        phone: '+254 722 000 111',
        property_ids: ['prop_sunrise', 'prop_18k'],
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
      },
      {
        id: 'host_elena',
        name: 'Elena Kiprop',
        role: 'Senior Caretaker',
        phone: '+254 711 450 220',
        property_ids: ['prop_18k', 'prop_sunrise'],
        avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80',
      },
      {
        id: 'host_marcus',
        name: 'Marcus Kamau',
        role: 'Night Watch Caretaker',
        phone: '+254 733 502 119',
        property_ids: ['prop_sunrise', 'prop_18k'],
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
      },
    ];

    const todayDate = new Date();
    const formatIsoDate = (offsetDays: number) => {
      const d = new Date(todayDate);
      d.setDate(d.getDate() + offsetDays);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };
    const nowIsoShift = todayDate.toISOString();
    const currentHour = todayDate.getHours();
    const jamesDayStart = Math.min(8, currentHour);
    const jamesDayEnd = Math.max(18, Math.min(24, currentHour + 2));

    this.caretakerShifts = [
      {
        id: 'cshift_seed_today_james',
        caretaker_id: 'host_james',
        caretaker_name: 'James K.',
        caretaker_role: 'Resident Caretaker',
        caretaker_phone: '+254 722 000 111',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        date_iso: formatIsoDate(0),
        start_hour: jamesDayStart,
        end_hour: jamesDayEnd,
        shift_label: 'Primary Day On-Call',
        is_on_call: true,
        instant_emergency_sms: true,
        instant_emergency_push: true,
        notes: 'On-site at Sunrise Apartments block A–B for water, power & smart-lock emergencies.',
        created_at: nowIsoShift,
        updated_at: nowIsoShift,
      },
      {
        id: 'cshift_seed_today_marcus',
        caretaker_id: 'host_marcus',
        caretaker_name: 'Marcus Kamau',
        caretaker_role: 'Night Watch Caretaker',
        caretaker_phone: '+254 733 502 119',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        date_iso: formatIsoDate(0),
        start_hour: Math.max(jamesDayEnd, 18),
        end_hour: 24,
        shift_label: 'Night Watch',
        is_on_call: true,
        instant_emergency_sms: true,
        instant_emergency_push: true,
        notes: 'After-hours plumbing & security rapid response.',
        created_at: nowIsoShift,
        updated_at: nowIsoShift,
      },
      {
        id: 'cshift_seed_today_elena_silveroak',
        caretaker_id: 'host_elena',
        caretaker_name: 'Elena Kiprop',
        caretaker_role: 'Senior Caretaker',
        caretaker_phone: '+254 711 450 220',
        property_id: 'prop_18k',
        property_title: 'Silver Oak Residency',
        date_iso: formatIsoDate(0),
        start_hour: 6,
        end_hour: 22,
        shift_label: 'Full Day On-Call',
        is_on_call: true,
        instant_emergency_sms: true,
        instant_emergency_push: true,
        notes: 'Covers Kilimani Silver Oak emergency maintenance escalation.',
        created_at: nowIsoShift,
        updated_at: nowIsoShift,
      },
      {
        id: 'cshift_seed_tomorrow_james',
        caretaker_id: 'host_james',
        caretaker_name: 'James K.',
        caretaker_role: 'Resident Caretaker',
        caretaker_phone: '+254 722 000 111',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        date_iso: formatIsoDate(1),
        start_hour: 6,
        end_hour: 18,
        shift_label: 'Morning & Afternoon',
        is_on_call: true,
        instant_emergency_sms: true,
        instant_emergency_push: true,
        created_at: nowIsoShift,
        updated_at: nowIsoShift,
      },
      {
        id: 'cshift_seed_day2_elena',
        caretaker_id: 'host_elena',
        caretaker_name: 'Elena Kiprop',
        caretaker_role: 'Senior Caretaker',
        caretaker_phone: '+254 711 450 220',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        date_iso: formatIsoDate(2),
        start_hour: 8,
        end_hour: 20,
        shift_label: 'Relief Day Coverage',
        is_on_call: true,
        instant_emergency_sms: true,
        instant_emergency_push: true,
        created_at: nowIsoShift,
        updated_at: nowIsoShift,
      },
      {
        id: 'cshift_seed_day3_james',
        caretaker_id: 'host_james',
        caretaker_name: 'James K.',
        caretaker_role: 'Resident Caretaker',
        caretaker_phone: '+254 722 000 111',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        date_iso: formatIsoDate(3),
        start_hour: 0,
        end_hour: 24,
        shift_label: '24h Weekend Standby',
        is_on_call: true,
        instant_emergency_sms: true,
        instant_emergency_push: true,
        created_at: nowIsoShift,
        updated_at: nowIsoShift,
      },
    ];

    // Seed Visitor Parking Bays (V-01 through V-06 at Sunrise Apartments)
    this.visitorParkingBays = [
      {
        id: 'bay_v01',
        slot_code: 'V-01',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        zone_label: 'Main Gate Courtyard',
        status: 'AVAILABLE',
      },
      {
        id: 'bay_v02',
        slot_code: 'V-02',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        zone_label: 'Main Gate Courtyard',
        status: 'AVAILABLE',
      },
      {
        id: 'bay_v03',
        slot_code: 'V-03',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        zone_label: 'Block A Covered',
        status: 'AVAILABLE',
      },
      {
        id: 'bay_v04',
        slot_code: 'V-04',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        zone_label: 'Block A Covered',
        status: 'AVAILABLE',
      },
      {
        id: 'bay_v05',
        slot_code: 'V-05',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        zone_label: 'East Perimeter',
        status: 'AVAILABLE',
      },
      {
        id: 'bay_v06',
        slot_code: 'V-06',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        zone_label: 'East Perimeter',
        status: 'AVAILABLE',
      },
    ];

    const todayStr = formatIsoDate(0);
    this.visitorParkingRequests = [
      {
        id: 'vpark_seed_01',
        permit_code: 'PENDING',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        unit_id: 'Unit A4',
        tenant_id: 'user_mohammed',
        tenant_name: 'Mohammed Kamau',
        tenant_phone: '+254712345678',
        visitor_name: 'Brian Otieno',
        visitor_phone: '+254723901122',
        vehicle_plate: 'KDK 418M',
        vehicle_model: 'Toyota Fielder (Silver)',
        arrival_date: todayStr,
        arrival_time: '14:30',
        duration_hours: 4,
        valid_until_label: `${todayStr} 18:30`,
        requested_slot_id: 'bay_v02',
        status: 'PENDING_APPROVAL',
        sms_dispatched: false,
        sms_send_count: 0,
        notes: 'Family lunch visit — arriving at the main gate.',
        created_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
      },
      {
        id: 'vpark_seed_02',
        permit_code: 'PRM-7410',
        property_id: 'prop_sunrise',
        property_title: 'Sunrise Apartments',
        unit_id: 'Unit B2',
        tenant_id: 'tenant_grace_b2',
        tenant_name: 'Grace Muthoni',
        tenant_phone: '+254720554433',
        visitor_name: 'Dr. Samuel Njoroge',
        visitor_phone: '+254711889900',
        vehicle_plate: 'KDG 892X',
        vehicle_model: 'Mazda CX-5 (Grey)',
        arrival_date: todayStr,
        arrival_time: '11:00',
        duration_hours: 6,
        valid_until_label: `${todayStr} 17:00`,
        assigned_slot_id: 'bay_v01',
        assigned_slot_code: 'V-01',
        status: 'PERMIT_ISSUED',
        sms_dispatched: true,
        sms_gateway: 'SANDBOX',
        sms_status: 'SANDBOX_LOGGED',
        sms_message_id: 'sms_seed_prm7410',
        sms_preview: `Roomee Parking Permit PRM-7410: Dr. Samuel Njoroge, Bay V-01 at Sunrise Apartments (Host Unit B2) is reserved for KDG 892X until ${todayStr} 17:00. Present this SMS at gate.`,
        sms_sent_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
        sms_send_count: 1,
        approved_by: 'James K. (Caretaker)',
        approved_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
        created_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        updated_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
      },
    ];

    // Seed Roomee Referrals & Rent Discount Credits
    this.tenantReferralCodes.set('user_mohammed', 'ROOMEE-MK381');
    this.tenantReferrals = [
      {
        id: 'ref_seed_01',
        referrer_tenant_id: 'user_mohammed',
        referral_code: 'ROOMEE-MK381',
        referee_name: 'Amina Hassan',
        referee_phone: '+254721448899',
        target_property_title: 'Sunrise Apartments',
        unit_assigned: 'Unit B3',
        status: 'MOVE_IN_VERIFIED',
        credit_amount: 2500,
        credit_applied: true,
        credit_ledger_id: 'crd_seed_01',
        applied_invoice_id: 'inv_dec_a4',
        created_at: new Date(Date.now() - 9 * 86_400_000).toISOString(),
        verified_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      },
      {
        id: 'ref_seed_02',
        referrer_tenant_id: 'user_mohammed',
        referral_code: 'ROOMEE-MK381',
        referee_name: 'Daniel Kipchoge',
        referee_phone: '+254714882210',
        target_property_title: 'Silver Oak Residency',
        unit_assigned: 'Unit 4C (Hold)',
        status: 'TOUR_BOOKED',
        credit_amount: 2500,
        credit_applied: false,
        created_at: new Date(Date.now() - 3 * 86_400_000).toISOString(),
      },
      {
        id: 'ref_seed_03',
        referrer_tenant_id: 'user_mohammed',
        referral_code: 'ROOMEE-MK381',
        referee_name: 'Faith Wanjiru',
        referee_phone: '+254705663311',
        target_property_title: 'Sunrise Apartments',
        status: 'INVITED',
        credit_amount: 2500,
        credit_applied: false,
        created_at: new Date(Date.now() - 86_400_000).toISOString(),
      },
    ];

    this.tenantRentCredits = [
      {
        id: 'crd_seed_01',
        tenant_id: 'user_mohammed',
        referral_id: 'ref_seed_01',
        referee_name: 'Amina Hassan',
        amount: 2500,
        currency: 'KES',
        status: 'APPLIED_TO_INVOICE',
        applied_invoice_id: 'inv_dec_a4',
        applied_invoice_number: `INV-${currentBillingMonth.replace('-', '')}-A4`,
        credit_reference: 'RM-CRD-MK381-01',
        description: 'Move-in verified referral discount automatically credited toward next rent invoice.',
        created_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      },
    ];
    this.applyCreditAmountToOpenInvoices('user_mohammed', 2500);

    this.tenantAutoPayMandates.set('user_mohammed', {
      tenant_id: 'user_mohammed',
      enabled: false,
      payment_method: 'mpesa',
      mpesa_phone: '+254712345678',
      card_brand: 'Visa',
      card_last4: '4242',
      card_expiry: '08/29',
      cardholder_name: 'Mohammed Kamau',
      debit_day_of_month: 1,
      apply_referral_credits: true,
      monthly_rent_cap: 18000,
      mandate_reference: 'RM-AP-MK381',
      next_debit_date: this.computeNextDebitDate(1),
      authorization_consent: false,
      updated_at: new Date().toISOString(),
    });

    // Transactions (Derived Backend Records for Roomee Enterprise Finance)
    this.transactions.push({
      id: 'tx_mpesa_01',
      reference: 'RM-TX-MPESA-84912',
      internal_reference: 'RM-TX-MPESA-84912',
      provider: 'mpesa',
      provider_reference: 'SJH7892KLM',
      purpose: 'RENT',
      customer_id: 'user_mohammed',
      customer_name: 'Mohammed Kamau',
      customer_phone: '+254712345678',
      property_id: 'prop_sunrise',
      unit_id: 'Unit A4',
      beneficiary_type: 'LANDLORD',
      beneficiary_id: 'landlord_peter',
      amount: 18000,
      currency: 'KES',
      processing_fee: 120,
      platform_fee: 450,
      net_amount: 17430,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-01T14:23:00.000Z',
      created_at: '2026-11-01T14:22:00.000Z',
      updated_at: '2026-11-01T14:23:00.000Z',
      metadata: { invoiceId: 'inv_nov_a4', receiptNo: 'RCT-2026-11-84912' },
    });

    this.transactions.push({
      id: 'tx_dep_01',
      reference: 'RM-TX-DEP-41029',
      internal_reference: 'RM-TX-DEP-41029',
      provider: 'mpesa',
      provider_reference: 'SJG4019DEP',
      purpose: 'SECURITY_DEPOSIT',
      customer_id: 'user_mohammed',
      customer_name: 'Mohammed Kamau',
      customer_phone: '+254712345678',
      property_id: 'prop_sunrise',
      unit_id: 'Unit A4',
      beneficiary_type: 'LANDLORD',
      beneficiary_id: 'landlord_peter',
      amount: 18000,
      currency: 'KES',
      processing_fee: 120,
      platform_fee: 0,
      net_amount: 18000,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-01T10:12:00.000Z',
      created_at: '2026-11-01T10:10:00.000Z',
      updated_at: '2026-11-01T10:12:00.000Z',
      metadata: {
        receiptNo: 'ESC-2026-11-41029',
        escrowAccount: 'Roomee Fiduciary Escrow',
        leaseId: 'lease_sunrise_a4',
      },
    });

    this.transactions.push({
      id: 'tx_paystack_01',
      reference: 'RM-TX-PSTK-98214',
      internal_reference: 'RM-TX-PSTK-98214',
      provider: 'paystack',
      provider_reference: 'pstk_ref_98214_abx',
      purpose: 'RENT',
      customer_id: 'user_wambui',
      customer_name: 'Grace Wambui',
      customer_phone: '+254722998811',
      property_id: 'prop_parkview',
      unit_id: 'Unit B2',
      amount: 22000,
      currency: 'KES',
      processing_fee: 330,
      platform_fee: 550,
      net_amount: 21120,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-02T10:15:00.000Z',
      created_at: '2026-11-02T10:14:00.000Z',
      updated_at: '2026-11-02T10:15:00.000Z',
      metadata: { invoiceId: 'inv_nov_b2', receiptNo: 'RCT-2026-11-98214' },
    });

    this.transactions.push({
      id: 'tx_dpo_02',
      reference: 'RM-TX-DPO-20491',
      internal_reference: 'RM-TX-DPO-20491',
      provider: 'dpopay',
      provider_reference: 'DPO-TRX-20491',
      purpose: 'RENT',
      customer_id: 'user_david',
      customer_name: 'David Kiprop',
      customer_phone: '+254733445566',
      property_id: 'prop_alnoor',
      unit_id: 'Unit 12',
      amount: 35000,
      currency: 'KES',
      processing_fee: 525,
      platform_fee: 875,
      net_amount: 33600,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-03T09:40:00.000Z',
      created_at: '2026-11-03T09:38:00.000Z',
      updated_at: '2026-11-03T09:40:00.000Z',
      metadata: { invoiceId: 'inv_nov_u12', receiptNo: 'RCT-2026-11-20491' },
    });

    this.transactions.push({
      id: 'tx_mpesa_04',
      reference: 'RM-TX-MPESA-39012',
      internal_reference: 'RM-TX-MPESA-39012',
      provider: 'mpesa',
      provider_reference: 'SKL45678OP',
      purpose: 'RENT',
      customer_id: 'user_sarah',
      customer_name: 'Sarah Otieno',
      customer_phone: '+254701234567',
      property_id: 'prop_sunrise',
      unit_id: 'Unit C1',
      beneficiary_type: 'LANDLORD',
      beneficiary_id: 'landlord_peter',
      amount: 16500,
      currency: 'KES',
      processing_fee: 110,
      platform_fee: 412,
      net_amount: 15978,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-04T11:20:00.000Z',
      created_at: '2026-11-04T11:18:00.000Z',
      updated_at: '2026-11-04T11:20:00.000Z',
    });

    this.transactions.push({
      id: 'tx_bank_01',
      reference: 'RM-TX-BANK-55102',
      internal_reference: 'RM-TX-BANK-55102',
      provider: 'bank_transfer',
      provider_reference: 'EQT-FT-5510294',
      purpose: 'RENT',
      customer_id: 'user_john',
      customer_name: 'John Mwangi',
      customer_phone: '+254711889900',
      property_id: 'prop_parkview',
      unit_id: 'Penthouse 4',
      amount: 45000,
      currency: 'KES',
      processing_fee: 150,
      platform_fee: 1125,
      net_amount: 43725,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-05T15:00:00.000Z',
      created_at: '2026-11-05T14:45:00.000Z',
      updated_at: '2026-11-05T15:00:00.000Z',
    });

    this.transactions.push({
      id: 'tx_mpesa_05',
      reference: 'RM-TX-MPESA-66190',
      internal_reference: 'RM-TX-MPESA-66190',
      provider: 'mpesa',
      provider_reference: 'SQW990011Z',
      purpose: 'RENT',
      customer_id: 'user_faith',
      customer_name: 'Faith Njeri',
      customer_phone: '+254799887766',
      property_id: 'prop_alnoor',
      unit_id: 'Unit 3B',
      amount: 20000,
      currency: 'KES',
      processing_fee: 130,
      platform_fee: 500,
      net_amount: 19370,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-08T12:00:00.000Z',
      created_at: '2026-11-08T11:58:00.000Z',
      updated_at: '2026-11-08T12:00:00.000Z',
    });

    this.transactions.push({
      id: 'tx_stripe_01',
      reference: 'RM-TX-STRP-77291',
      internal_reference: 'RM-TX-STRP-77291',
      provider: 'stripe',
      provider_reference: 'pi_3MtwBwLkdIwHu7ix28qBg5GQ',
      purpose: 'RENT',
      customer_id: 'user_marcus',
      customer_name: 'Marcus Vance',
      customer_phone: '+14155552671',
      customer_email: 'marcus.vance@expat-housing.org',
      property_id: 'prop_alnoor',
      unit_id: 'Unit 7A',
      amount: 350,
      currency: 'USD',
      processing_fee: 10.15,
      platform_fee: 10.5,
      net_amount: 329.35,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-09T08:30:00.000Z',
      created_at: '2026-11-09T08:28:00.000Z',
      updated_at: '2026-11-09T08:30:00.000Z',
    });

    this.transactions.push({
      id: 'tx_mpesa_07',
      reference: 'RM-TX-MPESA-88410',
      internal_reference: 'RM-TX-MPESA-88410',
      provider: 'mpesa',
      provider_reference: 'SRT554433X',
      purpose: 'RENT',
      customer_id: 'user_kevin',
      customer_name: 'Kevin Mutua',
      customer_phone: '+254720112233',
      property_id: 'prop_sunrise',
      unit_id: 'Unit B1',
      beneficiary_type: 'LANDLORD',
      beneficiary_id: 'landlord_peter',
      amount: 18000,
      currency: 'KES',
      processing_fee: 120,
      platform_fee: 450,
      net_amount: 17430,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-10T16:10:00.000Z',
      created_at: '2026-11-10T16:08:00.000Z',
      updated_at: '2026-11-10T16:10:00.000Z',
    });

    this.transactions.push({
      id: 'tx_mpesa_08',
      reference: 'RM-TX-MPESA-99321',
      internal_reference: 'RM-TX-MPESA-99321',
      provider: 'mpesa',
      provider_reference: 'SSV112233M',
      purpose: 'RENT',
      customer_id: 'user_alice',
      customer_name: 'Alice Wanjiku',
      customer_phone: '+254705544332',
      property_id: 'prop_parkview',
      unit_id: 'Unit Studio 2',
      amount: 15000,
      currency: 'KES',
      processing_fee: 100,
      platform_fee: 375,
      net_amount: 14525,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-11T09:15:00.000Z',
      created_at: '2026-11-11T09:12:00.000Z',
      updated_at: '2026-11-11T09:15:00.000Z',
    });

    // Reservation Fees (100% Roomee Platform Revenue)
    this.transactions.push({
      id: 'tx_dpo_01',
      reference: 'RM-TX-DPO-10492',
      internal_reference: 'RM-TX-DPO-10492',
      provider: 'dpopay',
      provider_reference: 'DPO-TRX-10492',
      purpose: 'RESERVATION',
      customer_id: 'user_ochieng',
      customer_name: 'Brian Ochieng',
      customer_phone: '+254718223344',
      amount: 1500,
      currency: 'KES',
      processing_fee: 45,
      platform_fee: 1500,
      net_amount: 1455,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-02T16:31:00.000Z',
      created_at: '2026-11-02T16:30:00.000Z',
      updated_at: '2026-11-02T16:31:00.000Z',
    });

    this.transactions.push({
      id: 'tx_mpesa_02',
      reference: 'RM-TX-MPESA-22910',
      internal_reference: 'RM-TX-MPESA-22910',
      provider: 'mpesa',
      provider_reference: 'SJH334455P',
      purpose: 'RESERVATION',
      customer_id: 'user_maya',
      customer_name: 'Maya Wanjiku',
      customer_phone: '+254722334455',
      amount: 2000,
      currency: 'KES',
      processing_fee: 30,
      platform_fee: 2000,
      net_amount: 1970,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-06T14:00:00.000Z',
      created_at: '2026-11-06T13:58:00.000Z',
      updated_at: '2026-11-06T14:00:00.000Z',
    });

    this.transactions.push({
      id: 'tx_pstk_03',
      reference: 'RM-TX-PSTK-33819',
      internal_reference: 'RM-TX-PSTK-33819',
      provider: 'paystack',
      provider_reference: 'pstk_ref_33819_kbt',
      purpose: 'RESERVATION',
      customer_id: 'user_daniel',
      customer_name: 'Daniel Kibet',
      customer_phone: '+254719887766',
      amount: 1500,
      currency: 'KES',
      processing_fee: 25,
      platform_fee: 1500,
      net_amount: 1475,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-09T17:45:00.000Z',
      created_at: '2026-11-09T17:42:00.000Z',
      updated_at: '2026-11-09T17:45:00.000Z',
    });

    this.transactions.push({
      id: 'tx_stripe_02',
      reference: 'RM-TX-STRP-44910',
      internal_reference: 'RM-TX-STRP-44910',
      provider: 'stripe',
      provider_reference: 'pi_3NuqL9LkdIwHu7ix11bAa2BC',
      purpose: 'RESERVATION',
      customer_id: 'user_elena',
      customer_name: 'Elena Rostova',
      customer_phone: '+447911123456',
      amount: 20,
      currency: 'USD',
      processing_fee: 0.88,
      platform_fee: 20,
      net_amount: 19.12,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-10T11:00:00.000Z',
      created_at: '2026-11-10T10:58:00.000Z',
      updated_at: '2026-11-10T11:00:00.000Z',
    });

    // Subscriptions (100% Roomee Platform Revenue)
    this.transactions.push({
      id: 'tx_sub_01',
      reference: 'RM-TX-SUB-55012',
      internal_reference: 'RM-TX-SUB-55012',
      provider: 'mpesa',
      provider_reference: 'SUB_MP_55012',
      purpose: 'SUBSCRIPTION',
      customer_id: 'landlord_ahmed',
      customer_name: 'Ahmed Al-Noor (Landlord Pro Plan)',
      customer_phone: '+254711223344',
      amount: 3500,
      currency: 'KES',
      processing_fee: 50,
      platform_fee: 3500,
      net_amount: 3450,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-01T08:00:00.000Z',
      created_at: '2026-11-01T07:55:00.000Z',
      updated_at: '2026-11-01T08:00:00.000Z',
    });

    this.transactions.push({
      id: 'tx_sub_02',
      reference: 'RM-TX-SUB-66103',
      internal_reference: 'RM-TX-SUB-66103',
      provider: 'paystack',
      provider_reference: 'SUB_PSTK_66103',
      purpose: 'SUBSCRIPTION',
      customer_id: 'agency_oakwood',
      customer_name: 'Oakwood Property Agency (Enterprise)',
      customer_phone: '+254722556677',
      amount: 12000,
      currency: 'KES',
      processing_fee: 180,
      platform_fee: 12000,
      net_amount: 11820,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-03T10:00:00.000Z',
      created_at: '2026-11-03T09:55:00.000Z',
      updated_at: '2026-11-03T10:00:00.000Z',
    });

    this.transactions.push({
      id: 'tx_sub_03',
      reference: 'RM-TX-SUB-77214',
      internal_reference: 'RM-TX-SUB-77214',
      provider: 'stripe',
      provider_reference: 'sub_1O834kLkdIwHu7ix',
      purpose: 'SUBSCRIPTION',
      customer_id: 'agency_global_habitat',
      customer_name: 'Global Habitat Expat Realty (Pro Annual)',
      customer_phone: '+14155559812',
      amount: 80,
      currency: 'USD',
      processing_fee: 2.62,
      platform_fee: 80,
      net_amount: 77.38,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-05T14:30:00.000Z',
      created_at: '2026-11-05T14:25:00.000Z',
      updated_at: '2026-11-05T14:30:00.000Z',
    });

    this.transactions.push({
      id: 'tx_sub_04',
      reference: 'RM-TX-SUB-88325',
      internal_reference: 'RM-TX-SUB-88325',
      provider: 'mpesa',
      provider_reference: 'SUB_MP_88325',
      purpose: 'SUBSCRIPTION',
      customer_id: 'landlord_peter',
      customer_name: 'Peter Mwangi (Starter Plan)',
      customer_phone: '+254733112233',
      amount: 1500,
      currency: 'KES',
      processing_fee: 25,
      platform_fee: 1500,
      net_amount: 1475,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-07T09:00:00.000Z',
      created_at: '2026-11-07T08:58:00.000Z',
      updated_at: '2026-11-07T09:00:00.000Z',
    });

    // Featured Listings & Paid Promotions (Scene 93)
    this.transactions.push({
      id: 'tx_promo_01',
      reference: 'RM-TX-PROMO-99011',
      internal_reference: 'RM-TX-PROMO-99011',
      provider: 'mpesa',
      provider_reference: 'PRM_MP_99011',
      purpose: 'FEATURED_LISTING',
      customer_id: 'landlord_ahmed',
      customer_name: 'Ahmed Al-Noor (Featured Listing - Unit B2)',
      customer_phone: '+254711223344',
      amount: 4500,
      currency: 'KES',
      processing_fee: 65,
      platform_fee: 4500,
      net_amount: 4435,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-04T12:00:00.000Z',
      created_at: '2026-11-04T11:58:00.000Z',
      updated_at: '2026-11-04T12:00:00.000Z',
    });

    this.transactions.push({
      id: 'tx_promo_02',
      reference: 'RM-TX-PROMO-99022',
      internal_reference: 'RM-TX-PROMO-99022',
      provider: 'paystack',
      provider_reference: 'PRM_PSTK_99022',
      purpose: 'FEATURED_LISTING',
      customer_id: 'landlord_sunrise',
      customer_name: 'Sunrise Holdings (Priority Exposure - 14 Days)',
      customer_phone: '+254722998811',
      amount: 7500,
      currency: 'KES',
      processing_fee: 110,
      platform_fee: 7500,
      net_amount: 7390,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-07T15:20:00.000Z',
      created_at: '2026-11-07T15:18:00.000Z',
      updated_at: '2026-11-07T15:20:00.000Z',
    });

    this.transactions.push({
      id: 'tx_promo_03',
      reference: 'RM-TX-PROMO-99033',
      internal_reference: 'RM-TX-PROMO-99033',
      provider: 'mpesa',
      provider_reference: 'PRM_MP_99033',
      purpose: 'FEATURED_LISTING',
      customer_id: 'landlord_westlands',
      customer_name: 'Westlands Heights (Area Promotion - Parklands)',
      customer_phone: '+254733445566',
      amount: 3000,
      currency: 'KES',
      processing_fee: 45,
      platform_fee: 3000,
      net_amount: 2955,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-09T13:40:00.000Z',
      created_at: '2026-11-09T13:38:00.000Z',
      updated_at: '2026-11-09T13:40:00.000Z',
    });

    // Viewing Fees
    this.transactions.push({
      id: 'tx_view_01',
      reference: 'RM-TX-VIEW-11029',
      internal_reference: 'RM-TX-VIEW-11029',
      provider: 'mpesa',
      provider_reference: 'VEW_MP_11029',
      purpose: 'VIEWING_FEE',
      customer_id: 'hunter_collins',
      customer_name: 'Collins Kiprono',
      customer_phone: '+254711334455',
      amount: 500,
      currency: 'KES',
      processing_fee: 10,
      platform_fee: 100,
      net_amount: 490,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-05T10:00:00.000Z',
      created_at: '2026-11-05T09:58:00.000Z',
      updated_at: '2026-11-05T10:00:00.000Z',
    });

    this.transactions.push({
      id: 'tx_view_02',
      reference: 'RM-TX-VIEW-22038',
      internal_reference: 'RM-TX-VIEW-22038',
      provider: 'mpesa',
      provider_reference: 'VEW_MP_22038',
      purpose: 'VIEWING_FEE',
      customer_id: 'hunter_dennis',
      customer_name: 'Dennis Macharia',
      customer_phone: '+254722445566',
      amount: 500,
      currency: 'KES',
      processing_fee: 10,
      platform_fee: 100,
      net_amount: 490,
      status: 'SUCCESSFUL',
      verified_at: '2026-11-08T16:20:00.000Z',
      created_at: '2026-11-08T16:18:00.000Z',
      updated_at: '2026-11-08T16:20:00.000Z',
    });

    // Refunds
    this.transactions.push({
      id: 'tx_ref_01',
      reference: 'RM-TX-REF-72911',
      internal_reference: 'RM-TX-REF-72911',
      provider: 'mpesa',
      provider_reference: 'REF_MP_72911',
      purpose: 'REFUND',
      customer_id: 'user_james',
      customer_name: 'James Ndung\'u',
      customer_phone: '+254714556677',
      amount: 1500,
      currency: 'KES',
      processing_fee: 0,
      platform_fee: 0,
      net_amount: -1500,
      status: 'REFUNDED',
      verified_at: '2026-11-06T15:30:00.000Z',
      created_at: '2026-11-06T15:25:00.000Z',
      updated_at: '2026-11-06T15:30:00.000Z',
      metadata: { originalReference: 'RM-TX-MPESA-72911', reason: 'Cancelled booking before host dispatch' },
    });

    this.transactions.push({
      id: 'tx_ref_02',
      reference: 'RM-TX-REF-44120',
      internal_reference: 'RM-TX-REF-44120',
      provider: 'paystack',
      provider_reference: 'REF_PSTK_44120',
      purpose: 'REFUND',
      customer_id: 'user_beatrice',
      customer_name: 'Beatrice Wairimu',
      customer_phone: '+254720998877',
      amount: 500,
      currency: 'KES',
      processing_fee: 0,
      platform_fee: 0,
      net_amount: -500,
      status: 'REFUNDED',
      verified_at: '2026-11-07T11:15:00.000Z',
      created_at: '2026-11-07T11:10:00.000Z',
      updated_at: '2026-11-07T11:15:00.000Z',
      metadata: { originalReference: 'RM-TX-PSTK-44120', reason: 'Duplicate viewing fee sweep' },
    });

    // Failed Transactions
    this.transactions.push({
      id: 'tx_fail_01',
      reference: 'RM-TX-FAIL-10091',
      internal_reference: 'RM-TX-FAIL-10091',
      provider: 'mpesa',
      provider_reference: 'FAIL_MP_10091',
      purpose: 'RENT',
      customer_id: 'user_timothy',
      customer_name: 'Timothy Otieno',
      customer_phone: '+254719223344',
      amount: 18000,
      currency: 'KES',
      error_message: 'M-Pesa STK push timed out (Subscriber PIN not entered)',
      status: 'FAILED',
      created_at: '2026-11-09T18:40:00.000Z',
      updated_at: '2026-11-09T18:45:00.000Z',
    });

    this.transactions.push({
      id: 'tx_fail_02',
      reference: 'RM-TX-FAIL-20082',
      internal_reference: 'RM-TX-FAIL-20082',
      provider: 'paystack',
      provider_reference: 'FAIL_PSTK_20082',
      purpose: 'RENT',
      customer_id: 'user_sharon',
      customer_name: 'Sharon Chebet',
      customer_phone: '+254728334455',
      amount: 22000,
      currency: 'KES',
      error_message: 'Card declined: Insufficient funds in account',
      status: 'FAILED',
      created_at: '2026-11-10T14:10:00.000Z',
      updated_at: '2026-11-10T14:12:00.000Z',
    });

    this.transactions.push({
      id: 'tx_fail_03',
      reference: 'RM-TX-FAIL-30073',
      internal_reference: 'RM-TX-FAIL-30073',
      provider: 'stripe',
      provider_reference: 'FAIL_STRP_30073',
      purpose: 'RENT',
      customer_id: 'user_michael',
      customer_name: 'Michael Evans',
      customer_phone: '+14155554321',
      amount: 350,
      currency: 'USD',
      error_message: '3D Secure multi-factor authentication failed',
      status: 'FAILED',
      created_at: '2026-11-11T02:00:00.000Z',
      updated_at: '2026-11-11T02:03:00.000Z',
    });

    // Pending Settlements (Held in clearing)
    this.transactions.push({
      id: 'tx_pend_01',
      reference: 'RM-TX-PEND-40064',
      internal_reference: 'RM-TX-PEND-40064',
      provider: 'mpesa',
      provider_reference: 'PEND_MP_40064',
      purpose: 'RENT',
      customer_id: 'user_jane',
      customer_name: 'Jane Muthoni',
      customer_phone: '+254711998877',
      amount: 24000,
      currency: 'KES',
      platform_fee: 600,
      status: 'PENDING',
      created_at: '2026-11-11T06:30:00.000Z',
      updated_at: '2026-11-11T06:30:00.000Z',
      metadata: { holdReason: 'Escrow clearing pending tenant move-in confirmation' },
    });

    this.transactions.push({
      id: 'tx_pend_02',
      reference: 'RM-TX-PEND-50055',
      internal_reference: 'RM-TX-PEND-50055',
      provider: 'dpopay',
      provider_reference: 'PEND_DPO_50055',
      purpose: 'RESERVATION',
      customer_id: 'user_paul',
      customer_name: 'Paul Koech',
      customer_phone: '+254723112233',
      amount: 1500,
      currency: 'KES',
      platform_fee: 1500,
      status: 'PENDING',
      created_at: '2026-11-11T07:15:00.000Z',
      updated_at: '2026-11-11T07:15:00.000Z',
      metadata: { holdReason: 'Escrow lock active (48-hour guarantee window)' },
    });

    // Seeded Landlord & Host Payouts
    this.payouts.push({
      id: 'po_01',
      reference: 'PO-2026-11-001',
      recipient_type: 'LANDLORD',
      recipient_id: 'landlord_ahmed',
      recipient_name: 'Ahmed Al-Noor',
      recipient_phone: '+254711223344',
      amount: 17550,
      currency: 'KES',
      purpose: 'RENT_DISBURSEMENT',
      property_title: 'Sunrise Apartments',
      unit_id: 'Unit A4',
      source_transaction_ref: 'RM-TX-MPESA-84912',
      platform_fee_deducted: 450,
      status: 'COMPLETED',
      provider: 'mpesa_b2c',
      provider_reference: 'B2C-SJH7892KLM',
      initiated_at: '2026-11-02T09:00:00.000Z',
      settled_at: '2026-11-02T09:02:00.000Z',
    });

    this.payouts.push({
      id: 'po_02',
      reference: 'PO-2026-11-002',
      recipient_type: 'LANDLORD',
      recipient_id: 'landlord_grace',
      recipient_name: 'Grace Wambui (Parkview Heights)',
      recipient_phone: '+254722998811',
      recipient_bank: 'Standard Chartered Kenya',
      recipient_account: '••••••••8912',
      amount: 21450,
      currency: 'KES',
      purpose: 'RENT_DISBURSEMENT',
      property_title: 'Parkview Heights',
      unit_id: 'Unit B2',
      source_transaction_ref: 'RM-TX-PSTK-98214',
      platform_fee_deducted: 550,
      status: 'COMPLETED',
      provider: 'bank_transfer',
      provider_reference: 'SCB-FT-98214-B',
      initiated_at: '2026-11-03T10:30:00.000Z',
      settled_at: '2026-11-03T11:00:00.000Z',
    });

    this.payouts.push({
      id: 'po_03',
      reference: 'PO-2026-11-003',
      recipient_type: 'LANDLORD',
      recipient_id: 'landlord_david',
      recipient_name: 'David Kiprop (Al-Noor)',
      recipient_phone: '+254733445566',
      amount: 34125,
      currency: 'KES',
      purpose: 'RENT_DISBURSEMENT',
      property_title: 'Al-Noor Residency',
      unit_id: 'Unit 12',
      source_transaction_ref: 'RM-TX-DPO-20491',
      platform_fee_deducted: 875,
      status: 'COMPLETED',
      provider: 'mpesa_b2c',
      provider_reference: 'B2C-DPO-20491',
      initiated_at: '2026-11-04T12:00:00.000Z',
      settled_at: '2026-11-04T12:03:00.000Z',
    });

    this.payouts.push({
      id: 'po_04',
      reference: 'PO-2026-11-004',
      recipient_type: 'LANDLORD',
      recipient_id: 'landlord_sarah',
      recipient_name: 'Sarah Otieno',
      recipient_phone: '+254701234567',
      amount: 16088,
      currency: 'KES',
      purpose: 'RENT_DISBURSEMENT',
      property_title: 'Sunrise Apartments',
      unit_id: 'Unit C1',
      source_transaction_ref: 'RM-TX-MPESA-39012',
      platform_fee_deducted: 412,
      status: 'COMPLETED',
      provider: 'mpesa_b2c',
      provider_reference: 'B2C-SKL45678OP',
      initiated_at: '2026-11-05T13:00:00.000Z',
      settled_at: '2026-11-05T13:02:00.000Z',
    });

    this.payouts.push({
      id: 'po_05',
      reference: 'PO-2026-11-005',
      recipient_type: 'HOST',
      recipient_id: 'host_collins',
      recipient_name: 'Viewing Host Collins Kiprono',
      recipient_phone: '+254711334455',
      amount: 800,
      currency: 'KES',
      purpose: 'VIEWING_COMMISSION',
      source_transaction_ref: 'RM-TX-VIEW-11029',
      platform_fee_deducted: 0,
      status: 'COMPLETED',
      provider: 'mpesa_b2c',
      provider_reference: 'B2C-HOST-8819',
      initiated_at: '2026-11-07T17:00:00.000Z',
      settled_at: '2026-11-07T17:01:00.000Z',
    });

    this.payouts.push({
      id: 'po_06',
      reference: 'PO-2026-11-006',
      recipient_type: 'LANDLORD',
      recipient_id: 'landlord_john',
      recipient_name: 'John Mwangi',
      recipient_phone: '+254711889900',
      recipient_bank: 'Equity Bank Kenya',
      recipient_account: '••••••••4431',
      amount: 43875,
      currency: 'KES',
      purpose: 'RENT_DISBURSEMENT',
      property_title: 'Parkview Heights',
      unit_id: 'Penthouse 4',
      source_transaction_ref: 'RM-TX-BANK-55102',
      platform_fee_deducted: 1125,
      status: 'PENDING',
      provider: 'bank_transfer',
      initiated_at: '2026-11-10T10:00:00.000Z',
    });

    this.payouts.push({
      id: 'po_07',
      reference: 'PO-2026-11-007',
      recipient_type: 'LANDLORD',
      recipient_id: 'landlord_faith',
      recipient_name: 'Faith Njeri',
      recipient_phone: '+254799887766',
      amount: 19500,
      currency: 'KES',
      purpose: 'RENT_DISBURSEMENT',
      property_title: 'Al-Noor Residency',
      unit_id: 'Unit 3B',
      source_transaction_ref: 'RM-TX-MPESA-66190',
      platform_fee_deducted: 500,
      status: 'PENDING',
      provider: 'mpesa_b2c',
      initiated_at: '2026-11-11T08:00:00.000Z',
    });

    // Seeded Recorded Refunds
    this.refunds.push({
      id: 'ref_01',
      refund_reference: 'RF-2026-11-001',
      original_transaction_ref: 'RM-TX-REF-72911',
      customer_id: 'user_james',
      customer_name: 'James Ndung\'u',
      customer_phone: '+254714556677',
      amount: 1500,
      currency: 'KES',
      reason: 'Cancelled booking before host dispatch',
      authorized_by: 'FINANCE_ADMIN_ALEX',
      status: 'COMPLETED',
      provider: 'mpesa',
      created_at: '2026-11-06T15:25:00.000Z',
      settled_at: '2026-11-06T15:30:00.000Z',
    });

    this.refunds.push({
      id: 'ref_02',
      refund_reference: 'RF-2026-11-002',
      original_transaction_ref: 'RM-TX-REF-44120',
      customer_id: 'user_beatrice',
      customer_name: 'Beatrice Wairimu',
      customer_phone: '+254720998877',
      amount: 500,
      currency: 'KES',
      reason: 'Duplicate viewing fee sweep',
      authorized_by: 'FINANCE_ADMIN_ALEX',
      status: 'COMPLETED',
      provider: 'paystack',
      created_at: '2026-11-07T11:10:00.000Z',
      settled_at: '2026-11-07T11:15:00.000Z',
    });

    // Billing Config
    this.billingConfigs.push({
      id: 'cfg_sunrise_a4',
      lease_id: 'lease_sunrise_a4',
      monthly_rent: 18000,
      due_day_of_month: 1,
      billing_start_date: '2026-01-01',
      service_charges: '[]',
      grace_period_days: 5,
      late_fee_type: 'FIXED',
      late_fee_amount: 1000,
      auto_invoicing: true,
      auto_generate_invoices: true,
      auto_send_reminders: true,
      is_active: true,
    });
  }

  // Gateway Config methods
  getGatewayConfig(provider: GatewayProvider): GatewayConfig | undefined {
    return this.gatewayConfigs.get(provider);
  }

  getGatewayConfigs(): GatewayConfig[] {
    return Array.from(this.gatewayConfigs.values());
  }

  updateGatewayConfig(provider: GatewayProvider, updates: Partial<GatewayConfig>): GatewayConfig {
    const existing = this.gatewayConfigs.get(provider) || {
      provider_id: provider,
      name: provider.toUpperCase(),
      is_enabled: 1,
      is_sandbox: 1,
      supported_currencies: '["KES"]',
      supported_methods: '["STK_PUSH"]',
      allowed_purposes: '["RENT"]',
      supported_purposes: ['RENT'],
      routing_priority: 1,
    };
    const updated = { ...existing, ...updates };
    this.gatewayConfigs.set(provider, updated);
    return updated;
  }

  recordGatewayAudit(audit: any) {
    this.gatewayAuditLogs.push({ id: `audit_${Date.now()}`, ...audit, timestamp: new Date().toISOString() });
  }

  getGatewayAuditLogs(provider?: GatewayProvider | string, limit?: number) {
    let list = this.gatewayAuditLogs;
    if (provider) list = list.filter((a) => a.provider === provider);
    if (limit) list = list.slice(0, limit);
    return list;
  }

  // Transactions & Ledger
  getAllTransactions(limit?: number) {
    if (limit) return this.transactions.slice(0, limit);
    return this.transactions;
  }

  getCustomerTransactions(customerId: string) {
    return this.transactions.filter((t) => t.customer_id === customerId);
  }

  getTransactionsByProvider(provider: GatewayProvider, limit?: number) {
    const list = this.transactions.filter((t) => t.provider === provider);
    if (limit) return list.slice(0, limit);
    return list;
  }

  getTransactionByReference(ref: string) {
    return this.transactions.find((t) => t.provider_reference === ref || t.internal_reference === ref || t.reference === ref);
  }

  getTransactionByInternalReference(ref: string) {
    return this.transactions.find((t) => t.internal_reference === ref || t.reference === ref);
  }

  getLastSuccessfulTransaction(provider: GatewayProvider) {
    return this.transactions.find((t) => t.provider === provider && (t.status === 'SUCCESSFUL' || t.status === 'SUCCESS'));
  }

  private seedDoubleEntryBackfill() {
    for (const tx of this.transactions) {
      if (tx.status === 'SUCCESSFUL' || tx.status === 'SUCCESS' || tx.status === 'SETTLED') {
        this.commitDoubleEntryForTransaction(tx);
      }
    }
    for (const po of this.payouts) {
      if (po.status === 'COMPLETED') {
        this.commitDoubleEntryForPayout(po);
      }
    }
    for (const rf of this.refunds) {
      if (rf.status === 'COMPLETED') {
        this.commitDoubleEntryForRefund(rf);
      }
    }

    // Seed initial audited double-entry reconciliation adjustments
    if (this.reconciliationAdjustmentLogs.length === 0) {
      this.recordReconciliationAdjustment({
        reference: 'REC-ADJ-2026-1101',
        amount: 250,
        currency: 'KES',
        direction: 'CREDIT_CLEARING',
        description: 'Safaricom M-Pesa B2C tariff rebate offset for Sunrise Unit A4 payout',
        authorizedBy: 'Alex Mwangi (Lead Finance Architect)',
        createdAt: '2026-11-04T14:20:00.000Z',
      });
      this.recordReconciliationAdjustment({
        reference: 'REC-ADJ-2026-1102',
        amount: 140,
        currency: 'KES',
        direction: 'DEBIT_CLEARING',
        description: 'Paystack FX settlement rounding variance adjustment on Parkview Unit B2',
        authorizedBy: 'Alex Mwangi (Lead Finance Architect)',
        createdAt: '2026-11-08T16:45:00.000Z',
      });
      this.recordReconciliationAdjustment({
        reference: 'REC-ADJ-2026-1103',
        amount: 1000,
        currency: 'KES',
        direction: 'DEBIT_CLEARING',
        description: 'Manual clearing match for delayed DPO callback on reservation hold',
        authorizedBy: 'Grace Njoroge (Senior Recon Analyst)',
        createdAt: '2026-11-11T09:15:00.000Z',
      });
    }
  }

  private getBeneficiaryLiabilityAccount(type?: string): { code: string; name: string; category: LedgerAccountCategory } {
    switch (type) {
      case 'LANDLORD':
        return { code: '2100-LANDLORD-PAYABLE', name: 'Landlord Liabilities Escrow', category: 'LANDLORD_LIABILITIES' };
      case 'HOST':
        return { code: '2200-HOST-EARNINGS', name: 'Host Earnings Payable', category: 'HOST_EARNINGS' };
      case 'AGENCY':
        return { code: '2300-AGENCY-EARNINGS', name: 'Agency Commission Payable', category: 'AGENCY_EARNINGS' };
      case 'HUNTER':
        return { code: '2400-HUNTER-REFUNDS', name: 'Hunter Refunds & Reimbursements Payable', category: 'REFUNDS' };
      case 'PLATFORM':
      default:
        return { code: '4100-ROOMEE-REVENUE', name: 'Roomee Commission & Service Revenue', category: 'ROOMEE_COMMISSION_REVENUE' };
    }
  }

  commitDoubleEntryForTransaction(tx: TransactionRecord): DoubleEntryLedgerPosting[] {
    const key = `TX:${tx.id}`;
    if (this.committedLedgerTxIds.has(key)) {
      return [];
    }
    const gross = Number(tx.amount || 0);
    if (gross <= 0) return [];

    this.committedLedgerTxIds.add(key);
    const groupId = `GRP_${tx.id}`;
    const now = tx.verified_at || tx.created_at || new Date().toISOString();
    const ref = tx.reference || tx.internal_reference || tx.id;

    const commission = Math.min(gross, Math.max(0, Number(tx.platform_fee ?? 0)));
    const processingFee = Math.max(0, Number(tx.processing_fee ?? 0));
    const netBeneficiary = Math.max(0, gross - commission);

    const postings: DoubleEntryLedgerPosting[] = [];

    // Debit Asset / Customer Clearing Account for Total Customer Payment
    postings.push({
      id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      entry_group_id: groupId,
      transaction_id: tx.id,
      reference: ref,
      account_code: '1100-CUSTOMER-CLEARING',
      account_name: `Customer Payments (${(tx.provider || 'mpesa').toUpperCase()})`,
      account_category: 'CUSTOMER_PAYMENTS',
      debit: gross + processingFee,
      credit: 0,
      currency: tx.currency || 'KES',
      description: `Customer receipt from ${tx.customer_name} for ${tx.purpose}`,
      created_at: now,
    });

    if (processingFee > 0) {
      postings.push({
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entry_group_id: groupId,
        transaction_id: tx.id,
        reference: ref,
        account_code: '5100-PROVIDER-CHARGES',
        account_name: 'Payment Provider Gateway Charges',
        account_category: 'PROVIDER_CHARGES',
        debit: 0,
        credit: processingFee,
        currency: tx.currency || 'KES',
        description: `Gateway rail charges on ${ref}`,
        created_at: now,
      });
    }

    const benAcct = this.getBeneficiaryLiabilityAccount(
      tx.beneficiary_type ||
        (tx.purpose === 'RENT' || tx.purpose === 'DEPOSIT' || tx.purpose === 'SECURITY_DEPOSIT' || tx.purpose === 'PROPERTY_SALE'
          ? 'LANDLORD'
          : tx.purpose === 'VIEWING_FEE' || tx.purpose === 'HOST_EARNINGS'
          ? 'HOST'
          : tx.purpose === 'AGENCY_SERVICE'
          ? 'AGENCY'
          : 'PLATFORM')
    );

    if (benAcct.category === 'ROOMEE_COMMISSION_REVENUE') {
      postings.push({
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entry_group_id: groupId,
        transaction_id: tx.id,
        reference: ref,
        account_code: benAcct.code,
        account_name: benAcct.name,
        account_category: 'ROOMEE_COMMISSION_REVENUE',
        debit: 0,
        credit: gross,
        currency: tx.currency || 'KES',
        description: `Roomee platform revenue (${tx.purpose})`,
        created_at: now,
      });
    } else {
      if (commission > 0) {
        postings.push({
          id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          entry_group_id: groupId,
          transaction_id: tx.id,
          reference: ref,
          account_code: '4100-ROOMEE-REVENUE',
          account_name: 'Roomee Commission Revenue',
          account_category: 'ROOMEE_COMMISSION_REVENUE',
          debit: 0,
          credit: commission,
          currency: tx.currency || 'KES',
          description: `Platform commission earned on ${ref} (${tx.purpose})`,
          created_at: now,
        });
      }
      if (netBeneficiary > 0) {
        postings.push({
          id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          entry_group_id: groupId,
          transaction_id: tx.id,
          reference: ref,
          account_code: benAcct.code,
          account_name: benAcct.name,
          account_category: benAcct.category,
          debit: 0,
          credit: netBeneficiary,
          currency: tx.currency || 'KES',
          description: `Net settlement liability to ${tx.beneficiary_name || tx.beneficiary_type}`,
          created_at: now,
        });
      }
    }

    this.doubleEntryPostings.unshift(...postings);
    if (this.liveListenersArmed) {
      for (const listener of this.transactionSettledListeners) {
        try {
          listener(tx);
        } catch {
          // Never fail ledger commit due to downstream notification listener
        }
      }
    }
    return postings;
  }

  commitDoubleEntryForPayout(payout: PayoutRecord): DoubleEntryLedgerPosting[] {
    const key = `PO:${payout.id}`;
    if (this.committedLedgerTxIds.has(key) || payout.status !== 'COMPLETED') return [];
    this.committedLedgerTxIds.add(key);

    const groupId = `GRP_${payout.id}`;
    const now = payout.settled_at || payout.initiated_at || new Date().toISOString();
    const benAcct = this.getBeneficiaryLiabilityAccount(payout.recipient_type);

    const postings: DoubleEntryLedgerPosting[] = [
      {
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entry_group_id: groupId,
        transaction_id: payout.id,
        reference: payout.reference,
        account_code: benAcct.code,
        account_name: benAcct.name,
        account_category: benAcct.category,
        debit: payout.amount,
        credit: 0,
        currency: payout.currency || 'KES',
        description: `Settlement liability cleared for ${payout.recipient_name}`,
        created_at: now,
      },
      {
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entry_group_id: groupId,
        transaction_id: payout.id,
        reference: payout.reference,
        account_code: '1200-PAYOUTS-CLEARING',
        account_name: `Disbursed Payouts (${payout.provider})`,
        account_category: 'PAYOUTS',
        debit: 0,
        credit: payout.amount,
        currency: payout.currency || 'KES',
        description: `Payout disbursed to ${payout.recipient_name} via ${payout.provider}`,
        created_at: now,
      },
    ];

    this.doubleEntryPostings.unshift(...postings);
    return postings;
  }

  commitDoubleEntryForRefund(refund: RefundRecord): DoubleEntryLedgerPosting[] {
    const key = `RF:${refund.id}`;
    if (this.committedLedgerTxIds.has(key) || refund.status !== 'COMPLETED') return [];
    this.committedLedgerTxIds.add(key);

    const groupId = `GRP_${refund.id}`;
    const now = refund.settled_at || refund.created_at || new Date().toISOString();

    const postings: DoubleEntryLedgerPosting[] = [
      {
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entry_group_id: groupId,
        transaction_id: refund.id,
        reference: refund.refund_reference,
        account_code: '4900-REFUNDS-CONTRA',
        account_name: 'Refunds Issued to Customers',
        account_category: 'REFUNDS',
        debit: refund.amount,
        credit: 0,
        currency: refund.currency || 'KES',
        description: `Approved refund to ${refund.customer_name} (${refund.original_transaction_ref})`,
        created_at: now,
      },
      {
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entry_group_id: groupId,
        transaction_id: refund.id,
        reference: refund.refund_reference,
        account_code: '1100-CUSTOMER-CLEARING',
        account_name: `Customer Payments (${refund.provider.toUpperCase()})`,
        account_category: 'CUSTOMER_PAYMENTS',
        debit: 0,
        credit: refund.amount,
        currency: refund.currency || 'KES',
        description: `Refund reversal on ${refund.provider} rail`,
        created_at: now,
      },
    ];

    this.doubleEntryPostings.unshift(...postings);
    return postings;
  }

  recordReconciliationAdjustment(params: {
    reference: string;
    amount: number;
    currency?: string;
    direction: 'DEBIT_CLEARING' | 'CREDIT_CLEARING';
    description: string;
    authorizedBy?: string;
    createdAt?: string;
  }): DoubleEntryLedgerPosting[] {
    const groupId = `GRP_ADJ_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const now = params.createdAt || new Date().toISOString();
    const amt = Math.abs(Number(params.amount || 0));
    if (amt <= 0) return [];
    const currency = params.currency || 'KES';
    const authorizedBy = params.authorizedBy || 'Alex Mwangi (Lead Finance Architect)';

    const postings: DoubleEntryLedgerPosting[] = [
      {
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entry_group_id: groupId,
        transaction_id: groupId,
        reference: params.reference,
        account_code: '3900-RECON-ADJUSTMENT',
        account_name: 'Reconciliation Adjustments',
        account_category: 'RECONCILIATION_ADJUSTMENTS',
        debit: params.direction === 'CREDIT_CLEARING' ? amt : 0,
        credit: params.direction === 'DEBIT_CLEARING' ? amt : 0,
        currency,
        description: params.description,
        created_at: now,
      },
      {
        id: `de_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        entry_group_id: groupId,
        transaction_id: groupId,
        reference: params.reference,
        account_code: '1100-CUSTOMER-CLEARING',
        account_name: 'Customer Payments Clearing',
        account_category: 'CUSTOMER_PAYMENTS',
        debit: params.direction === 'DEBIT_CLEARING' ? amt : 0,
        credit: params.direction === 'CREDIT_CLEARING' ? amt : 0,
        currency,
        description: `Reconciliation offset: ${params.description}`,
        created_at: now,
      },
    ];

    this.reconciliationAdjustmentLogs.unshift({
      id: `adj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      entry_group_id: groupId,
      reference: params.reference,
      amount: amt,
      currency,
      direction: params.direction,
      description: params.description,
      authorized_by: authorizedBy,
      account_code: '3900-RECON-ADJUSTMENT',
      status: 'APPLIED',
      created_at: now,
    });

    this.doubleEntryPostings.unshift(...postings);
    return postings;
  }

  getFinanceAuditTrail(filters?: {
    category?: string;
    status?: string;
    search?: string;
    sortBy?: string;
    sortOrder?: string;
  }) {
    const entries: FinanceAuditTrailEntry[] = [];

    // 1. Beneficiary Payouts
    for (const po of this.payouts) {
      entries.push({
        id: `AUD-PO-${po.id}`,
        category: 'BENEFICIARY_PAYOUT',
        reference: po.reference,
        source_reference: po.source_transaction_ref,
        beneficiary_or_entity: po.recipient_name,
        beneficiary_type: po.recipient_type,
        rail_or_account:
          po.provider === 'mpesa_b2c'
            ? `M-Pesa B2C (${po.recipient_phone})`
            : `${po.recipient_bank || po.provider} (${po.recipient_account || 'Account'})`,
        amount: Number(po.amount || 0),
        fee_or_rate_note:
          po.platform_fee_deducted > 0
            ? `Net after ${po.currency || 'KES'} ${Number(po.platform_fee_deducted).toLocaleString()} commission`
            : 'Zero deduction on disbursement',
        currency: po.currency || 'KES',
        direction: 'DISBURSEMENT',
        status: po.status,
        actor: po.initiated_by || 'Finance Treasury Automation',
        description: `${po.purpose.replace(/_/g, ' ')} disbursement to ${po.recipient_name}`,
        property_context: po.property_title
          ? `${po.property_title}${po.unit_id ? ` · ${po.unit_id}` : ''}`
          : undefined,
        timestamp: po.settled_at || po.initiated_at,
        metadata: {
          provider: po.provider,
          providerReference: po.provider_reference,
          platformFeeDeducted: po.platform_fee_deducted,
          sourceTransactionRef: po.source_transaction_ref,
          idempotencyKey: po.idempotency_key,
          failureReason: po.failure_reason,
        },
      });
    }

    // 2. Commission Deductions (atomic fee snapshots on settled transactions)
    for (const tx of this.transactions) {
      const fee = Number(tx.platform_fee || 0);
      const isSettled =
        tx.status === 'SUCCESSFUL' || tx.status === 'SUCCESS' || tx.status === 'SETTLED';
      if (fee > 0 && isSettled) {
        const rateLabel =
          tx.commission_rate_snapshot !== undefined
            ? `${tx.commission_rate_snapshot}% rate`
            : 'Standard rule';
        entries.push({
          id: `AUD-CM-${tx.id}`,
          category: 'COMMISSION_DEDUCTION',
          reference: `COM-${tx.reference || tx.internal_reference || tx.id}`,
          source_reference: tx.reference || tx.internal_reference,
          beneficiary_or_entity: tx.beneficiary_name || tx.customer_name,
          beneficiary_type: tx.beneficiary_type || 'PLATFORM',
          rail_or_account: `4100-ROOMEE-REVENUE (${(tx.provider || 'mpesa').toUpperCase()})`,
          amount: fee,
          fee_or_rate_note: `${rateLabel} on ${tx.currency || 'KES'} ${Number(tx.amount).toLocaleString()} gross`,
          currency: tx.currency || 'KES',
          direction: 'DEDUCTION',
          status: 'COMPLETED',
          actor: tx.commission_rule_id ? `CommissionEngine (${tx.commission_rule_id})` : 'CommissionEngine',
          description: `Platform commission deducted from ${tx.purpose.replace(/_/g, ' ')} settlement (${tx.customer_name})`,
          property_context: tx.property_id
            ? `${tx.property_id}${tx.unit_id ? ` · ${tx.unit_id}` : ''}`
            : undefined,
          timestamp: tx.verified_at || tx.updated_at || tx.created_at,
          metadata: {
            grossAmount: tx.amount,
            netBeneficiaryAmount: tx.net_amount,
            commissionRatePercent: tx.commission_rate_snapshot,
            commissionRuleId: tx.commission_rule_id,
            commissionRuleVersion: tx.commission_rule_version,
            commissionPayer: tx.commission_payer,
            payerName: tx.customer_name,
            beneficiaryName: tx.beneficiary_name,
          },
        });
      }
    }

    // 3. Reconciliation Adjustments
    for (const adj of this.reconciliationAdjustmentLogs) {
      entries.push({
        id: `AUD-ADJ-${adj.id}`,
        category: 'RECONCILIATION_ADJUSTMENT',
        reference: adj.reference,
        source_reference: adj.entry_group_id,
        beneficiary_or_entity: adj.account_code,
        beneficiary_type: 'LEDGER_ADJUSTMENT',
        rail_or_account:
          adj.direction === 'DEBIT_CLEARING'
            ? '3900-RECON-ADJ → 1100-CLEARING (Dr)'
            : '1100-CLEARING → 3900-RECON-ADJ (Cr)',
        amount: adj.amount,
        fee_or_rate_note: adj.direction === 'DEBIT_CLEARING' ? 'Debit Clearing Offset' : 'Credit Clearing Offset',
        currency: adj.currency || 'KES',
        direction: adj.direction === 'DEBIT_CLEARING' ? 'DEBIT' : 'CREDIT',
        status: adj.status,
        actor: adj.authorized_by,
        description: adj.description,
        timestamp: adj.created_at,
        metadata: {
          entryGroupId: adj.entry_group_id,
          direction: adj.direction,
          accountCode: adj.account_code,
          offsetAccountCode: '1100-CUSTOMER-CLEARING',
        },
      });
    }

    const summary = {
      totalEntries: entries.length,
      payoutCount: entries.filter((e) => e.category === 'BENEFICIARY_PAYOUT').length,
      payoutVolumeKes: entries
        .filter((e) => e.category === 'BENEFICIARY_PAYOUT' && e.status === 'COMPLETED')
        .reduce((sum, e) => sum + e.amount, 0),
      commissionCount: entries.filter((e) => e.category === 'COMMISSION_DEDUCTION').length,
      commissionTotalKes: entries
        .filter((e) => e.category === 'COMMISSION_DEDUCTION')
        .reduce((sum, e) => sum + e.amount, 0),
      adjustmentCount: entries.filter((e) => e.category === 'RECONCILIATION_ADJUSTMENT').length,
      adjustmentVolumeKes: entries
        .filter((e) => e.category === 'RECONCILIATION_ADJUSTMENT')
        .reduce((sum, e) => sum + e.amount, 0),
    };

    let filtered = entries;
    if (filters?.category && filters.category !== 'ALL') {
      filtered = filtered.filter((e) => e.category === filters.category);
    }
    if (filters?.status && filters.status !== 'ALL') {
      filtered = filtered.filter((e) => e.status === filters.status);
    }
    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter(
        (e) =>
          e.reference.toLowerCase().includes(q) ||
          (e.source_reference && e.source_reference.toLowerCase().includes(q)) ||
          e.beneficiary_or_entity.toLowerCase().includes(q) ||
          e.actor.toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          e.rail_or_account.toLowerCase().includes(q) ||
          (e.property_context && e.property_context.toLowerCase().includes(q))
      );
    }

    const sortBy = filters?.sortBy || 'timestamp';
    const dir = String(filters?.sortOrder || 'desc').toLowerCase() === 'asc' ? 1 : -1;

    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case 'category':
          cmp = a.category.localeCompare(b.category);
          break;
        case 'reference':
          cmp = a.reference.localeCompare(b.reference);
          break;
        case 'beneficiary':
          cmp = a.beneficiary_or_entity.localeCompare(b.beneficiary_or_entity);
          break;
        case 'amount':
          cmp = a.amount - b.amount;
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status);
          break;
        case 'actor':
          cmp = a.actor.localeCompare(b.actor);
          break;
        case 'timestamp':
        default:
          cmp = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
          break;
      }
      return cmp * dir;
    });

    return { entries: filtered, summary };
  }

  getDoubleEntryLedgerSummary(limit = 100) {
    const USD_TO_KES = 130;
    const toKes = (amt: number, curr: string) => (curr === 'USD' ? Math.round(amt * USD_TO_KES) : amt);

    const categoryTotals: Record<
      LedgerAccountCategory,
      { debits: number; credits: number; net: number; label: string }
    > = {
      CUSTOMER_PAYMENTS: { debits: 0, credits: 0, net: 0, label: 'Customer Payments' },
      LANDLORD_LIABILITIES: { debits: 0, credits: 0, net: 0, label: 'Landlord Liabilities' },
      HOST_EARNINGS: { debits: 0, credits: 0, net: 0, label: 'Host Earnings' },
      AGENCY_EARNINGS: { debits: 0, credits: 0, net: 0, label: 'Agency Earnings' },
      ROOMEE_COMMISSION_REVENUE: { debits: 0, credits: 0, net: 0, label: 'Roomee Commission Revenue' },
      REFUNDS: { debits: 0, credits: 0, net: 0, label: 'Refunds & Reimbursements' },
      PAYOUTS: { debits: 0, credits: 0, net: 0, label: 'Disbursed Payouts' },
      PROVIDER_CHARGES: { debits: 0, credits: 0, net: 0, label: 'Provider Charges' },
      RECONCILIATION_ADJUSTMENTS: { debits: 0, credits: 0, net: 0, label: 'Reconciliation Adjustments' },
    };

    let totalDebits = 0;
    let totalCredits = 0;

    for (const p of this.doubleEntryPostings) {
      const dr = toKes(p.debit, p.currency);
      const cr = toKes(p.credit, p.currency);
      totalDebits += dr;
      totalCredits += cr;
      const bucket = categoryTotals[p.account_category];
      if (bucket) {
        bucket.debits += dr;
        bucket.credits += cr;
        bucket.net = bucket.credits - bucket.debits;
      }
    }

    return {
      totalDebits,
      totalCredits,
      isBalanced: totalDebits === totalCredits,
      entryCount: this.doubleEntryPostings.length,
      accounts: categoryTotals,
      postings: this.doubleEntryPostings.slice(0, limit),
    };
  }

  createTransaction(tx: Omit<TransactionRecord, 'id' | 'created_at' | 'updated_at'>) {
    // Normalize phone if provided
    let normalizedPhone = tx.customer_phone;
    if (normalizedPhone) {
      const check = phoneService.normalizeSafe(normalizedPhone, 'KE');
      if (check.valid && check.e164) normalizedPhone = check.e164;
    }

    // Snapshot commission & beneficiary breakdown atomically at creation time
    const breakdown = commissionEngine.calculateBreakdown({
      purpose: tx.purpose,
      amount: tx.amount,
      propertyId: tx.property_id,
      propertyType: tx.property_type,
      agencyId: tx.agency_id || tx.metadata?.agencyId,
      customerId: tx.customer_id,
      hostId: tx.host_id || tx.metadata?.hostId,
      hostName: tx.metadata?.hostName,
      beneficiaryId: tx.beneficiary_id,
      beneficiaryType: tx.beneficiary_type,
      beneficiaryName: tx.beneficiary_name,
      provider: tx.provider,
    });

    const platformFee = tx.platform_fee !== undefined ? tx.platform_fee : breakdown.platformCommission;
    const processingFee = tx.processing_fee !== undefined ? tx.processing_fee : breakdown.processingFee;
    const netAmount = tx.net_amount !== undefined ? tx.net_amount : Math.max(0, tx.amount - platformFee - processingFee);

    const newTx: TransactionRecord = {
      ...tx,
      id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      reference: tx.reference || tx.internal_reference,
      internal_reference: tx.internal_reference || tx.reference || `RM-${Date.now()}`,
      receipt_number: tx.receipt_number || `RCT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      commission_rate_snapshot: tx.commission_rate_snapshot ?? breakdown.commissionRatePercent,
      commission_rule_id: tx.commission_rule_id ?? breakdown.ruleId,
      commission_rule_version: tx.commission_rule_version ?? breakdown.ruleVersion,
      commission_method: tx.commission_method ?? breakdown.calculationMethod,
      commission_payer: tx.commission_payer ?? breakdown.commissionPayer,
      settlement_method: tx.settlement_method ?? breakdown.settlementMethod,
      beneficiary_id: tx.beneficiary_id ?? breakdown.beneficiaryId,
      beneficiary_type: tx.beneficiary_type ?? breakdown.beneficiaryType,
      beneficiary_name: tx.beneficiary_name ?? breakdown.beneficiaryName,
      beneficiary_account: tx.beneficiary_account ?? breakdown.beneficiaryAccount,
      beneficiary_verification_status: tx.beneficiary_verification_status ?? breakdown.beneficiaryVerificationStatus,
      settlement_status: tx.settlement_status ?? breakdown.settlementStatus,
      disclosed_customer_fee: tx.disclosed_customer_fee ?? breakdown.disclosedCustomerFee,
      host_id: tx.host_id ?? tx.metadata?.hostId,
      reservation_id: tx.reservation_id ?? tx.metadata?.reservationId ?? tx.metadata?.holdId,
      customer_phone: normalizedPhone,
      platform_fee: platformFee,
      processing_fee: processingFee,
      net_amount: netAmount,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.transactions.unshift(newTx);
    if (newTx.status === 'SUCCESSFUL' || newTx.status === 'SUCCESS' || newTx.status === 'SETTLED') {
      this.commitDoubleEntryForTransaction(newTx);
    }
    return newTx;
  }

  updateTransactionStatus(ref: string, status: any, providerRef?: string, failureReason?: string) {
    const tx = this.getTransactionByReference(ref);
    if (tx) {
      tx.status = status;
      if (providerRef) tx.provider_reference = providerRef;
      if (failureReason) tx.error_message = failureReason;
      if (status === 'FAILED' || status === 'CANCELLED' || status === 'TIMED_OUT') {
        tx.settlement_status = 'FAILED';
      }
      tx.updated_at = new Date().toISOString();
      if (status === 'SUCCESSFUL' || status === 'SUCCESS' || status === 'SETTLED') {
        tx.verified_at = tx.verified_at || tx.updated_at;
        this.commitDoubleEntryForTransaction(tx);
      }
    }
    return tx;
  }

  recordPaymentAttempt(attempt: any) {
    const record: PaymentAttemptRecord = {
      id: `att_${Date.now()}`,
      created_at: new Date().toISOString(),
      ...attempt,
    };
    this.paymentAttempts.unshift(record);
    return record;
  }

  getPaymentAttempts(reference?: string) {
    if (reference) return this.paymentAttempts.filter((a) => a.internal_reference === reference || a.reference === reference);
    return this.paymentAttempts;
  }

  recordPaymentEvent(event: any) {
    this.ledgerEntries.push({ id: `ev_${Date.now()}`, ...event, timestamp: new Date().toISOString() });
  }

  getPaymentEvents(reference?: any, limit?: number) {
    let list = this.ledgerEntries;
    if (reference) list = list.filter((e) => e.internal_reference === reference || e.transaction_id === reference);
    if (limit) list = list.slice(0, limit);
    return list;
  }

  getPaymentLedgerEntries() {
    return this.ledgerEntries;
  }

  getLedgerEntries(limit?: number) {
    if (limit) return this.ledgerEntries.slice(0, limit);
    return this.ledgerEntries;
  }

  getPaymentProviders() {
    return this.getGatewayConfigs();
  }

  getPaymentTransactions(filters?: any) {
    let list = [...this.transactions];
    if (filters?.search) {
      const q = String(filters.search).toLowerCase();
      list = list.filter((t) =>
        (t.reference && t.reference.toLowerCase().includes(q)) ||
        (t.provider_reference && t.provider_reference.toLowerCase().includes(q)) ||
        (t.customer_name && t.customer_name.toLowerCase().includes(q)) ||
        (t.customer_phone && t.customer_phone.toLowerCase().includes(q)) ||
        (t.property_id && t.property_id.toLowerCase().includes(q)) ||
        (t.unit_id && t.unit_id.toLowerCase().includes(q)) ||
        (t.beneficiary_name && t.beneficiary_name.toLowerCase().includes(q)) ||
        (t.purpose && t.purpose.toLowerCase().includes(q)) ||
        (t.id && t.id.toLowerCase().includes(q))
      );
    }
    if (filters?.provider && filters.provider !== 'all') list = list.filter((t) => t.provider === filters.provider);
    if (filters?.status && filters.status !== 'all') list = list.filter((t) => t.status === filters.status);
    if (filters?.purpose && filters.purpose !== 'all') list = list.filter((t) => t.purpose === filters.purpose);
    if (filters?.currency && filters.currency !== 'all') list = list.filter((t) => t.currency === filters.currency);
    if (filters?.startDate) {
      const start = new Date(filters.startDate).getTime();
      list = list.filter((t) => new Date(t.created_at).getTime() >= start);
    }
    if (filters?.endDate) {
      const end = new Date(filters.endDate).getTime();
      list = list.filter((t) => new Date(t.created_at).getTime() <= end);
    }
    if (filters?.userId) list = list.filter((t) => t.customer_id === filters.userId);

    const sortBy = (filters?.sortBy as string) || 'created_at';
    const sortOrder = String(filters?.sortOrder || 'desc').toLowerCase() === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case 'customer_name':
          cmp = (a.customer_name || '').localeCompare(b.customer_name || '');
          break;
        case 'property_id':
          cmp = (a.property_id || '').localeCompare(b.property_id || '');
          break;
        case 'status':
          cmp = (a.status || '').localeCompare(b.status || '');
          break;
        case 'amount':
          cmp = (Number(a.amount) || 0) - (Number(b.amount) || 0);
          break;
        case 'created_at':
        default:
          cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
      }
      return cmp * sortOrder;
    });

    if (filters?.limit) list = list.slice(0, Number(filters.limit));
    return list;
  }

  getReconciliations(providerOrStatus?: any, limit?: number) {
    return [];
  }

  getAllPayouts() {
    return this.payouts;
  }

  /**
   * Hunter-safe Payment & Receipt history.
   * Strictly excludes internal Roomee commission percentages or commission splits.
   */
  getHunterPaymentHistory(hunterId: string) {
    const myTxs = this.transactions.filter(
      (t) =>
        t.customer_id === hunterId ||
        (t.beneficiary_type === 'HUNTER' && t.beneficiary_id === hunterId)
    );
    const myRefunds = this.refunds.filter((r) => r.customer_id === hunterId);
    const myReimbursements = this.payouts.filter(
      (p) => p.recipient_type === 'HUNTER' && p.recipient_id === hunterId
    );

    const sanitizedTxs = myTxs.map((t) => {
      const isIncoming =
        t.purpose === 'REFUND' ||
        t.purpose === 'REIMBURSEMENT' ||
        (t.beneficiary_type === 'HUNTER' && t.beneficiary_id === hunterId);
      return {
        id: t.id,
        reference: t.reference || t.internal_reference || t.id,
        receiptNumber: t.receipt_number || `RCT-${t.id.slice(-6).toUpperCase()}`,
        purpose: t.purpose,
        amount: Math.abs(t.amount),
        currency: t.currency || 'KES',
        disclosedFee: t.disclosed_customer_fee ?? t.processing_fee ?? 0,
        beneficiaryName:
          t.beneficiary_name ||
          (t.purpose === 'RENT' || t.purpose === 'DEPOSIT' || t.purpose === 'SECURITY_DEPOSIT'
            ? 'Verified Property Owner'
            : t.purpose === 'VIEWING_FEE'
            ? 'Assigned Viewing Host'
            : isIncoming
            ? t.customer_name
            : 'Roomee Platform'),
        beneficiaryType: t.beneficiary_type || 'PLATFORM',
        provider: t.provider,
        providerReference: t.provider_reference,
        propertyId: t.property_id,
        unitId: t.unit_id,
        status: t.status,
        direction: isIncoming ? 'INCOMING' : 'OUTGOING',
        date: t.created_at,
        verifiedAt: t.verified_at,
      };
    });

    const refundItems = myRefunds.map((r) => ({
      id: r.id,
      reference: r.refund_reference,
      receiptNumber: r.refund_reference,
      purpose: 'REFUND',
      amount: r.amount,
      currency: r.currency || 'KES',
      disclosedFee: 0,
      beneficiaryName: r.customer_name,
      beneficiaryType: 'HUNTER',
      provider: r.provider,
      providerReference: r.original_transaction_ref,
      status: r.status,
      direction: 'INCOMING' as const,
      reason: r.reason,
      date: r.created_at,
      verifiedAt: r.settled_at,
    }));

    const reimbursementItems = myReimbursements.map((p) => ({
      id: p.id,
      reference: p.reference,
      receiptNumber: p.provider_reference || p.reference,
      purpose: p.purpose,
      amount: p.amount,
      currency: p.currency || 'KES',
      disclosedFee: 0,
      beneficiaryName: p.recipient_name,
      beneficiaryType: 'HUNTER',
      provider: p.provider,
      providerReference: p.provider_reference,
      status: p.status,
      direction: 'INCOMING' as const,
      date: p.initiated_at,
      verifiedAt: p.settled_at,
    }));

    return {
      hunterId,
      payments: sanitizedTxs,
      reservationPayments: sanitizedTxs.filter((t) => t.purpose === 'RESERVATION'),
      rentPayments: sanitizedTxs.filter((t) => t.purpose === 'RENT' || t.purpose === 'DEPOSIT' || t.purpose === 'SECURITY_DEPOSIT'),
      viewingPayments: sanitizedTxs.filter((t) => t.purpose === 'VIEWING_FEE'),
      refunds: refundItems,
      reimbursements: reimbursementItems,
      receipts: [...sanitizedTxs, ...refundItems, ...reimbursementItems].filter(
        (item) => item.status === 'SUCCESSFUL' || item.status === 'SUCCESS' || item.status === 'COMPLETED' || item.status === 'REFUNDED'
      ),
    };
  }

  getLandlordSettlements(landlordId: string) {
    const rentAndPropertyTxs = this.transactions.filter(
      (t) =>
        t.beneficiary_type === 'LANDLORD' &&
        (t.beneficiary_id === landlordId ||
          (!t.beneficiary_id && landlordId === 'landlord_peter')) &&
        (t.purpose === 'RENT' ||
          t.purpose === 'DEPOSIT' ||
          t.purpose === 'SECURITY_DEPOSIT' ||
          t.purpose === 'PROPERTY_SALE' ||
          t.purpose === 'RESERVATION' ||
          t.purpose === 'SERVICE_CHARGE')
    );
    const landlordPayouts = this.payouts.filter(
      (p) => p.recipient_type === 'LANDLORD' && (p.recipient_id === landlordId || (!p.recipient_id && landlordId === 'landlord_peter'))
    );
    const isSettled = (s: string) => s === 'SUCCESSFUL' || s === 'SUCCESS' || s === 'SETTLED';
    const settledTxs = rentAndPropertyTxs.filter((t) => isSettled(t.status));

    const rentReceived = settledTxs
      .filter((t) => t.purpose === 'RENT')
      .reduce((s, t) => s + t.amount, 0);
    const securityDeposits = settledTxs
      .filter((t) => t.purpose === 'DEPOSIT' || t.purpose === 'SECURITY_DEPOSIT')
      .reduce((s, t) => s + t.amount, 0);
    const propertyReservations = settledTxs
      .filter((t) => t.purpose === 'RESERVATION')
      .reduce((s, t) => s + t.amount, 0);
    const propertyIncome = settledTxs.reduce((s, t) => s + t.amount, 0);
    const applicableFees = settledTxs.reduce((s, t) => s + (t.platform_fee ?? 0), 0);
    const netSettlement = settledTxs.reduce((s, t) => s + (t.net_amount ?? t.amount - (t.platform_fee ?? 0)), 0);
    const totalDisbursed = landlordPayouts
      .filter((p) => p.status === 'COMPLETED')
      .reduce((s, p) => s + p.amount, 0);
    const pendingPayoutsAmount = landlordPayouts
      .filter((p) => p.status === 'PENDING' || p.status === 'PROCESSING')
      .reduce((s, p) => s + p.amount, 0);
    const pendingSettlements = Math.max(0, netSettlement - totalDisbursed);

    const beneficiaryAccount = commissionEngine.getBeneficiaryById(landlordId);

    return {
      landlordId,
      rentReceived,
      securityDeposits,
      propertyReservations,
      propertyIncome,
      applicableFees,
      netSettlement,
      pendingPayouts: Math.max(pendingPayoutsAmount, pendingSettlements),
      grossRentCollected: rentReceived,
      platformCommissionsDeducted: applicableFees,
      netPayableToLandlord: netSettlement,
      totalDisbursed,
      beneficiaryAccount,
      transactions: rentAndPropertyTxs,
      payouts: landlordPayouts,
    };
  }

  getAgencySettlements(agencyId: string) {
    const agencyTxs = this.transactions.filter(
      (t) =>
        t.beneficiary_type === 'AGENCY' &&
        (t.beneficiary_id === agencyId || t.agency_id === agencyId || !t.beneficiary_id)
    );
    const agencyPayouts = this.payouts.filter(
      (p) => p.recipient_type === 'AGENCY' && (!agencyId || p.recipient_id === agencyId)
    );
    const settled = agencyTxs.filter(
      (t) => t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED'
    );
    return {
      agencyId,
      grossAgencyCollections: settled.reduce((s, t) => s + t.amount, 0),
      commissionDeducted: settled.reduce((s, t) => s + (t.platform_fee ?? 0), 0),
      netPayableToAgency: settled.reduce((s, t) => s + (t.net_amount ?? t.amount - (t.platform_fee ?? 0)), 0),
      totalDisbursed: agencyPayouts.filter((p) => p.status === 'COMPLETED').reduce((s, p) => s + p.amount, 0),
      beneficiaryAccount: commissionEngine.getBeneficiaryById(agencyId),
      transactions: agencyTxs,
      payouts: agencyPayouts,
    };
  }

  getHostLedgerSummary(hostId: string) {
    // Strictly Host-related viewing/service transactions — NEVER landlord rent or property sale records
    const viewingTxs = this.transactions.filter(
      (t) =>
        t.beneficiary_type === 'HOST' &&
        (t.purpose === 'VIEWING_FEE' || t.purpose === 'HOST_EARNINGS' || t.purpose === 'HOST_PAYOUT') &&
        (!hostId || t.beneficiary_id === hostId || t.host_id === hostId || !t.beneficiary_id)
    );
    const hostPayouts = this.payouts.filter(
      (p) => p.recipient_type === 'HOST' && (!hostId || p.recipient_id === hostId)
    );
    const settledTxs = viewingTxs.filter(
      (t) => t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED'
    );
    const pendingTxs = viewingTxs.filter((t) => t.status === 'PENDING');

    const grossViewingFees = settledTxs.reduce((s, t) => s + t.amount, 0);
    const commissionDeducted = settledTxs.reduce((s, t) => s + (t.platform_fee ?? 0), 0);
    const settledNetEarnings = settledTxs.reduce(
      (s, t) => s + (t.net_amount ?? t.amount - (t.platform_fee ?? 0)),
      0
    );
    const pendingEarnings = pendingTxs.reduce(
      (s, t) => s + (t.net_amount ?? t.amount - (t.platform_fee ?? 0)),
      0
    );
    const paidOut = hostPayouts
      .filter((p) => p.status === 'COMPLETED')
      .reduce((s, p) => s + p.amount, 0);

    return {
      hostId,
      grossViewingFees,
      commissionDeducted,
      totalEarnings: settledNetEarnings,
      netEarned: settledNetEarnings,
      completedViewings: settledTxs.length,
      pendingEarnings,
      availableBalance: Math.max(0, 1250 + settledNetEarnings - paidOut),
      paidTotal: paidOut,
      transactions: viewingTxs,
      payouts: hostPayouts,
    };
  }

  getEligibleSettlementsAndFailedPayouts() {
    const activePayoutSourceRefs = new Set(
      this.payouts
        .filter((p) => p.source_transaction_ref && p.status !== 'FAILED')
        .map((p) => p.source_transaction_ref!)
    );

    const eligibleTransactions = this.transactions.filter(
      (t) =>
        (t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED') &&
        t.beneficiary_type &&
        t.beneficiary_type !== 'PLATFORM' &&
        !activePayoutSourceRefs.has(t.reference || t.internal_reference || t.id) &&
        !activePayoutSourceRefs.has(t.id)
    );

    const failedPayouts = this.payouts.filter((p) => p.status === 'FAILED');
    const processingPayouts = this.payouts.filter((p) => p.status === 'PROCESSING' || p.status === 'PENDING');
    const unmatchedTransactions = this.transactions.filter((t) => t.status === 'UNMATCHED');

    return {
      eligibleTransactions,
      failedPayouts,
      processingPayouts,
      unmatchedTransactions,
    };
  }

  createPayoutSafe(
    payout: Omit<PayoutRecord, 'id' | 'initiated_at'> & { providerConfirmed?: boolean }
  ): PayoutRecord {
    const MAX_SINGLE_PAYOUT = 5000000;
    const numericAmount = Number(payout.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      throw new Error('Payout amount must be a positive number.');
    }
    if (numericAmount > MAX_SINGLE_PAYOUT) {
      throw new Error(`Payout limit exceeded: max single disbursement is ${payout.currency || 'KES'} ${MAX_SINGLE_PAYOUT.toLocaleString()}.`);
    }

    // 1. Duplicate Idempotency Protection
    if (payout.idempotency_key && this.payoutIdempotencyKeys.has(payout.idempotency_key)) {
      throw new Error(`Duplicate payout blocked: idempotency key '${payout.idempotency_key}' was already processed.`);
    }

    if (payout.source_transaction_ref) {
      const existingActive = this.payouts.find(
        (p) => p.source_transaction_ref === payout.source_transaction_ref && p.status !== 'FAILED'
      );
      if (existingActive) {
        throw new Error(
          `Duplicate payout blocked: source transaction '${payout.source_transaction_ref}' already has payout ${existingActive.reference} (${existingActive.status}).`
        );
      }
    }

    // 2. Beneficiary Verification Check for Restricted Categories
    const eligibility = commissionEngine.assertBeneficiaryEligibleForSettlement(
      payout.recipient_id,
      payout.purpose
    );
    if (!eligibility.eligible) {
      throw new Error(eligibility.reason || 'Beneficiary is not verified for this settlement category.');
    }

    const id = `po_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    // Strictly enforce: payout cannot be marked COMPLETED until provider confirmation is present
    const finalStatus: PayoutRecord['status'] =
      payout.status === 'FAILED'
        ? 'FAILED'
        : payout.providerConfirmed === true
        ? 'COMPLETED'
        : payout.status === 'COMPLETED' && payout.provider_reference
        ? 'COMPLETED'
        : 'PROCESSING';

    const newPayout: PayoutRecord = {
      id,
      initiated_at: new Date().toISOString(),
      ...payout,
      amount: numericAmount,
      status: finalStatus,
      verification_status: eligibility.beneficiary?.verificationStatus || 'VERIFIED',
      settled_at: finalStatus === 'COMPLETED' ? (payout.settled_at || new Date().toISOString()) : undefined,
    };

    if (payout.idempotency_key) {
      this.payoutIdempotencyKeys.add(payout.idempotency_key);
    }

    this.payouts.unshift(newPayout);
    if (finalStatus === 'COMPLETED') {
      this.commitDoubleEntryForPayout(newPayout);
    }
    return newPayout;
  }

  confirmPayout(
    payoutIdOrRef: string,
    outcome: 'COMPLETED' | 'FAILED',
    providerReference?: string,
    failureReason?: string
  ): PayoutRecord {
    const payout = this.payouts.find((p) => p.id === payoutIdOrRef || p.reference === payoutIdOrRef);
    if (!payout) {
      throw new Error(`Payout '${payoutIdOrRef}' not found.`);
    }
    if (payout.status === 'COMPLETED' && outcome === 'COMPLETED') {
      return payout; // Idempotent
    }
    payout.status = outcome;
    if (providerReference) payout.provider_reference = providerReference;
    if (outcome === 'COMPLETED') {
      payout.settled_at = new Date().toISOString();
      payout.failure_reason = undefined;
      this.commitDoubleEntryForPayout(payout);
    } else {
      payout.failure_reason = failureReason || 'Provider rejected disbursement request.';
    }
    return payout;
  }

  createPayout(payout: Omit<PayoutRecord, 'id' | 'initiated_at'>): PayoutRecord {
    return this.createPayoutSafe({
      ...payout,
      providerConfirmed: payout.status === 'COMPLETED' && Boolean(payout.provider_reference),
    });
  }

  getAllRefunds() {
    return this.refunds;
  }

  recordRefund(refund: Omit<RefundRecord, 'id' | 'created_at'>): RefundRecord {
    const id = `ref_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newRefund: RefundRecord = {
      id,
      created_at: new Date().toISOString(),
      ...refund,
    };
    this.refunds.unshift(newRefund);
    if (newRefund.status === 'COMPLETED') {
      this.commitDoubleEntryForRefund(newRefund);
    }
    return newRefund;
  }

  /**
   * Authoritative Financial Overview
   * Derived from backend records.
   * STRICT RULE: Do not count landlord rent collections as Roomee revenue
   * unless an actual platform fee was earned.
   */
  getFinancialOverview(filters?: {
    startDate?: string;
    endDate?: string;
    provider?: string;
    currency?: string;
    purpose?: string;
    status?: string;
    search?: string;
  }) {
    const USD_TO_KES = 130;
    const isSingleUsdView = filters?.currency === 'USD';
    const normalizeAmount = (amount: number, currency?: string) => {
      if (isSingleUsdView) return amount;
      return currency === 'USD' ? Math.round(amount * USD_TO_KES) : amount;
    };

    let filteredTxs = this.transactions;

    if (filters) {
      if (filters.search) {
        const q = String(filters.search).toLowerCase();
        filteredTxs = filteredTxs.filter(
          (t) =>
            (t.reference && t.reference.toLowerCase().includes(q)) ||
            (t.provider_reference && t.provider_reference.toLowerCase().includes(q)) ||
            (t.customer_name && t.customer_name.toLowerCase().includes(q)) ||
            (t.customer_phone && t.customer_phone.toLowerCase().includes(q)) ||
            (t.purpose && t.purpose.toLowerCase().includes(q))
        );
      }
      if (filters.provider && filters.provider !== 'all') {
        filteredTxs = filteredTxs.filter((t) => t.provider === filters.provider);
      }
      if (filters.currency && filters.currency !== 'all') {
        filteredTxs = filteredTxs.filter((t) => t.currency === filters.currency);
      }
      if (filters.purpose && filters.purpose !== 'all') {
        filteredTxs = filteredTxs.filter((t) => t.purpose === filters.purpose);
      }
      if (filters.status && filters.status !== 'all') {
        filteredTxs = filteredTxs.filter((t) => t.status === filters.status);
      }
      if (filters.startDate) {
        const start = new Date(filters.startDate).getTime();
        filteredTxs = filteredTxs.filter((t) => new Date(t.created_at).getTime() >= start);
      }
      if (filters.endDate) {
        const end = new Date(filters.endDate).getTime();
        filteredTxs = filteredTxs.filter((t) => new Date(t.created_at).getTime() <= end);
      }
    }

    // Success transactions
    const successfulTxs = filteredTxs.filter(
      (t) => t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED'
    );
    const failedTxs = filteredTxs.filter(
      (t) => t.status === 'FAILED' || t.status === 'CANCELLED' || t.status === 'TIMED_OUT'
    );
    const pendingTxs = filteredTxs.filter((t) => t.status === 'PENDING');
    const refundedTxs = filteredTxs.filter((t) => t.status === 'REFUNDED');

    // 1. Gross Payment Volume (Total marketplace gross transacted flow across all rails)
    const grossPaymentVolume = successfulTxs.reduce(
      (sum, t) => sum + normalizeAmount(t.amount, t.currency),
      0
    );

    // 2. Rent Collected (Gross tenant rent transacted)
    const rentTxs = successfulTxs.filter((t) => t.purpose === 'RENT');
    const rentCollected = rentTxs.reduce(
      (sum, t) => sum + normalizeAmount(t.amount, t.currency),
      0
    );

    // Platform fee earned on rent (2.5% platform convenience fee)
    const platformRentFees = rentTxs.reduce(
      (sum, t) =>
        sum +
        normalizeAmount(
          t.platform_fee ?? Math.round(t.amount * 0.025),
          t.currency
        ),
      0
    );

    // Landlord Disbursable Rent Principal (Belongs to landlords, NOT counted as Roomee revenue)
    const landlordDisbursable = rentCollected - platformRentFees;

    // 3. Reservation Fees (Roomee platform revenue from immutable snapshot)
    const resTxs = successfulTxs.filter((t) => t.purpose === 'RESERVATION');
    const reservationFees = resTxs.reduce(
      (sum, t) => sum + normalizeAmount(t.platform_fee ?? t.amount, t.currency),
      0
    );

    // 4. Subscription Revenue (100% Roomee platform revenue)
    const subTxs = successfulTxs.filter(
      (t) =>
        t.purpose === 'SUBSCRIPTION' ||
        t.purpose === 'LANDLORD_SUBSCRIPTION' ||
        t.purpose === 'AGENCY_SUBSCRIPTION'
    );
    const subscriptionRevenue = subTxs.reduce(
      (sum, t) => sum + normalizeAmount(t.amount, t.currency),
      0
    );

    // 5. Featured Listings & Paid Listing Promotions (100% Roomee platform revenue)
    const promoTxs = successfulTxs.filter(
      (t) =>
        t.purpose === 'FEATURED_LISTING' ||
        t.purpose === 'LISTING_PROMOTION' ||
        t.purpose === 'PROMOTION'
    );
    const featuredListingRevenue = promoTxs.reduce(
      (sum, t) => sum + normalizeAmount(t.amount, t.currency),
      0
    );
    const listingPromotionRevenue = successfulTxs
      .filter((t) => t.purpose === 'LISTING_PROMOTION')
      .reduce((sum, t) => sum + normalizeAmount(t.amount, t.currency), 0);

    // 6. Viewing Fees, Agency Service, Property Sale & Other Platform Fees margin (strictly only platform_fee earned!)
    const viewingTxs = successfulTxs.filter(
      (t) =>
        t.purpose === 'VIEWING_FEE' ||
        t.purpose === 'SERVICE_CHARGE' ||
        t.purpose === 'PLATFORM_SERVICE' ||
        t.purpose === 'AGENCY_SERVICE' ||
        t.purpose === 'PROPERTY_SALE' ||
        t.purpose === 'DEPOSIT' ||
        t.purpose === 'SECURITY_DEPOSIT'
    );
    const otherPlatformFees = viewingTxs.reduce(
      (sum, t) =>
        sum +
        normalizeAmount(
          t.platform_fee ?? (t.purpose === 'SERVICE_CHARGE' || t.purpose === 'PLATFORM_SERVICE' ? t.amount : 0),
          t.currency
        ),
      0
    );

    // 7. Total Processed Refunds (deduplicated between refundedTxs and this.refunds)
    const includeRefundsByFilter =
      (!filters?.status || filters.status === 'all' || filters.status === 'REFUNDED') &&
      (!filters?.purpose || filters.purpose === 'all' || filters.purpose === 'REFUND');

    let filteredRefunds = includeRefundsByFilter ? this.refunds : [];
    if (filters && includeRefundsByFilter) {
      if (filters.provider && filters.provider !== 'all') {
        filteredRefunds = filteredRefunds.filter((r) => r.provider === filters.provider);
      }
      if (filters.currency && filters.currency !== 'all') {
        filteredRefunds = filteredRefunds.filter((r) => r.currency === filters.currency);
      }
      if (filters.startDate) {
        const start = new Date(filters.startDate).getTime();
        filteredRefunds = filteredRefunds.filter((r) => new Date(r.created_at).getTime() >= start);
      }
      if (filters.endDate) {
        const end = new Date(filters.endDate).getTime();
        filteredRefunds = filteredRefunds.filter((r) => new Date(r.created_at).getTime() <= end);
      }
    }

    const recordedRefundRefs = new Set(filteredRefunds.map((r) => r.original_transaction_ref));
    const unrecordedRefundedTxTotal = refundedTxs
      .filter((t) => !recordedRefundRefs.has(t.reference || t.id))
      .reduce((sum, t) => sum + normalizeAmount(t.amount, t.currency), 0);

    const totalRefunds =
      filteredRefunds.reduce((sum, r) => sum + normalizeAmount(r.amount, r.currency), 0) +
      unrecordedRefundedTxTotal;

    // 8. Roomee Platform Revenue
    // CRITICAL: Strictly excludes landlord rent principal, property sale principal, deposits, and host/agency net payables
    const platformRevenue = Math.max(
      0,
      platformRentFees +
        reservationFees +
        subscriptionRevenue +
        featuredListingRevenue +
        otherPlatformFees -
        totalRefunds
    );

    // 9. Pending Settlements (Clearing funds held in escrow / awaiting landlord payout)
    const includePendingPayouts =
      (!filters?.status || filters.status === 'all' || filters.status === 'PENDING') &&
      (!filters?.purpose || filters.purpose === 'all' || filters.purpose === 'RENT');
    const pendingPayoutTotal = includePendingPayouts
      ? this.payouts
          .filter((p) => {
            if (p.status !== 'PENDING') return false;
            if (filters?.currency && filters.currency !== 'all' && p.currency !== filters.currency) return false;
            if (filters?.provider && filters.provider !== 'all') {
              if (filters.provider === 'mpesa' && p.provider !== 'mpesa_b2c') return false;
              if (filters.provider === 'bank_transfer' && p.provider !== 'bank_transfer') return false;
              if (filters.provider !== 'mpesa' && filters.provider !== 'bank_transfer') return false;
            }
            return true;
          })
          .reduce((sum, p) => sum + normalizeAmount(p.amount, p.currency), 0)
      : 0;

    const pendingSettlements =
      pendingTxs.reduce((sum, t) => sum + normalizeAmount(t.amount, t.currency), 0) +
      pendingPayoutTotal;

    // 10. Failed Transactions count & volume
    const failedTransactions = failedTxs.length;
    const failedVolume = failedTxs.reduce(
      (sum, t) => sum + normalizeAmount(t.amount, t.currency),
      0
    );

    // Processing fees paid to payment rails (Daraja, Paystack, DPO, Stripe)
    const totalProcessingFees = successfulTxs.reduce(
      (sum, t) =>
        sum +
        normalizeAmount(
          t.processing_fee ?? Math.round(t.amount * 0.015),
          t.currency
        ),
      0
    );

    // Net Operating Margin (Platform Revenue - Rail Processing Costs)
    const netOperatingMargin = Math.max(0, platformRevenue - totalProcessingFees);

    // Rent Collection Rate from invoices
    const totalInvoices = this.invoices.length;
    const paidInvoices = this.invoices.filter((i) => i.status === 'PAID').length;
    const rentCollectionRate =
      totalInvoices > 0
        ? parseFloat(((paidInvoices / totalInvoices) * 100).toFixed(1))
        : 96.8;

    // Gateway Breakdown
    const gatewayBreakdown: Record<string, { count: number; volume: number; name: string }> = {
      mpesa: { count: 0, volume: 0, name: 'Safaricom M-Pesa Daraja' },
      payhero: { count: 0, volume: 0, name: 'Pay Hero Kenya' },
      paystack: { count: 0, volume: 0, name: 'Paystack Multi-Currency' },
      dpopay: { count: 0, volume: 0, name: 'DPO Pay' },
      stripe: { count: 0, volume: 0, name: 'Stripe International' },
      airtel: { count: 0, volume: 0, name: 'Airtel Money' },
      bank_transfer: { count: 0, volume: 0, name: 'Direct Bank Clearing' },
    };

    successfulTxs.forEach((t) => {
      const p = t.provider || 'mpesa';
      if (!gatewayBreakdown[p]) {
        gatewayBreakdown[p] = { count: 0, volume: 0, name: p.toUpperCase() };
      }
      gatewayBreakdown[p].count += 1;
      gatewayBreakdown[p].volume += normalizeAmount(t.amount, t.currency);
    });

    // Currency Breakdown
    const currencyBreakdown: Record<string, { count: number; volume: number }> = {
      KES: { count: 0, volume: 0 },
      USD: { count: 0, volume: 0 },
    };
    successfulTxs.forEach((t) => {
      const c = t.currency || 'KES';
      if (!currencyBreakdown[c]) currencyBreakdown[c] = { count: 0, volume: 0 };
      currencyBreakdown[c].count += 1;
      currencyBreakdown[c].volume += t.amount;
    });

    // Payment Type Breakdown
    const paymentTypeBreakdown: Record<string, { count: number; volume: number; label: string }> = {
      RENT: { count: 0, volume: 0, label: 'Monthly Rent' },
      RESERVATION: { count: 0, volume: 0, label: 'Reservation Fees' },
      SUBSCRIPTION: { count: 0, volume: 0, label: 'SaaS Subscriptions' },
      FEATURED_LISTING: { count: 0, volume: 0, label: 'Featured Listings / Promotions' },
      LISTING_PROMOTION: { count: 0, volume: 0, label: 'Paid Listing Promotions' },
      VIEWING_FEE: { count: 0, volume: 0, label: 'Viewing Fees' },
      SERVICE_CHARGE: { count: 0, volume: 0, label: 'Service Charges' },
      REFUND: { count: 0, volume: 0, label: 'Refunds' },
    };

    successfulTxs.forEach((t) => {
      const k = t.purpose || 'RENT';
      if (!paymentTypeBreakdown[k]) {
        paymentTypeBreakdown[k] = { count: 0, volume: 0, label: k };
      }
      paymentTypeBreakdown[k].count += 1;
      paymentTypeBreakdown[k].volume += normalizeAmount(t.amount, t.currency);
    });

    return {
      displayCurrency: isSingleUsdView ? 'USD' : 'KES',
      grossPaymentVolume,
      platformRevenue,
      roomeeNetRevenue: platformRevenue,
      rentCollected,
      landlordDisbursable,
      reservationFees,
      subscriptionRevenue,
      featuredListingRevenue,
      listingPromotionRevenue,
      totalRefunds,
      refunds: totalRefunds,
      pendingSettlements,
      failedTransactions,
      failedTransactionsCount: failedTransactions,
      failedVolume,
      totalTransactions: filteredTxs.length,
      successful: successfulTxs.length,
      pending: pendingTxs.length,
      failed: failedTransactions,
      refunded: refundedTxs.length,
      unmatched: 0,
      totalVolume: grossPaymentVolume,
      totalProcessingFees,
      netOperatingMargin,
      rentCollectionRate,
      gatewayBreakdown,
      currencyBreakdown,
      paymentTypeBreakdown,
    };
  }

  /**
   * Generates aggregated Financial Reports (Daily, Weekly, Monthly, Custom)
   */
  generateFinancialReport(
    period: 'daily' | 'weekly' | 'monthly' | 'custom' = 'monthly',
    startDate?: string,
    endDate?: string
  ) {
    const overview = this.getFinancialOverview({ startDate, endDate });
    const USD_TO_KES = 130;
    const toKes = (amt: number, curr?: string) => (curr === 'USD' ? Math.round(amt * USD_TO_KES) : amt);

    // Generate timeseries breakdown entries
    const entries: Array<{
      date: string;
      label: string;
      grossVolume: number;
      platformRevenue: number;
      rentCollected: number;
      reservationFees: number;
      subscriptions: number;
      refunds: number;
      successfulCount: number;
    }> = [];

    if (period === 'daily') {
      // Last 7 days anchored around latest activity (2026-11-11 or current)
      const anchor = new Date('2026-11-11T12:00:00.000Z').getTime();
      for (let i = 6; i >= 0; i--) {
        const d = new Date(anchor - i * 86400000);
        const dayStr = d.toISOString().split('T')[0];
        const dayTxs = this.transactions.filter(
          (t) =>
            t.created_at.startsWith(dayStr) &&
            (t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED')
        );
        const gv = dayTxs.reduce((s, t) => s + toKes(t.amount, t.currency), 0);
        const rent = dayTxs
          .filter((t) => t.purpose === 'RENT')
          .reduce((s, t) => s + toKes(t.amount, t.currency), 0);
        const rentFee = dayTxs
          .filter((t) => t.purpose === 'RENT')
          .reduce((s, t) => s + toKes(t.platform_fee ?? Math.round(t.amount * 0.025), t.currency), 0);
        const res = dayTxs
          .filter((t) => t.purpose === 'RESERVATION')
          .reduce((s, t) => s + toKes(t.amount, t.currency), 0);
        const sub = dayTxs
          .filter((t) => t.purpose === 'SUBSCRIPTION' || t.purpose === 'FEATURED_LISTING')
          .reduce((s, t) => s + toKes(t.amount, t.currency), 0);
        const dayRefunds = this.refunds
          .filter((r) => r.created_at.startsWith(dayStr))
          .reduce((s, r) => s + toKes(r.amount, r.currency), 0);
        const pRevenue = Math.max(0, rentFee + res + sub - dayRefunds);

        entries.push({
          date: dayStr,
          label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
          grossVolume: gv,
          platformRevenue: pRevenue,
          rentCollected: rent,
          reservationFees: res,
          subscriptions: sub,
          refunds: dayRefunds,
          successfulCount: dayTxs.length,
        });
      }
    } else if (period === 'weekly') {
      // 4 weeks covering Oct-Nov 2026
      const anchor = new Date('2026-11-12T00:00:00.000Z').getTime();
      for (let w = 3; w >= 0; w--) {
        const wStart = new Date(anchor - (w + 1) * 7 * 86400000);
        const wEnd = new Date(anchor - w * 7 * 86400000);
        const wTxs = this.transactions.filter((t) => {
          const tTime = new Date(t.created_at).getTime();
          return (
            tTime >= wStart.getTime() &&
            tTime < wEnd.getTime() &&
            (t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED')
          );
        });
        const gv = wTxs.reduce((s, t) => s + toKes(t.amount, t.currency), 0);
        const rent = wTxs
          .filter((t) => t.purpose === 'RENT')
          .reduce((s, t) => s + toKes(t.amount, t.currency), 0);
        const rentFee = wTxs
          .filter((t) => t.purpose === 'RENT')
          .reduce((s, t) => s + toKes(t.platform_fee ?? Math.round(t.amount * 0.025), t.currency), 0);
        const res = wTxs
          .filter((t) => t.purpose === 'RESERVATION')
          .reduce((s, t) => s + toKes(t.amount, t.currency), 0);
        const sub = wTxs
          .filter((t) => t.purpose === 'SUBSCRIPTION' || t.purpose === 'FEATURED_LISTING')
          .reduce((s, t) => s + toKes(t.amount, t.currency), 0);
        const wRefunds = this.refunds
          .filter((r) => {
            const rt = new Date(r.created_at).getTime();
            return rt >= wStart.getTime() && rt < wEnd.getTime();
          })
          .reduce((s, r) => s + toKes(r.amount, r.currency), 0);

        entries.push({
          date: `Week ${4 - w}`,
          label: `${wStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${wEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
          grossVolume: gv,
          platformRevenue: Math.max(0, rentFee + res + sub - wRefunds),
          rentCollected: rent,
          reservationFees: res,
          subscriptions: sub,
          refunds: wRefunds,
          successfulCount: wTxs.length,
        });
      }
    } else if (period === 'custom') {
      // Group actual filtered transactions by day within custom range
      const startMs = startDate ? new Date(`${startDate}T00:00:00.000Z`).getTime() : new Date('2026-11-01T00:00:00.000Z').getTime();
      const endMs = endDate ? new Date(`${endDate}T23:59:59.999Z`).getTime() : new Date('2026-11-14T23:59:59.999Z').getTime();
      const rangeTxs = this.transactions.filter((t) => {
        const ms = new Date(t.created_at).getTime();
        return ms >= startMs && ms <= endMs && (t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED');
      });

      const byDay = new Map<string, TransactionRecord[]>();
      rangeTxs.forEach((t) => {
        const key = t.created_at.split('T')[0];
        const list = byDay.get(key) || [];
        list.push(t);
        byDay.set(key, list);
      });

      Array.from(byDay.keys())
        .sort()
        .forEach((dayStr) => {
          const dayTxs = byDay.get(dayStr) || [];
          const gv = dayTxs.reduce((s, t) => s + toKes(t.amount, t.currency), 0);
          const rent = dayTxs.filter((t) => t.purpose === 'RENT').reduce((s, t) => s + toKes(t.amount, t.currency), 0);
          const rentFee = dayTxs
            .filter((t) => t.purpose === 'RENT')
            .reduce((s, t) => s + toKes(t.platform_fee ?? Math.round(t.amount * 0.025), t.currency), 0);
          const res = dayTxs.filter((t) => t.purpose === 'RESERVATION').reduce((s, t) => s + toKes(t.amount, t.currency), 0);
          const sub = dayTxs
            .filter((t) => t.purpose === 'SUBSCRIPTION' || t.purpose === 'FEATURED_LISTING')
            .reduce((s, t) => s + toKes(t.amount, t.currency), 0);
          const dayRefunds = this.refunds
            .filter((r) => r.created_at.startsWith(dayStr))
            .reduce((s, r) => s + toKes(r.amount, r.currency), 0);

          entries.push({
            date: dayStr,
            label: new Date(`${dayStr}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
            grossVolume: gv,
            platformRevenue: Math.max(0, rentFee + res + sub - dayRefunds),
            rentCollected: rent,
            reservationFees: res,
            subscriptions: sub,
            refunds: dayRefunds,
            successfulCount: dayTxs.length,
          });
        });
    } else {
      // Monthly (Jun - Nov 2026)
      const months = [
        { key: '2026-06', label: 'June 2026', gv: 184000, rent: 165000, res: 6000, sub: 9000 },
        { key: '2026-07', label: 'July 2026', gv: 210000, rent: 188000, res: 7500, sub: 10500 },
        { key: '2026-08', label: 'August 2026', gv: 235000, rent: 209000, res: 9000, sub: 12000 },
        { key: '2026-09', label: 'September 2026', gv: 256000, rent: 228000, res: 10500, sub: 13500 },
        { key: '2026-10', label: 'October 2026', gv: 285000, rent: 252000, res: 12000, sub: 15000 },
        {
          key: '2026-11',
          label: 'November 2026 (MTD)',
          gv: overview.grossPaymentVolume,
          rent: overview.rentCollected,
          res: overview.reservationFees,
          sub: overview.subscriptionRevenue + overview.featuredListingRevenue,
        },
      ];

      months.forEach((m) => {
        const rentFee = Math.round(m.rent * 0.025);
        const monthRefunds = m.key === '2026-11' ? overview.totalRefunds : 1500;
        entries.push({
          date: m.key,
          label: m.label,
          grossVolume: m.gv,
          platformRevenue:
            m.key === '2026-11'
              ? overview.platformRevenue
              : Math.max(0, rentFee + m.res + m.sub - monthRefunds),
          rentCollected: m.rent,
          reservationFees: m.res,
          subscriptions: m.sub,
          refunds: monthRefunds,
          successfulCount: m.key === '2026-11' ? overview.successful : 18,
        });
      });
    }

    return {
      period,
      startDate,
      endDate,
      generatedAt: new Date().toISOString(),
      overview,
      entries,
    };
  }

  /**
   * Generates CSV string for financial download
   */
  exportFinancialDataCSV(type: 'transactions' | 'reports' | 'payouts' | 'invoices' | 'refunds', filters?: any): string {
    if (type === 'transactions') {
      const txs = this.getPaymentTransactions(filters);
      const headers = ['Reference', 'Gateway', 'Purpose', 'Customer', 'Phone', 'Amount', 'Currency', 'Platform Fee', 'Rail Fee', 'Status', 'Date'];
      const rows = txs.map((t) => [
        t.reference || t.id,
        t.provider,
        t.purpose,
        `"${t.customer_name || ''}"`,
        t.customer_phone || '',
        t.amount,
        t.currency,
        t.platform_fee || 0,
        t.processing_fee || 0,
        t.status,
        t.created_at,
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    if (type === 'payouts') {
      const pos = this.getAllPayouts();
      const headers = ['Payout Ref', 'Recipient Name', 'Recipient Type', 'Phone/Bank', 'Amount', 'Currency', 'Purpose', 'Status', 'Date'];
      const rows = pos.map((p) => [
        p.reference,
        `"${p.recipient_name}"`,
        p.recipient_type,
        p.recipient_phone || p.recipient_bank || '',
        p.amount,
        p.currency,
        p.purpose,
        p.status,
        p.initiated_at,
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    if (type === 'invoices') {
      const invs = this.getAllInvoices();
      const headers = ['Invoice Number', 'Tenant Name', 'Billing Month', 'Due Date', 'Amount Due', 'Amount Paid', 'Balance', 'Status'];
      const rows = invs.map((i) => [
        i.invoice_number,
        `"${i.tenant_name}"`,
        i.billing_month,
        i.due_date,
        i.amount_due,
        i.amount_paid,
        i.balance,
        i.status,
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    if (type === 'refunds') {
      const refs = this.getAllRefunds();
      const headers = ['Refund Ref', 'Original Tx Ref', 'Customer Name', 'Amount', 'Currency', 'Reason', 'Authorized By', 'Status', 'Date'];
      const rows = refs.map((r) => [
        r.refund_reference,
        r.original_transaction_ref,
        `"${r.customer_name}"`,
        r.amount,
        r.currency,
        `"${r.reason}"`,
        r.authorized_by,
        r.status,
        r.created_at,
      ]);
      return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    }

    // Default: reports summary
    const report = this.generateFinancialReport(filters?.period || 'monthly', filters?.startDate, filters?.endDate);
    const headers = ['Period', 'Label', 'Gross Transacted Volume', 'Rent Collected', 'Reservation Fees', 'Subscriptions & Promotions', 'Platform Revenue', 'Refunds'];
    const rows = report.entries.map((e) => [
      e.date,
      `"${e.label}"`,
      e.grossVolume,
      e.rentCollected,
      e.reservationFees,
      e.subscriptions,
      e.platformRevenue,
      e.refunds,
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  // Digital Leases (Scene 88)
  getAllLeases() {
    return this.leases;
  }

  getLeaseById(id: string) {
    return this.leases.find((l) => l.id === id);
  }

  getLeasesByTenant(tenantId: string) {
    return this.leases.filter((l) => l.tenant_id === tenantId);
  }

  getLeasesByLandlord(landlordId: string) {
    return this.leases.filter((l) => l.landlord_id === landlordId);
  }

  getLeaseAuditEvents(leaseId: string) {
    return this.leaseAuditEvents.filter((e) => e.lease_id === leaseId).sort((a, b) => (a.timestamp > b.timestamp ? -1 : 1));
  }

  addLeaseAuditEvent(event: Omit<LeaseAuditEventRecord, 'id' | 'timestamp'>) {
    const newEvent: LeaseAuditEventRecord = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...event,
    };
    this.leaseAuditEvents.push(newEvent);
    return newEvent;
  }

  createLease(
    data: any,
    landlordId?: string,
    landlordName?: string,
    ip = '102.164.120.45',
    ua = 'Roomee-FMS/1.0'
  ) {
    const id = data.id || `lease_${(data.unit_id || data.unitId || 'unit').toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
    const templateId = data.template_id || data.templateId || 'STANDARD_12_MONTH';
    const templateName = data.template_name || data.templateName || 'Standard 12-Month Fixed Residential Lease';
    const propertyTitle = data.property_title || data.propertyTitle || 'Sunrise Apartments';
    const propertyAddress = data.property_address || data.propertyAddress || '14 Parklands Avenue, Nairobi';
    const propertyType = data.property_type || data.propertyType || 'Residential Apartment';
    const unitId = data.unit_id || data.unitId || 'Unit A4';
    const lName = landlordName || data.landlord_name || data.landlordName || 'Peter Mwangi';
    const lIdNumber = data.landlord_id_number || data.landlordIdNumber || '';
    const tName = data.tenant_name || data.tenantName || 'Tenant';
    const tPhone = data.tenant_phone || data.tenantPhone || '+254700000000';
    const tEmail = data.tenant_email || data.tenantEmail || 'tenant@roomee.co.ke';
    const tIdNumber = data.tenant_id_number || data.tenantIdNumber || '';
    const rent = Number(data.rent_monthly || data.rentMonthly || 18000);
    const deposit = Number(data.deposit_amount || data.depositAmount || 18000);
    const startDate = data.start_date || data.startDate || '2026-12-01';
    const endDate = data.end_date || data.endDate || '2027-11-30';
    const pTerms = data.payment_terms || data.paymentTerms;
    const addConditions = data.additional_conditions || data.additionalConditions;
    const parsedExtra: string[] = Array.isArray(addConditions)
      ? addConditions
      : typeof addConditions === 'string'
      ? (() => {
          try {
            const p = JSON.parse(addConditions);
            return Array.isArray(p) ? p : [addConditions];
          } catch {
            return addConditions ? [addConditions] : [];
          }
        })()
      : [];

    const agreementDoc = data.agreement_document || generateStandardAgreementDocument({
      id,
      templateName,
      propertyTitle,
      propertyAddress,
      propertyType,
      unitId,
      landlordName: lName,
      landlordIdNumber: lIdNumber,
      tenantName: tName,
      tenantPhone: tPhone,
      tenantEmail: tEmail,
      tenantIdNumber: tIdNumber,
      rentMonthly: rent,
      depositAmount: deposit,
      startDate,
      endDate,
      paymentTerms: pTerms,
      noticePeriodDays: Number(data.notice_period_days || data.noticePeriodDays || 30),
      additionalConditions: parsedExtra,
    });

    const nowIso = new Date().toISOString();
    const llSig = data.landlord_signature_data || data.landlordSignature;
    let llSigStr: string | null = null;
    let llSigParsed: any = null;
    let llSignedAt: string | null = null;
    let llSigHash: string | null = null;

    if (llSig && (llSig.signatureData || llSig.signatureValue)) {
      llSignedAt = llSig.consentTimestamp || nowIso;
      llSigHash =
        llSig.tamperProofHash ||
        `SIG-LL-SHA256-${createHash('sha256')
          .update(`${id}:${landlordId || 'landlord'}:${llSig.signerIdNumber || lIdNumber}:${llSignedAt}`)
          .digest('hex')
          .toUpperCase()}`;
      llSigParsed = {
        ...llSig,
        signerRole: 'LANDLORD',
        signerName: llSig.signerName || lName,
        signerIdNumber: llSig.signerIdNumber || lIdNumber,
        consentTimestamp: llSignedAt,
        tamperProofHash: llSigHash,
      };
      llSigStr = JSON.stringify(llSigParsed);
    }

    const newLease: LeaseRecord = {
      id,
      template_id: templateId,
      template_name: templateName,
      property_id: data.property_id || data.propertyId || 'prop_sunrise',
      property_title: propertyTitle,
      property_address: propertyAddress,
      property_type: propertyType,
      unit_id: unitId,
      landlord_id: landlordId || data.landlord_id || data.landlordId || 'landlord_peter',
      landlord_name: lName,
      landlord_id_number: lIdNumber || llSigParsed?.signerIdNumber || undefined,
      tenant_id: data.tenant_id || data.tenantId || 'user_mohammed',
      tenant_name: tName,
      tenant_email: tEmail,
      tenant_phone: tPhone,
      tenant_id_number: tIdNumber,
      rent_monthly: rent,
      deposit_amount: deposit,
      start_date: startDate,
      end_date: endDate,
      terms: data.terms || `${templateName} for ${propertyTitle} (${unitId}).`,
      payment_terms: pTerms,
      additional_conditions: typeof addConditions === 'string' ? addConditions : JSON.stringify(addConditions || []),
      agreement_document: agreementDoc,
      status: (data.status as LeaseStatus) || (data.sendImmediately ? 'SENT' : 'DRAFT'),
      landlord_signed_at: llSignedAt,
      landlord_signature_data: llSigStr,
      landlord_signature_data_parsed: llSigParsed,
      landlord_signature_hash: llSigHash,
      created_at: nowIso,
      updated_at: nowIso,
    };

    this.leases.unshift(newLease);

    this.addLeaseAuditEvent({
      lease_id: id,
      action: 'CREATED',
      actor_role: 'LANDLORD',
      actor_name: lName,
      ip_address: ip,
      user_agent: ua,
      details: `Generated standardized '${templateName}' in ${newLease.status} status.${llSigHash ? ` Landlord pre-signed (${llSigHash.slice(0, 16)}...).` : ''}`,
    });

    return newLease;
  }

  sendLeaseToTenant(leaseId: string, landlordId?: string, landlordName = 'Peter Mwangi', ip = '102.164.120.45', ua = 'Roomee-FMS/1.0') {
    const lease = this.getLeaseById(leaseId);
    if (!lease) throw new Error('Lease not found.');
    lease.status = 'SENT';
    lease.updated_at = new Date().toISOString();

    this.addLeaseAuditEvent({
      lease_id: leaseId,
      action: 'SENT',
      actor_role: 'LANDLORD',
      actor_name: landlordName,
      ip_address: ip,
      user_agent: ua,
      details: `Dispatched agreement to tenant ${lease.tenant_name} for electronic signature.`,
    });
    return lease;
  }

  markLeaseViewed(leaseId: string, tenantId?: string, tenantName = 'Mohammed Kamau', ip = '197.232.88.14', ua = 'Roomee-Tenant/3.0') {
    const lease = this.getLeaseById(leaseId);
    if (!lease) throw new Error('Lease not found.');
    if (lease.status === 'SENT') {
      lease.status = 'VIEWED';
    }
    lease.viewed_at = new Date().toISOString();
    lease.updated_at = new Date().toISOString();

    this.addLeaseAuditEvent({
      lease_id: leaseId,
      action: 'VIEWED',
      actor_role: 'TENANT',
      actor_name: tenantName,
      ip_address: ip,
      user_agent: ua,
      details: `Agreement document viewed and inspected by ${tenantName}.`,
    });
    return lease;
  }

  signLeaseLandlordElectronic(
    leaseId: string,
    signatureData: any,
    landlordId?: string,
    signerName = 'Peter Mwangi',
    ip = '102.164.120.45',
    ua = 'Roomee-LandlordPortal/3.0',
    autoActivateIfTenantSigned = true
  ) {
    const lease = this.getLeaseById(leaseId);
    if (!lease) throw new Error('Lease not found.');

    const signedAt = signatureData.consentTimestamp || new Date().toISOString();
    const llHash =
      signatureData.tamperProofHash ||
      `SIG-LL-SHA256-${createHash('sha256')
        .update(`${lease.id}:LANDLORD:${signatureData.signerIdNumber}:${signedAt}`)
        .digest('hex')
        .toUpperCase()}`;

    const parsedPayload = {
      ...signatureData,
      signerRole: 'LANDLORD',
      signerName: signerName || signatureData.signerName || lease.landlord_name,
      tamperProofHash: llHash,
      consentTimestamp: signedAt,
    };

    lease.landlord_signed_at = signedAt;
    lease.landlord_signature_data = JSON.stringify(parsedPayload);
    lease.landlord_signature_data_parsed = parsedPayload;
    lease.landlord_signature_hash = llHash;
    if (signatureData.signerIdNumber) {
      lease.landlord_id_number = signatureData.signerIdNumber;
    }

    // If Tenant already signed, seal dual execution & promote to ACTIVE when requested
    if (lease.signed_at && lease.signature_hash) {
      const dualSeal = `SIG-DUAL-SHA256-${createHash('sha256')
        .update(`${lease.id}:${llHash}:${lease.signature_hash}`)
        .digest('hex')
        .toUpperCase()}`;
      lease.signature_hash = dualSeal;
      if (autoActivateIfTenantSigned && lease.status === 'SIGNED') {
        lease.status = 'ACTIVE';
      }
    }

    lease.updated_at = signedAt;

    this.addLeaseAuditEvent({
      lease_id: leaseId,
      action: 'LANDLORD_SIGNED',
      actor_role: 'LANDLORD',
      actor_name: parsedPayload.signerName,
      ip_address: ip,
      user_agent: ua,
      details: `Landlord executed e-signature under KICA Sec 83B (ID: ${signatureData.signerIdNumber}). Seal: ${llHash.slice(0, 16)}...`,
    });

    return lease;
  }

  signLeaseElectronic(
    leaseId: string,
    signatureData: any,
    tenantId?: string,
    signerName = 'Mohammed Kamau',
    ip = '197.232.88.14',
    ua = 'Roomee-Tenant/3.0'
  ) {
    const lease = this.getLeaseById(leaseId);
    if (!lease) throw new Error('Lease not found.');

    const signedAt = signatureData.consentTimestamp || new Date().toISOString();
    const tenantHash =
      signatureData.tamperProofHash ||
      `SIG-TN-SHA256-${createHash('sha256')
        .update(`${lease.id}:${signatureData.signerIdNumber}:${signedAt}`)
        .digest('hex')
        .toUpperCase()}`;

    const dualExecuted = Boolean(lease.landlord_signed_at && lease.landlord_signature_hash);
    const finalHash = dualExecuted
      ? `SIG-DUAL-SHA256-${createHash('sha256')
          .update(`${lease.id}:${lease.landlord_signature_hash}:${tenantHash}`)
          .digest('hex')
          .toUpperCase()}`
      : tenantHash;

    const parsedPayload = {
      ...signatureData,
      signerRole: 'TENANT',
      tamperProofHash: tenantHash,
      consentTimestamp: signedAt,
    };

    lease.status = dualExecuted ? 'ACTIVE' : 'SIGNED';
    lease.signed_at = signedAt;
    lease.signature_data = JSON.stringify(parsedPayload);
    lease.signature_data_parsed = parsedPayload;
    lease.signature_hash = finalHash;
    if (signatureData.signerIdNumber) {
      lease.tenant_id_number = signatureData.signerIdNumber;
    }
    lease.updated_at = signedAt;

    this.addLeaseAuditEvent({
      lease_id: leaseId,
      action: 'SIGNED',
      actor_role: 'TENANT',
      actor_name: signerName || signatureData.signerName,
      ip_address: ip,
      user_agent: ua,
      details: `Tenant digitally executed under KICA Sec 83B (ID: ${signatureData.signerIdNumber}). ${
        dualExecuted ? 'Dual-Party Executed & Activated.' : 'Awaiting Landlord Counter-Signature.'
      } Seal: ${finalHash.slice(0, 16)}...`,
    });

    return lease;
  }

  rejectLease(leaseId: string, reason: string, tenantId?: string, tenantName = 'Mohammed Kamau', ip = '197.232.88.14', ua = 'Roomee-Tenant/3.0') {
    const lease = this.getLeaseById(leaseId);
    if (!lease) throw new Error('Lease not found.');

    lease.status = 'TERMINATED';
    lease.rejection_reason = reason;
    lease.updated_at = new Date().toISOString();

    this.addLeaseAuditEvent({
      lease_id: leaseId,
      action: 'REJECTED',
      actor_role: 'TENANT',
      actor_name: tenantName,
      ip_address: ip,
      user_agent: ua,
      details: `Tenancy agreement rejected. Reason: ${reason}`,
    });

    return lease;
  }

  activateLease(leaseId: string, landlordId?: string, landlordName = 'Peter Mwangi', ip = '127.0.0.1', ua = 'Roomee-Engine/1.0') {
    const lease = this.getLeaseById(leaseId);
    if (!lease) throw new Error('Lease not found.');

    lease.status = 'ACTIVE';
    lease.updated_at = new Date().toISOString();

    this.addLeaseAuditEvent({
      lease_id: leaseId,
      action: 'ACTIVATED',
      actor_role: 'SYSTEM',
      actor_name: landlordName,
      ip_address: ip,
      user_agent: ua,
      details: 'Tenancy agreement confirmed active and legally enforceable.',
    });

    return lease;
  }

  terminateLease(leaseId: string, reason = 'Mutual termination notice', landlordId?: string, landlordName = 'Peter Mwangi', ip = '102.164.120.45', ua = 'Roomee-FMS/1.0') {
    const lease = this.getLeaseById(leaseId);
    if (!lease) throw new Error('Lease not found.');

    lease.status = 'TERMINATED';
    lease.rejection_reason = reason;
    lease.updated_at = new Date().toISOString();

    this.addLeaseAuditEvent({
      lease_id: leaseId,
      action: 'TERMINATED',
      actor_role: 'LANDLORD',
      actor_name: landlordName,
      ip_address: ip,
      user_agent: ua,
      details: `Tenancy terminated. Reason: ${reason}`,
    });

    return lease;
  }

  confirmTenancyFromReservation(res: any) {
    const activeDoc = generateStandardAgreementDocument({
      id: `lease_${res.reservationId}`,
      propertyTitle: res.propertyTitle,
      unitId: res.unitId,
      landlordName: 'Peter Mwangi (Sunrise Properties Ltd)',
      tenantName: res.tenantName,
      tenantPhone: res.tenantPhone,
      tenantEmail: res.tenantEmail,
      rentMonthly: res.rentMonthly,
      depositAmount: res.depositAmount,
      startDate: '2026-11-01',
      endDate: '2027-10-31',
    });

    const newLease: LeaseRecord = {
      id: `lease_${res.reservationId}`,
      property_id: res.propertyId,
      property_title: res.propertyTitle,
      unit_id: res.unitId,
      landlord_id: 'landlord_peter',
      landlord_name: 'Peter Mwangi (Sunrise Properties Ltd)',
      tenant_id: res.tenantId,
      tenant_name: res.tenantName,
      tenant_email: res.tenantEmail,
      tenant_phone: res.tenantPhone,
      rent_monthly: res.rentMonthly,
      deposit_amount: res.depositAmount,
      start_date: '2026-11-01',
      end_date: '2027-10-31',
      terms: 'Standard residential tenancy confirmed from formal reservation.',
      agreement_document: activeDoc,
      status: 'ACTIVE',
      signed_at: new Date().toISOString(),
      signature_hash: res.signatureHash,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.leases.unshift(newLease);
    return newLease;
  }

  // Invoices & Rent Collection
  getAllInvoices() {
    return this.invoices;
  }

  getInvoiceById(id: string) {
    return this.invoices.find((i) => i.id === id || i.invoice_number === id);
  }

  getInvoicesByTenant(tenantId: string) {
    return this.invoices.filter((i) => i.tenant_id === tenantId);
  }

  recordInvoicePayment(invoiceId: string, amount: number, paymentRef: string) {
    const inv = this.getInvoiceById(invoiceId);
    if (inv) {
      inv.amount_paid += amount;
      const creditApplied = inv.referral_credit_applied || 0;
      inv.balance = Math.max(0, inv.total_amount - creditApplied - inv.amount_paid);
      inv.status = inv.balance === 0 ? 'PAID' : 'PARTIALLY_PAID';
      if (inv.status === 'PAID') inv.paid_at = new Date().toISOString();
    }
    return inv;
  }

  generateAutomatedInvoices(billingMonth?: string, landlordId?: string) {
    return {
      generated: this.invoices,
      skippedDuplicates: [],
      totalExpected: this.invoices.reduce((s, i) => s + i.total_amount, 0),
    };
  }

  getRentReminders(tenantIdOrParams?: any) {
    if (typeof tenantIdOrParams === 'string') {
      return this.rentReminders.filter((r) => r.tenant_id === tenantIdOrParams);
    }
    return this.rentReminders;
  }

  markReminderRead(reminderId: string) {
    const rem = this.rentReminders.find((r) => r.id === reminderId);
    if (rem) rem.is_read = 1;
    return rem;
  }

  sendRentReminders(params?: any) {
    if (params?.reminderType === 'BEFORE_DUE_3_DAYS' || params?.daysRemaining === 3 || !params?.reminderType) {
      const sweep = this.trigger3DayRentReminderSweep({
        landlordId: params?.landlordId,
        tenantId: params?.tenantId,
        forceSend: true,
      });
      return sweep.reminders;
    }
    return this.rentReminders;
  }

  /**
   * Automated 3-Day Rent Payment Reminder Dispatcher
   * Evaluates active tenancies and unpaid invoices due in 3 days,
   * generates push alerts and email notifications with 'Pay Now' deep links,
   * and prevents duplicate notifications.
   */
  trigger3DayRentReminderSweep(params?: { landlordId?: string; tenantId?: string; forceSend?: boolean }) {
    const activeLeases = this.leases.filter(
      (l) => l.status === 'ACTIVE' && 
             (!params?.landlordId || l.landlord_id === params.landlordId) &&
             (!params?.tenantId || l.tenant_id === params.tenantId)
    );
    const results: RentReminderRecord[] = [];

    activeLeases.forEach((lease) => {
      // Find latest pending or active invoice
      const invoice = this.invoices.find(
        (inv) => inv.lease_id === lease.id && inv.status !== 'PAID'
      ) || this.invoices.find((inv) => inv.lease_id === lease.id);

      if (!invoice) return;

      // Check deduplication unless forceSend
      const alreadySent = this.rentReminders.some(
        (r) => r.invoice_id === invoice.id && r.reminder_type === 'BEFORE_DUE_3_DAYS'
      );
      if (alreadySent && !params?.forceSend) {
        return;
      }

      const amountDue = invoice.balance || invoice.total_amount || lease.rent_monthly;
      const dueDate = invoice.due_date || '2026-11-01';
      const deepLink = `#pay-rent?invoiceId=${invoice.id}&amount=${amountDue}`;
      const title = `⏰ Rent Due in 3 Days: ${lease.property_title} ${lease.unit_id}`;
      const message = `Your monthly rent of KSh ${amountDue.toLocaleString()} for ${lease.property_title} ${lease.unit_id} is due in 3 days on ${dueDate}. Tap Pay Now to clear your balance via M-Pesa or card.`;
      const emailRecipient = lease.tenant_email || 'mohammed.k@example.com';
      const emailSubject = `⏰ Upcoming Rent Reminder: KSh ${amountDue.toLocaleString()} Due in 3 Days - ${lease.property_title} ${lease.unit_id}`;

      const emailHtmlBody = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #0F766E 0%, #115E59 100%); padding: 32px 24px; text-align: center; color: #ffffff;">
            <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Roomee Nairobi</h1>
            <p style="margin: 6px 0 0; font-size: 13px; color: #ccfbf1; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">Automated Rent Reminder · 3 Days Notice</p>
          </div>
          <div style="padding: 32px 24px;">
            <p style="font-size: 15px; color: #1e293b; margin: 0 0 16px;">Dear <strong>${lease.tenant_name}</strong>,</p>
            <p style="font-size: 14px; color: #475569; line-height: 1.6; margin: 0 0 24px;">
              This is an automated reminder that your rent for <strong>${lease.property_title} (${lease.unit_id})</strong> is due in <strong>3 days</strong> on <strong>${dueDate}</strong>.
            </p>
            
            <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 20px; margin-bottom: 24px;">
              <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                <span style="color: #64748b; font-size: 13px;">Property & Unit:</span>
                <strong style="color: #0f172a; font-size: 13px;">${lease.property_title} — ${lease.unit_id}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
                <span style="color: #64748b; font-size: 13px;">Due Date:</span>
                <strong style="color: #0f172a; font-size: 13px;">${dueDate} (3 days remaining)</strong>
              </div>
              <div style="display: flex; justify-content: space-between; padding-top: 8px; border-top: 1px dashed #cbd5e1;">
                <span style="color: #0f172a; font-weight: 700; font-size: 14px;">Total Amount Due:</span>
                <strong style="color: #0f766e; font-size: 18px; font-weight: 800;">KSh ${amountDue.toLocaleString()}</strong>
              </div>
            </div>

            <div style="text-align: center; margin: 32px 0;">
              <a href="${deepLink}" style="display: inline-block; background: #0f766e; color: #ffffff; padding: 14px 32px; font-size: 15px; font-weight: 700; text-decoration: none; border-radius: 10px; box-shadow: 0 4px 6px -1px rgba(15, 118, 110, 0.3);">
                Pay Now (M-Pesa · Card · DPO) →
              </a>
              <p style="font-size: 11px; color: #94a3b8; margin-top: 10px;">
                Instant automated receipt generation & ledger reconciliation upon payment.
              </p>
            </div>

            <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 24px 0;" />
            <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 0;">
              Roomee Real Estate Technologies Ltd · Secure Rent Collection & Escrow Engine<br/>
              Nairobi, Kenya
            </p>
          </div>
        </div>
      `;

      const newRecord: RentReminderRecord = {
        id: `rem_3day_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        lease_id: lease.id,
        tenant_id: lease.tenant_id,
        tenant_name: lease.tenant_name,
        tenant_email: emailRecipient,
        invoice_id: invoice.id,
        reminder_type: 'BEFORE_DUE_3_DAYS',
        days_before_due: 3,
        title,
        message,
        amount: amountDue,
        due_date: dueDate,
        property_title: lease.property_title,
        unit_id: lease.unit_id,
        deep_link: deepLink,
        push_sent: true,
        email_sent: true,
        email_recipient: emailRecipient,
        email_subject: emailSubject,
        email_html_body: emailHtmlBody,
        is_read: 0,
        sent_at: new Date().toISOString(),
      };

      this.rentReminders.unshift(newRecord);
      results.push(newRecord);
    });

    return {
      success: true,
      sentCount: results.length,
      reminders: results,
      dispatchedChannels: ['push', 'email'],
    };
  }

  getLandlordRentCollectionMetrics(landlordId: string) {
    const landlordLeases = this.leases.filter((l) => l.landlord_id === landlordId);
    const expectedRent = landlordLeases.reduce((sum, l) => sum + (l.rent_monthly || 0), 0);
    const collectedRent = expectedRent;
    const outstandingRent = 0;
    const overdueAccounts = 0;

    return {
      expectedRent,
      collectedRent,
      outstandingRent,
      overdueAccounts,
      collectionRate: '100%',
    };
  }

  normalizePropertyId(propertyId?: string): string {
    if (!propertyId) return 'prop_sunrise';
    const raw = propertyId.trim();
    if (
      raw === 'bld_sunrise_apt' ||
      raw === 'prop_sn_a1' ||
      raw === 'prop_sn_a2' ||
      raw === 'prop_sn_a3' ||
      raw === 'prop_sn_a4'
    ) {
      return 'prop_sunrise';
    }
    if (raw === 'bld_silver_oak' || raw === 'prop_2bed') {
      return 'prop_18k';
    }
    return raw;
  }

  private formatShiftWindow(startHour: number, endHour: number): string {
    const pad = (h: number) => `${String(h).padStart(2, '0')}:00`;
    return `${pad(startHour)} – ${pad(endHour)}`;
  }

  private getTodayLocalIso(d = new Date()): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  getCaretakerRoster(propertyId?: string): CaretakerRosterEntry[] {
    if (!propertyId || propertyId === 'all') return this.caretakerRoster;
    const norm = this.normalizePropertyId(propertyId);
    const matched = this.caretakerRoster.filter((c) => c.property_ids.includes(norm));
    return matched.length > 0 ? matched : this.caretakerRoster;
  }

  getCaretakerShifts(filters?: {
    propertyId?: string;
    caretakerId?: string;
    dateIso?: string;
    month?: string;
  }): CaretakerOnCallShift[] {
    let list = [...this.caretakerShifts];
    if (filters?.propertyId && filters.propertyId !== 'all') {
      const norm = this.normalizePropertyId(filters.propertyId);
      list = list.filter((s) => this.normalizePropertyId(s.property_id) === norm);
    }
    if (filters?.caretakerId && filters.caretakerId !== 'all') {
      list = list.filter((s) => s.caretaker_id === filters.caretakerId);
    }
    if (filters?.dateIso) {
      list = list.filter((s) => s.date_iso === filters.dateIso);
    }
    if (filters?.month) {
      list = list.filter((s) => s.date_iso.startsWith(filters.month!));
    }
    return list.sort((a, b) => {
      if (a.date_iso !== b.date_iso) return a.date_iso.localeCompare(b.date_iso);
      return a.start_hour - b.start_hour;
    });
  }

  getActiveOnCallShiftsNow(propertyId?: string, atDate = new Date()): CaretakerOnCallShift[] {
    const dateIso = this.getTodayLocalIso(atDate);
    const hour = atDate.getHours();
    const norm = propertyId && propertyId !== 'all' ? this.normalizePropertyId(propertyId) : null;
    return this.caretakerShifts.filter((s) => {
      if (!s.is_on_call) return false;
      if (s.date_iso !== dateIso) return false;
      if (norm && this.normalizePropertyId(s.property_id) !== norm) return false;
      return s.start_hour <= hour && hour < s.end_hour;
    });
  }

  getActiveOnCallCaretaker(propertyId?: string, atDate = new Date()): {
    shift: CaretakerOnCallShift;
    caretaker: AssignedCaretakerInfo;
  } | null {
    const activeShifts = this.getActiveOnCallShiftsNow(propertyId, atDate);
    if (activeShifts.length === 0) return null;
    const shift = activeShifts[0];
    return {
      shift,
      caretaker: {
        id: shift.caretaker_id,
        name: shift.caretaker_name,
        role: shift.caretaker_role,
        phone: shift.caretaker_phone,
        responseTime: 'Instant On-Call (< 5 mins)',
        on_call_active: true,
        active_shift_id: shift.id,
        active_shift_window: this.formatShiftWindow(shift.start_hour, shift.end_hour),
      },
    };
  }

  upsertCaretakerShift(payload: {
    id?: string;
    caretaker_id: string;
    property_id: string;
    property_title?: string;
    date_iso: string;
    start_hour: number;
    end_hour: number;
    shift_label?: string;
    is_on_call?: boolean;
    instant_emergency_sms?: boolean;
    instant_emergency_push?: boolean;
    notes?: string;
  }): CaretakerOnCallShift {
    const startHour = Math.max(0, Math.min(23, Math.floor(Number(payload.start_hour))));
    const endHour = Math.max(startHour + 1, Math.min(24, Math.floor(Number(payload.end_hour))));
    if (!payload.date_iso || !/^\d{4}-\d{2}-\d{2}$/.test(payload.date_iso)) {
      throw new Error('Valid shift date (YYYY-MM-DD) is required.');
    }

    const rosterEntry =
      this.caretakerRoster.find((c) => c.id === payload.caretaker_id) || this.caretakerRoster[0];
    const normProp = this.normalizePropertyId(payload.property_id);
    const defaultPropTitle =
      normProp === 'prop_18k' ? 'Silver Oak Residency' : 'Sunrise Apartments';
    const propTitle = payload.property_title?.trim() || defaultPropTitle;
    const nowIso = new Date().toISOString();

    if (payload.id) {
      const existingIdx = this.caretakerShifts.findIndex((s) => s.id === payload.id);
      if (existingIdx >= 0) {
        const updated: CaretakerOnCallShift = {
          ...this.caretakerShifts[existingIdx],
          caretaker_id: rosterEntry.id,
          caretaker_name: rosterEntry.name,
          caretaker_role: rosterEntry.role,
          caretaker_phone: rosterEntry.phone,
          property_id: normProp,
          property_title: propTitle,
          date_iso: payload.date_iso,
          start_hour: startHour,
          end_hour: endHour,
          shift_label: payload.shift_label ?? this.caretakerShifts[existingIdx].shift_label,
          is_on_call: payload.is_on_call !== undefined ? Boolean(payload.is_on_call) : this.caretakerShifts[existingIdx].is_on_call,
          instant_emergency_sms:
            payload.instant_emergency_sms !== undefined
              ? Boolean(payload.instant_emergency_sms)
              : this.caretakerShifts[existingIdx].instant_emergency_sms,
          instant_emergency_push:
            payload.instant_emergency_push !== undefined
              ? Boolean(payload.instant_emergency_push)
              : this.caretakerShifts[existingIdx].instant_emergency_push,
          notes: payload.notes !== undefined ? payload.notes : this.caretakerShifts[existingIdx].notes,
          updated_at: nowIso,
        };
        this.caretakerShifts[existingIdx] = updated;
        return updated;
      }
    }

    const created: CaretakerOnCallShift = {
      id: `cshift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      caretaker_id: rosterEntry.id,
      caretaker_name: rosterEntry.name,
      caretaker_role: rosterEntry.role,
      caretaker_phone: rosterEntry.phone,
      property_id: normProp,
      property_title: propTitle,
      date_iso: payload.date_iso,
      start_hour: startHour,
      end_hour: endHour,
      shift_label: payload.shift_label || `${this.formatShiftWindow(startHour, endHour)} On-Call`,
      is_on_call: payload.is_on_call !== false,
      instant_emergency_sms: payload.instant_emergency_sms !== false,
      instant_emergency_push: payload.instant_emergency_push !== false,
      notes: payload.notes,
      created_at: nowIso,
      updated_at: nowIso,
    };

    this.caretakerShifts.push(created);
    return created;
  }

  toggleCaretakerHourSlot(params: {
    caretaker_id: string;
    property_id: string;
    property_title?: string;
    date_iso: string;
    hour: number;
    instant_emergency_sms?: boolean;
    instant_emergency_push?: boolean;
  }): { action: 'ADDED' | 'REMOVED'; shifts: CaretakerOnCallShift[] } {
    const hour = Math.max(0, Math.min(23, Math.floor(Number(params.hour))));
    const normProp = this.normalizePropertyId(params.property_id);
    const matching = this.caretakerShifts.filter(
      (s) =>
        s.caretaker_id === params.caretaker_id &&
        this.normalizePropertyId(s.property_id) === normProp &&
        s.date_iso === params.date_iso &&
        s.is_on_call &&
        s.start_hour <= hour &&
        hour < s.end_hour
    );

    if (matching.length > 0) {
      // Remove the clicked hour (splitting spans if needed)
      const nowIso = new Date().toISOString();
      matching.forEach((span) => {
        this.caretakerShifts = this.caretakerShifts.filter((s) => s.id !== span.id);
        if (span.start_hour < hour) {
          this.caretakerShifts.push({
            ...span,
            id: `cshift_${Date.now()}_a_${Math.random().toString(36).slice(2, 5)}`,
            end_hour: hour,
            shift_label: `${this.formatShiftWindow(span.start_hour, hour)} On-Call`,
            updated_at: nowIso,
          });
        }
        if (hour + 1 < span.end_hour) {
          this.caretakerShifts.push({
            ...span,
            id: `cshift_${Date.now()}_b_${Math.random().toString(36).slice(2, 5)}`,
            start_hour: hour + 1,
            shift_label: `${this.formatShiftWindow(hour + 1, span.end_hour)} On-Call`,
            updated_at: nowIso,
          });
        }
      });
      return {
        action: 'REMOVED',
        shifts: this.getCaretakerShifts({ propertyId: normProp, dateIso: params.date_iso }),
      };
    }

    // Add hour and coalesce adjacent blocks for this caretaker+property+date
    const created = this.upsertCaretakerShift({
      caretaker_id: params.caretaker_id,
      property_id: normProp,
      property_title: params.property_title,
      date_iso: params.date_iso,
      start_hour: hour,
      end_hour: hour + 1,
      instant_emergency_sms: params.instant_emergency_sms,
      instant_emergency_push: params.instant_emergency_push,
    });

    const sameDay = this.caretakerShifts
      .filter(
        (s) =>
          s.caretaker_id === params.caretaker_id &&
          this.normalizePropertyId(s.property_id) === normProp &&
          s.date_iso === params.date_iso &&
          s.is_on_call
      )
      .sort((a, b) => a.start_hour - b.start_hour);

    if (sameDay.length > 1) {
      const merged: CaretakerOnCallShift[] = [];
      for (const cur of sameDay) {
        const last = merged[merged.length - 1];
        if (last && cur.start_hour <= last.end_hour) {
          last.end_hour = Math.max(last.end_hour, cur.end_hour);
          last.shift_label = `${this.formatShiftWindow(last.start_hour, last.end_hour)} On-Call`;
          last.updated_at = created.updated_at;
        } else {
          merged.push({ ...cur });
        }
      }
      this.caretakerShifts = [
        ...this.caretakerShifts.filter(
          (s) =>
            !(
              s.caretaker_id === params.caretaker_id &&
              this.normalizePropertyId(s.property_id) === normProp &&
              s.date_iso === params.date_iso &&
              s.is_on_call
            )
        ),
        ...merged,
      ];
    }

    return {
      action: 'ADDED',
      shifts: this.getCaretakerShifts({ propertyId: normProp, dateIso: params.date_iso }),
    };
  }

  toggleOnCallNow(params: {
    caretaker_id: string;
    property_id?: string;
    property_title?: string;
    active?: boolean;
  }): { isOnCallNow: boolean; activeShift: CaretakerOnCallShift | null } {
    const now = new Date();
    const dateIso = this.getTodayLocalIso(now);
    const currentHour = now.getHours();
    const normProp = this.normalizePropertyId(params.property_id || 'prop_sunrise');

    const activeNow = this.caretakerShifts.filter(
      (s) =>
        s.caretaker_id === params.caretaker_id &&
        s.date_iso === dateIso &&
        s.is_on_call &&
        s.start_hour <= currentHour &&
        currentHour < s.end_hour
    );

    const shouldActivate =
      params.active !== undefined ? Boolean(params.active) : activeNow.length === 0;

    if (!shouldActivate) {
      this.caretakerShifts.forEach((s) => {
        if (
          s.caretaker_id === params.caretaker_id &&
          s.date_iso === dateIso &&
          s.is_on_call &&
          s.start_hour <= currentHour &&
          currentHour < s.end_hour
        ) {
          s.is_on_call = false;
          s.updated_at = now.toISOString();
        }
      });
      return { isOnCallNow: false, activeShift: null };
    }

    if (activeNow.length > 0) {
      return { isOnCallNow: true, activeShift: activeNow[0] };
    }

    // Reactivate paused shift for current hour if present, or create a 4-hour emergency standby window
    const pausedShift = this.caretakerShifts.find(
      (s) =>
        s.caretaker_id === params.caretaker_id &&
        s.date_iso === dateIso &&
        !s.is_on_call &&
        s.start_hour <= currentHour &&
        currentHour < s.end_hour
    );

    if (pausedShift) {
      pausedShift.is_on_call = true;
      pausedShift.updated_at = now.toISOString();
      return { isOnCallNow: true, activeShift: pausedShift };
    }

    const endHour = Math.min(24, currentHour + 4);
    const created = this.upsertCaretakerShift({
      caretaker_id: params.caretaker_id,
      property_id: normProp,
      property_title: params.property_title,
      date_iso: dateIso,
      start_hour: currentHour,
      end_hour: endHour,
      shift_label: 'Instant Emergency On-Call',
      is_on_call: true,
      instant_emergency_sms: true,
      instant_emergency_push: true,
    });
    return { isOnCallNow: true, activeShift: created };
  }

  deleteCaretakerShift(id: string): boolean {
    const before = this.caretakerShifts.length;
    this.caretakerShifts = this.caretakerShifts.filter((s) => s.id !== id);
    return this.caretakerShifts.length < before;
  }

  resolveAssignedCaretaker(propertyId?: string): AssignedCaretakerInfo {
    const normProp = this.normalizePropertyId(propertyId);
    const activeOnCall = this.getActiveOnCallCaretaker(normProp);
    if (activeOnCall) {
      return activeOnCall.caretaker;
    }

    const mapByProperty: Record<string, AssignedCaretakerInfo> = {
      prop_sunrise: {
        id: 'host_james',
        name: 'James K.',
        role: 'Resident Caretaker',
        phone: '+254 722 000 111',
        responseTime: '15 mins',
        on_call_active: false,
      },
      prop_18k: {
        id: 'host_elena',
        name: 'Elena Kiprop',
        role: 'Senior Caretaker',
        phone: '+254 711 450 220',
        responseTime: '15 mins',
        on_call_active: false,
      },
    };
    return (
      mapByProperty[normProp] || {
        id: 'host_james',
        name: 'James K.',
        role: 'Resident Caretaker',
        phone: '+254 722 000 111',
        responseTime: '15 mins',
        on_call_active: false,
      }
    );
  }

  getMaintenanceRequests(tenantId?: string, caretakerId?: string) {
    let list = this.maintenanceRequests;
    if (tenantId) {
      list = list.filter((m) => m.tenant_id === tenantId);
    }
    if (caretakerId) {
      list = list.filter(
        (m) =>
          m.assigned_caretaker?.id === caretakerId ||
          m.assigned_to_id === caretakerId ||
          m.property_id === 'prop_sunrise'
      );
    }
    return list;
  }

  getMaintenanceRequestById(id: string): MaintenanceRecord | undefined {
    return this.maintenanceRequests.find((m) => m.id === id);
  }

  createMaintenanceRequest(req: any): MaintenanceRecord {
    let photosArray: string[] = [];
    if (Array.isArray(req.photos)) {
      photosArray = req.photos;
    } else if (typeof req.photos === 'string') {
      try {
        const parsed = JSON.parse(req.photos);
        photosArray = Array.isArray(parsed) ? parsed : [req.photos];
      } catch {
        photosArray = req.photos ? [req.photos] : [];
      }
    }

    const nowIso = new Date().toISOString();
    const photoEvidence: MaintenancePhotoEvidence[] = Array.isArray(req.photo_evidence)
      ? req.photo_evidence
      : photosArray.map((url, idx) => ({
          id: `mphoto_${Date.now()}_${idx}`,
          url,
          caption: req.broken_item || req.title,
          source: 'CAMERA',
          captured_at: nowIso,
        }));

    if (photosArray.length === 0 && photoEvidence.length > 0) {
      photosArray = photoEvidence.map((p) => p.url);
    }

    const propertyId = this.normalizePropertyId(req.property_id || 'prop_sunrise');
    const caretaker = this.resolveAssignedCaretaker(propertyId);
    const caretakerNotifId = `mnotif_ct_${Date.now()}`;
    const brokenItemLabel = (req.broken_item || req.title || 'Unit Fixture').trim();
    const roomArea = (req.room_or_area || 'General Unit Area').trim();
    const isEmergency = String(req.priority || '') === 'Emergency' || String(req.priority || '') === 'High';
    const emergencyRouted = Boolean(caretaker.on_call_active && isEmergency);

    const newReq: MaintenanceRecord = {
      id: `maint_${Date.now()}`,
      property_id: propertyId,
      property_title: req.property_title || 'Sunrise Apartments',
      unit_id: req.unit_id || 'Unit A4',
      tenant_id: req.tenant_id || 'user_mohammed',
      tenant_name: req.tenant_name || 'Mohammed Kamau',
      tenant_phone: req.tenant_phone || '+254 712 345 678',
      category: req.category || 'Other',
      priority: req.priority || 'Medium',
      room_or_area: roomArea,
      broken_item: brokenItemLabel,
      title: req.title,
      description: req.description,
      status: 'OPEN',
      photos: photosArray,
      photo_evidence: photoEvidence,
      assigned_caretaker: caretaker,
      caretaker_notified: true,
      caretaker_notified_at: nowIso,
      caretaker_notification_id: caretakerNotifId,
      emergency_routed_via_shift_id: caretaker.on_call_active ? caretaker.active_shift_id : undefined,
      on_call_shift_window: caretaker.active_shift_window,
      assigned_role: 'Caretaker',
      assigned_to_id: caretaker.id,
      assigned_to_name: `${caretaker.name} (${caretaker.role})`,
      assigned_to_phone: caretaker.phone,
      created_at: nowIso,
      updated_at: nowIso,
    };

    this.maintenanceRequests.unshift(newReq);

    // Record History Events
    this.maintenanceHistory.unshift({
      id: `mhist_ct_${Date.now()}`,
      ticket_id: newReq.id,
      action: 'CARETAKER_NOTIFIED',
      actor_name: 'Roomee Dispatch',
      actor_role: 'SYSTEM',
      details: caretaker.on_call_active
        ? `On-call caretaker ${caretaker.name} (${caretaker.phone}, shift ${caretaker.active_shift_window}) alerted instantly (${String(newReq.priority)} priority) with ${photosArray.length} photo evidence attachment(s).`
        : `Assigned caretaker ${caretaker.name} (${caretaker.phone}) notified immediately with ${photosArray.length} photo evidence attachment(s).`,
      timestamp: nowIso,
    });

    this.maintenanceHistory.unshift({
      id: `mhist_${Date.now()}`,
      ticket_id: newReq.id,
      action: 'CREATED',
      actor_name: newReq.tenant_name,
      actor_role: 'TENANT',
      details: `Reported broken item "${brokenItemLabel}" in ${roomArea} (${newReq.category}, Priority: ${newReq.priority})`,
      timestamp: nowIso,
    });

    // Notify Assigned / On-Call Caretaker immediately
    this.maintenanceNotifications.unshift({
      id: caretakerNotifId,
      ticket_id: newReq.id,
      recipient_role: 'CARETAKER',
      recipient_id: caretaker.id,
      title: emergencyRouted
        ? `URGENT On-Call Alert · ${newReq.unit_id} · ${brokenItemLabel}`
        : `${newReq.unit_id} Maintenance Alert · ${brokenItemLabel}`,
      message: `${newReq.tenant_name} submitted ${photosArray.length} camera photo(s) for "${brokenItemLabel}" in ${roomArea}: ${newReq.description}${
        caretaker.active_shift_window ? ` (On-Call Shift ${caretaker.active_shift_window})` : ''
      }`,
      type: 'CARETAKER_ALERT',
      is_read: false,
      metadata: {
        property_title: newReq.property_title,
        unit_id: newReq.unit_id,
        room_or_area: roomArea,
        broken_item: brokenItemLabel,
        priority: String(newReq.priority),
        photo_count: photosArray.length,
        thumbnail_url: photosArray[0],
        tenant_name: newReq.tenant_name,
        tenant_phone: newReq.tenant_phone,
        emergency_routed: emergencyRouted,
        shift_window: caretaker.active_shift_window,
      },
      created_at: nowIso,
    });

    // Send Landlord Notification
    this.maintenanceNotifications.unshift({
      id: `mnotif_${Date.now()}`,
      ticket_id: newReq.id,
      recipient_role: 'LANDLORD',
      recipient_id: 'landlord_peter',
      title: emergencyRouted ? 'Emergency Maintenance Dispatched to On-Call Caretaker' : 'New Maintenance Request',
      message: `${newReq.tenant_name} reported "${newReq.title}" for ${newReq.unit_id}. ${
        caretaker.on_call_active ? `On-call caretaker ${caretaker.name} (${caretaker.active_shift_window})` : `Caretaker ${caretaker.name}`
      } notified.`,
      type: 'STATUS_CHANGE',
      is_read: false,
      metadata: {
        property_title: newReq.property_title,
        unit_id: newReq.unit_id,
        room_or_area: roomArea,
        broken_item: brokenItemLabel,
        priority: String(newReq.priority),
        photo_count: photosArray.length,
        thumbnail_url: photosArray[0],
        tenant_name: newReq.tenant_name,
        tenant_phone: newReq.tenant_phone,
        emergency_routed: emergencyRouted,
        shift_window: caretaker.active_shift_window,
      },
      created_at: nowIso,
    });

    return newReq;
  }

  assignMaintenanceTicket(id: string, assignment: {
    assigned_role: string;
    assigned_to_name: string;
    assigned_to_phone?: string;
    scheduled_date?: string;
    notes?: string;
    actor_name?: string;
  }): MaintenanceRecord | undefined {
    const ticket = this.getMaintenanceRequestById(id);
    if (!ticket) return undefined;

    ticket.status = 'ASSIGNED';
    ticket.assigned_role = assignment.assigned_role;
    ticket.assigned_to_name = assignment.assigned_to_name;
    ticket.assigned_to_phone = assignment.assigned_to_phone || '+254 700 000 000';
    if (assignment.scheduled_date) ticket.scheduled_date = assignment.scheduled_date;
    if (assignment.notes) ticket.resolution_notes = assignment.notes;
    ticket.updated_at = new Date().toISOString();

    // Log History Event
    this.maintenanceHistory.unshift({
      id: `mhist_${Date.now()}`,
      ticket_id: ticket.id,
      action: 'ASSIGNED',
      actor_name: assignment.actor_name || 'Landlord',
      actor_role: 'LANDLORD',
      details: `Assigned to ${assignment.assigned_role}: ${assignment.assigned_to_name} (${ticket.assigned_to_phone})${assignment.scheduled_date ? ` · Visit scheduled: ${assignment.scheduled_date}` : ''}`,
      timestamp: ticket.updated_at,
    });

    // Notify Tenant
    this.maintenanceNotifications.unshift({
      id: `mnotif_${Date.now()}`,
      ticket_id: ticket.id,
      recipient_role: 'TENANT',
      recipient_id: ticket.tenant_id,
      title: 'Technician Assigned',
      message: `Your ticket "${ticket.title}" has been assigned to ${assignment.assigned_to_name} (${assignment.assigned_role}).`,
      type: 'ASSIGNED',
      is_read: false,
      created_at: ticket.updated_at,
    });

    return ticket;
  }

  updateMaintenanceStatus(
    id: string,
    status: any,
    resolutionNotes?: string,
    assignedToName?: string,
    assignedToPhone?: string,
    actor?: { name: string; role: string }
  ): MaintenanceRecord | undefined {
    const req = this.maintenanceRequests.find((m) => m.id === id);
    if (!req) return undefined;

    const previousStatus = req.status;
    req.status = status;
    if (resolutionNotes) req.resolution_notes = resolutionNotes;
    if (assignedToName) req.assigned_to_name = assignedToName;
    if (assignedToPhone) req.assigned_to_phone = assignedToPhone;
    req.updated_at = new Date().toISOString();

    const actorName = actor?.name || 'Property Manager';
    const actorRole = actor?.role || 'LANDLORD';

    // Log History Event
    this.maintenanceHistory.unshift({
      id: `mhist_${Date.now()}`,
      ticket_id: req.id,
      action: status === 'RESOLVED' ? 'RESOLVED' : status === 'CLOSED' ? 'CLOSED' : 'STATUS_UPDATED',
      actor_name: actorName,
      actor_role: actorRole,
      details: `Status updated from ${previousStatus} to ${status}.${resolutionNotes ? ` Notes: ${resolutionNotes}` : ''}`,
      timestamp: req.updated_at,
    });

    // Notify Tenant
    this.maintenanceNotifications.unshift({
      id: `mnotif_${Date.now()}`,
      ticket_id: req.id,
      recipient_role: 'TENANT',
      recipient_id: req.tenant_id,
      title: status === 'RESOLVED' ? 'Repair Resolved — Awaiting Your Sign-Off' : `Maintenance Status: ${status}`,
      message: `Ticket "${req.title}" is now marked as ${status}.${resolutionNotes ? ` "${resolutionNotes}"` : ''}`,
      type: status === 'RESOLVED' ? 'RESOLVED' : 'STATUS_CHANGE',
      is_read: false,
      created_at: req.updated_at,
    });

    return req;
  }

  confirmMaintenanceCompletion(
    id: string,
    rating?: number,
    feedback?: string,
    tenantName?: string
  ): MaintenanceRecord | undefined {
    const ticket = this.getMaintenanceRequestById(id);
    if (!ticket) return undefined;

    ticket.completion_confirmed_by_tenant = true;
    ticket.completion_confirmed_at = new Date().toISOString();
    ticket.status = 'CLOSED';
    if (rating) ticket.tenant_rating = rating;
    if (feedback) ticket.tenant_feedback = feedback;
    ticket.updated_at = ticket.completion_confirmed_at;

    // Log History Event
    this.maintenanceHistory.unshift({
      id: `mhist_${Date.now()}`,
      ticket_id: ticket.id,
      action: 'COMPLETION_CONFIRMED',
      actor_name: tenantName || ticket.tenant_name,
      actor_role: 'TENANT',
      details: `Tenant confirmed satisfactory completion.${rating ? ` Rating: ${rating}/5 stars.` : ''}${feedback ? ` Feedback: "${feedback}"` : ''}`,
      timestamp: ticket.updated_at,
    });

    // Notify Landlord
    this.maintenanceNotifications.unshift({
      id: `mnotif_${Date.now()}`,
      ticket_id: ticket.id,
      recipient_role: 'LANDLORD',
      recipient_id: 'landlord_peter',
      title: 'Repair Sign-off Confirmed',
      message: `${tenantName || ticket.tenant_name} signed off on "${ticket.title}". Rating: ${rating || 5}/5.`,
      type: 'COMPLETION_CONFIRMED',
      is_read: false,
      created_at: ticket.updated_at,
    });

    return ticket;
  }

  updateMaintenanceCost(
    id: string,
    cost: {
      labor_cost: number;
      parts_cost: number;
      vendor_name?: string;
      invoice_number?: string;
      is_paid?: boolean;
      payment_method?: string;
    },
    actorName?: string
  ): MaintenanceRecord | undefined {
    const ticket = this.getMaintenanceRequestById(id);
    if (!ticket) return undefined;

    const total = Number(cost.labor_cost || 0) + Number(cost.parts_cost || 0);
    ticket.cost_tracking = {
      labor_cost: Number(cost.labor_cost || 0),
      parts_cost: Number(cost.parts_cost || 0),
      total_cost: total,
      vendor_name: cost.vendor_name || 'Authorized Contractor',
      invoice_number: cost.invoice_number || `INV-${Date.now().toString().slice(-6)}`,
      is_paid: cost.is_paid ?? false,
      payment_method: cost.payment_method || 'M-PESA',
      recorded_at: new Date().toISOString(),
    };
    ticket.updated_at = new Date().toISOString();

    // Log History Event
    this.maintenanceHistory.unshift({
      id: `mhist_${Date.now()}`,
      ticket_id: ticket.id,
      action: 'COST_RECORDED',
      actor_name: actorName || 'Landlord',
      actor_role: 'LANDLORD',
      details: `Expenses tracked: Labor KSh ${ticket.cost_tracking.labor_cost.toLocaleString()} + Parts KSh ${ticket.cost_tracking.parts_cost.toLocaleString()} = Total KSh ${total.toLocaleString()} (Invoice: ${ticket.cost_tracking.invoice_number})`,
      timestamp: ticket.updated_at,
    });

    return ticket;
  }

  getMaintenanceMessages(ticketId: string): MaintenanceMessageRecord[] {
    return this.maintenanceMessages.filter((m) => m.ticket_id === ticketId);
  }

  addMaintenanceMessage(ticketId: string, msg: {
    sender_role: string;
    sender_name: string;
    content: string;
    attachments?: string[];
  }): MaintenanceMessageRecord {
    const newMsg: MaintenanceMessageRecord = {
      id: `mmsg_${Date.now()}`,
      ticket_id: ticketId,
      sender_role: msg.sender_role,
      sender_name: msg.sender_name,
      content: msg.content,
      attachments: msg.attachments || [],
      created_at: new Date().toISOString(),
    };

    this.maintenanceMessages.push(newMsg);

    const ticket = this.getMaintenanceRequestById(ticketId);
    if (ticket) {
      ticket.updated_at = newMsg.created_at;
      const isFromTenant = msg.sender_role === 'TENANT';

      // Send in-app notification to the counterpart
      this.maintenanceNotifications.unshift({
        id: `mnotif_${Date.now()}`,
        ticket_id: ticket.id,
        recipient_role: isFromTenant ? 'LANDLORD' : 'TENANT',
        recipient_id: isFromTenant ? 'landlord_peter' : ticket.tenant_id,
        title: `Message from ${msg.sender_name}`,
        message: msg.content.length > 70 ? `${msg.content.slice(0, 67)}...` : msg.content,
        type: 'NEW_MESSAGE',
        is_read: false,
        created_at: newMsg.created_at,
      });

      // Record in History
      this.maintenanceHistory.unshift({
        id: `mhist_${Date.now()}`,
        ticket_id: ticket.id,
        action: 'MESSAGE_SENT',
        actor_name: msg.sender_name,
        actor_role: msg.sender_role,
        details: `Sent message: "${msg.content.slice(0, 50)}${msg.content.length > 50 ? '...' : ''}"`,
        timestamp: newMsg.created_at,
      });
    }

    return newMsg;
  }

  getMaintenanceHistory(ticketId: string): MaintenanceHistoryEvent[] {
    return this.maintenanceHistory.filter((h) => h.ticket_id === ticketId);
  }

  getMaintenanceNotifications(role?: string, id?: string): MaintenanceNotificationRecord[] {
    let list = this.maintenanceNotifications;
    if (role) list = list.filter((n) => n.recipient_role === role);
    if (id) list = list.filter((n) => n.recipient_id === id);
    return list;
  }

  markMaintenanceNotificationAsRead(id: string) {
    const notif = this.maintenanceNotifications.find((n) => n.id === id);
    if (notif) notif.is_read = true;
    return notif;
  }

  getTenantMessages(tenantId: string) {
    return this.tenantMessages.filter((m) => m.tenant_id === tenantId);
  }

  addTenantMessage(msg: any) {
    const newMsg: TenantMessageRecord = {
      id: `msg_${Date.now()}`,
      created_at: new Date().toISOString(),
      content: msg.text || msg.content || '',
      ...msg,
    };
    this.tenantMessages.push(newMsg);
    return newMsg;
  }

  getAllBillingConfigs(landlordId?: string) {
    return this.billingConfigs;
  }

  getBillingConfigByLease(leaseId: string) {
    return this.billingConfigs.find((b) => b.lease_id === leaseId);
  }

  upsertBillingConfig(config: any) {
    const existingIdx = this.billingConfigs.findIndex((b) => b.lease_id === config.lease_id);
    if (existingIdx >= 0) {
      this.billingConfigs[existingIdx] = { ...this.billingConfigs[existingIdx], ...config };
      return this.billingConfigs[existingIdx];
    }
    const newConf = { id: `cfg_${Date.now()}`, ...config };
    this.billingConfigs.push(newConf);
    return newConf;
  }

  // ========================================================
  // MOVE-IN CONDITION REPORTS (Tenant <-> Landlord Sync)
  // ========================================================
  getConditionReportsForTenant(tenantId: string): MoveInConditionReportRecord[] {
    const normalized = tenantId === 'user_mohammed_tenant' ? 'user_mohammed' : tenantId;
    return this.conditionReports
      .filter((r) => r.tenant_id === normalized || r.tenant_id === tenantId)
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  }

  getConditionReportsForLandlord(landlordId?: string): MoveInConditionReportRecord[] {
    const list = landlordId
      ? this.conditionReports.filter((r) => r.landlord_id === landlordId)
      : this.conditionReports;
    return [...list].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  }

  getConditionReportById(id: string): MoveInConditionReportRecord | undefined {
    return this.conditionReports.find((r) => r.id === id);
  }

  upsertConditionReportIntake(payload: {
    id?: string;
    lease_id?: string;
    property_id?: string;
    property_title?: string;
    unit_id?: string;
    tenant_id: string;
    tenant_name?: string;
    tenant_phone?: string;
    landlord_id?: string;
    landlord_name?: string;
    inspection_date?: string;
    meter_readings?: {
      electricity?: string;
      water?: string;
      keys_handed_over?: number;
    };
    general_notes?: string;
    rooms?: any[];
  }): MoveInConditionReportRecord {
    const nowIso = new Date().toISOString();
    const normalizedTenantId =
      payload.tenant_id === 'user_mohammed_tenant' ? 'user_mohammed' : payload.tenant_id;

    const matchingLease =
      this.leases.find((l) => l.id === payload.lease_id) ||
      this.leases.find((l) => l.tenant_id === normalizedTenantId && l.status === 'ACTIVE') ||
      this.leases.find((l) => l.tenant_id === normalizedTenantId);

    const existing =
      (payload.id && this.conditionReports.find((r) => r.id === payload.id)) ||
      this.conditionReports.find(
        (r) =>
          r.tenant_id === normalizedTenantId &&
          (payload.lease_id ? r.lease_id === payload.lease_id : true)
      );

    const existingDefectsMap = new Map<string, MoveInDefectRecord>();
    if (existing) {
      for (const room of existing.rooms) {
        for (const defect of room.defects) {
          existingDefectsMap.set(defect.id, defect);
        }
      }
    }

    const baseRooms = Array.isArray(payload.rooms) && payload.rooms.length > 0
      ? payload.rooms
      : existing?.rooms || createDefaultMoveInRooms();

    const sanitizedRooms: MoveInRoomInspection[] = baseRooms.slice(0, 12).map((room, rIdx) => {
      const roomId = String(room?.id || `room_${rIdx + 1}`);
      const roomName = String(room?.room_name || `Room ${rIdx + 1}`).slice(0, 80);
      const validStatuses: MoveInRoomConditionStatus[] = ['PENDING', 'GOOD', 'FAIR', 'DEFECT_FOUND'];
      const requestedStatus = String(room?.condition_status || 'PENDING') as MoveInRoomConditionStatus;

      const photosRaw = Array.isArray(room?.photos) ? room.photos : [];
      const sanitizedPhotos: MoveInRoomPhoto[] = [];
      for (let pIdx = 0; pIdx < photosRaw.length && sanitizedPhotos.length < 8; pIdx++) {
        const photo = photosRaw[pIdx];
        const url = typeof photo === 'string' ? photo : photo?.url;
        if (isSafeConditionImageUrl(url)) {
          sanitizedPhotos.push({
            id: String(photo?.id || `cphoto_${Date.now()}_${rIdx}_${pIdx}`),
            url: url.trim(),
            caption: typeof photo?.caption === 'string' ? photo.caption.slice(0, 160) : undefined,
            captured_at: String(photo?.captured_at || nowIso),
          });
        }
      }

      const defectsRaw = Array.isArray(room?.defects) ? room.defects : [];
      const sanitizedDefects: MoveInDefectRecord[] = defectsRaw.slice(0, 20).map((d: any, dIdx: number) => {
        const defectId = String(d?.id || `def_${Date.now()}_${rIdx}_${dIdx}`);
        const prev = existingDefectsMap.get(defectId);
        const severity: MoveInDefectSeverity =
          d?.severity === 'Urgent' || d?.severity === 'Moderate' || d?.severity === 'Minor'
            ? d.severity
            : 'Minor';
        return {
          id: defectId,
          room_id: roomId,
          room_name: roomName,
          title: String(d?.title || 'Logged Defect').slice(0, 120),
          category: String(d?.category || 'Other').slice(0, 60),
          severity,
          description: String(d?.description || '').slice(0, 800),
          photos: sanitizeSafeConditionImageUrls(d?.photos, 4),
          status: prev?.status || (['OPEN', 'ACKNOWLEDGED', 'REPAIR_DISPATCHED', 'RESOLVED'].includes(d?.status) ? d.status : 'OPEN'),
          landlord_note: prev?.landlord_note,
          linked_ticket_id: prev?.linked_ticket_id || (typeof d?.linked_ticket_id === 'string' ? d.linked_ticket_id : undefined),
          reported_at: String(d?.reported_at || prev?.reported_at || nowIso),
          updated_at: nowIso,
        };
      });

      const computedStatus: MoveInRoomConditionStatus =
        sanitizedDefects.length > 0 && requestedStatus === 'PENDING'
          ? 'DEFECT_FOUND'
          : validStatuses.includes(requestedStatus)
          ? requestedStatus
          : 'PENDING';

      const checklistRaw = Array.isArray(room?.checklist_items) ? room.checklist_items : [];
      const sanitizedChecklist: MoveInRoomChecklistItem[] = checklistRaw.slice(0, 10).map((item: any, cIdx: number) => ({
        id: String(item?.id || `chk_${roomId}_${cIdx}`),
        label: String(item?.label || 'Inspection check').slice(0, 120),
        ok: Boolean(item?.ok ?? true),
      }));

      return {
        id: roomId,
        room_name: roomName,
        icon_key: String(room?.icon_key || 'home').slice(0, 24),
        condition_status: computedStatus,
        checklist_items: sanitizedChecklist,
        notes: String(room?.notes || '').slice(0, 1000),
        photos: sanitizedPhotos,
        defects: sanitizedDefects,
        last_updated_at: nowIso,
      };
    });

    if (existing) {
      existing.inspection_date = payload.inspection_date || existing.inspection_date;
      if (payload.meter_readings) {
        existing.meter_readings = {
          electricity: String(payload.meter_readings.electricity ?? existing.meter_readings?.electricity ?? '').slice(0, 60),
          water: String(payload.meter_readings.water ?? existing.meter_readings?.water ?? '').slice(0, 60),
          keys_handed_over: Number(payload.meter_readings.keys_handed_over ?? existing.meter_readings?.keys_handed_over ?? 0),
        };
      }
      if (typeof payload.general_notes === 'string') {
        existing.general_notes = payload.general_notes.slice(0, 1500);
      }
      existing.rooms = sanitizedRooms;
      existing.updated_at = nowIso;
      return existing;
    }

    const created: MoveInConditionReportRecord = {
      id: payload.id || `cond_${Date.now()}`,
      lease_id: payload.lease_id || matchingLease?.id || 'lease_sunrise_a4',
      property_id: payload.property_id || matchingLease?.property_id || 'prop_sunrise',
      property_title: payload.property_title || matchingLease?.property_title || 'Sunrise Apartments',
      unit_id: payload.unit_id || matchingLease?.unit_id || 'Unit A4',
      tenant_id: normalizedTenantId,
      tenant_name: payload.tenant_name || matchingLease?.tenant_name || 'Mohammed Kamau',
      tenant_phone: payload.tenant_phone || matchingLease?.tenant_phone || '+254 712 345 678',
      landlord_id: payload.landlord_id || matchingLease?.landlord_id || 'landlord_peter',
      landlord_name: payload.landlord_name || matchingLease?.landlord_name || 'Peter Mwangi (Sunrise Properties Ltd)',
      inspection_date: payload.inspection_date || nowIso.slice(0, 10),
      meter_readings: {
        electricity: String(payload.meter_readings?.electricity || '').slice(0, 60),
        water: String(payload.meter_readings?.water || '').slice(0, 60),
        keys_handed_over: Number(payload.meter_readings?.keys_handed_over || 3),
      },
      general_notes: String(payload.general_notes || '').slice(0, 1500),
      status: 'IN_PROGRESS',
      tenant_signed_at: null,
      landlord_acknowledged_at: null,
      landlord_review_notes: null,
      rooms: sanitizedRooms,
      created_at: nowIso,
      updated_at: nowIso,
    };

    this.conditionReports.unshift(created);
    return created;
  }

  submitConditionReport(
    id: string,
    data?: {
      general_notes?: string;
      meter_readings?: {
        electricity?: string;
        water?: string;
        keys_handed_over?: number;
      };
    }
  ): MoveInConditionReportRecord | undefined {
    const report = this.conditionReports.find((r) => r.id === id);
    if (!report) return undefined;

    const nowIso = new Date().toISOString();
    if (typeof data?.general_notes === 'string') {
      report.general_notes = data.general_notes.slice(0, 1500);
    }
    if (data?.meter_readings) {
      report.meter_readings = {
        electricity: String(data.meter_readings.electricity ?? report.meter_readings?.electricity ?? '').slice(0, 60),
        water: String(data.meter_readings.water ?? report.meter_readings?.water ?? '').slice(0, 60),
        keys_handed_over: Number(data.meter_readings.keys_handed_over ?? report.meter_readings?.keys_handed_over ?? 0),
      };
    }

    report.status = 'SUBMITTED';
    report.tenant_signed_at = report.tenant_signed_at || nowIso;
    report.updated_at = nowIso;

    const defectCount = report.rooms.reduce((sum, room) => sum + room.defects.length, 0);
    const photoCount = report.rooms.reduce((sum, room) => sum + room.photos.length, 0);

    this.maintenanceNotifications.unshift({
      id: `mnotif_${Date.now()}`,
      ticket_id: report.id,
      recipient_role: 'LANDLORD',
      recipient_id: report.landlord_id || 'landlord_peter',
      title: `Move-In Condition Report Submitted (${report.unit_id})`,
      message: `${report.tenant_name} submitted intake report with ${photoCount} photo(s) and ${defectCount} logged defect(s) for ${report.property_title}.`,
      type: 'STATUS_CHANGE',
      is_read: false,
      created_at: nowIso,
    });

    return report;
  }

  reviewConditionReportByLandlord(
    id: string,
    payload: {
      acknowledge?: boolean;
      landlord_review_notes?: string;
      defect_updates?: Array<{
        defect_id: string;
        status: MoveInDefectStatus;
        landlord_note?: string;
      }>;
    }
  ): MoveInConditionReportRecord | undefined {
    const report = this.conditionReports.find((r) => r.id === id);
    if (!report) return undefined;

    const nowIso = new Date().toISOString();
    if (typeof payload.landlord_review_notes === 'string') {
      report.landlord_review_notes = payload.landlord_review_notes.slice(0, 1500);
    }

    if (Array.isArray(payload.defect_updates)) {
      const updatesById = new Map(payload.defect_updates.map((u) => [u.defect_id, u]));
      const validStatuses: MoveInDefectStatus[] = ['OPEN', 'ACKNOWLEDGED', 'REPAIR_DISPATCHED', 'RESOLVED'];
      for (const room of report.rooms) {
        for (const defect of room.defects) {
          const upd = updatesById.get(defect.id);
          if (upd) {
            if (validStatuses.includes(upd.status)) {
              defect.status = upd.status;
            }
            if (typeof upd.landlord_note === 'string') {
              defect.landlord_note = upd.landlord_note.slice(0, 500);
            }
            defect.updated_at = nowIso;
          }
        }
      }
    }

    if (payload.acknowledge) {
      report.status = 'ACKNOWLEDGED';
      report.landlord_acknowledged_at = nowIso;
    }
    report.updated_at = nowIso;

    this.maintenanceNotifications.unshift({
      id: `mnotif_${Date.now()}`,
      ticket_id: report.id,
      recipient_role: 'TENANT',
      recipient_id: report.tenant_id,
      title: payload.acknowledge
        ? `Landlord Acknowledged Move-In Report (${report.unit_id})`
        : `Landlord Reviewed Move-In Defect (${report.unit_id})`,
      message:
        report.landlord_review_notes ||
        `Your move-in condition inspection for ${report.property_title} (${report.unit_id}) was reviewed by the landlord.`,
      type: 'STATUS_CHANGE',
      is_read: false,
      created_at: nowIso,
    });

    return report;
  }

  escalateDefectToMaintenance(
    reportId: string,
    defectId: string,
    actorName?: string
  ): { report: MoveInConditionReportRecord; ticket: MaintenanceRecord } | undefined {
    const report = this.conditionReports.find((r) => r.id === reportId);
    if (!report) return undefined;

    let targetRoom: MoveInRoomInspection | undefined;
    let targetDefect: MoveInDefectRecord | undefined;

    for (const room of report.rooms) {
      const found = room.defects.find((d) => d.id === defectId);
      if (found) {
        targetRoom = room;
        targetDefect = found;
        break;
      }
    }

    if (!targetRoom || !targetDefect) return undefined;

    if (targetDefect.linked_ticket_id) {
      const existingTicket = this.getMaintenanceRequestById(targetDefect.linked_ticket_id);
      if (existingTicket) {
        return { report, ticket: existingTicket };
      }
    }

    const priorityMap: Record<MoveInDefectSeverity, string> = {
      Urgent: 'High',
      Moderate: 'Medium',
      Minor: 'Low',
    };

    const ticket = this.createMaintenanceRequest({
      property_id: report.property_id,
      property_title: report.property_title,
      unit_id: report.unit_id,
      tenant_id: report.tenant_id,
      tenant_name: report.tenant_name,
      tenant_phone: report.tenant_phone,
      category: targetDefect.category || 'Other',
      priority: priorityMap[targetDefect.severity] || 'Medium',
      title: `[Move-In Intake · ${targetRoom.room_name}] ${targetDefect.title}`,
      description:
        targetDefect.description ||
        `Escalated from move-in condition inspection in ${targetRoom.room_name}.`,
      photos:
        targetDefect.photos.length > 0
          ? targetDefect.photos
          : targetRoom.photos.map((p) => p.url).slice(0, 3),
    });

    const nowIso = new Date().toISOString();
    targetDefect.linked_ticket_id = ticket.id;
    targetDefect.status = 'REPAIR_DISPATCHED';
    targetDefect.landlord_note =
      targetDefect.landlord_note ||
      `Converted to Maintenance Ticket ${ticket.id} by ${actorName || report.landlord_name}.`;
    targetDefect.updated_at = nowIso;
    report.updated_at = nowIso;

    return { report, ticket };
  }

  // ========================================================
  // ROOMMATE RENT SPLITS & CONSOLIDATED COLLECTION
  // ========================================================
  private buildDefaultRoommateSplitGroup(tenantId: string): RoommateRentSplitGroup {
    const normalizedTenantId = tenantId === 'user_mohammed_tenant' ? 'user_mohammed' : tenantId;
    const lease =
      this.leases.find((l) => l.tenant_id === normalizedTenantId && l.status === 'ACTIVE') ||
      this.leases.find((l) => l.tenant_id === normalizedTenantId) ||
      this.leases[0];

    const tenantInvoices = this.getInvoicesByTenant(normalizedTenantId);
    const openInvoice =
      tenantInvoices.find((i) => i.status === 'PENDING' || i.status === 'PARTIALLY_PAID' || i.status === 'OVERDUE') ||
      tenantInvoices[0];

    const totalRent = Number(openInvoice?.total_amount || openInvoice?.amount || lease?.rent_monthly || 18000);
    const amounts = allocateRentAmountsByPercentage(totalRent, [60, 40]);
    const nowIso = new Date().toISOString();

    return {
      id: `split_${lease?.id || normalizedTenantId}`,
      tenant_id: normalizedTenantId,
      lease_id: lease?.id || 'lease_sunrise_a4',
      invoice_id: openInvoice?.id,
      property_id: lease?.property_id || 'prop_sunrise',
      property_title: lease?.property_title || 'Sunrise Apartments',
      unit_id: lease?.unit_id || 'Unit A4',
      billing_month: openInvoice?.billing_month || nowIso.slice(0, 7),
      total_rent: totalRent,
      currency: 'KES',
      auto_remind_enabled: true,
      consolidated_status: 'DRAFT',
      total_collected: 0,
      participants: [
        {
          id: 'rm_primary_mohammed',
          name: lease?.tenant_name || 'Mohammed Kamau',
          phone: '+254712345678',
          email: lease?.tenant_email || 'mohammed.k@example.com',
          split_percentage: 60,
          calculated_amount: amounts[0] ?? Math.round(totalRent * 0.6),
          preferred_channel: 'mpesa',
          linked_account_label: 'Safaricom M-Pesa (+254712345678)',
          is_primary_tenant: true,
          share_status: 'NOT_REQUESTED',
        },
        {
          id: 'rm_co_amina',
          name: 'Amina Ochieng',
          phone: '+254798112233',
          email: 'amina.o@example.com',
          split_percentage: 40,
          calculated_amount: amounts[1] ?? Math.round(totalRent * 0.4),
          preferred_channel: 'paystack',
          linked_account_label: 'Linked Paystack / M-Pesa (+254798112233)',
          is_primary_tenant: false,
          share_status: 'NOT_REQUESTED',
        },
      ],
      activity_log: [
        {
          id: `sact_${Date.now()}`,
          actor: lease?.tenant_name || 'Mohammed Kamau',
          message: `Initialized shared rent split group for ${lease?.property_title || 'Sunrise Apartments'} (${lease?.unit_id || 'Unit A4'}).`,
          timestamp: nowIso,
        },
      ],
      created_at: nowIso,
      updated_at: nowIso,
    };
  }

  getRoommateSplitGroup(tenantId: string): RoommateRentSplitGroup {
    const normalized = tenantId === 'user_mohammed_tenant' ? 'user_mohammed' : tenantId;
    let group = this.roommateSplitGroups.find((g) => g.tenant_id === normalized);
    if (!group) {
      group = this.buildDefaultRoommateSplitGroup(normalized);
      this.roommateSplitGroups.push(group);
    }

    // Keep linked open invoice synced if still open or updated externally
    const tenantInvoices = this.getInvoicesByTenant(normalized);
    const activeOpen = tenantInvoices.find(
      (i) => i.id === group!.invoice_id || i.status === 'PENDING' || i.status === 'PARTIALLY_PAID' || i.status === 'OVERDUE'
    );
    if (activeOpen && group.consolidated_status !== 'CONSOLIDATED_PAID') {
      group.invoice_id = activeOpen.id;
      group.billing_month = activeOpen.billing_month;
    }

    return group;
  }

  saveRoommateSplitConfig(payload: {
    tenant_id: string;
    auto_remind_enabled?: boolean;
    participants: Array<{
      id?: string;
      name: string;
      phone: string;
      email?: string;
      split_percentage: number;
      preferred_channel?: RoommatePaymentChannel;
      linked_account_label?: string;
      is_primary_tenant?: boolean;
    }>;
  }): RoommateRentSplitGroup {
    const normalized = payload.tenant_id === 'user_mohammed_tenant' ? 'user_mohammed' : payload.tenant_id;
    const group = this.getRoommateSplitGroup(normalized);

    if (!Array.isArray(payload.participants) || payload.participants.length === 0 || payload.participants.length > 8) {
      throw new Error('Between 1 and 8 roommates must be configured in a rent split group.');
    }

    const validChannels: RoommatePaymentChannel[] = ['mpesa', 'paystack', 'dpopay', 'bank_transfer'];
    const totalPct = payload.participants.reduce((sum, p) => sum + Number(p.split_percentage || 0), 0);
    if (Math.abs(totalPct - 100) > 0.01) {
      throw new Error(`Roommate rent split percentages must total 100% (currently ${totalPct.toFixed(1)}%).`);
    }

    const existingById = new Map(group.participants.map((p) => [p.id, p]));
    const cleanPercentages = payload.participants.map((p) => {
      const pct = Number(p.split_percentage);
      if (!Number.isFinite(pct) || pct <= 0 || pct > 100) {
        throw new Error(`Invalid split percentage for ${p.name || 'roommate'}. Each share must be between 1% and 100%.`);
      }
      return Math.round(pct * 100) / 100;
    });
    const calculatedAmounts = allocateRentAmountsByPercentage(group.total_rent, cleanPercentages);
    const nowIso = new Date().toISOString();

    const updatedParticipants: RoommateParticipant[] = payload.participants.map((raw, idx) => {
      const trimmedName = String(raw.name || '').trim().slice(0, 80);
      if (!trimmedName) {
        throw new Error('Each roommate must have a full name.');
      }

      const channel: RoommatePaymentChannel = validChannels.includes(raw.preferred_channel as RoommatePaymentChannel)
        ? (raw.preferred_channel as RoommatePaymentChannel)
        : 'mpesa';

      const normalizedPhone = phoneService.normalizeOrThrow(String(raw.phone || ''), 'KE');
      const prev = raw.id ? existingById.get(raw.id) : undefined;
      const newAmount = calculatedAmounts[idx];

      if (prev && prev.share_status === 'PAID' && (prev.paid_amount || prev.calculated_amount) !== newAmount) {
        throw new Error(
          `Cannot modify percentage for ${prev.name} after their share (KSh ${(prev.paid_amount || prev.calculated_amount).toLocaleString()}) has already been paid.`
        );
      }

      const defaultLabel =
        channel === 'mpesa'
          ? `Safaricom M-Pesa (${normalizedPhone})`
          : channel === 'paystack'
          ? `Paystack Linked Account (${normalizedPhone})`
          : channel === 'dpopay'
          ? `DPO Wallet (${normalizedPhone})`
          : `Linked Bank Transfer (${normalizedPhone})`;

      return {
        id: prev?.id || raw.id || `rm_${Date.now()}_${idx}`,
        name: trimmedName,
        phone: normalizedPhone,
        email: raw.email ? String(raw.email).trim().slice(0, 120) : prev?.email,
        split_percentage: cleanPercentages[idx],
        calculated_amount: newAmount,
        preferred_channel: channel,
        linked_account_label: raw.linked_account_label?.trim().slice(0, 90) || defaultLabel,
        is_primary_tenant: Boolean(raw.is_primary_tenant ?? prev?.is_primary_tenant ?? idx === 0),
        share_status: prev?.share_status || 'NOT_REQUESTED',
        payment_reference: prev?.payment_reference,
        provider_reference: prev?.provider_reference,
        paid_amount: prev?.paid_amount,
        last_requested_at: prev?.last_requested_at,
        paid_at: prev?.paid_at,
        sms_dispatched: prev?.sms_dispatched,
      };
    });

    if (typeof payload.auto_remind_enabled === 'boolean') {
      group.auto_remind_enabled = payload.auto_remind_enabled;
    }
    group.participants = updatedParticipants;
    group.total_collected = updatedParticipants.reduce(
      (sum, p) => sum + (p.share_status === 'PAID' ? Number(p.paid_amount ?? p.calculated_amount) : 0),
      0
    );
    group.updated_at = nowIso;
    group.activity_log.unshift({
      id: `sact_${Date.now()}`,
      actor: 'Primary Tenant',
      message: `Updated split configuration (${updatedParticipants.map((p) => `${p.name} ${p.split_percentage}%`).join(', ')}).`,
      timestamp: nowIso,
    });

    return group;
  }

  markRoommateRequestSent(params: {
    tenantId: string;
    participantId: string;
    paymentReference: string;
    providerReference?: string;
    smsDispatched?: boolean;
  }): RoommateRentSplitGroup {
    const group = this.getRoommateSplitGroup(params.tenantId);
    const participant = group.participants.find((p) => p.id === params.participantId);
    if (!participant) {
      throw new Error('Roommate participant not found.');
    }

    const nowIso = new Date().toISOString();
    participant.share_status = 'REQUEST_SENT';
    participant.payment_reference = params.paymentReference;
    participant.provider_reference = params.providerReference;
    participant.last_requested_at = nowIso;
    participant.sms_dispatched = Boolean(params.smsDispatched);

    if (group.consolidated_status === 'DRAFT') {
      group.consolidated_status = 'COLLECTING';
    }
    group.updated_at = nowIso;

    return group;
  }

  appendSplitActivity(tenantId: string, actor: string, message: string) {
    const group = this.getRoommateSplitGroup(tenantId);
    const nowIso = new Date().toISOString();
    group.activity_log.unshift({
      id: `sact_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      actor,
      message,
      timestamp: nowIso,
    });
    group.activity_log = group.activity_log.slice(0, 25);
    group.updated_at = nowIso;
  }

  completeRoommateSharePayment(params: {
    tenantId: string;
    participantId: string;
    action?: 'AUTHORIZE' | 'FAIL';
  }): { group: RoommateRentSplitGroup; consolidatedSettled: boolean; consolidatedReference?: string } {
    const group = this.getRoommateSplitGroup(params.tenantId);
    const participant = group.participants.find((p) => p.id === params.participantId);
    if (!participant) {
      throw new Error('Roommate participant not found.');
    }

    const nowIso = new Date().toISOString();
    const action = params.action || 'AUTHORIZE';

    if (action === 'FAIL') {
      if (participant.payment_reference) {
        this.updateTransactionStatus(
          participant.payment_reference,
          'FAILED',
          participant.provider_reference,
          `Roommate payment declined by ${participant.name}`
        );
      }
      participant.share_status = 'FAILED';
      group.updated_at = nowIso;
      this.appendSplitActivity(
        group.tenant_id,
        participant.name,
        `Payment prompt for KSh ${participant.calculated_amount.toLocaleString()} failed or timed out.`
      );
      return { group, consolidatedSettled: false };
    }

    if (participant.share_status === 'PAID') {
      return {
        group,
        consolidatedSettled: group.consolidated_status === 'CONSOLIDATED_PAID',
        consolidatedReference: group.settled_to_landlord_ref,
      };
    }

    const ref =
      participant.payment_reference ||
      `RM-SPLIT-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;

    const existingTx = this.getTransactionByReference(ref);
    if (existingTx) {
      this.updateTransactionStatus(
        ref,
        'SUCCESSFUL',
        participant.provider_reference || existingTx.provider_reference || `MPESA-${Date.now()}`
      );
    } else {
      const lease = this.leases.find((l) => l.id === group.lease_id);
      this.createTransaction({
        reference: ref,
        internal_reference: ref,
        provider: participant.preferred_channel === 'bank_transfer' ? 'bank_transfer' : participant.preferred_channel,
        provider_reference: participant.provider_reference || `SPLIT-${Date.now()}`,
        purpose: 'RENT',
        amount: participant.calculated_amount,
        currency: 'KES',
        customer_id: group.tenant_id,
        customer_name: `${participant.name} (Roommate Split)`,
        customer_phone: participant.phone,
        customer_email: participant.email,
        property_id: group.property_id,
        unit_id: group.unit_id,
        beneficiary_id: lease?.landlord_id || 'landlord_peter',
        beneficiary_type: 'LANDLORD',
        beneficiary_name: lease?.landlord_name || 'Peter Mwangi (Sunrise Properties Ltd)',
        status: 'SUCCESSFUL',
        verified_at: nowIso,
        metadata: {
          splitGroupId: group.id,
          participantId: participant.id,
          splitPercentage: participant.split_percentage,
          invoiceId: group.invoice_id,
          invoiceAlreadyAllocated: true,
        },
      });
    }

    participant.share_status = 'PAID';
    participant.payment_reference = ref;
    participant.paid_amount = participant.calculated_amount;
    participant.paid_at = nowIso;

    group.total_collected = group.participants.reduce(
      (sum, p) => sum + (p.share_status === 'PAID' ? Number(p.paid_amount ?? p.calculated_amount) : 0),
      0
    );

    this.appendSplitActivity(
      group.tenant_id,
      participant.name,
      `Paid KSh ${participant.calculated_amount.toLocaleString()} (${participant.split_percentage}%) via ${participant.preferred_channel.toUpperCase()} · Ref ${ref}.`
    );

    let consolidatedSettled = false;
    if (group.total_collected >= group.total_rent) {
      const consolidatedRef = group.settled_to_landlord_ref || `CONSOL-${group.unit_id.replace(/\s+/g, '')}-${Date.now().toString().slice(-6)}`;
      if (group.invoice_id && !group.settled_to_landlord_ref) {
        const targetInv = this.getInvoiceById(group.invoice_id);
        if (targetInv && targetInv.balance > 0) {
          this.recordInvoicePayment(group.invoice_id, Math.min(group.total_collected, targetInv.balance), consolidatedRef);
        }
      }
      group.consolidated_status = 'CONSOLIDATED_PAID';
      group.settled_to_landlord_ref = consolidatedRef;
      group.settled_at = nowIso;
      consolidatedSettled = true;
      this.appendSplitActivity(
        group.tenant_id,
        'Consolidated Rent Engine',
        `100% of shares collected (KSh ${group.total_collected.toLocaleString()}). Consolidated rent settled to landlord ledger (${consolidatedRef}).`
      );
    } else if (group.total_collected > 0) {
      group.consolidated_status = 'PARTIAL';
    }

    group.updated_at = nowIso;
    return {
      group,
      consolidatedSettled,
      consolidatedReference: group.settled_to_landlord_ref,
    };
  }

  // ============================================================================
  // MOVE-IN CONCIERGE WORKFLOW
  // ============================================================================

  private ensureMoveInConciergeSeed(tenantId: string): MoveInConciergeRecord {
    const existing = this.moveInConcierges.get(tenantId);
    if (existing) return existing;

    const leases = this.getLeasesByTenant(tenantId);
    const activeLease = leases.find((l) => l.status === 'ACTIVE') || leases[0];
    const condReport = this.getConditionReportsForTenant(tenantId)[0];
    const caretaker = this.resolveAssignedCaretaker(activeLease?.property_id || 'prop_sunrise');
    const nowIso = new Date().toISOString();

    const record: MoveInConciergeRecord = {
      id: `conc_${tenantId}`,
      tenant_id: tenantId,
      lease_id: activeLease?.id || 'lease_sunrise_a4',
      property_id: activeLease?.property_id || 'prop_sunrise',
      property_title: activeLease?.property_title || 'Sunrise Apartments',
      property_address: activeLease?.property_address || '14 Parklands Avenue, Parklands, Nairobi',
      unit_id: activeLease?.unit_id || 'Unit A4',
      move_in_date: activeLease?.start_date || '2026-11-01',
      utilities: [
        {
          id: 'util_elec',
          key: 'electricity',
          label: 'Electricity (KPLC Prepaid)',
          provider: 'Kenya Power (KPLC)',
          account_ref: condReport?.meter_readings?.electricity || 'KPLC-1420988',
          meter_reading: '42.5 kWh pre-loaded',
          status: 'CONNECTED',
          auto_checked: true,
          checked_at: nowIso,
          notes: 'Smart prepaid CIU synced and active in hallway.',
        },
        {
          id: 'util_water',
          key: 'water',
          label: 'Water Supply & Sub-Meter',
          provider: 'Nairobi Water (NCWSC)',
          account_ref: condReport?.meter_readings?.water || 'NWSC-A4-0194',
          meter_reading: 'Valve Open · Normal Pressure',
          status: 'CONNECTED',
          auto_checked: true,
          checked_at: nowIso,
          notes: 'Dedicated unit stopcock & rooftop backup tank verified.',
        },
        {
          id: 'util_fibre',
          key: 'fibre_wifi',
          label: 'High-Speed Fibre Internet',
          provider: 'Safaricom Home Fibre',
          account_ref: 'SAF-FTTH-A4-882',
          meter_reading: 'ONT Optical Signal Ready (-19 dBm)',
          status: 'CONNECTED',
          auto_checked: true,
          checked_at: nowIso,
          notes: 'Wall ONT port pre-terminated; router activation live.',
        },
        {
          id: 'util_lock',
          key: 'smart_lock',
          label: 'Smart Door Lock & Keys',
          provider: 'Roomee Access Control',
          account_ref: 'KEY-A4-3SETS',
          meter_reading: 'PIN Active · 3 Physical Keys',
          status: 'CONNECTED',
          auto_checked: true,
          checked_at: nowIso,
          notes: 'Resident PIN & 3 backup keys logged at intake.',
        },
        {
          id: 'util_waste',
          key: 'waste_recycling',
          label: 'Waste & Recycling Collection',
          provider: 'Sunrise Estate Services',
          account_ref: 'EST-BIN-BLOCK-A',
          meter_reading: 'Tue & Fri · 07:00 AM',
          status: 'CONNECTED',
          auto_checked: true,
          checked_at: nowIso,
          notes: 'Service included in monthly tenancy.',
        },
      ],
      neighborhood_guide: {
        area_name: 'Parklands, Nairobi',
        caretaker_name: caretaker.name,
        caretaker_phone: caretaker.phone,
        garbage_schedule: 'Tuesdays & Fridays at 07:00 AM outside Block A gate',
        gate_policy: '24/7 manned security gate · Visitor code check-in after 22:00',
        wifi_ready_note: 'Building riser supports Safaricom Home Fibre & Zuku up to 100 Mbps',
        spots: [
          {
            id: 'spot_groc_1',
            category: 'GROCERY',
            name: 'Chandarana Foodplus (Diamond Plaza)',
            distance_walk: '5 min walk',
            hours: '07:30 – 21:30 Daily',
            note: 'Full groceries, bakery, and household move-in essentials.',
          },
          {
            id: 'spot_groc_2',
            category: 'GROCERY',
            name: 'Parklands Fresh Produce Market',
            distance_walk: '4 min walk',
            hours: '06:30 – 19:30 Daily',
            note: 'Fresh fruits, vegetables, and cooking gas cylinder refills.',
          },
          {
            id: 'spot_clinic_1',
            category: 'CLINIC',
            name: 'Aga Khan University Hospital & Pharmacy',
            distance_walk: '6 min walk',
            hours: 'Open 24 Hours',
            contact: '+254 20 366 2000',
            note: '24-hour emergency casualty, lab, and outpatient pharmacy.',
          },
          {
            id: 'spot_transit_1',
            category: 'TRANSIT',
            name: 'Limuru Rd Matatu Stage & Uber Pickup Bay',
            distance_walk: '3 min walk',
            hours: '05:00 – 22:30 Daily',
            note: 'Direct routes to Nairobi CBD (12 mins) and Westlands (8 mins).',
          },
          {
            id: 'spot_safety_1',
            category: 'SAFETY',
            name: 'Parklands Police Station & Gate Desk',
            distance_walk: '7 min walk',
            hours: 'Open 24 Hours',
            contact: '+254 722 000 111',
            note: `Building emergency response via On-Call Caretaker ${caretaker.name}.`,
          },
          {
            id: 'spot_serv_1',
            category: 'SERVICES',
            name: 'KCB ATM & Safaricom Express Shop',
            distance_walk: '5 min walk',
            hours: '08:30 – 17:30 Mon–Sat',
            note: 'SIM/Fibre assistance, banking, and parcel lockers.',
          },
        ],
      },
      key_handover_completed: true,
      last_auto_sync_at: nowIso,
      updated_at: nowIso,
    };

    this.moveInConcierges.set(tenantId, record);
    return record;
  }

  getMoveInConciergeState(tenantId: string) {
    const concierge = this.ensureMoveInConciergeSeed(tenantId);
    const leases = this.getLeasesByTenant(tenantId);
    const activeLease = leases.find((l) => l.status === 'ACTIVE') || leases[0] || null;
    const invoices = this.getInvoicesByTenant(tenantId);
    const transactions = this.getCustomerTransactions(tenantId);
    const condReport = this.getConditionReportsForTenant(tenantId)[0] || null;

    // Confirm First-Month Rent Transaction Status
    const expectedRent = activeLease?.rent_monthly || 18000;
    const rentTx =
      transactions.find(
        (t) =>
          t.purpose === 'RENT' &&
          (t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED')
      ) || null;
    const paidRentInvoice = invoices.find((i) => i.status === 'PAID');
    const rentConfirmed = Boolean(rentTx || paidRentInvoice);

    // Confirm Security Deposit Escrow Transaction Status
    const expectedDeposit = activeLease?.deposit_amount || 18000;
    const depositTx =
      transactions.find(
        (t) =>
          (t.purpose === 'SECURITY_DEPOSIT' || t.purpose === 'RESERVATION') &&
          (t.status === 'SUCCESSFUL' || t.status === 'SUCCESS' || t.status === 'SETTLED')
      ) || null;
    const depositConfirmed = Boolean(depositTx || (activeLease && activeLease.deposit_amount > 0));

    const connectedCount = concierge.utilities.filter((u) => u.status === 'CONNECTED').length;
    const totalUtilities = concierge.utilities.length;

    return {
      concierge,
      readinessSummary: {
        utilitiesConnected: connectedCount,
        utilitiesTotal: totalUtilities,
        allUtilitiesConnected: connectedCount === totalUtilities,
        firstMonthRentConfirmed: rentConfirmed,
        depositConfirmed,
        conditionReportStatus: condReport?.status || 'IN_PROGRESS',
        conditionRoomsInspected: condReport
          ? condReport.rooms.filter((r) => r.condition_status !== 'PENDING').length
          : 0,
        conditionTotalRooms: condReport ? condReport.rooms.length : 5,
      },
      financialConfirmation: {
        leaseId: activeLease?.id || concierge.lease_id,
        leaseStatus: activeLease?.status || 'ACTIVE',
        moveInDate: concierge.move_in_date,
        firstMonthRent: {
          expectedAmount: expectedRent,
          paidAmount: rentTx ? rentTx.amount : paidRentInvoice ? paidRentInvoice.amount_paid : 0,
          status: rentConfirmed ? 'CONFIRMED' : 'PENDING',
          transactionRef: rentTx?.reference || paidRentInvoice?.invoice_number || null,
          provider: rentTx?.provider || 'mpesa',
          providerRef: rentTx?.provider_reference || null,
          receiptNo: (rentTx?.metadata as any)?.receiptNo || `RCT-${concierge.unit_id.replace(/\s+/g, '')}`,
          paidAt: rentTx?.verified_at || rentTx?.created_at || paidRentInvoice?.paid_at || null,
        },
        securityDeposit: {
          expectedAmount: expectedDeposit,
          paidAmount: depositTx ? depositTx.amount : expectedDeposit,
          status: depositConfirmed ? 'CONFIRMED_ESCROW' : 'PENDING',
          transactionRef: depositTx?.reference || 'RM-TX-DEP-41029',
          provider: depositTx?.provider || 'mpesa',
          providerRef: depositTx?.provider_reference || 'SJG4019DEP',
          receiptNo: (depositTx?.metadata as any)?.receiptNo || 'ESC-2026-11-41029',
          paidAt: depositTx?.verified_at || depositTx?.created_at || activeLease?.start_date || null,
          escrowHolder: 'Roomee Fiduciary Escrow',
        },
      },
    };
  }

  runAutoUtilityCheck(tenantId: string) {
    const concierge = this.ensureMoveInConciergeSeed(tenantId);
    const nowIso = new Date().toISOString();

    concierge.utilities = concierge.utilities.map((u) => ({
      ...u,
      status: 'CONNECTED',
      auto_checked: true,
      checked_at: nowIso,
    }));
    concierge.last_auto_sync_at = nowIso;
    concierge.updated_at = nowIso;

    return this.getMoveInConciergeState(tenantId);
  }

  toggleUtilityConnectionStatus(tenantId: string, utilityId: string, nextStatus?: 'CONNECTED' | 'PENDING') {
    const concierge = this.ensureMoveInConciergeSeed(tenantId);
    const nowIso = new Date().toISOString();
    const target = concierge.utilities.find((u) => u.id === utilityId);
    if (!target) {
      throw new Error('Utility item not found.');
    }

    target.status = nextStatus || (target.status === 'CONNECTED' ? 'PENDING' : 'CONNECTED');
    target.auto_checked = target.status === 'CONNECTED';
    target.checked_at = target.status === 'CONNECTED' ? nowIso : undefined;
    concierge.updated_at = nowIso;

    return this.getMoveInConciergeState(tenantId);
  }

  triggerTenantEmergencySos(input: {
    tenantId: string;
    tenantName?: string;
    tenantPhone?: string;
    propertyId?: string;
    propertyTitle?: string;
    propertyAddress?: string;
    unitId?: string;
    emergencyType?: TenantEmergencySosType;
    notes?: string;
    lat?: number;
    lng?: number;
    accuracyMeters?: number;
    locationSource?: 'GPS_LIVE' | 'PROPERTY_FALLBACK';
  }): TenantEmergencySosRecord {
    const nowIso = new Date().toISOString();
    const tenantLeases = this.getLeasesByTenant(input.tenantId);
    const activeLease =
      tenantLeases.find((l) => l.status === 'ACTIVE') || tenantLeases[0];

    const normalizedPropId = this.normalizePropertyId(
      input.propertyId || activeLease?.property_id || 'prop_sunrise'
    );
    const propertyTitle =
      input.propertyTitle || activeLease?.property_title || 'Sunrise Apartments';
    const propertyAddress =
      input.propertyAddress || 'Riverside Drive, Kileleshwa, Nairobi';
    const unitId = input.unitId || activeLease?.unit_id || 'Unit A4';
    const tenantName =
      input.tenantName || activeLease?.tenant_name || 'Mohammed Kamau';
    const tenantPhone =
      input.tenantPhone || '+254 712 345 678';

    const caretaker = this.resolveAssignedCaretaker(normalizedPropId);
    const propertyManagerId = activeLease?.landlord_id || 'landlord_peter';
    const propertyManagerName = 'Peter Mwangi (Sunrise Properties Ltd)';

    const parsedLat = Number(input.lat);
    const parsedLng = Number(input.lng);
    const hasCoords = Number.isFinite(parsedLat) && Number.isFinite(parsedLng) && (parsedLat !== 0 || parsedLng !== 0);
    const lat = hasCoords ? Number(parsedLat.toFixed(6)) : -1.2896;
    const lng = hasCoords ? Number(parsedLng.toFixed(6)) : 36.7834;
    const accuracyMeters = Number.isFinite(Number(input.accuracyMeters))
      ? Math.max(3, Math.round(Number(input.accuracyMeters)))
      : hasCoords
      ? 14
      : 35;
    const locationSource: 'GPS_LIVE' | 'PROPERTY_FALLBACK' =
      hasCoords && input.locationSource === 'GPS_LIVE' ? 'GPS_LIVE' : 'PROPERTY_FALLBACK';

    const emergencyType: TenantEmergencySosType = input.emergencyType || 'GENERAL_SOS';
    const cleanNotes =
      (input.notes || '').trim() ||
      `Immediate ${emergencyType.replace(/_/g, ' ').toLowerCase()} assistance requested from ${unitId}.`;

    const sosId = `sos_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const caretakerNotifId = `mnotif_sos_ct_${Date.now()}`;
    const managerNotifId = `mnotif_sos_pm_${Date.now()}`;
    const mapUrl = `https://maps.google.com/?q=${lat},${lng}`;

    const record: TenantEmergencySosRecord = {
      id: sosId,
      tenant_id: input.tenantId || 'user_mohammed',
      tenant_name: tenantName,
      tenant_phone: tenantPhone,
      property_id: normalizedPropId,
      property_title: propertyTitle,
      property_address: propertyAddress,
      unit_id: unitId,
      emergency_type: emergencyType,
      notes: cleanNotes,
      location: {
        lat,
        lng,
        accuracyMeters,
        addressLabel: `${unitId}, ${propertyTitle} · ${propertyAddress}`,
        mapUrl,
        source: locationSource,
        capturedAt: nowIso,
      },
      caretaker_id: caretaker.id,
      caretaker_name: caretaker.name,
      caretaker_phone: caretaker.phone,
      caretaker_on_call: Boolean(caretaker.on_call_active),
      caretaker_shift_window: caretaker.active_shift_window,
      property_manager_id: propertyManagerId,
      property_manager_name: propertyManagerName,
      status: 'ACTIVE_SOS',
      dispatched_channels: [
        'CARETAKER_IN_APP_ALERT',
        'CARETAKER_SMS_DISPATCH',
        'PROPERTY_MANAGER_DASHBOARD_LOCATION',
        'REALTIME_WEBSOCKET',
      ],
      caretaker_notification_id: caretakerNotifId,
      manager_notification_id: managerNotifId,
      created_at: nowIso,
      updated_at: nowIso,
    };

    this.emergencySosAlerts.unshift(record);
    if (this.emergencySosAlerts.length > 100) {
      this.emergencySosAlerts.pop();
    }

    // 1. Instant Caretaker Alert
    this.maintenanceNotifications.unshift({
      id: caretakerNotifId,
      ticket_id: sosId,
      recipient_role: 'CARETAKER',
      recipient_id: caretaker.id,
      title: `EMERGENCY SOS · ${unitId} · ${tenantName}`,
      message: `${emergencyType.replace(/_/g, ' ')} alert from ${tenantName} (${unitId}, ${propertyTitle}). Live GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)} (±${accuracyMeters}m). ${cleanNotes}`,
      type: 'EMERGENCY_SOS',
      is_read: false,
      metadata: {
        property_title: propertyTitle,
        unit_id: unitId,
        tenant_name: tenantName,
        tenant_phone: tenantPhone,
        priority: 'Emergency',
        emergency_routed: true,
        shift_window: caretaker.active_shift_window,
        emergency_sos: true,
        sos_id: sosId,
        emergency_type: emergencyType,
        lat,
        lng,
        accuracy_meters: accuracyMeters,
        map_url: mapUrl,
      },
      created_at: nowIso,
    });

    // 2. Instant Property Manager Location Dispatch Alert
    this.maintenanceNotifications.unshift({
      id: managerNotifId,
      ticket_id: sosId,
      recipient_role: 'LANDLORD',
      recipient_id: propertyManagerId,
      title: `TENANT EMERGENCY SOS · ${propertyTitle} (${unitId})`,
      message: `${tenantName} triggered Emergency SOS. Location (${lat.toFixed(5)}, ${lng.toFixed(5)}) dispatched to Property Manager Dashboard and Caretaker ${caretaker.name} alerted.`,
      type: 'EMERGENCY_SOS',
      is_read: false,
      metadata: {
        property_title: propertyTitle,
        unit_id: unitId,
        tenant_name: tenantName,
        tenant_phone: tenantPhone,
        priority: 'Emergency',
        emergency_routed: true,
        emergency_sos: true,
        sos_id: sosId,
        emergency_type: emergencyType,
        lat,
        lng,
        accuracy_meters: accuracyMeters,
        map_url: mapUrl,
      },
      created_at: nowIso,
    });

    return record;
  }

  getEmergencySosAlerts(filters?: {
    tenantId?: string;
    caretakerId?: string;
    propertyManagerId?: string;
    activeOnly?: boolean;
  }): TenantEmergencySosRecord[] {
    let list = [...this.emergencySosAlerts];
    if (filters?.tenantId) {
      list = list.filter((a) => a.tenant_id === filters.tenantId);
    }
    if (filters?.caretakerId) {
      list = list.filter((a) => a.caretaker_id === filters.caretakerId);
    }
    if (filters?.propertyManagerId) {
      list = list.filter((a) => a.property_manager_id === filters.propertyManagerId);
    }
    if (filters?.activeOnly) {
      list = list.filter((a) => a.status === 'ACTIVE_SOS' || a.status === 'CARETAKER_RESPONDING');
    }
    return list;
  }

  updateEmergencySosStatus(
    sosId: string,
    params: {
      status: TenantEmergencySosStatus;
      actorName?: string;
      actorRole?: string;
      responseNote?: string;
    }
  ): TenantEmergencySosRecord {
    const alert = this.emergencySosAlerts.find((a) => a.id === sosId);
    if (!alert) {
      throw new Error('Emergency SOS alert not found.');
    }

    const nowIso = new Date().toISOString();
    alert.status = params.status;
    alert.updated_at = nowIso;
    if (params.responseNote) {
      alert.response_note = params.responseNote.trim();
    }

    if (params.status === 'CARETAKER_RESPONDING') {
      alert.acknowledged_at = alert.acknowledged_at || nowIso;
      alert.acknowledged_by = params.actorName || alert.caretaker_name;
    }

    if (params.status === 'RESOLVED' || params.status === 'CANCELLED') {
      alert.resolved_at = nowIso;
      alert.acknowledged_at = alert.acknowledged_at || nowIso;
      alert.acknowledged_by = alert.acknowledged_by || params.actorName || 'Property Operations';

      // Clear unread state on linked notifications
      for (const notif of this.maintenanceNotifications) {
        if (notif.ticket_id === sosId && notif.type === 'EMERGENCY_SOS') {
          notif.is_read = true;
        }
      }
    }

    return alert;
  }

  private computeParkingBays(propertyId?: string): ParkingBayRecord[] {
    const activePermits = this.visitorParkingRequests.filter(
      (r) => r.status === 'PERMIT_ISSUED' || r.status === 'CHECKED_IN'
    );
    const list = propertyId
      ? this.visitorParkingBays.filter((b) => b.property_id === this.normalizePropertyId(propertyId))
      : this.visitorParkingBays;

    return list.map((bay) => {
      const assigned = activePermits.find((p) => p.assigned_slot_id === bay.id || p.assigned_slot_code === bay.slot_code);
      if (!assigned) {
        return {
          ...bay,
          status: 'AVAILABLE',
          current_permit_id: null,
          current_permit_code: null,
          current_vehicle_plate: null,
        };
      }
      return {
        ...bay,
        status: assigned.status === 'CHECKED_IN' ? 'OCCUPIED' : 'RESERVED',
        current_permit_id: assigned.id,
        current_permit_code: assigned.permit_code,
        current_vehicle_plate: assigned.vehicle_plate,
      };
    });
  }

  getVisitorParkingData(filters?: {
    propertyId?: string;
    tenantId?: string;
    status?: string;
  }) {
    const bays = this.computeParkingBays(filters?.propertyId);
    let requests = [...this.visitorParkingRequests];
    if (filters?.propertyId) {
      const norm = this.normalizePropertyId(filters.propertyId);
      requests = requests.filter((r) => r.property_id === norm);
    }
    if (filters?.tenantId) {
      requests = requests.filter((r) => r.tenant_id === filters.tenantId);
    }
    if (filters?.status && filters.status !== 'ALL') {
      requests = requests.filter((r) => r.status === filters.status);
    }

    return {
      bays,
      requests,
      summary: {
        totalBays: bays.length,
        availableBays: bays.filter((b) => b.status === 'AVAILABLE').length,
        reservedBays: bays.filter((b) => b.status === 'RESERVED').length,
        occupiedBays: bays.filter((b) => b.status === 'OCCUPIED').length,
        pendingRequests: requests.filter((r) => r.status === 'PENDING_APPROVAL').length,
        activePermits: requests.filter((r) => r.status === 'PERMIT_ISSUED').length,
        checkedIn: requests.filter((r) => r.status === 'CHECKED_IN').length,
      },
    };
  }

  getVisitorParkingPermitById(permitId: string): VisitorParkingPermitRecord | undefined {
    return this.visitorParkingRequests.find((r) => r.id === permitId);
  }

  requestVisitorParking(input: {
    tenantId: string;
    tenantName?: string;
    tenantPhone?: string;
    propertyId?: string;
    propertyTitle?: string;
    unitId?: string;
    visitorName: string;
    visitorPhone: string;
    vehiclePlate: string;
    vehicleModel?: string;
    arrivalDate?: string;
    arrivalTime?: string;
    durationHours?: number;
    requestedSlotId?: string;
    notes?: string;
  }): VisitorParkingPermitRecord {
    const cleanVisitorName = (input.visitorName || '').trim();
    const cleanVisitorPhone = (input.visitorPhone || '').trim();
    const cleanPlate = (input.vehiclePlate || '').trim().toUpperCase();
    if (!cleanVisitorName || !cleanVisitorPhone || !cleanPlate) {
      throw new Error('Visitor name, mobile phone, and vehicle plate number are required.');
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const leases = this.getLeasesByTenant(input.tenantId);
    const activeLease = leases.find((l) => l.status === 'ACTIVE') || leases[0];
    const propertyId = this.normalizePropertyId(input.propertyId || activeLease?.property_id || 'prop_sunrise');
    const propertyTitle = input.propertyTitle || activeLease?.property_title || 'Sunrise Apartments';
    const unitId = input.unitId || activeLease?.unit_id || 'Unit A4';
    const tenantName = input.tenantName || activeLease?.tenant_name || 'Mohammed Kamau';
    const tenantPhone = input.tenantPhone || '+254712345678';

    const arrivalDate = (input.arrivalDate || '').trim() || nowIso.slice(0, 10);
    const arrivalTime = (input.arrivalTime || '').trim() || '15:00';
    const durationHours = Math.max(1, Math.min(48, Number(input.durationHours || 4)));

    const [hhStr, mmStr] = arrivalTime.split(':');
    const startHour = Number(hhStr) || 15;
    const endHour = (startHour + durationHours) % 24;
    const validUntilLabel = `${arrivalDate} ${String(endHour).padStart(2, '0')}:${mmStr || '00'}`;

    const id = `vpark_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const record: VisitorParkingPermitRecord = {
      id,
      permit_code: 'PENDING',
      property_id: propertyId,
      property_title: propertyTitle,
      unit_id: unitId,
      tenant_id: input.tenantId,
      tenant_name: tenantName,
      tenant_phone: tenantPhone,
      visitor_name: cleanVisitorName,
      visitor_phone: cleanVisitorPhone,
      vehicle_plate: cleanPlate,
      vehicle_model: (input.vehicleModel || 'Saloon Vehicle').trim(),
      arrival_date: arrivalDate,
      arrival_time: arrivalTime,
      duration_hours: durationHours,
      valid_until_label: validUntilLabel,
      requested_slot_id: input.requestedSlotId || undefined,
      status: 'PENDING_APPROVAL',
      sms_dispatched: false,
      sms_send_count: 0,
      notes: (input.notes || '').trim() || undefined,
      created_at: nowIso,
      updated_at: nowIso,
    };

    this.visitorParkingRequests.unshift(record);

    const caretaker = this.resolveAssignedCaretaker(propertyId);
    this.maintenanceNotifications.unshift({
      id: `mnotif_pk_${Date.now()}`,
      ticket_id: id,
      recipient_role: 'CARETAKER',
      recipient_id: caretaker.id,
      title: `Visitor Parking Request · ${unitId} · ${cleanPlate}`,
      message: `${tenantName} (${unitId}) requested a ${durationHours}h guest parking bay for ${cleanVisitorName} (${cleanPlate}). Approve to send digital SMS permit.`,
      type: 'VISITOR_PARKING',
      is_read: false,
      metadata: {
        property_title: propertyTitle,
        unit_id: unitId,
        tenant_name: tenantName,
        tenant_phone: tenantPhone,
      },
      created_at: nowIso,
    });

    return record;
  }

  approveAndIssueVisitorPermit(
    permitId: string,
    opts: { slotId?: string; actorName?: string; actorRole?: string }
  ): VisitorParkingPermitRecord {
    const permit = this.visitorParkingRequests.find((r) => r.id === permitId);
    if (!permit) {
      throw new Error('Visitor parking request not found.');
    }

    const bays = this.computeParkingBays(permit.property_id);
    const chosenSlotId = opts.slotId || permit.assigned_slot_id || permit.requested_slot_id;
    let targetBay = chosenSlotId
      ? bays.find((b) => b.id === chosenSlotId || b.slot_code === chosenSlotId)
      : undefined;

    if (targetBay && targetBay.status !== 'AVAILABLE' && targetBay.current_permit_id !== permit.id) {
      throw new Error(`Visitor Bay ${targetBay.slot_code} is currently occupied or reserved.`);
    }

    if (!targetBay) {
      targetBay = bays.find((b) => b.status === 'AVAILABLE');
    }

    if (!targetBay) {
      throw new Error('No available visitor parking bays at this property right now.');
    }

    const nowIso = new Date().toISOString();
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    permit.permit_code =
      permit.permit_code && permit.permit_code !== 'PENDING'
        ? permit.permit_code
        : `PRM-${randomDigits}`;
    permit.assigned_slot_id = targetBay.id;
    permit.assigned_slot_code = targetBay.slot_code;
    permit.status = 'PERMIT_ISSUED';
    permit.approved_by = opts.actorName || 'Property Caretaker';
    permit.approved_at = nowIso;
    permit.updated_at = nowIso;

    return permit;
  }

  recordVisitorParkingSmsDispatch(
    permitId: string,
    smsResult: {
      gateway?: 'TALKSASA' | 'SANDBOX';
      status?: string;
      messageId?: string;
      messagePreview?: string;
    }
  ): VisitorParkingPermitRecord | undefined {
    const permit = this.visitorParkingRequests.find((r) => r.id === permitId);
    if (!permit) return undefined;
    const nowIso = new Date().toISOString();
    permit.sms_dispatched = true;
    permit.sms_gateway = smsResult.gateway || 'SANDBOX';
    permit.sms_status = smsResult.status || 'SANDBOX_LOGGED';
    permit.sms_message_id = smsResult.messageId;
    permit.sms_preview = smsResult.messagePreview;
    permit.sms_sent_at = nowIso;
    permit.sms_send_count = (permit.sms_send_count || 0) + 1;
    permit.updated_at = nowIso;
    return permit;
  }

  updateVisitorParkingStatus(
    permitId: string,
    opts: { status: VisitorParkingStatus; actorName?: string; reason?: string }
  ): VisitorParkingPermitRecord {
    const permit = this.visitorParkingRequests.find((r) => r.id === permitId);
    if (!permit) {
      throw new Error('Visitor parking permit not found.');
    }
    const nowIso = new Date().toISOString();
    permit.status = opts.status;
    permit.updated_at = nowIso;
    if (opts.status === 'CHECKED_IN') {
      permit.checked_in_at = nowIso;
    }
    if (opts.status === 'CHECKED_OUT' || opts.status === 'REVOKED') {
      permit.checked_out_at = nowIso;
      if (opts.reason) permit.notes = opts.reason.trim();
    }
    return permit;
  }

  private computeNextDebitDate(debitDayOfMonth: number): string {
    const safeDay = Math.max(1, Math.min(28, Math.round(Number(debitDayOfMonth) || 1)));
    const now = new Date();
    let target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), safeDay));
    if (target.getTime() <= now.getTime()) {
      target = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, safeDay));
    }
    return target.toISOString().slice(0, 10);
  }

  private getOrCreateReferralCode(tenantId: string): string {
    const existing = this.tenantReferralCodes.get(tenantId);
    if (existing) return existing;
    const suffix = createHash('sha256').update(tenantId).digest('hex').slice(0, 5).toUpperCase();
    const code = `ROOMEE-${suffix}`;
    this.tenantReferralCodes.set(tenantId, code);
    return code;
  }

  private applyCreditAmountToOpenInvoices(
    tenantId: string,
    creditAmount: number
  ): { appliedAmount: number; appliedInvoiceId?: string; appliedInvoiceNumber?: string } {
    let remaining = Math.max(0, Math.round(creditAmount));
    const openInvoices = this.invoices
      .filter((inv) => inv.tenant_id === tenantId && inv.balance > 0)
      .sort((a, b) => a.due_date.localeCompare(b.due_date));

    let appliedInvoiceId: string | undefined;
    let appliedInvoiceNumber: string | undefined;
    let appliedTotal = 0;

    for (const inv of openInvoices) {
      if (remaining <= 0) break;
      const deduction = Math.min(inv.balance, remaining);
      inv.referral_credit_applied = (inv.referral_credit_applied || 0) + deduction;
      inv.balance = Math.max(0, inv.total_amount - inv.referral_credit_applied - inv.amount_paid);
      inv.status =
        inv.balance === 0
          ? 'PAID'
          : inv.amount_paid > 0 || inv.referral_credit_applied > 0
          ? 'PARTIALLY_PAID'
          : 'PENDING';
      if (inv.balance === 0 && !inv.paid_at) {
        inv.paid_at = new Date().toISOString();
      }
      remaining -= deduction;
      appliedTotal += deduction;
      if (!appliedInvoiceId) {
        appliedInvoiceId = inv.id;
        appliedInvoiceNumber = inv.invoice_number;
      }
    }

    return {
      appliedAmount: appliedTotal,
      appliedInvoiceId,
      appliedInvoiceNumber,
    };
  }

  resolveReferralCode(code: string): {
    valid: boolean;
    referralCode: string;
    referrerTenantId?: string;
    rewardPerMoveIn: number;
    currency: 'KES';
  } {
    const cleanCode = (code || '').trim().toUpperCase();
    if (!cleanCode) {
      return {
        valid: false,
        referralCode: '',
        rewardPerMoveIn: 2500,
        currency: 'KES',
      };
    }

    for (const [tenantId, mappedCode] of this.tenantReferralCodes.entries()) {
      if (mappedCode.toUpperCase() === cleanCode) {
        return {
          valid: true,
          referralCode: mappedCode,
          referrerTenantId: tenantId,
          rewardPerMoveIn: 2500,
          currency: 'KES',
        };
      }
    }

    return {
      valid: false,
      referralCode: cleanCode,
      rewardPerMoveIn: 2500,
      currency: 'KES',
    };
  }

  attributeReferralVisit(input: {
    referralCode: string;
    refereeName?: string;
    refereePhone?: string;
    refereeEmail?: string;
    targetPropertyTitle?: string;
  }): { tracked: boolean; referral?: TenantReferralInviteRecord } {
    const resolved = this.resolveReferralCode(input.referralCode);
    if (!resolved.valid || !resolved.referrerTenantId) {
      return { tracked: false };
    }

    const cleanPhone = (input.refereePhone || '').trim();
    const normalizedPhone = cleanPhone ? phoneService.normalizeOrThrow(cleanPhone, 'KE') : '';
    if (normalizedPhone) {
      const existing = this.tenantReferrals.find(
        (r) =>
          r.referrer_tenant_id === resolved.referrerTenantId &&
          r.referee_phone === normalizedPhone
      );
      if (existing) {
        if (existing.status === 'INVITED') {
          existing.status = 'TOUR_BOOKED';
        }
        return { tracked: true, referral: existing };
      }
    }

    if ((input.refereeName || '').trim() && normalizedPhone) {
      const invite = this.createTenantReferralInvite({
        tenantId: resolved.referrerTenantId,
        refereeName: input.refereeName!.trim(),
        refereePhone: normalizedPhone,
        refereeEmail: input.refereeEmail,
        targetPropertyTitle: input.targetPropertyTitle,
      });
      invite.status = 'TOUR_BOOKED';
      return { tracked: true, referral: invite };
    }

    return { tracked: true };
  }

  getTenantReferralSummary(tenantId: string, baseOrigin = 'https://roomee.co.ke') {
    const referralCode = this.getOrCreateReferralCode(tenantId);
    const cleanOrigin = baseOrigin.replace(/\/+$/, '');
    const referralLink = `${cleanOrigin}/?ref=${encodeURIComponent(referralCode)}`;
    const referrals = this.tenantReferrals.filter((r) => r.referrer_tenant_id === tenantId);
    const credits = this.tenantRentCredits.filter((c) => c.tenant_id === tenantId);

    const totalEarnedCredits = credits.reduce((sum, c) => sum + c.amount, 0);
    const appliedCreditTotal = credits
      .filter((c) => c.status === 'APPLIED_TO_INVOICE')
      .reduce((sum, c) => sum + c.amount, 0);
    const availableCreditBalance = credits
      .filter((c) => c.status === 'AVAILABLE_CREDIT')
      .reduce((sum, c) => sum + c.amount, 0);

    return {
      tenantId,
      referralCode,
      referralLink,
      rewardPerMoveIn: 2500,
      currency: 'KES',
      verifiedMoveInsCount: referrals.filter((r) => r.status === 'MOVE_IN_VERIFIED').length,
      pendingCount: referrals.filter((r) => r.status !== 'MOVE_IN_VERIFIED').length,
      totalEarnedCredits,
      appliedCreditTotal,
      availableCreditBalance,
      referrals,
      creditLedger: credits,
    };
  }

  createTenantReferralInvite(input: {
    tenantId: string;
    refereeName: string;
    refereePhone: string;
    refereeEmail?: string;
    targetPropertyTitle?: string;
  }): TenantReferralInviteRecord {
    const cleanName = (input.refereeName || '').trim();
    const cleanPhone = (input.refereePhone || '').trim();
    if (!cleanName || !cleanPhone) {
      throw new Error('Friend name and mobile phone number are required.');
    }

    const normalizedPhone = phoneService.normalizeOrThrow(cleanPhone, 'KE');
    const duplicate = this.tenantReferrals.find(
      (r) => r.referrer_tenant_id === input.tenantId && r.referee_phone === normalizedPhone
    );
    if (duplicate) {
      throw new Error(`${duplicate.referee_name} (${normalizedPhone}) has already been referred from your link.`);
    }

    const referralCode = this.getOrCreateReferralCode(input.tenantId);
    const nowIso = new Date().toISOString();
    const invite: TenantReferralInviteRecord = {
      id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      referrer_tenant_id: input.tenantId,
      referral_code: referralCode,
      referee_name: cleanName,
      referee_phone: normalizedPhone,
      referee_email: (input.refereeEmail || '').trim() || undefined,
      target_property_title: (input.targetPropertyTitle || 'Sunrise Apartments').trim(),
      status: 'INVITED',
      credit_amount: 2500,
      credit_applied: false,
      created_at: nowIso,
    };

    this.tenantReferrals.unshift(invite);
    return invite;
  }

  verifyTenantReferralMoveIn(
    tenantId: string,
    referralId: string,
    unitAssigned?: string
  ): {
    referral: TenantReferralInviteRecord;
    creditEntry: TenantRentDiscountCreditRecord;
    appliedToInvoiceNumber?: string;
  } {
    const referral = this.tenantReferrals.find(
      (r) => r.id === referralId && r.referrer_tenant_id === tenantId
    );
    if (!referral) {
      throw new Error('Referral record not found.');
    }
    if (referral.status === 'MOVE_IN_VERIFIED' && referral.credit_applied) {
      const existingCredit =
        this.tenantRentCredits.find((c) => c.referral_id === referral.id) ||
        this.tenantRentCredits[0];
      return {
        referral,
        creditEntry: existingCredit,
        appliedToInvoiceNumber: existingCredit?.applied_invoice_number,
      };
    }

    const nowIso = new Date().toISOString();
    referral.status = 'MOVE_IN_VERIFIED';
    referral.unit_assigned = unitAssigned || referral.unit_assigned || 'Unit C2';
    referral.verified_at = nowIso;
    referral.credit_applied = true;

    const invoiceApplied = this.applyCreditAmountToOpenInvoices(tenantId, referral.credit_amount);
    const creditId = `crd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const creditRef = `RM-CRD-${Math.floor(10000 + Math.random() * 90000)}`;
    const appliedToInvoice = invoiceApplied.appliedAmount > 0 && Boolean(invoiceApplied.appliedInvoiceId);

    const creditEntry: TenantRentDiscountCreditRecord = {
      id: creditId,
      tenant_id: tenantId,
      referral_id: referral.id,
      referee_name: referral.referee_name,
      amount: referral.credit_amount,
      currency: 'KES',
      status: appliedToInvoice ? 'APPLIED_TO_INVOICE' : 'AVAILABLE_CREDIT',
      applied_invoice_id: invoiceApplied.appliedInvoiceId,
      applied_invoice_number: invoiceApplied.appliedInvoiceNumber,
      credit_reference: creditRef,
      description: appliedToInvoice
        ? `Automatic KSh ${referral.credit_amount.toLocaleString()} rent discount applied to ${invoiceApplied.appliedInvoiceNumber} after ${referral.referee_name}'s move-in verification.`
        : `Verified move-in reward for ${referral.referee_name} held as automatic credit for your next rent invoice.`,
      created_at: nowIso,
    };

    referral.credit_ledger_id = creditId;
    referral.applied_invoice_id = invoiceApplied.appliedInvoiceId;
    this.tenantRentCredits.unshift(creditEntry);

    return {
      referral,
      creditEntry,
      appliedToInvoiceNumber: invoiceApplied.appliedInvoiceNumber,
    };
  }

  getTenantAutoPayMandate(tenantId: string): TenantAutoPayMandateRecord {
    const existing = this.tenantAutoPayMandates.get(tenantId);
    if (existing) return { ...existing };

    const leases = this.getLeasesByTenant(tenantId);
    const activeLease = leases.find((l) => l.status === 'ACTIVE') || leases[0];
    const fallback: TenantAutoPayMandateRecord = {
      tenant_id: tenantId,
      enabled: false,
      payment_method: 'mpesa',
      mpesa_phone: activeLease?.tenant_phone || '+254712345678',
      card_brand: 'Visa',
      card_last4: '4242',
      card_expiry: '08/29',
      cardholder_name: activeLease?.tenant_name || 'Roomee Tenant',
      debit_day_of_month: 1,
      apply_referral_credits: true,
      monthly_rent_cap: activeLease?.rent_monthly || 18000,
      mandate_reference: `RM-AP-${tenantId.slice(-5).toUpperCase()}`,
      next_debit_date: this.computeNextDebitDate(1),
      authorization_consent: false,
      updated_at: new Date().toISOString(),
    };
    this.tenantAutoPayMandates.set(tenantId, fallback);
    return { ...fallback };
  }

  updateTenantAutoPayMandate(
    tenantId: string,
    patch: {
      enabled: boolean;
      paymentMethod?: 'mpesa' | 'card';
      mpesaPhone?: string;
      cardBrand?: 'Visa' | 'Mastercard';
      cardLast4?: string;
      cardExpiry?: string;
      cardholderName?: string;
      debitDayOfMonth?: number;
      applyReferralCredits?: boolean;
      authorizationConsent?: boolean;
    }
  ): TenantAutoPayMandateRecord {
    const current = this.getTenantAutoPayMandate(tenantId);
    const leases = this.getLeasesByTenant(tenantId);
    const activeLease = leases.find((l) => l.status === 'ACTIVE') || leases[0];

    const method: 'mpesa' | 'card' = patch.paymentMethod || current.payment_method || 'mpesa';
    const debitDay = Math.max(
      1,
      Math.min(28, Math.round(Number(patch.debitDayOfMonth ?? current.debit_day_of_month) || 1))
    );

    let normalizedMpesa = current.mpesa_phone;
    if (method === 'mpesa') {
      const candidate = (patch.mpesaPhone ?? current.mpesa_phone ?? '').trim();
      if (!candidate && patch.enabled) {
        throw new Error('Enter a valid Kenyan M-Pesa phone number for recurring debits.');
      }
      if (candidate) {
        normalizedMpesa = phoneService.normalizeOrThrow(candidate, 'KE');
      }
    }

    let nextLast4 = current.card_last4 || '4242';
    let nextExpiry = current.card_expiry || '08/29';
    let nextHolder = (patch.cardholderName ?? current.cardholder_name ?? activeLease?.tenant_name ?? '').trim();
    if (method === 'card' && patch.enabled) {
      const digits = String(patch.cardLast4 ?? current.card_last4 ?? '').replace(/\D/g, '');
      if (digits.length < 4) {
        throw new Error('Enter valid card last 4 digits to authorize recurring card debits.');
      }
      nextLast4 = digits.slice(-4);
      const exp = String(patch.cardExpiry ?? current.card_expiry ?? '').trim();
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(exp)) {
        throw new Error('Enter a valid card expiry date in MM/YY format.');
      }
      nextExpiry = exp;
      if (!nextHolder) {
        throw new Error('Enter cardholder name to authorize recurring card debits.');
      }
    }

    if (patch.enabled && patch.authorizationConsent === false) {
      throw new Error('Please confirm recurring payment authorization consent to enable Auto-Pay.');
    }

    const nowIso = new Date().toISOString();
    const updated: TenantAutoPayMandateRecord = {
      ...current,
      enabled: Boolean(patch.enabled),
      payment_method: method,
      mpesa_phone: normalizedMpesa,
      card_brand: patch.cardBrand || current.card_brand || 'Visa',
      card_last4: nextLast4,
      card_expiry: nextExpiry,
      cardholder_name: nextHolder,
      debit_day_of_month: debitDay,
      apply_referral_credits:
        typeof patch.applyReferralCredits === 'boolean'
          ? patch.applyReferralCredits
          : current.apply_referral_credits,
      monthly_rent_cap: activeLease?.rent_monthly || current.monthly_rent_cap || 18000,
      mandate_reference:
        current.mandate_reference || `RM-AP-${Math.floor(10000 + Math.random() * 90000)}`,
      next_debit_date: this.computeNextDebitDate(debitDay),
      authorization_consent: patch.enabled ? true : Boolean(patch.authorizationConsent ?? current.authorization_consent),
      authorized_at: patch.enabled ? current.authorized_at || nowIso : current.authorized_at,
      updated_at: nowIso,
    };

    this.tenantAutoPayMandates.set(tenantId, updated);
    return { ...updated };
  }

  authenticatePaymentByQuery(rawQuery: string): {
    source: 'LEDGER_TRANSACTION' | 'RENT_INVOICE' | 'EARNER_PAYOUT' | 'ROOMMATE_SPLIT' | 'REFUND';
    transactionId: string;
    receiptNumber: string;
    internalReference: string;
    providerReference?: string;
    invoiceNumber?: string;
    rawStatus: string;
    status: 'PAID' | 'PARTIALLY_PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
    amount: number;
    currency: string;
    platformFee?: number;
    netAmount?: number;
    purpose: string;
    provider: string;
    customerId?: string;
    beneficiaryId?: string;
    payerName: string;
    payerPhone?: string;
    payerEmail?: string;
    beneficiaryName: string;
    beneficiaryType?: string;
    propertyName?: string;
    unitId?: string;
    billingPeriod?: string;
    paidAt: string;
    matchedField: string;
  } | null {
    const clean = String(rawQuery || '').trim();
    if (!clean) return null;
    const norm = clean.toUpperCase();
    const stripLed = norm.startsWith('LEDGER_') ? norm.slice(7) : norm;

    const eq = (val?: string | null): boolean => {
      if (!val) return false;
      const u = String(val).trim().toUpperCase();
      return u === norm || u === stripLed;
    };

    const normalizeStatus = (
      raw: string
    ): 'PAID' | 'PARTIALLY_PAID' | 'PENDING' | 'FAILED' | 'REFUNDED' => {
      const s = String(raw || '').trim().toUpperCase();
      if (['PAID', 'PAID IN FULL', 'SETTLED', 'SUCCESSFUL', 'SUCCESS', 'COMPLETED', 'CONFIRMED', 'ESCROW_HELD'].includes(s)) {
        return 'PAID';
      }
      if (['PARTIALLY_PAID', 'PARTIAL', 'PARTIAL PAID'].includes(s)) {
        return 'PARTIALLY_PAID';
      }
      if (['REFUNDED'].includes(s)) {
        return 'REFUNDED';
      }
      if (['FAILED', 'CANCELLED', 'TIMED_OUT', 'REJECTED'].includes(s)) {
        return 'FAILED';
      }
      return 'PENDING';
    };

    const resolvePropertyTitle = (propertyId?: string): string | undefined => {
      if (!propertyId) return undefined;
      const leaseMatch = this.leases.find((l) => l.property_id === propertyId);
      return leaseMatch?.property_title || propertyId;
    };

    // 1. Direct match on ledger transactions (Transaction ID, Receipt No, Internal Ref, Provider Ref, Reference, Invoice Metadata)
    for (const tx of this.transactions) {
      let matchedField: string | null = null;
      if (eq(tx.id)) matchedField = 'Transaction ID';
      else if (eq(tx.receipt_number) || eq(tx.metadata?.receiptNo)) matchedField = 'Receipt Number';
      else if (eq(tx.internal_reference)) matchedField = 'Internal Reference';
      else if (eq(tx.provider_reference)) matchedField = 'Provider Reference';
      else if (eq(tx.reference)) matchedField = 'Transaction Reference';
      else if (eq(tx.metadata?.invoiceNumber) || eq(tx.metadata?.invoiceId)) matchedField = 'Invoice Reference';

      if (matchedField) {
        const linkedInvoice = this.invoices.find(
          (inv) =>
            eq(inv.id) ||
            eq(inv.invoice_number) ||
            (tx.metadata?.invoiceNumber && inv.invoice_number.toUpperCase() === String(tx.metadata.invoiceNumber).toUpperCase())
        );
        const receiptNo =
          tx.receipt_number ||
          tx.metadata?.receiptNo ||
          (linkedInvoice
            ? `RCT-${linkedInvoice.invoice_number.replace(/[^A-Za-z0-9]/g, '').slice(-8)}`
            : undefined) ||
          tx.internal_reference ||
          tx.reference ||
          tx.id;

        return {
          source: 'LEDGER_TRANSACTION',
          transactionId: tx.id,
          receiptNumber: receiptNo,
          internalReference: tx.internal_reference || tx.reference || tx.id,
          providerReference: tx.provider_reference || undefined,
          invoiceNumber: linkedInvoice?.invoice_number || tx.metadata?.invoiceNumber || undefined,
          rawStatus: tx.status,
          status: normalizeStatus(tx.status),
          amount: Number(tx.amount) || 0,
          currency: tx.currency || 'KES',
          platformFee: tx.platform_fee,
          netAmount: tx.net_amount ?? Math.max(0, Number(tx.amount || 0) - Number(tx.platform_fee || 0)),
          purpose: String(tx.purpose || 'PAYMENT'),
          provider: String(tx.provider || 'mpesa').toUpperCase(),
          customerId: tx.customer_id,
          beneficiaryId: tx.beneficiary_id,
          payerName: tx.customer_name || 'Roomee Customer',
          payerPhone: tx.customer_phone,
          payerEmail: tx.customer_email,
          beneficiaryName: tx.beneficiary_name || 'Roomee Escrow',
          beneficiaryType: tx.beneficiary_type,
          propertyName: tx.metadata?.propertyTitle || resolvePropertyTitle(tx.property_id),
          unitId: tx.unit_id,
          billingPeriod: linkedInvoice?.billing_month || tx.metadata?.billingMonth,
          paidAt: tx.verified_at || tx.updated_at || tx.created_at,
          matchedField,
        };
      }
    }

    // 2. Rent Invoices (including synthesized RCT-<invoice> codes displayed in Tenant Portal)
    for (const inv of this.invoices) {
      const synthReceipt = `RCT-${inv.invoice_number.replace(/[^A-Za-z0-9]/g, '').slice(-8)}`;
      let matchedField: string | null = null;
      if (eq(synthReceipt)) matchedField = 'Receipt Number';
      else if (eq(inv.invoice_number)) matchedField = 'Invoice Number';
      else if (eq(inv.id)) matchedField = 'Invoice ID';
      else if (eq(`RM-TX-${inv.invoice_number}`)) matchedField = 'Transaction Reference';

      if (matchedField) {
        const lease = this.leases.find((l) => l.id === inv.lease_id);
        const linkedTx = this.transactions.find(
          (t) =>
            t.metadata?.invoiceId === inv.id ||
            t.metadata?.invoiceNumber === inv.invoice_number ||
            (t.customer_id === inv.tenant_id && t.unit_id === inv.unit_id && t.purpose === 'RENT')
        );
        return {
          source: 'RENT_INVOICE',
          transactionId: linkedTx?.id || inv.id,
          receiptNumber: linkedTx?.receipt_number || synthReceipt,
          internalReference: linkedTx?.internal_reference || linkedTx?.reference || `RM-TX-${inv.invoice_number}`,
          providerReference: linkedTx?.provider_reference || undefined,
          invoiceNumber: inv.invoice_number,
          rawStatus: inv.status,
          status: normalizeStatus(inv.status),
          amount: Number(inv.amount_paid || inv.total_amount || 0),
          currency: 'KES',
          platformFee: linkedTx?.platform_fee ?? 0,
          netAmount: linkedTx?.net_amount ?? Number(inv.amount_paid || inv.total_amount || 0),
          purpose: 'RENT',
          provider: String(linkedTx?.provider || 'M-PESA').toUpperCase(),
          customerId: inv.tenant_id,
          beneficiaryId: lease?.landlord_id,
          payerName: inv.tenant_name || lease?.tenant_name || 'Roomee Tenant',
          payerPhone: lease?.tenant_phone,
          payerEmail: lease?.tenant_email,
          beneficiaryName: lease?.landlord_name || 'Verified Landlord',
          beneficiaryType: 'LANDLORD',
          propertyName: lease?.property_title || resolvePropertyTitle(inv.property_id),
          unitId: inv.unit_id,
          billingPeriod: inv.billing_month,
          paidAt: inv.paid_at || linkedTx?.verified_at || inv.created_at,
          matchedField,
        };
      }
    }

    // 3. Earner Payout Disbursements
    for (const po of this.payouts) {
      let matchedField: string | null = null;
      if (eq(po.id)) matchedField = 'Payout ID';
      else if (eq(po.reference)) matchedField = 'Payout Reference';
      else if (eq(po.provider_reference)) matchedField = 'Provider Reference';
      else if (eq(po.source_transaction_ref)) matchedField = 'Source Transaction Ref';

      if (matchedField) {
        return {
          source: 'EARNER_PAYOUT',
          transactionId: po.id,
          receiptNumber: po.reference,
          internalReference: po.reference,
          providerReference: po.provider_reference || undefined,
          rawStatus: po.status,
          status: normalizeStatus(po.status),
          amount: Number(po.amount) || 0,
          currency: po.currency || 'KES',
          platformFee: po.platform_fee_deducted,
          netAmount: Number(po.amount) || 0,
          purpose: String(po.purpose || 'PAYOUT'),
          provider: String(po.provider || 'MPESA_B2C').toUpperCase(),
          beneficiaryId: po.recipient_id,
          payerName: 'Roomee Disbursement Treasury',
          beneficiaryName: po.recipient_name,
          beneficiaryType: po.recipient_type,
          propertyName: po.property_title,
          unitId: po.unit_id,
          paidAt: po.settled_at || po.initiated_at,
          matchedField,
        };
      }
    }

    // 4. Roommate Split Settlements & Participant Contributions
    for (const grp of this.roommateSplitGroups) {
      if (eq(grp.id) || eq(grp.settled_to_landlord_ref)) {
        return {
          source: 'ROOMMATE_SPLIT',
          transactionId: grp.id,
          receiptNumber: grp.settled_to_landlord_ref || grp.id,
          internalReference: grp.settled_to_landlord_ref || grp.id,
          rawStatus: grp.consolidated_status,
          status:
            grp.consolidated_status === 'CONSOLIDATED_PAID'
              ? 'PAID'
              : grp.consolidated_status === 'PARTIAL'
              ? 'PARTIALLY_PAID'
              : 'PENDING',
          amount: Number(grp.total_collected || grp.total_rent || 0),
          currency: grp.currency || 'KES',
          purpose: 'ROOMMATE_RENT_SPLIT',
          provider: 'MPESA',
          customerId: grp.tenant_id,
          payerName: `${grp.participants.length} Roommate Contributors`,
          beneficiaryName: grp.property_title,
          beneficiaryType: 'LANDLORD',
          propertyName: grp.property_title,
          unitId: grp.unit_id,
          billingPeriod: grp.billing_month,
          paidAt: grp.settled_at || grp.updated_at || grp.created_at,
          matchedField: eq(grp.settled_to_landlord_ref) ? 'Settlement Reference' : 'Split Group ID',
        };
      }

      for (const part of grp.participants) {
        if (eq(part.payment_reference) || eq(part.provider_reference)) {
          return {
            source: 'ROOMMATE_SPLIT',
            transactionId: part.id,
            receiptNumber: part.payment_reference || part.provider_reference || part.id,
            internalReference: part.payment_reference || part.id,
            providerReference: part.provider_reference || undefined,
            rawStatus: part.share_status,
            status: normalizeStatus(part.share_status),
            amount: Number(part.paid_amount ?? part.calculated_amount) || 0,
            currency: grp.currency || 'KES',
            purpose: 'ROOMMATE_RENT_SPLIT',
            provider: String(part.preferred_channel || 'MPESA').toUpperCase(),
            payerName: part.name,
            payerPhone: part.phone,
            payerEmail: part.email,
            beneficiaryName: grp.property_title,
            beneficiaryType: 'LANDLORD',
            propertyName: grp.property_title,
            unitId: grp.unit_id,
            billingPeriod: grp.billing_month,
            paidAt: part.paid_at || grp.updated_at || grp.created_at,
            matchedField: eq(part.provider_reference) ? 'Provider Reference' : 'Participant Reference',
          };
        }
      }
    }

    // 5. Refunds
    for (const rf of this.refunds) {
      if (eq(rf.id) || eq(rf.refund_reference) || eq(rf.original_transaction_ref)) {
        return {
          source: 'REFUND',
          transactionId: rf.id,
          receiptNumber: rf.refund_reference,
          internalReference: rf.refund_reference,
          providerReference: rf.original_transaction_ref,
          rawStatus: rf.status,
          status: rf.status === 'COMPLETED' ? 'REFUNDED' : normalizeStatus(rf.status),
          amount: Number(rf.amount) || 0,
          currency: rf.currency || 'KES',
          purpose: 'REFUND',
          provider: String(rf.provider || 'MPESA').toUpperCase(),
          customerId: rf.customer_id,
          payerName: 'Roomee Escrow Treasury',
          beneficiaryName: rf.customer_name,
          beneficiaryType: 'HUNTER',
          paidAt: rf.settled_at || rf.created_at,
          matchedField: 'Refund Reference',
        };
      }
    }

    return null;
  }
}

export const financeRepository = new FinanceRepositoryInMemory();
