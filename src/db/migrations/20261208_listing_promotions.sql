-- ============================================================================
-- Migration: 20261208_listing_promotions.sql
-- ROOMEE Paid Listing Promotion & Advertising System
-- Backward-compatible additive migration (preserves existing tables/records)
-- ============================================================================

-- 1. Promotion Packages (Admin-configurable pricing, durations, rules)
CREATE TABLE IF NOT EXISTS promotion_packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    package_code VARCHAR(80) NOT NULL UNIQUE,
    package_type VARCHAR(40) NOT NULL,
    name VARCHAR(120) NOT NULL,
    tagline VARCHAR(200) NULL,
    description TEXT NOT NULL,
    price_ksh NUMERIC(12,2) NOT NULL CHECK (price_ksh >= 0),
    currency VARCHAR(8) NOT NULL DEFAULT 'KES',
    is_example_pricing BOOLEAN NOT NULL DEFAULT TRUE,
    duration_days INT NOT NULL CHECK (duration_days > 0 AND duration_days <= 365),
    available_placements JSONB NOT NULL DEFAULT '[]'::jsonb,
    eligibility_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
    max_active_campaigns INT NOT NULL DEFAULT 100 CHECK (max_active_campaigns >= 1),
    max_active_per_listing INT NOT NULL DEFAULT 1 CHECK (max_active_per_listing >= 1),
    targeting_options JSONB NOT NULL DEFAULT '{}'::jsonb,
    benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
    scheduling_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
    badge_label VARCHAR(32) NOT NULL DEFAULT 'Sponsored',
    priority_weight INT NOT NULL DEFAULT 50,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by VARCHAR(150) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_promo_package_type CHECK (
        package_type IN ('BOOSTED_LISTING', 'FEATURED_LISTING', 'PREMIUM_SPOTLIGHT', 'HOMEPAGE_FEATURE', 'CUSTOM_CAMPAIGN')
    ),
    CONSTRAINT chk_promo_badge_label CHECK (badge_label IN ('Sponsored', 'Featured', 'Promoted'))
);

-- 2. Global Promotion Settings & Policies (Admin-controlled limits, terms, refund policy)
CREATE TABLE IF NOT EXISTS promotion_settings (
    id VARCHAR(50) PRIMARY KEY DEFAULT 'global',
    max_sponsored_per_search INT NOT NULL DEFAULT 2,
    max_homepage_featured_slots INT NOT NULL DEFAULT 4,
    max_carousel_slots INT NOT NULL DEFAULT 6,
    max_nearby_sponsored_slots INT NOT NULL DEFAULT 2,
    max_sponsored_map_markers INT NOT NULL DEFAULT 4,
    require_verified_listing BOOLEAN NOT NULL DEFAULT TRUE,
    require_published_listing BOOLEAN NOT NULL DEFAULT TRUE,
    auto_pause_on_suspension BOOLEAN NOT NULL DEFAULT TRUE,
    refund_policy_hours_before_start INT NOT NULL DEFAULT 24,
    refund_policy_partial_after_activation BOOLEAN NOT NULL DEFAULT FALSE,
    refund_policy_summary TEXT NOT NULL,
    promotion_terms_text TEXT NOT NULL,
    anti_manipulation_disclosure TEXT NOT NULL,
    expiring_soon_notice_hours INT NOT NULL DEFAULT 24,
    scheduler_timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    updated_by VARCHAR(150) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Promotion Campaigns (Lifecycle state machine + remaining paid duration tracking)
CREATE TABLE IF NOT EXISTS promotion_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_code VARCHAR(60) NOT NULL UNIQUE,
    user_id VARCHAR(128) NOT NULL,
    user_name VARCHAR(150) NOT NULL,
    user_role VARCHAR(40) NOT NULL,
    listing_id VARCHAR(128) NOT NULL,
    listing_title VARCHAR(200) NOT NULL,
    listing_county VARCHAR(100) NULL,
    listing_neighborhood VARCHAR(120) NULL,
    listing_property_type VARCHAR(64) NULL,
    listing_purpose VARCHAR(16) NOT NULL DEFAULT 'RENT',
    package_id UUID NOT NULL REFERENCES promotion_packages(id) ON DELETE RESTRICT,
    package_name VARCHAR(120) NOT NULL,
    package_type VARCHAR(40) NOT NULL,
    placements JSONB NOT NULL DEFAULT '[]'::jsonb,
    targeting JSONB NOT NULL DEFAULT '{}'::jsonb,
    amount_ksh NUMERIC(12,2) NOT NULL CHECK (amount_ksh >= 0),
    currency VARCHAR(8) NOT NULL DEFAULT 'KES',
    duration_days INT NOT NULL CHECK (duration_days > 0),
    remaining_ms BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING_PAYMENT',
    status_reason TEXT NULL,
    payment_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    payment_provider VARCHAR(32) NULL,
    payment_reference VARCHAR(128) NULL,
    terms_accepted_at TIMESTAMPTZ NOT NULL,
    scheduled_start_at TIMESTAMPTZ NULL,
    start_at TIMESTAMPTZ NULL,
    end_at TIMESTAMPTZ NULL,
    paused_at TIMESTAMPTZ NULL,
    cancelled_at TIMESTAMPTZ NULL,
    rejected_at TIMESTAMPTZ NULL,
    refunded_at TIMESTAMPTZ NULL,
    rejection_reason TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_promo_campaign_status CHECK (
        status IN (
            'DRAFT', 'PENDING_PAYMENT', 'PAYMENT_PROCESSING', 'SCHEDULED',
            'ACTIVE', 'PAUSED', 'EXPIRED', 'CANCELLED', 'REJECTED', 'REFUNDED'
        )
    ),
    CONSTRAINT chk_promo_campaign_purpose CHECK (listing_purpose IN ('RENT', 'BUY', 'BNB'))
);

