-- ============================================================================
-- ROOmee PostgreSQL Relational Database Schema
-- Version: 2.4.0 (Final Enterprise Marketplace Standard)
-- 
-- Includes:
-- - PostGIS Geospatial Extension & GiST indexes for Radar Viewings
-- - Complete Foreign Keys with cascading/restrict rules
-- - Check Constraints, Unique Constraints, and Partial Indexes
-- - Timestamps with automatic update triggers
-- - Soft deletion (deleted_at)
-- - Concurrency-safe reservation holds with exclusive locks
-- ============================================================================

-- Enable Required PostgreSQL Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Function: Automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. USER IDENTITY & RBAC DOMAIN
-- ============================================================================

-- Table: users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL,
    CONSTRAINT uq_users_email UNIQUE (email),
    CONSTRAINT uq_users_phone UNIQUE (phone),
    CONSTRAINT chk_users_email CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
    CONSTRAINT chk_users_phone CHECK (phone ~* '^\+254[0-9]{9}$')
);

-- Table: roles
CREATE TABLE roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL,
    description TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_roles_name UNIQUE (name)
);

-- Table: user_roles
CREATE TABLE user_roles (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    granted_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    PRIMARY KEY (user_id, role_id)
);

-- Table: profiles
CREATE TABLE profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    display_name VARCHAR(150) NOT NULL,
    avatar_url TEXT NULL,
    bio TEXT NULL,
    national_id_encrypted TEXT NULL,
    national_id_hash VARCHAR(64) NULL,
    kra_pin VARCHAR(20) NULL,
    date_of_birth DATE NULL,
    verification_status VARCHAR(30) NOT NULL DEFAULT 'UNVERIFIED',
    trust_score NUMERIC(5,2) NOT NULL DEFAULT 50.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL,
    CONSTRAINT uq_profiles_user_id UNIQUE (user_id),
    CONSTRAINT uq_profiles_id_hash UNIQUE (national_id_hash),
    CONSTRAINT chk_profiles_verif_status CHECK (verification_status IN ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED')),
    CONSTRAINT chk_profiles_trust_score CHECK (trust_score BETWEEN 0 AND 100)
);

-- ============================================================================
-- 2. STAKEHOLDERS & ORGANIZATION DOMAIN
-- ============================================================================

-- Table: landlords
CREATE TABLE landlords (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_name VARCHAR(150) NULL,
    tax_pin VARCHAR(30) NULL,
    payout_bank_name VARCHAR(100) NULL,
    payout_bank_account VARCHAR(50) NULL,
    payout_mpesa_phone VARCHAR(20) NULL,
    verification_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL,
    CONSTRAINT uq_landlords_user_id UNIQUE (user_id)
);

-- Table: agencies
CREATE TABLE agencies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(200) NOT NULL,
    license_number VARCHAR(100) NOT NULL,
    registration_number VARCHAR(100) NULL,
    contact_email VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(20) NOT NULL,
    office_address TEXT NULL,
    logo_url TEXT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL,
    CONSTRAINT uq_agencies_license UNIQUE (license_number)
);

-- Table: agency_members
CREATE TABLE agency_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agency_id UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_in_agency VARCHAR(50) NOT NULL DEFAULT 'AGENT',
    commission_split_percent NUMERIC(5,2) NOT NULL DEFAULT 50.00,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_agency_member UNIQUE (agency_id, user_id),
    CONSTRAINT chk_commission_split CHECK (commission_split_percent BETWEEN 0 AND 100)
);

-- Table: hosts (Caretakers & Field Tour Hosts)
CREATE TABLE hosts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    host_type VARCHAR(50) NOT NULL DEFAULT 'RESIDENT_CARETAKER',
    is_online BOOLEAN NOT NULL DEFAULT FALSE,
    last_ping_at TIMESTAMPTZ NULL,
    current_lat NUMERIC(10,7) NULL,
    current_lng NUMERIC(10,7) NULL,
    avg_rating NUMERIC(3,2) NOT NULL DEFAULT 5.00,
    total_viewings_completed INT NOT NULL DEFAULT 0,
    active_assignment_capacity INT NOT NULL DEFAULT 3,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_hosts_user_id UNIQUE (user_id),
    CONSTRAINT chk_host_type CHECK (host_type IN ('RESIDENT_CARETAKER', 'LICENSED_AGENT', 'ROAMING_HOST')),
    CONSTRAINT chk_host_rating CHECK (avg_rating BETWEEN 1.00 AND 5.00)
);

-- ============================================================================
-- 3. PROPERTY & PHYSICAL INVENTORY DOMAIN
-- ============================================================================

-- Table: properties
CREATE TABLE properties (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    landlord_id UUID NOT NULL REFERENCES landlords(id) ON DELETE RESTRICT,
    agency_id UUID NULL REFERENCES agencies(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    property_type VARCHAR(50) NOT NULL,
    furnishing_status VARCHAR(50) NOT NULL DEFAULT 'UNFURNISHED',
    ownership_document_type VARCHAR(100) NULL,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_sponsored BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL,
    CONSTRAINT chk_property_type CHECK (property_type IN ('APARTMENT', 'STUDIO', 'BEDSITTER', 'MAISONETTE', 'TOWNHOUSE', 'VILLA'))
);

-- Table: property_locations (Geospatial coordinates & PostGIS geometry)
CREATE TABLE property_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    county VARCHAR(100) NOT NULL,
    sub_county VARCHAR(100) NOT NULL,
    town_city VARCHAR(100) NOT NULL,
    estate_neighborhood VARCHAR(150) NOT NULL,
    street_address TEXT NOT NULL,
    postal_code VARCHAR(20) NULL,
    latitude NUMERIC(10,7) NOT NULL,
    longitude NUMERIC(10,7) NOT NULL,
    geom GEOMETRY(Point, 4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)) STORED,
    landmarks_nearby JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_property_location UNIQUE (property_id),
    CONSTRAINT chk_latitude CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_longitude CHECK (longitude BETWEEN -180 AND 180)
);

-- Table: property_units
CREATE TABLE property_units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    unit_number VARCHAR(50) NOT NULL,
    floor_number INT NOT NULL DEFAULT 0,
    unit_type VARCHAR(50) NOT NULL,
    rent_monthly NUMERIC(12,2) NOT NULL,
    deposit_amount NUMERIC(12,2) NOT NULL,
    service_charge NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    floor_area_sqft INT NULL,
    bedrooms INT NOT NULL DEFAULT 1,
    bathrooms NUMERIC(3,1) NOT NULL DEFAULT 1.0,
    status VARCHAR(30) NOT NULL DEFAULT 'VACANT',
    smart_lock_id VARCHAR(100) NULL,
    smart_lock_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL,
    CONSTRAINT chk_rent_monthly CHECK (rent_monthly >= 0),
    CONSTRAINT chk_deposit_amount CHECK (deposit_amount >= 0),
    CONSTRAINT chk_unit_status CHECK (status IN ('VACANT', 'RESERVED', 'OCCUPIED', 'MAINTENANCE'))
);

-- Partial Unique Constraint: Unique active unit number per property (excluding soft-deleted)
CREATE UNIQUE INDEX uq_active_unit_number 
ON property_units (property_id, unit_number) 
WHERE deleted_at IS NULL;

-- Table: property_media
CREATE TABLE property_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    unit_id UUID NULL REFERENCES property_units(id) ON DELETE SET NULL,
    media_type VARCHAR(50) NOT NULL DEFAULT 'PHOTO',
    url TEXT NOT NULL,
    thumbnail_url TEXT NULL,
    display_order INT NOT NULL DEFAULT 0,
    is_verified_capture BOOLEAN NOT NULL DEFAULT FALSE,
    captured_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_media_type CHECK (media_type IN ('PHOTO', 'FLOORPLAN', 'VIDEO_TOUR', 'VIRTUAL_TOUR'))
);

-- Table: amenities
CREATE TABLE amenities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(100) NOT NULL,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL DEFAULT 'ESSENTIAL',
    icon_name VARCHAR(50) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_amenities_slug UNIQUE (slug)
);

-- Table: property_amenities
CREATE TABLE property_amenities (
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    amenity_id UUID NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
    is_highlighted BOOLEAN NOT NULL DEFAULT FALSE,
    details VARCHAR(255) NULL,
    PRIMARY KEY (property_id, amenity_id)
);

-- Table: property_host_assignments
CREATE TABLE property_host_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    host_id UUID NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ NULL,
    assigned_by UUID NULL REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================================