CREATE INDEX IF NOT EXISTS idx_promo_campaigns_user ON promotion_campaigns (user_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_promo_campaigns_listing ON promotion_campaigns (listing_id, status);
CREATE INDEX IF NOT EXISTS idx_promo_campaigns_scheduler ON promotion_campaigns (status, start_at, end_at);

-- Prevent multiple simultaneous ACTIVE campaigns on the same listing unless multi-slot allowed
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_campaign_per_listing
ON promotion_campaigns (listing_id, package_id)
WHERE status = 'ACTIVE';

-- 4. Dedicated LISTING_PROMOTION Payments Ledger (Strictly isolated from Rent/Deposits/Sales/Host Earnings)
CREATE TABLE IF NOT EXISTS promotion_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(32) NOT NULL DEFAULT 'LISTING_PROMOTION' CHECK (category = 'LISTING_PROMOTION'),
    user_id VARCHAR(128) NOT NULL,
    user_name VARCHAR(150) NOT NULL,
    user_role VARCHAR(40) NOT NULL,
    listing_id VARCHAR(128) NOT NULL,
    package_id UUID NOT NULL REFERENCES promotion_packages(id) ON DELETE RESTRICT,
    campaign_id UUID NOT NULL REFERENCES promotion_campaigns(id) ON DELETE CASCADE,
    provider VARCHAR(32) NOT NULL CHECK (provider IN ('mpesa', 'payhero', 'paystack', 'dpopay')),
    provider_reference VARCHAR(128) NOT NULL,
    internal_reference VARCHAR(128) NOT NULL UNIQUE,
    receipt_number VARCHAR(64) NOT NULL UNIQUE,
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(8) NOT NULL DEFAULT 'KES',
    payment_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    refund_status VARCHAR(32) NOT NULL DEFAULT 'NONE',
    refund_amount NUMERIC(12,2) NULL DEFAULT 0,
    failure_reason TEXT NULL,
    verified_at TIMESTAMPTZ NULL,
    refunded_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_promo_payments_campaign ON promotion_payments (campaign_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_promo_payments_provider_ref ON promotion_payments (provider, provider_reference);

-- 5. Promotion Analytics Events (Session-deduplicated real events)
CREATE TABLE IF NOT EXISTS promotion_analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES promotion_campaigns(id) ON DELETE CASCADE,
    listing_id VARCHAR(128) NOT NULL,
    event_type VARCHAR(32) NOT NULL CHECK (
        event_type IN ('IMPRESSION', 'LISTING_VIEW', 'ENQUIRY', 'VIEW_NOW_REQUEST', 'VIEWING_BOOKING', 'FAVORITE_SAVE')
    ),
    visitor_session_id VARCHAR(128) NOT NULL,
    placement_surface VARCHAR(64) NULL,
    dedupe_bucket VARCHAR(180) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_promo_event_dedupe UNIQUE (campaign_id, event_type, visitor_session_id, dedupe_bucket)
);

CREATE INDEX IF NOT EXISTS idx_promo_analytics_campaign_day ON promotion_analytics_events (campaign_id, created_at DESC);

-- 6. Promotion Refunds & Disputes
CREATE TABLE IF NOT EXISTS promotion_refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_reference VARCHAR(64) NOT NULL UNIQUE,
    payment_id UUID NOT NULL REFERENCES promotion_payments(id) ON DELETE RESTRICT,
    campaign_id UUID NOT NULL REFERENCES promotion_campaigns(id) ON DELETE RESTRICT,
    user_id VARCHAR(128) NOT NULL,
    listing_id VARCHAR(128) NOT NULL,
    provider VARCHAR(32) NOT NULL,
    original_amount NUMERIC(12,2) NOT NULL,
    refund_amount NUMERIC(12,2) NOT NULL CHECK (refund_amount > 0),
    currency VARCHAR(8) NOT NULL DEFAULT 'KES',
    reason TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('PENDING', 'APPROVED', 'COMPLETED', 'REJECTED')),
    requested_by VARCHAR(150) NOT NULL,
    authorized_by VARCHAR(150) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ NULL
);

-- 7. Promotion Audit Logs (Immutable Admin & System Trail)
CREATE TABLE IF NOT EXISTS promotion_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id VARCHAR(128) NOT NULL,
    actor_name VARCHAR(150) NOT NULL,
    actor_role VARCHAR(40) NOT NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(32) NOT NULL CHECK (entity_type IN ('PACKAGE', 'CAMPAIGN', 'PAYMENT', 'REFUND', 'SETTINGS')),
    entity_id VARCHAR(128) NOT NULL,
    summary TEXT NOT NULL,
    before_state JSONB NULL,
    after_state JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_promo_audit_entity ON promotion_audit_logs (entity_type, entity_id, created_at DESC);

-- 8. Row-Level Security Policies (PostgreSQL RLS)
ALTER TABLE promotion_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE promotion_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE promotion_refunds ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS promo_campaigns_owner_isolation ON promotion_campaigns;
CREATE POLICY promo_campaigns_owner_isolation ON promotion_campaigns
    FOR SELECT USING (
        user_id = current_setting('app.current_user_id', true)
        OR current_setting('app.current_user_role', true) IN ('SUPER_ADMIN', 'FINANCE_ADMIN')
    );

DROP POLICY IF EXISTS promo_payments_owner_isolation ON promotion_payments;
CREATE POLICY promo_payments_owner_isolation ON promotion_payments
    FOR SELECT USING (
        user_id = current_setting('app.current_user_id', true)
        OR current_setting('app.current_user_role', true) IN ('SUPER_ADMIN', 'FINANCE_ADMIN')
    );