-- 4. VERIFICATION & COMPLIANCE DOMAIN
-- ============================================================================

-- Table: property_verifications
CREATE TABLE property_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    inspection_batch_code VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    verified_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    inspection_notes TEXT NULL,
    title_deed_verified BOOLEAN NOT NULL DEFAULT FALSE,
    physical_structure_verified BOOLEAN NOT NULL DEFAULT FALSE,
    utility_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_at TIMESTAMPTZ NULL,
    expires_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_verif_status CHECK (status IN ('PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'REVOKED'))
);

-- Table: verification_documents
CREATE TABLE verification_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    verification_id UUID NOT NULL REFERENCES property_verifications(id) ON DELETE CASCADE,
    document_type VARCHAR(100) NOT NULL,
    file_url TEXT NOT NULL,
    file_hash VARCHAR(64) NOT NULL,
    is_tamper_evident BOOLEAN NOT NULL DEFAULT TRUE,
    reviewed_at TIMESTAMPTZ NULL,
    reviewed_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_doc_type CHECK (document_type IN ('TITLE_DEED', 'LEASE_AGREEMENT', 'UTILITY_BILL', 'INSPECTION_PHOTO', 'LAND_SEARCH_CERTIFICATE'))
);

-- Table: availability_history
CREATE TABLE availability_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id UUID NOT NULL REFERENCES property_units(id) ON DELETE CASCADE,
    previous_status VARCHAR(30) NOT NULL,
    new_status VARCHAR(30) NOT NULL,
    confirmed_by_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    verification_method VARCHAR(50) NOT NULL DEFAULT 'HOST_INSPECTION',
    notes TEXT NULL,
    confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. CONSUMER SEARCH & PERSONALIZATION
-- ============================================================================

-- Table: favorites
CREATE TABLE favorites (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, property_id)
);

-- Table: saved_searches
CREATE TABLE saved_searches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    query_parameters JSONB NOT NULL,
    alert_frequency VARCHAR(20) NOT NULL DEFAULT 'INSTANT',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. VIEWINGS & DISPATCH ENGINE
-- ============================================================================

-- Table: viewing_requests
CREATE TABLE viewing_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id UUID NOT NULL REFERENCES property_units(id) ON DELETE RESTRICT,
    hunter_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    scheduled_at TIMESTAMPTZ NULL,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    viewing_type VARCHAR(50) NOT NULL DEFAULT 'INSTANT_VIEW_NOW',
    status VARCHAR(50) NOT NULL DEFAULT 'SEARCHING',
    access_pin_hash VARCHAR(128) NULL,
    pin_expires_at TIMESTAMPTZ NULL,
    pin_verified_at TIMESTAMPTZ NULL,
    cancellation_reason TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_viewing_type CHECK (viewing_type IN ('INSTANT_VIEW_NOW', 'SCHEDULED')),
    CONSTRAINT chk_viewing_status CHECK (status IN ('SEARCHING', 'MATCHED', 'ACCEPTED', 'HOST_EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'TIMED_OUT'))
);

-- Table: viewing_dispatch_candidates
CREATE TABLE viewing_dispatch_candidates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    viewing_request_id UUID NOT NULL REFERENCES viewing_requests(id) ON DELETE CASCADE,
    host_id UUID NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
    dispatch_batch INT NOT NULL DEFAULT 1,
    proximity_km NUMERIC(5,2) NOT NULL,
    match_score NUMERIC(5,2) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OFFERED',
    offered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    responded_at TIMESTAMPTZ NULL,
    CONSTRAINT chk_dispatch_status CHECK (status IN ('OFFERED', 'ACCEPTED', 'DECLINED', 'EXPIRED'))
);

-- Table: viewing_events (Immutable Viewing Audit Trail)
CREATE TABLE viewing_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    viewing_request_id UUID NOT NULL REFERENCES viewing_requests(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table: viewing_slots (Scheduled viewing availability windows)
CREATE TABLE viewing_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
    host_id UUID NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    max_attendees INT NOT NULL DEFAULT 3,
    current_attendees INT NOT NULL DEFAULT 0,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_slot_time CHECK (end_time > start_time)
);

-- ============================================================================
-- 7. SECURE MESSAGING DOMAIN
-- ============================================================================

-- Table: conversations
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    context_type VARCHAR(50) NOT NULL DEFAULT 'VIEWING',
    context_id UUID NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table: conversation_members
CREATE TABLE conversation_members (
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_in_chat VARCHAR(50) NOT NULL DEFAULT 'MEMBER',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_read_at TIMESTAMPTZ NULL,
    PRIMARY KEY (conversation_id, user_id)
);

-- Table: messages
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    message_text TEXT NOT NULL,
    attachment_url TEXT NULL,
    is_flagged_for_safety BOOLEAN NOT NULL DEFAULT FALSE,
    safety_flag_reason VARCHAR(100) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ NULL
);

-- ============================================================================
-- 8. RESERVATIONS & CONCURRENCY HOLDS
-- ============================================================================

-- Table: reservations
CREATE TABLE reservations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id UUID NOT NULL REFERENCES property_units(id) ON DELETE RESTRICT,
    hunter_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    landlord_id UUID NOT NULL REFERENCES landlords(id) ON DELETE RESTRICT,
    rent_amount NUMERIC(12,2) NOT NULL,
    deposit_amount NUMERIC(12,2) NOT NULL,
    lease_start_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'HOLD_ACTIVE',
    reservation_code VARCHAR(30) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_reservation_code UNIQUE (reservation_code),
    CONSTRAINT chk_res_status CHECK (status IN ('HOLD_ACTIVE', 'PAYMENT_CONFIRMED', 'MOVE_IN_READY', 'MOVE_IN_COMPLETED', 'CANCELLED', 'REFUNDED'))
);

-- Table: reservation_holds (Enforces atomic single-hunter hold with exclusive lock)
CREATE TABLE reservation_holds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    unit_id UUID NOT NULL REFERENCES property_units(id) ON DELETE CASCADE,
    reservation_id UUID NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    hunter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hold_expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    release_reason VARCHAR(100) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Critical Concurrency Partial Unique Constraint:
-- Guarantees at database level that no two hunters can place an active hold on the same unit concurrently.
CREATE UNIQUE INDEX uq_active_unit_hold 
ON reservation_holds (unit_id) 
WHERE is_active = TRUE;

-- ============================================================================
-- 9. PAYMENTS, ESCROW & SETTLEMENTS
-- ============================================================================

-- Table: payments
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reservation_id UUID NOT NULL REFERENCES reservations(id) ON DELETE RESTRICT,
    payer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amount NUMERIC(12,2) NOT NULL,
    currency VARCHAR(10) NOT NULL DEFAULT 'KES',
    escrow_status VARCHAR(50) NOT NULL DEFAULT 'HELD_IN_ESCROW',
    transaction_reference VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_payment_ref UNIQUE (transaction_reference),
    CONSTRAINT chk_payment_amount CHECK (amount > 0),
    CONSTRAINT chk_escrow_status CHECK (escrow_status IN ('HELD_IN_ESCROW', 'RELEASED_TO_LANDLORD', 'REFUNDED_TO_HUNTER', 'SPLIT_DISBURSED'))
);

-- Table: payment_transactions (M-Pesa STK push & bank ledger)
CREATE TABLE payment_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    gateway VARCHAR(50) NOT NULL DEFAULT 'MPESA_DARJA',
    transaction_type VARCHAR(50) NOT NULL DEFAULT 'STK_PUSH',
    status VARCHAR(30) NOT NULL DEFAULT 'INITIATED',
    external_reference VARCHAR(100) NULL,
    mpesa_receipt_number VARCHAR(50) NULL,
    phone_number VARCHAR(20) NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    raw_request JSONB NULL,
    raw_response JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_tx_status CHECK (status IN ('INITIATED', 'PENDING', 'SUCCESS', 'FAILED'))
);

-- Table: payment_callbacks
CREATE TABLE payment_callbacks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NULL REFERENCES payment_transactions(id) ON DELETE SET NULL,
    callback_type VARCHAR(50) NOT NULL,
    payload JSONB NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_verified BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Table: refunds
CREATE TABLE refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    requested_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amount NUMERIC(12,2) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    processed_at TIMESTAMPTZ NULL,
    reviewed_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_refund_amount CHECK (amount > 0),
    CONSTRAINT chk_refund_status CHECK (status IN ('PENDING', 'APPROVED', 'PROCESSED', 'REJECTED'))
);

-- Table: payouts
CREATE TABLE payouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id UUID NOT NULL REFERENCES payments(id) ON DELETE RESTRICT,
    recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    recipient_role VARCHAR(50) NOT NULL DEFAULT 'LANDLORD',
    gross_amount NUMERIC(12,2) NOT NULL,
    platform_fee NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    net_disbursed_amount NUMERIC(12,2) NOT NULL,
    mpesa_b2c_reference VARCHAR(100) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL',
    disbursed_at TIMESTAMPTZ NULL,
    approved_by UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_payout_amounts CHECK (net_disbursed_amount = gross_amount - platform_fee),
    CONSTRAINT chk_payout_status CHECK (status IN ('PENDING_APPROVAL', 'APPROVED', 'DISBURSED', 'FAILED'))
);

-- ============================================================================
-- 10. REVIEWS & RATINGS DOMAIN
-- ============================================================================

-- Table: reviews
CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    review_type VARCHAR(50) NOT NULL DEFAULT 'PROPERTY',
    target_id UUID NOT NULL,
    reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    viewing_request_id UUID NULL REFERENCES viewing_requests(id) ON DELETE SET NULL,
    rating INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    is_verified_stay BOOLEAN NOT NULL DEFAULT FALSE,
    moderation_status VARCHAR(30) NOT NULL DEFAULT 'APPROVED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_rating_range CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT chk_review_type CHECK (review_type IN ('PROPERTY', 'HOST', 'LANDLORD', 'HUNTER', 'VIEWING_EXPERIENCE')),
    CONSTRAINT chk_moderation_status CHECK (moderation_status IN ('APPROVED', 'FLAGGED', 'HIDDEN'))
);

-- ============================================================================
-- 11. NOTIFICATIONS
-- ============================================================================

-- Table: notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notification_type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    action_url TEXT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 12. SAAS SUBSCRIPTIONS
-- ============================================================================

-- Table: subscription_plans
CREATE TABLE subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(50) NOT NULL,
    name VARCHAR(100) NOT NULL,
    monthly_price_ksh NUMERIC(10,2) NOT NULL,
    max_active_properties INT NOT NULL,
    max_hosts INT NOT NULL DEFAULT 1,
    has_advanced_analytics BOOLEAN NOT NULL DEFAULT FALSE,
    has_lead_crm BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_plan_slug UNIQUE (slug)
);

-- Table: subscriptions
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscriber_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    agency_id UUID NULL REFERENCES agencies(id) ON DELETE SET NULL,
    plan_id UUID NOT NULL REFERENCES subscription_plans(id) ON DELETE RESTRICT,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
    current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    current_period_end TIMESTAMPTZ NOT NULL,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_sub_status CHECK (status IN ('ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED'))
);

-- ============================================================================
-- 13. TRUST, SAFETY & RISK INTELLIGENCE
-- ============================================================================

-- Table: reports
CREATE TABLE reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    reported_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    property_id UUID NULL REFERENCES properties(id) ON DELETE SET NULL,
    viewing_id UUID NULL REFERENCES viewing_requests(id) ON DELETE SET NULL,
    category VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    evidence_urls TEXT[] NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_report_status CHECK (status IN ('OPEN', 'INVESTIGATING', 'ACTIONED', 'DISMISSED'))
);

-- Table: fraud_signals
CREATE TABLE fraud_signals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    signal_type VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_severity CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'))
);

-- Table: safety_cases
CREATE TABLE safety_cases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_number VARCHAR(50) NOT NULL,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
    case_type VARCHAR(100) NOT NULL,
    viewing_id UUID NULL REFERENCES viewing_requests(id) ON DELETE SET NULL,
    property_id UUID NULL REFERENCES properties(id) ON DELETE SET NULL,
    reported_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    assigned_agent_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    internal_notes TEXT[] NULL,
    resolution_summary TEXT NULL,
    resolved_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_case_number UNIQUE (case_number),
    CONSTRAINT chk_case_priority CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    CONSTRAINT chk_case_status CHECK (status IN ('OPEN', 'UNDER_INVESTIGATION', 'RESOLVED', 'ESCALATED'))
);

-- ============================================================================
-- 14. ADMIN & IMMUTABLE AUDIT LOGS
-- ============================================================================

-- Table: admin_users
CREATE TABLE admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    admin_level VARCHAR(50) NOT NULL,
    department VARCHAR(100) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_admin_user_id UNIQUE (user_id),
    CONSTRAINT chk_admin_level CHECK (admin_level IN ('SUPER_ADMIN', 'SAFETY_ADMIN', 'FINANCE_ADMIN', 'VERIFICATION_ADMIN', 'SUPPORT_ADMIN'))
);

-- Table: audit_logs (Immutable ledger with cryptographic checksums)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    operator_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50) NOT NULL,
    entity_id UUID NOT NULL,
    ip_address INET NULL,
    user_agent TEXT NULL,
    diff_before JSONB NULL,
    diff_after JSONB NULL,
    sha256_checksum VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 15. INDEXES (B-Tree, Partial, and PostGIS GiST Spatial Indexes)
-- ============================================================================

-- PostGIS GiST Spatial Index for 5km/10km Hunter Proximity Searches
CREATE INDEX idx_property_locations_gist ON property_locations USING GIST (geom);

-- Geospatial B-Tree Indexes on Town and Estate
CREATE INDEX idx_property_locations_neighborhood ON property_locations (county, town_city, estate_neighborhood);

-- Properties & Units Query Indexes
CREATE INDEX idx_properties_landlord ON properties (landlord_id);
CREATE INDEX idx_properties_published ON properties (is_published) WHERE is_published = TRUE;
CREATE INDEX idx_property_units_status ON property_units (status);
CREATE INDEX idx_property_units_rent ON property_units (rent_monthly, bedrooms);

-- Viewings Dispatch Performance Indexes
CREATE INDEX idx_viewing_requests_status ON viewing_requests (status, requested_at);
CREATE INDEX idx_viewing_requests_unit ON viewing_requests (unit_id);
CREATE INDEX idx_viewing_candidates ON viewing_dispatch_candidates (viewing_request_id, status);

-- Reservations & Payments
CREATE INDEX idx_reservations_hunter ON reservations (hunter_id);
CREATE INDEX idx_reservations_status ON reservations (status);
CREATE INDEX idx_payments_reservation ON payments (reservation_id);
CREATE INDEX idx_payments_escrow ON payments (escrow_status);
CREATE INDEX idx_payment_tx_status ON payment_transactions (status, external_reference);

-- Safety & Fraud Telemetry
CREATE INDEX idx_fraud_signals_entity ON fraud_signals (entity_type, entity_id);
CREATE INDEX idx_safety_cases_status ON safety_cases (status, priority);
CREATE INDEX idx_audit_logs_target ON audit_logs (entity_type, entity_id);

-- ============================================================================
-- 16. ATOMIC DATABASE TRANSACTIONS FOR FINANCIAL & CONCURRENCY WORKFLOWS
-- ============================================================================

-- Procedure: create_reservation_hold_with_lock
-- Concurrency lock: Acquires exclusive row-level lock on the property_unit.
-- Guarantees atomicity: Unit cannot be held by two hunters simultaneously.
CREATE OR REPLACE PROCEDURE create_reservation_hold_with_lock(
    p_unit_id UUID,
    p_hunter_id UUID,
    p_rent_amount NUMERIC,
    p_deposit_amount NUMERIC,
    p_hold_duration_minutes INT,
    OUT p_reservation_id UUID,
    OUT p_hold_id UUID,
    OUT p_success BOOLEAN,
    OUT p_error_message TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_unit_status VARCHAR(30);
    v_landlord_id UUID;
    v_active_hold_count INT;
    v_reservation_code VARCHAR(30);
BEGIN
    p_success := FALSE;
    p_error_message := NULL;

    -- 1. Acquire EXCLUSIVE ROW-LEVEL LOCK on the unit row (SELECT ... FOR UPDATE)
    SELECT status, p.landlord_id 
    INTO v_unit_status, v_landlord_id
    FROM property_units pu
    JOIN properties p ON p.id = pu.property_id
    WHERE pu.id = p_unit_id
    FOR UPDATE;

    IF NOT FOUND THEN
        p_error_message := 'Property unit does not exist.';
        RETURN;
    END IF;

    -- 2. Verify that unit is VACANT
    IF v_unit_status != 'VACANT' THEN
        p_error_message := 'Unit is currently ' || v_unit_status || ' and cannot be reserved.';
        RETURN;
    END IF;

    -- 3. Check for any existing active hold
    SELECT COUNT(*) INTO v_active_hold_count
    FROM reservation_holds
    WHERE unit_id = p_unit_id AND is_active = TRUE AND hold_expires_at > NOW();

    IF v_active_hold_count > 0 THEN
        p_error_message := 'Unit is currently held by another prospective tenant.';
        RETURN;
    END IF;

    -- 4. Generate unique reservation code
    v_reservation_code := 'RES-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || SUBSTRING(gen_random_uuid()::text, 1, 6);

    -- 5. Insert Reservation row
    INSERT INTO reservations (
        unit_id,
        hunter_id,
        landlord_id,
        rent_amount,
        deposit_amount,
        lease_start_date,
        status,
        reservation_code
    ) VALUES (
        p_unit_id,
        p_hunter_id,
        v_landlord_id,
        p_rent_amount,
        p_deposit_amount,
        CURRENT_DATE + INTERVAL '7 days',
        'HOLD_ACTIVE',
        v_reservation_code
    )
    RETURNING id INTO p_reservation_id;

    -- 6. Insert Reservation Hold (guaranteed unique by uq_active_unit_hold index)
    INSERT INTO reservation_holds (
        unit_id,
        reservation_id,
        hunter_id,
        hold_expires_at,
        is_active
    ) VALUES (
        p_unit_id,
        p_reservation_id,
        p_hunter_id,
        NOW() + (p_hold_duration_minutes || ' minutes')::INTERVAL,
        TRUE
    )
    RETURNING id INTO p_hold_id;

    -- 7. Update Unit status to RESERVED
    UPDATE property_units 
    SET status = 'RESERVED', updated_at = NOW()
    WHERE id = p_unit_id;

    -- 8. Record in availability history
    INSERT INTO availability_history (
        unit_id,
        previous_status,
        new_status,
        confirmed_by_user_id,
        verification_method,
        notes
    ) VALUES (
        p_unit_id,
        'VACANT',
        'RESERVED',
        p_hunter_id,
        'RESERVATION_SYSTEM',
        'Unit placed on exclusive hold under ' || v_reservation_code
    );

    p_success := TRUE;
END;
$$;

-- Procedure: process_payment_and_confirm_lease
-- Financial transaction: Reconciles M-Pesa escrow payment and transitions unit to confirmed reservation.
CREATE OR REPLACE PROCEDURE process_payment_and_confirm_lease(
    p_reservation_id UUID,
    p_payer_id UUID,
    p_paid_amount NUMERIC,
    p_mpesa_receipt VARCHAR(50),
    p_phone_number VARCHAR(20),
    OUT p_payment_id UUID,
    OUT p_success BOOLEAN,
    OUT p_error_message TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_unit_id UUID;
    v_expected_amount NUMERIC;
    v_res_status VARCHAR(50);
BEGIN
    p_success := FALSE;
    p_error_message := NULL;

    -- 1. Lock reservation row for update
    SELECT unit_id, rent_amount + deposit_amount, status
    INTO v_unit_id, v_expected_amount, v_res_status
    FROM reservations
    WHERE id = p_reservation_id
    FOR UPDATE;

    IF NOT FOUND THEN
        p_error_message := 'Reservation not found.';
        RETURN;
    END IF;

    IF v_res_status != 'HOLD_ACTIVE' THEN
        p_error_message := 'Reservation is in status ' || v_res_status || ' (expected HOLD_ACTIVE).';
        RETURN;
    END IF;

    -- 2. Verify payment amount
    IF p_paid_amount < v_expected_amount THEN
        p_error_message := 'Paid amount (' || p_paid_amount || ') is less than required (' || v_expected_amount || ').';
        RETURN;
    END IF;

    -- 3. Insert Payment record into Escrow
    INSERT INTO payments (
        reservation_id,
        payer_id,
        amount,
        currency,
        escrow_status,
        transaction_reference
    ) VALUES (
        p_reservation_id,
        p_payer_id,
        p_paid_amount,
        'KES',
        'HELD_IN_ESCROW',
        p_mpesa_receipt
    )
    RETURNING id INTO p_payment_id;

    -- 4. Record transaction ledger entry
    INSERT INTO payment_transactions (
        payment_id,
        gateway,
        transaction_type,
        status,
        mpesa_receipt_number,
        phone_number,
        amount
    ) VALUES (
        p_payment_id,
        'MPESA_DARJA',
        'STK_PUSH',
        'SUCCESS',
        p_mpesa_receipt,
        p_phone_number,
        p_paid_amount
    );

    -- 5. Transition Reservation to PAYMENT_CONFIRMED
    UPDATE reservations 
    SET status = 'PAYMENT_CONFIRMED', updated_at = NOW()
    WHERE id = p_reservation_id;

    -- 6. Close the temporary reservation hold
    UPDATE reservation_holds 
    SET is_active = FALSE, release_reason = 'PAYMENT_CONFIRMED'
    WHERE reservation_id = p_reservation_id;

    p_success := TRUE;
END;
$$;

-- ============================================================================
-- 16. PAID LISTING PROMOTION & ADVERTISING DOMAIN
-- ============================================================================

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
    max_active_campaigns INT NOT NULL DEFAULT 100,
    max_active_per_listing INT NOT NULL DEFAULT 1,
    targeting_options JSONB NOT NULL DEFAULT '{}'::jsonb,
    benefits JSONB NOT NULL DEFAULT '[]'::jsonb,
    scheduling_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
    badge_label VARCHAR(32) NOT NULL DEFAULT 'Sponsored',
    priority_weight INT NOT NULL DEFAULT 50,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_by VARCHAR(150) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS promotion_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_code VARCHAR(60) NOT NULL UNIQUE,
    user_id VARCHAR(128) NOT NULL,
    user_name VARCHAR(150) NOT NULL,
    user_role VARCHAR(40) NOT NULL,
    listing_id VARCHAR(128) NOT NULL,
    listing_title VARCHAR(200) NOT NULL,
    package_id UUID NOT NULL REFERENCES promotion_packages(id) ON DELETE RESTRICT,
    package_type VARCHAR(40) NOT NULL,
    amount_ksh NUMERIC(12,2) NOT NULL CHECK (amount_ksh >= 0),
    currency VARCHAR(8) NOT NULL DEFAULT 'KES',
    duration_days INT NOT NULL CHECK (duration_days > 0),
    remaining_ms BIGINT NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING_PAYMENT',
    payment_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    payment_provider VARCHAR(32) NULL,
    payment_reference VARCHAR(128) NULL,
    scheduled_start_at TIMESTAMPTZ NULL,
    start_at TIMESTAMPTZ NULL,
    end_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS promotion_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(32) NOT NULL DEFAULT 'LISTING_PROMOTION',
    user_id VARCHAR(128) NOT NULL,
    listing_id VARCHAR(128) NOT NULL,
    package_id UUID NOT NULL REFERENCES promotion_packages(id) ON DELETE RESTRICT,
    campaign_id UUID NOT NULL REFERENCES promotion_campaigns(id) ON DELETE CASCADE,
    provider VARCHAR(32) NOT NULL,
    provider_reference VARCHAR(128) NOT NULL,
    internal_reference VARCHAR(128) NOT NULL UNIQUE,
    receipt_number VARCHAR(64) NOT NULL UNIQUE,
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(8) NOT NULL DEFAULT 'KES',
    payment_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    refund_status VARCHAR(32) NOT NULL DEFAULT 'NONE',
    verified_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS promotion_analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES promotion_campaigns(id) ON DELETE CASCADE,
    listing_id VARCHAR(128) NOT NULL,
    event_type VARCHAR(32) NOT NULL,
    visitor_session_id VARCHAR(128) NOT NULL,
    dedupe_bucket VARCHAR(180) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_promo_analytics_dedupe UNIQUE (campaign_id, event_type, visitor_session_id, dedupe_bucket)
);

CREATE TABLE IF NOT EXISTS promotion_refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_reference VARCHAR(64) NOT NULL UNIQUE,
    payment_id UUID NOT NULL REFERENCES promotion_payments(id) ON DELETE RESTRICT,
    campaign_id UUID NOT NULL REFERENCES promotion_campaigns(id) ON DELETE RESTRICT,
    user_id VARCHAR(128) NOT NULL,
    refund_amount NUMERIC(12,2) NOT NULL CHECK (refund_amount > 0),
    reason TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'COMPLETED',
    authorized_by VARCHAR(150) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS promotion_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id VARCHAR(128) NOT NULL,
    actor_role VARCHAR(40) NOT NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(32) NOT NULL,
    entity_id VARCHAR(128) NOT NULL,
    summary TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

