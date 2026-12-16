/**
 * Roomee PostgreSQL Relational Schema & Transactional Query Engine
 * 
 * Defines TypeScript interfaces, table specifications, check constraints,
 * indexes, foreign key relationships, and atomic database transaction procedures
 * for all 41 tables across the 15 core domains.
 */

export interface ColumnDefinition {
  name: string;
  type: string;
  isPrimary?: boolean;
  isNullable?: boolean;
  isUnique?: boolean;
  defaultValue?: string;
  foreignKey?: {
    targetTable: string;
    targetColumn: string;
    onDelete: 'CASCADE' | 'RESTRICT' | 'SET NULL';
  };
  checkConstraint?: string;
  description: string;
}

export interface TableSpecification {
  tableName: string;
  domain: string;
  description: string;
  columns: ColumnDefinition[];
  indexes: Array<{
    name: string;
    type: 'BTREE' | 'GIST_SPATIAL' | 'PARTIAL_UNIQUE' | 'HASH';
    columns: string[];
    isUnique?: boolean;
    predicate?: string;
  }>;
  hasSoftDelete: boolean;
  hasAuditTrigger: boolean;
}

// ----------------------------------------------------------------------------
// Core Table Specifications Registry (All 41 tables in 15 domains)
// ----------------------------------------------------------------------------

export const ROOmee_DATABASE_TABLES: TableSpecification[] = [
  // DOMAIN 1: User Identity & RBAC
  {
    tableName: 'users',
    domain: '1. User Identity & RBAC',
    description: 'Core user credentials, authenticated contact details, and account status.',
    hasSoftDelete: true,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Unique user identifier' },
      { name: 'email', type: 'VARCHAR(255)', isUnique: true, checkConstraint: 'Valid RFC 5322 Email', description: 'Unique login email' },
      { name: 'phone', type: 'VARCHAR(20)', isUnique: true, checkConstraint: 'E.164 Kenyan Format (^\\+254[0-9]{9}$)', description: 'Primary phone for M-Pesa STK' },
      { name: 'password_hash', type: 'VARCHAR(255)', description: 'Argon2id / bcrypt password digest' },
      { name: 'is_active', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Account operational status' },
      { name: 'is_verified', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'National ID KYC flag' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Registration timestamp' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last profile update timestamp' },
      { name: 'deleted_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Soft-deletion timestamp' },
    ],
    indexes: [
      { name: 'uq_users_email', type: 'BTREE', columns: ['email'], isUnique: true },
      { name: 'uq_users_phone', type: 'BTREE', columns: ['phone'], isUnique: true },
      { name: 'idx_users_active', type: 'BTREE', columns: ['is_active'] },
    ],
  },
  {
    tableName: 'roles',
    domain: '1. User Identity & RBAC',
    description: 'System roles governing permissions (Hunter, Landlord, Caretaker, Agent, Admins).',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Role identifier' },
      { name: 'name', type: 'VARCHAR(50)', isUnique: true, description: 'Role name key (e.g. LANDLORD, CARETAKER)' },
      { name: 'description', type: 'TEXT', isNullable: true, description: 'Jurisdiction and authority scope' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Role creation timestamp' },
    ],
    indexes: [{ name: 'uq_roles_name', type: 'BTREE', columns: ['name'], isUnique: true }],
  },
  {
    tableName: 'profiles',
    domain: '1. User Identity & RBAC',
    description: 'Extended personal, KYC identification, and trust reputation data.',
    hasSoftDelete: true,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Profile identifier' },
      { name: 'user_id', type: 'UUID', isUnique: true, foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Linked user record' },
      { name: 'display_name', type: 'VARCHAR(150)', description: 'Full legal name / business name' },
      { name: 'avatar_url', type: 'TEXT', isNullable: true, description: 'Profile picture CDN URL' },
      { name: 'national_id_hash', type: 'VARCHAR(64)', isUnique: true, isNullable: true, description: 'Cryptographic SHA-256 for de-duplication' },
      { name: 'kra_pin', type: 'VARCHAR(20)', isNullable: true, description: 'Kenya Revenue Authority PIN' },
      { name: 'verification_status', type: 'VARCHAR(30)', defaultValue: "'UNVERIFIED'", checkConstraint: "IN ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED')", description: 'KYC status' },
      { name: 'trust_score', type: 'NUMERIC(5,2)', defaultValue: '50.00', checkConstraint: 'trust_score BETWEEN 0 AND 100', description: 'Platform reliability score' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Creation date' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last modified date' },
      { name: 'deleted_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Soft delete' },
    ],
    indexes: [
      { name: 'uq_profiles_user_id', type: 'BTREE', columns: ['user_id'], isUnique: true },
      { name: 'uq_profiles_id_hash', type: 'BTREE', columns: ['national_id_hash'], isUnique: true },
    ],
  },

  // DOMAIN 2: Stakeholders & Organization
  {
    tableName: 'landlords',
    domain: '2. Stakeholders & Organization',
    description: 'Property owners registered to list inventory and receive escrow settlements.',
    hasSoftDelete: true,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Landlord profile identifier' },
      { name: 'user_id', type: 'UUID', isUnique: true, foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Linked user' },
      { name: 'company_name', type: 'VARCHAR(150)', isNullable: true, description: 'Registered real estate entity' },
      { name: 'tax_pin', type: 'VARCHAR(30)', isNullable: true, description: 'Corporate KRA tax PIN' },
      { name: 'payout_bank_name', type: 'VARCHAR(100)', isNullable: true, description: 'Primary bank name' },
      { name: 'payout_bank_account', type: 'VARCHAR(50)', isNullable: true, description: 'Bank account number' },
      { name: 'payout_mpesa_phone', type: 'VARCHAR(20)', isNullable: true, description: 'M-Pesa B2C disbursement phone' },
      { name: 'verification_status', type: 'VARCHAR(30)', defaultValue: "'PENDING'", description: 'Title deed verification state' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Creation timestamp' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last updated' },
      { name: 'deleted_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Soft delete' },
    ],
    indexes: [{ name: 'uq_landlords_user_id', type: 'BTREE', columns: ['user_id'], isUnique: true }],
  },
  {
    tableName: 'agencies',
    domain: '2. Stakeholders & Organization',
    description: 'Estate agency firms managing teams of licensed agents.',
    hasSoftDelete: true,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Agency identifier' },
      { name: 'name', type: 'VARCHAR(200)', description: 'Agency legal business name' },
      { name: 'license_number', type: 'VARCHAR(100)', isUnique: true, description: 'EARB Real Estate Board license number' },
      { name: 'contact_email', type: 'VARCHAR(255)', description: 'Primary agency email' },
      { name: 'contact_phone', type: 'VARCHAR(20)', description: 'Official office telephone' },
      { name: 'office_address', type: 'TEXT', isNullable: true, description: 'Physical office address' },
      { name: 'is_active', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Compliance status' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Onboarded timestamp' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last update' },
      { name: 'deleted_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Soft delete' },
    ],
    indexes: [{ name: 'uq_agencies_license', type: 'BTREE', columns: ['license_number'], isUnique: true }],
  },
  {
    tableName: 'agency_members',
    domain: '2. Stakeholders & Organization',
    description: 'Agents and staff affiliated with an estate agency.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Member identifier' },
      { name: 'agency_id', type: 'UUID', foreignKey: { targetTable: 'agencies', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Parent agency' },
      { name: 'user_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Agent user account' },
      { name: 'role_in_agency', type: 'VARCHAR(50)', defaultValue: "'AGENT'", description: 'Title (PRINCIPAL, SENIOR_AGENT, AGENT)' },
      { name: 'commission_split_percent', type: 'NUMERIC(5,2)', defaultValue: '50.00', checkConstraint: 'BETWEEN 0 AND 100', description: 'Commission percentage split' },
      { name: 'is_active', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Active member flag' },
      { name: 'joined_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Affiliation date' },
    ],
    indexes: [{ name: 'uq_agency_member', type: 'BTREE', columns: ['agency_id', 'user_id'], isUnique: true }],
  },
  {
    tableName: 'hosts',
    domain: '2. Stakeholders & Organization',
    description: 'Resident caretakers and field agents authorized to conduct physical tours.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Host identifier' },
      { name: 'user_id', type: 'UUID', isUnique: true, foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'User account' },
      { name: 'host_type', type: 'VARCHAR(50)', defaultValue: "'RESIDENT_CARETAKER'", checkConstraint: "IN ('RESIDENT_CARETAKER', 'LICENSED_AGENT', 'ROAMING_HOST')", description: 'Host category' },
      { name: 'is_online', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Real-time standby dispatch status' },
      { name: 'last_ping_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'GPS heartbeat recency' },
      { name: 'current_lat', type: 'NUMERIC(10,7)', isNullable: true, description: 'Current latitude for dispatch' },
      { name: 'current_lng', type: 'NUMERIC(10,7)', isNullable: true, description: 'Current longitude for dispatch' },
      { name: 'avg_rating', type: 'NUMERIC(3,2)', defaultValue: '5.00', checkConstraint: 'avg_rating BETWEEN 1.00 AND 5.00', description: 'Historical tour rating' },
      { name: 'total_viewings_completed', type: 'INT', defaultValue: '0', description: 'Tour count' },
      { name: 'active_assignment_capacity', type: 'INT', defaultValue: '3', description: 'Concurrent tour limit' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Onboarded timestamp' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last state change' },
    ],
    indexes: [
      { name: 'uq_hosts_user_id', type: 'BTREE', columns: ['user_id'], isUnique: true },
      { name: 'idx_hosts_online', type: 'BTREE', columns: ['is_online', 'last_ping_at'] },
    ],
  },

  // DOMAIN 3: Property & Physical Inventory
  {
    tableName: 'properties',
    domain: '3. Property & Inventory',
    description: 'Master building / compound entities containing rental units.',
    hasSoftDelete: true,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Property identifier' },
      { name: 'landlord_id', type: 'UUID', foreignKey: { targetTable: 'landlords', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Property owner' },
      { name: 'agency_id', type: 'UUID', isNullable: true, foreignKey: { targetTable: 'agencies', targetColumn: 'id', onDelete: 'SET NULL' }, description: 'Listing agency' },
      { name: 'title', type: 'VARCHAR(200)', description: 'Marketplace listing headline' },
      { name: 'description', type: 'TEXT', description: 'Property overview and amenities summary' },
      { name: 'property_type', type: 'VARCHAR(50)', checkConstraint: "IN ('APARTMENT', 'STUDIO', 'BEDSITTER', 'MAISONETTE', 'TOWNHOUSE', 'VILLA')", description: 'Structural architecture' },
      { name: 'furnishing_status', type: 'VARCHAR(50)', defaultValue: "'UNFURNISHED'", description: 'Furnishing state' },
      { name: 'is_published', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Live marketplace search visibility' },
      { name: 'is_verified', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Physical 4-pillar inspection passed' },
      { name: 'is_sponsored', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Commercial ad placement flag' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Created date' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last modified date' },
      { name: 'deleted_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Soft delete' },
    ],
    indexes: [
      { name: 'idx_properties_landlord', type: 'BTREE', columns: ['landlord_id'] },
      { name: 'idx_properties_published', type: 'BTREE', columns: ['is_published'], predicate: 'is_published = TRUE' },
    ],
  },
  {
    tableName: 'property_locations',
    domain: '3. Property & Inventory',
    description: 'PostGIS spatial coordinates, administrative boundaries, and street addresses.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Location identifier' },
      { name: 'property_id', type: 'UUID', isUnique: true, foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Associated property' },
      { name: 'county', type: 'VARCHAR(100)', description: 'County (Nairobi, Kiambu, Machakos)' },
      { name: 'sub_county', type: 'VARCHAR(100)', description: 'Sub-County administrative area' },
      { name: 'town_city', type: 'VARCHAR(100)', description: 'Urban centre' },
      { name: 'estate_neighborhood', type: 'VARCHAR(150)', description: 'Estate or neighborhood name' },
      { name: 'street_address', type: 'TEXT', description: 'Street name, plot number, road' },
      { name: 'latitude', type: 'NUMERIC(10,7)', checkConstraint: 'latitude BETWEEN -90 AND 90', description: 'Decimal latitude' },
      { name: 'longitude', type: 'NUMERIC(10,7)', checkConstraint: 'longitude BETWEEN -180 AND 180', description: 'Decimal longitude' },
      { name: 'geom', type: 'GEOMETRY(Point, 4326)', description: 'PostGIS spatial geometry point generated from (lng, lat)' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Created timestamp' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Updated timestamp' },
    ],
    indexes: [
      { name: 'idx_property_locations_gist', type: 'GIST_SPATIAL', columns: ['geom'] },
      { name: 'idx_property_locations_neighborhood', type: 'BTREE', columns: ['county', 'town_city', 'estate_neighborhood'] },
    ],
  },
  {
    tableName: 'property_units',
    domain: '3. Property & Inventory',
    description: 'Individual rentable units, pricing, door numbers, locks, and vacancy states.',
    hasSoftDelete: true,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Unit identifier' },
      { name: 'property_id', type: 'UUID', foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Parent property' },
      { name: 'unit_number', type: 'VARCHAR(50)', description: 'Door number (e.g. Unit 4B, Apt 102)' },
      { name: 'floor_number', type: 'INT', defaultValue: '0', description: 'Building floor' },
      { name: 'unit_type', type: 'VARCHAR(50)', description: 'Type (1 Bedroom, Studio, 2 Bed)' },
      { name: 'rent_monthly', type: 'NUMERIC(12,2)', checkConstraint: 'rent_monthly >= 0', description: 'Monthly rent in KES' },
      { name: 'deposit_amount', type: 'NUMERIC(12,2)', checkConstraint: 'deposit_amount >= 0', description: 'Required holding deposit in KES' },
      { name: 'service_charge', type: 'NUMERIC(10,2)', defaultValue: '0.00', description: 'Monthly service charge' },
      { name: 'floor_area_sqft', type: 'INT', isNullable: true, description: 'Square footage' },
      { name: 'bedrooms', type: 'INT', defaultValue: '1', description: 'Bedroom count' },
      { name: 'bathrooms', type: 'NUMERIC(3,1)', defaultValue: '1.0', description: 'Bathroom count' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'VACANT'", checkConstraint: "IN ('VACANT', 'RESERVED', 'OCCUPIED', 'MAINTENANCE')", description: 'Live availability state' },
      { name: 'smart_lock_id', type: 'VARCHAR(100)', isNullable: true, description: 'Keyless IoT smartlock hardware ID' },
      { name: 'smart_lock_enabled', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Instant self-tour hardware enabled' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Creation timestamp' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last modified timestamp' },
      { name: 'deleted_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Soft delete timestamp' },
    ],
    indexes: [
      { name: 'uq_active_unit_number', type: 'PARTIAL_UNIQUE', columns: ['property_id', 'unit_number'], predicate: 'deleted_at IS NULL' },
      { name: 'idx_property_units_status', type: 'BTREE', columns: ['status'] },
      { name: 'idx_property_units_rent', type: 'BTREE', columns: ['rent_monthly', 'bedrooms'] },
    ],
  },
  {
    tableName: 'property_media',
    domain: '3. Property & Inventory',
    description: 'High-resolution photography, virtual tours, and floorplan captures.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Media identifier' },
      { name: 'property_id', type: 'UUID', foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Property' },
      { name: 'unit_id', type: 'UUID', isNullable: true, foreignKey: { targetTable: 'property_units', targetColumn: 'id', onDelete: 'SET NULL' }, description: 'Optional specific unit' },
      { name: 'media_type', type: 'VARCHAR(50)', defaultValue: "'PHOTO'", checkConstraint: "IN ('PHOTO', 'FLOORPLAN', 'VIDEO_TOUR', 'VIRTUAL_TOUR')", description: 'Asset type' },
      { name: 'url', type: 'TEXT', description: 'Encrypted Cloud Storage CDN URL' },
      { name: 'display_order', type: 'INT', defaultValue: '0', description: 'Carousel sorting index' },
      { name: 'is_verified_capture', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Geo-stamped verified photo' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Upload timestamp' },
    ],
    indexes: [{ name: 'idx_property_media_order', type: 'BTREE', columns: ['property_id', 'display_order'] }],
  },
  {
    tableName: 'amenities',
    domain: '3. Property & Inventory',
    description: 'Standardized physical and community amenities dictionary.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Amenity identifier' },
      { name: 'slug', type: 'VARCHAR(100)', isUnique: true, description: 'Slug (e.g. borehole_water, highspeed_fiber)' },
      { name: 'name', type: 'VARCHAR(150)', description: 'Human label' },
      { name: 'category', type: 'VARCHAR(50)', defaultValue: "'ESSENTIAL'", description: 'Grouping (ESSENTIAL, UTILITIES, SECURITY)' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Creation date' },
    ],
    indexes: [{ name: 'uq_amenities_slug', type: 'BTREE', columns: ['slug'], isUnique: true }],
  },
  {
    tableName: 'property_amenities',
    domain: '3. Property & Inventory',
    description: 'Join table associating properties with specific confirmed amenities.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'property_id', type: 'UUID', isPrimary: true, foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Property' },
      { name: 'amenity_id', type: 'UUID', isPrimary: true, foreignKey: { targetTable: 'amenities', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Amenity' },
      { name: 'is_highlighted', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Feature in card summary' },
    ],
    indexes: [],
  },

  // DOMAIN 4: Host Assignments & Operations
  {
    tableName: 'property_host_assignments',
    domain: '4. Host Operations',
    description: 'Assigns caretakers and agents to manage physical viewings at specific properties.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Assignment identifier' },
      { name: 'property_id', type: 'UUID', foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Property' },
      { name: 'host_id', type: 'UUID', foreignKey: { targetTable: 'hosts', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Assigned caretaker or host' },
      { name: 'is_primary', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Primary responder flag' },
      { name: 'assigned_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Assignment start date' },
      { name: 'revoked_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'De-assignment timestamp' },
    ],
    indexes: [{ name: 'idx_host_assignments', type: 'BTREE', columns: ['property_id', 'host_id'] }],
  },

  // DOMAIN 5: Verification & Compliance
  {
    tableName: 'property_verifications',
    domain: '5. Verification & Compliance',
    description: '4-Pillar physical property verification inspection audits and approvals.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Verification audit identifier' },
      { name: 'property_id', type: 'UUID', foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Property audited' },
      { name: 'inspection_batch_code', type: 'VARCHAR(50)', description: 'Field batch identifier' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'PENDING'", checkConstraint: "IN ('PENDING', 'IN_PROGRESS', 'APPROVED', 'REJECTED', 'REVOKED')", description: 'Decision state' },
      { name: 'title_deed_verified', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Land Registry title check passed' },
      { name: 'physical_structure_verified', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'On-site physical inspection passed' },
      { name: 'utility_verified', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Water/power utility accounts verified' },
      { name: 'verified_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Approval timestamp' },
      { name: 'expires_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Annual re-inspection expiry' },
    ],
    indexes: [{ name: 'idx_property_verif_status', type: 'BTREE', columns: ['status'] }],
  },
  {
    tableName: 'verification_documents',
    domain: '5. Verification & Compliance',
    description: 'Immutable legal ownership deeds and land search records.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Document identifier' },
      { name: 'verification_id', type: 'UUID', foreignKey: { targetTable: 'property_verifications', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Verification audit' },
      { name: 'document_type', type: 'VARCHAR(100)', checkConstraint: "IN ('TITLE_DEED', 'LEASE_AGREEMENT', 'UTILITY_BILL', 'INSPECTION_PHOTO', 'LAND_SEARCH_CERTIFICATE')", description: 'Document type' },
      { name: 'file_url', type: 'TEXT', description: 'Encrypted storage URI' },
      { name: 'file_hash', type: 'VARCHAR(64)', description: 'SHA-256 tamper-evident integrity hash' },
      { name: 'is_tamper_evident', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Cryptographic match flag' },
    ],
    indexes: [{ name: 'idx_verif_doc_type', type: 'BTREE', columns: ['verification_id', 'document_type'] }],
  },
  {
    tableName: 'availability_history',
    domain: '5. Verification & Compliance',
    description: 'Immutable ledger tracking vacancy transitions and caretaker confirmation timestamps.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Audit log identifier' },
      { name: 'unit_id', type: 'UUID', foreignKey: { targetTable: 'property_units', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Audited unit' },
      { name: 'previous_status', type: 'VARCHAR(30)', description: 'Prior state' },
      { name: 'new_status', type: 'VARCHAR(30)', description: 'New state (VACANT, RESERVED, OCCUPIED)' },
      { name: 'confirmed_by_user_id', type: 'UUID', isNullable: true, foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'SET NULL' }, description: 'Operator' },
      { name: 'verification_method', type: 'VARCHAR(50)', defaultValue: "'HOST_INSPECTION'", description: 'Source (HOST_INSPECTION, SMARTLOCK_PING, RESERVATION_SYSTEM)' },
      { name: 'confirmed_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Timestamp' },
    ],
    indexes: [{ name: 'idx_avail_history_unit', type: 'BTREE', columns: ['unit_id', 'confirmed_at'] }],
  },

  // DOMAIN 6: Consumer Discovery
  {
    tableName: 'favorites',
    domain: '6. Consumer Discovery',
    description: 'Hunter bookmarked properties.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'user_id', type: 'UUID', isPrimary: true, foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Hunter' },
      { name: 'property_id', type: 'UUID', isPrimary: true, foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Property' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Saved date' },
    ],
    indexes: [],
  },
  {
    tableName: 'saved_searches',
    domain: '6. Consumer Discovery',
    description: 'Saved hunter search criteria with notification alert triggers.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Identifier' },
      { name: 'user_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Hunter' },
      { name: 'name', type: 'VARCHAR(150)', description: 'Search label' },
      { name: 'query_parameters', type: 'JSONB', description: 'Location, budget, layout filters' },
      { name: 'alert_frequency', type: 'VARCHAR(20)', defaultValue: "'INSTANT'", description: 'Frequency' },
      { name: 'is_active', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Active alert' },
    ],
    indexes: [{ name: 'idx_saved_searches_user', type: 'BTREE', columns: ['user_id'] }],
  },

  // DOMAIN 7: Viewings & Dispatch Engine
  {
    tableName: 'viewing_requests',
    domain: '7. Viewings & Dispatch',
    description: 'Instant View Now dispatches and scheduled viewing appointments.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Viewing identifier' },
      { name: 'unit_id', type: 'UUID', foreignKey: { targetTable: 'property_units', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Unit' },
      { name: 'hunter_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Prospective tenant' },
      { name: 'viewing_type', type: 'VARCHAR(50)', defaultValue: "'INSTANT_VIEW_NOW'", checkConstraint: "IN ('INSTANT_VIEW_NOW', 'SCHEDULED')", description: 'Tour modality' },
      { name: 'status', type: 'VARCHAR(50)', defaultValue: "'SEARCHING'", checkConstraint: "IN ('SEARCHING', 'MATCHED', 'ACCEPTED', 'HOST_EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'TIMED_OUT')", description: 'State machine status' },
      { name: 'access_pin_hash', type: 'VARCHAR(128)', isNullable: true, description: 'Hashed 4-digit check-in PIN' },
      { name: 'pin_expires_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'PIN TTL' },
      { name: 'pin_verified_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Arrival unlock timestamp' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Request created' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last state change' },
    ],
    indexes: [
      { name: 'idx_viewing_requests_status', type: 'BTREE', columns: ['status', 'created_at'] },
      { name: 'idx_viewing_requests_unit', type: 'BTREE', columns: ['unit_id'] },
    ],
  },
  {
    tableName: 'viewing_dispatch_candidates',
    domain: '7. Viewings & Dispatch',
    description: 'Ranked candidate hosts offered a live viewing dispatch.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Candidate identifier' },
      { name: 'viewing_request_id', type: 'UUID', foreignKey: { targetTable: 'viewing_requests', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Viewing request' },
      { name: 'host_id', type: 'UUID', foreignKey: { targetTable: 'hosts', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Offered host' },
      { name: 'proximity_km', type: 'NUMERIC(5,2)', description: 'Geofence distance' },
      { name: 'match_score', type: 'NUMERIC(5,2)', description: 'Match score' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'OFFERED'", checkConstraint: "IN ('OFFERED', 'ACCEPTED', 'DECLINED', 'EXPIRED')", description: 'Response' },
    ],
    indexes: [{ name: 'idx_viewing_candidates', type: 'BTREE', columns: ['viewing_request_id', 'status'] }],
  },
  {
    tableName: 'viewing_events',
    domain: '7. Viewings & Dispatch',
    description: 'Immutable event log recording exact physical tour telemetry and state changes.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Event identifier' },
      { name: 'viewing_request_id', type: 'UUID', foreignKey: { targetTable: 'viewing_requests', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Viewing' },
      { name: 'event_type', type: 'VARCHAR(100)', description: 'Event tag (HOST_ACCEPTED, HOST_ARRIVED, PIN_VALIDATED, COMPLETED)' },
      { name: 'payload', type: 'JSONB', defaultValue: "'{}'::jsonb", description: 'Structured telemetry payload' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Event timestamp' },
    ],
    indexes: [{ name: 'idx_viewing_events_request', type: 'BTREE', columns: ['viewing_request_id', 'created_at'] }],
  },
  {
    tableName: 'viewing_slots',
    domain: '7. Viewings & Dispatch',
    description: 'Preset recurring or custom viewing windows for scheduled appointments.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Slot identifier' },
      { name: 'property_id', type: 'UUID', foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Property' },
      { name: 'host_id', type: 'UUID', foreignKey: { targetTable: 'hosts', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Host' },
      { name: 'start_time', type: 'TIMESTAMPTZ', description: 'Slot start' },
      { name: 'end_time', type: 'TIMESTAMPTZ', checkConstraint: 'end_time > start_time', description: 'Slot end' },
      { name: 'max_attendees', type: 'INT', defaultValue: '3', description: 'Capacity' },
      { name: 'is_available', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Availability' },
    ],
    indexes: [{ name: 'idx_viewing_slots_time', type: 'BTREE', columns: ['property_id', 'start_time'] }],
  },

  // DOMAIN 8: Secure Messaging
  {
    tableName: 'conversations',
    domain: '8. Secure Messaging',
    description: 'In-app chat threads bound to specific viewing, lease, or support contexts.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Conversation identifier' },
      { name: 'context_type', type: 'VARCHAR(50)', defaultValue: "'VIEWING'", description: 'Context (VIEWING, RESERVATION, SUPPORT)' },
      { name: 'context_id', type: 'UUID', isNullable: true, description: 'Bound entity identifier' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Created' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last active' },
    ],
    indexes: [{ name: 'idx_conv_context', type: 'BTREE', columns: ['context_type', 'context_id'] }],
  },
  {
    tableName: 'conversation_members',
    domain: '8. Secure Messaging',
    description: 'Participants authorized in a secure conversation.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'conversation_id', type: 'UUID', isPrimary: true, foreignKey: { targetTable: 'conversations', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Chat' },
      { name: 'user_id', type: 'UUID', isPrimary: true, foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Member user' },
      { name: 'role_in_chat', type: 'VARCHAR(50)', defaultValue: "'MEMBER'", description: 'Role (HUNTER, HOST, LANDLORD, SUPPORT)' },
      { name: 'joined_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Joined timestamp' },
    ],
    indexes: [],
  },
  {
    tableName: 'messages',
    domain: '8. Secure Messaging',
    description: 'Encrypted chat messages with automated off-platform solicitation filter tags.',
    hasSoftDelete: true,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Message identifier' },
      { name: 'conversation_id', type: 'UUID', foreignKey: { targetTable: 'conversations', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Parent conversation' },
      { name: 'sender_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Sender' },
      { name: 'message_text', type: 'TEXT', description: 'Message content' },
      { name: 'is_flagged_for_safety', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Safety keyword match flag' },
      { name: 'safety_flag_reason', type: 'VARCHAR(100)', isNullable: true, description: 'Flag reason (e.g. SUSPICIOUS_OFF_PLATFORM_PAYMENT)' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Timestamp' },
      { name: 'deleted_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Soft delete' },
    ],
    indexes: [{ name: 'idx_messages_conv', type: 'BTREE', columns: ['conversation_id', 'created_at'] }],
  },

  // DOMAIN 9: Reservations & Concurrency Holds
  {
    tableName: 'reservations',
    domain: '9. Reservations & Holds',
    description: 'Move-in reservations locking units upon verified payment.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Reservation identifier' },
      { name: 'unit_id', type: 'UUID', foreignKey: { targetTable: 'property_units', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Reserved unit' },
      { name: 'hunter_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Tenant' },
      { name: 'landlord_id', type: 'UUID', foreignKey: { targetTable: 'landlords', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Landlord' },
      { name: 'rent_amount', type: 'NUMERIC(12,2)', description: 'Monthly rent' },
      { name: 'deposit_amount', type: 'NUMERIC(12,2)', description: 'Holding deposit' },
      { name: 'lease_start_date', type: 'DATE', description: 'Target move-in' },
      { name: 'status', type: 'VARCHAR(50)', defaultValue: "'HOLD_ACTIVE'", checkConstraint: "IN ('HOLD_ACTIVE', 'PAYMENT_CONFIRMED', 'MOVE_IN_READY', 'MOVE_IN_COMPLETED', 'CANCELLED', 'REFUNDED')", description: 'Status' },
      { name: 'reservation_code', type: 'VARCHAR(30)', isUnique: true, description: 'Public lookup code (e.g. RES-20261025-A18)' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Created' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Updated' },
    ],
    indexes: [
      { name: 'uq_reservation_code', type: 'BTREE', columns: ['reservation_code'], isUnique: true },
      { name: 'idx_reservations_status', type: 'BTREE', columns: ['status'] },
    ],
  },
  {
    tableName: 'reservation_holds',
    domain: '9. Reservations & Holds',
    description: 'Exclusive lock table preventing concurrent double-booking of vacant units.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Hold identifier' },
      { name: 'unit_id', type: 'UUID', foreignKey: { targetTable: 'property_units', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Locked unit' },
      { name: 'reservation_id', type: 'UUID', foreignKey: { targetTable: 'reservations', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Reservation' },
      { name: 'hunter_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Holding hunter' },
      { name: 'hold_expires_at', type: 'TIMESTAMPTZ', description: 'Strict expiration timestamp (default 15m - 2h)' },
      { name: 'is_active', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Active hold flag' },
      { name: 'release_reason', type: 'VARCHAR(100)', isNullable: true, description: 'Reason for hold release (PAYMENT_CONFIRMED, EXPIRED, CANCELLED)' },
    ],
    indexes: [
      { name: 'uq_active_unit_hold', type: 'PARTIAL_UNIQUE', columns: ['unit_id'], predicate: 'is_active = TRUE' },
    ],
  },

  // DOMAIN 10: Payments, Escrow & Settlements
  {
    tableName: 'payments',
    domain: '10. Payments & Escrow',
    description: 'Master escrow ledger holding tenant funds until verified physical handover.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Payment identifier' },
      { name: 'reservation_id', type: 'UUID', foreignKey: { targetTable: 'reservations', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Reservation' },
      { name: 'payer_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Paying user' },
      { name: 'amount', type: 'NUMERIC(12,2)', checkConstraint: 'amount > 0', description: 'Total paid in KES' },
      { name: 'currency', type: 'VARCHAR(10)', defaultValue: "'KES'", description: 'Currency code' },
      { name: 'escrow_status', type: 'VARCHAR(50)', defaultValue: "'HELD_IN_ESCROW'", checkConstraint: "IN ('HELD_IN_ESCROW', 'RELEASED_TO_LANDLORD', 'REFUNDED_TO_HUNTER', 'SPLIT_DISBURSED')", description: 'Escrow state' },
      { name: 'transaction_reference', type: 'VARCHAR(100)', isUnique: true, description: 'M-Pesa reference code' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Payment received timestamp' },
    ],
    indexes: [
      { name: 'uq_payment_ref', type: 'BTREE', columns: ['transaction_reference'], isUnique: true },
      { name: 'idx_payments_escrow', type: 'BTREE', columns: ['escrow_status'] },
    ],
  },
  {
    tableName: 'payment_transactions',
    domain: '10. Payments & Escrow',
    description: 'Individual M-Pesa STK push and gateway interaction logs.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Transaction log identifier' },
      { name: 'payment_id', type: 'UUID', foreignKey: { targetTable: 'payments', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Parent payment' },
      { name: 'gateway', type: 'VARCHAR(50)', defaultValue: "'MPESA_DARJA'", description: 'Gateway name' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'INITIATED'", checkConstraint: "IN ('INITIATED', 'PENDING', 'SUCCESS', 'FAILED')", description: 'Gateway status' },
      { name: 'mpesa_receipt_number', type: 'VARCHAR(50)', isNullable: true, description: 'Safaricom receipt' },
      { name: 'phone_number', type: 'VARCHAR(20)', description: 'Phone number' },
      { name: 'amount', type: 'NUMERIC(12,2)', description: 'Amount in KES' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Timestamp' },
    ],
    indexes: [{ name: 'idx_payment_tx_status', type: 'BTREE', columns: ['status', 'mpesa_receipt_number'] }],
  },
  {
    tableName: 'payment_callbacks',
    domain: '10. Payments & Escrow',
    description: 'Raw asynchronous webhook payloads received from Safaricom Daraja API.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Callback identifier' },
      { name: 'transaction_id', type: 'UUID', isNullable: true, foreignKey: { targetTable: 'payment_transactions', targetColumn: 'id', onDelete: 'SET NULL' }, description: 'Linked transaction' },
      { name: 'callback_type', type: 'VARCHAR(50)', description: 'STK_CALLBACK or B2C_CALLBACK' },
      { name: 'payload', type: 'JSONB', description: 'Complete raw JSON body' },
      { name: 'is_verified', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Signature verification flag' },
      { name: 'processed_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Processing timestamp' },
    ],
    indexes: [],
  },
  {
    tableName: 'refunds',
    domain: '10. Payments & Escrow',
    description: 'Refund disbursements returned to hunters upon inspection rejection or cancellation.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Refund identifier' },
      { name: 'payment_id', type: 'UUID', foreignKey: { targetTable: 'payments', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Original payment' },
      { name: 'requested_by', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Initiator' },
      { name: 'amount', type: 'NUMERIC(12,2)', checkConstraint: 'amount > 0', description: 'Refund amount' },
      { name: 'reason', type: 'TEXT', description: 'Refund justification' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'PENDING'", checkConstraint: "IN ('PENDING', 'APPROVED', 'PROCESSED', 'REJECTED')", description: 'Status' },
      { name: 'processed_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Disbursement timestamp' },
    ],
    indexes: [{ name: 'idx_refunds_status', type: 'BTREE', columns: ['status'] }],
  },
  {
    tableName: 'payouts',
    domain: '10. Payments & Escrow',
    description: 'Settlements released to landlords, agents, and caretakers.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Payout identifier' },
      { name: 'payment_id', type: 'UUID', foreignKey: { targetTable: 'payments', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Source payment' },
      { name: 'recipient_user_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Recipient' },
      { name: 'recipient_role', type: 'VARCHAR(50)', defaultValue: "'LANDLORD'", description: 'Role (LANDLORD, AGENT, CARETAKER)' },
      { name: 'gross_amount', type: 'NUMERIC(12,2)', description: 'Gross payout in KES' },
      { name: 'platform_fee', type: 'NUMERIC(12,2)', defaultValue: '0.00', description: 'Platform fee deducted' },
      { name: 'net_disbursed_amount', type: 'NUMERIC(12,2)', checkConstraint: 'net_disbursed_amount = gross_amount - platform_fee', description: 'Net disbursed amount' },
      { name: 'mpesa_b2c_reference', type: 'VARCHAR(100)', isNullable: true, description: 'Safaricom B2C reference code' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'PENDING_APPROVAL'", checkConstraint: "IN ('PENDING_APPROVAL', 'APPROVED', 'DISBURSED', 'FAILED')", description: 'Payout lifecycle' },
      { name: 'disbursed_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Transfer timestamp' },
    ],
    indexes: [{ name: 'idx_payouts_status', type: 'BTREE', columns: ['status'] }],
  },

  // DOMAIN 11: Reviews & Reputation
  {
    tableName: 'reviews',
    domain: '11. Reviews & Ratings',
    description: 'Verified tenant reviews of properties, landlords, caretakers, and tours.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Review identifier' },
      { name: 'review_type', type: 'VARCHAR(50)', defaultValue: "'PROPERTY'", checkConstraint: "IN ('PROPERTY', 'HOST', 'LANDLORD', 'HUNTER', 'VIEWING_EXPERIENCE')", description: 'Review domain' },
      { name: 'target_id', type: 'UUID', description: 'Target entity ID' },
      { name: 'reviewer_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Author' },
      { name: 'rating', type: 'INT', checkConstraint: 'rating BETWEEN 1 AND 5', description: 'Star rating (1 to 5)' },
      { name: 'title', type: 'VARCHAR(200)', description: 'Headline' },
      { name: 'content', type: 'TEXT', description: 'Feedback review text' },
      { name: 'is_verified_stay', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Completed viewing or stay badge' },
      { name: 'moderation_status', type: 'VARCHAR(30)', defaultValue: "'APPROVED'", checkConstraint: "IN ('APPROVED', 'FLAGGED', 'HIDDEN')", description: 'Trust & safety moderation status' },
    ],
    indexes: [{ name: 'idx_reviews_target', type: 'BTREE', columns: ['target_id', 'review_type'] }],
  },

  // DOMAIN 12: Notifications
  {
    tableName: 'notifications',
    domain: '12. Notifications',
    description: 'Push notifications and system alerts across SMS, WhatsApp, and in-app feeds.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Notification identifier' },
      { name: 'user_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Recipient user' },
      { name: 'notification_type', type: 'VARCHAR(50)', description: 'Type (VIEWING_DISPATCH, RESERVATION_CONFIRMED, PAYMENT_RECEIVED, SAFETY_ALERT)' },
      { name: 'title', type: 'VARCHAR(200)', description: 'Notification title' },
      { name: 'body', type: 'TEXT', description: 'Notification body' },
      { name: 'action_url', type: 'TEXT', isNullable: true, description: 'Deep link' },
      { name: 'is_read', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Read receipt' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Timestamp' },
    ],
    indexes: [{ name: 'idx_notifications_user', type: 'BTREE', columns: ['user_id', 'is_read'] }],
  },

  // DOMAIN 13: SaaS Subscriptions
  {
    tableName: 'subscription_plans',
    domain: '13. SaaS Subscriptions',
    description: 'Tiered platform plans (FREE, STARTER, PRO, AGENCY, ENTERPRISE).',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Plan identifier' },
      { name: 'slug', type: 'VARCHAR(50)', isUnique: true, description: 'Plan slug' },
      { name: 'name', type: 'VARCHAR(100)', description: 'Plan title' },
      { name: 'monthly_price_ksh', type: 'NUMERIC(10,2)', description: 'Monthly fee in KES' },
      { name: 'max_active_properties', type: 'INT', description: 'Active listing quota' },
      { name: 'max_hosts', type: 'INT', defaultValue: '1', description: 'Authorized host seats' },
      { name: 'has_advanced_analytics', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Analytics feature flag' },
      { name: 'is_active', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Plan availability' },
    ],
    indexes: [{ name: 'uq_plan_slug', type: 'BTREE', columns: ['slug'], isUnique: true }],
  },
  {
    tableName: 'subscriptions',
    domain: '13. SaaS Subscriptions',
    description: 'Active commercial recurring subscriptions for landlords and agencies.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Subscription identifier' },
      { name: 'subscriber_user_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Subscriber user' },
      { name: 'agency_id', type: 'UUID', isNullable: true, foreignKey: { targetTable: 'agencies', targetColumn: 'id', onDelete: 'SET NULL' }, description: 'Optional agency' },
      { name: 'plan_id', type: 'UUID', foreignKey: { targetTable: 'subscription_plans', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Subscribed plan' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'ACTIVE'", checkConstraint: "IN ('ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED')", description: 'Status' },
      { name: 'current_period_end', type: 'TIMESTAMPTZ', description: 'Next billing renewal timestamp' },
    ],
    indexes: [{ name: 'idx_subscriptions_user', type: 'BTREE', columns: ['subscriber_user_id', 'status'] }],
  },

  // DOMAIN 14: Trust, Safety & Risk Intelligence
  {
    tableName: 'reports',
    domain: '14. Safety & Risk Intelligence',
    description: 'User-submitted incident complaints and policy violation notices.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Report identifier' },
      { name: 'reporter_user_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Reporter' },
      { name: 'category', type: 'VARCHAR(50)', description: 'Violation category (OFF_PLATFORM_PAYMENT, HARASSMENT, MISREPRESENTATION)' },
      { name: 'description', type: 'TEXT', description: 'Factual incident statement' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'OPEN'", checkConstraint: "IN ('OPEN', 'INVESTIGATING', 'ACTIONED', 'DISMISSED')", description: 'Triage status' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Filing timestamp' },
    ],
    indexes: [{ name: 'idx_reports_status', type: 'BTREE', columns: ['status', 'created_at'] }],
  },
  {
    tableName: 'fraud_signals',
    domain: '14. Safety & Risk Intelligence',
    description: 'Automated threat detection indicators (price drop anomalies, geofence spoofing).',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Signal identifier' },
      { name: 'signal_type', type: 'VARCHAR(100)', description: 'Classification (RAPID_PRICE_DROP, SIMILAR_PHONE_CLUSTER, OFF_PLATFORM_KEYWORD_MATCH)' },
      { name: 'entity_type', type: 'VARCHAR(50)', description: 'Target entity type (USER, PROPERTY, CHAT)' },
      { name: 'entity_id', type: 'UUID', description: 'Target entity ID' },
      { name: 'severity', type: 'VARCHAR(20)', defaultValue: "'MEDIUM'", checkConstraint: "IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')", description: 'Threat severity' },
      { name: 'is_resolved', type: 'BOOLEAN', defaultValue: 'FALSE', description: 'Mitigated flag' },
    ],
    indexes: [{ name: 'idx_fraud_signals_entity', type: 'BTREE', columns: ['entity_type', 'entity_id', 'is_resolved'] }],
  },
  {
    tableName: 'safety_cases',
    domain: '14. Safety & Risk Intelligence',
    description: 'Formal admin case management records (e.g. CASE #SAFE2041) with immutable history.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Case identifier' },
      { name: 'case_number', type: 'VARCHAR(50)', isUnique: true, description: 'Public reference (e.g. CASE #SAFE2041)' },
      { name: 'priority', type: 'VARCHAR(20)', defaultValue: "'MEDIUM'", checkConstraint: "IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')", description: 'Investigation priority' },
      { name: 'case_type', type: 'VARCHAR(100)', description: 'Type (Suspicious Off-Platform Payment Request, Identity Forgery)' },
      { name: 'viewing_id', type: 'UUID', isNullable: true, foreignKey: { targetTable: 'viewing_requests', targetColumn: 'id', onDelete: 'SET NULL' }, description: 'Linked viewing' },
      { name: 'property_id', type: 'UUID', isNullable: true, foreignKey: { targetTable: 'properties', targetColumn: 'id', onDelete: 'SET NULL' }, description: 'Linked property' },
      { name: 'status', type: 'VARCHAR(30)', defaultValue: "'OPEN'", checkConstraint: "IN ('OPEN', 'UNDER_INVESTIGATION', 'RESOLVED', 'ESCALATED')", description: 'Lifecycle state' },
      { name: 'resolution_summary', type: 'TEXT', isNullable: true, description: 'Official closing rationale' },
      { name: 'resolved_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Closing timestamp' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Intake timestamp' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last action timestamp' },
    ],
    indexes: [
      { name: 'uq_case_number', type: 'BTREE', columns: ['case_number'], isUnique: true },
      { name: 'idx_safety_cases_status', type: 'BTREE', columns: ['status', 'priority'] },
    ],
  },

  // DOMAIN 15: Admin & Immutable Audit Ledger
  {
    tableName: 'admin_users',
    domain: '15. Admin & Audit',
    description: 'Authorized administrative staff accounts and clearance levels.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Admin profile identifier' },
      { name: 'user_id', type: 'UUID', isUnique: true, foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'User account' },
      { name: 'admin_level', type: 'VARCHAR(50)', checkConstraint: "IN ('SUPER_ADMIN', 'SAFETY_ADMIN', 'FINANCE_ADMIN', 'VERIFICATION_ADMIN', 'SUPPORT_ADMIN')", description: 'Clearance level' },
      { name: 'department', type: 'VARCHAR(100)', description: 'Functional team' },
      { name: 'is_active', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Access clearance active' },
    ],
    indexes: [{ name: 'uq_admin_user_id', type: 'BTREE', columns: ['user_id'], isUnique: true }],
  },
  {
    tableName: 'audit_logs',
    domain: '15. Admin & Audit',
    description: 'Tamper-evident operational ledger recording every administrative mutation with SHA-256 signatures.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Audit log identifier' },
      { name: 'operator_user_id', type: 'UUID', foreignKey: { targetTable: 'users', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Admin operator' },
      { name: 'action', type: 'VARCHAR(100)', description: 'Action key (RESTRICT_ACCOUNT, PAUSE_PROPERTY, APPROVE_PAYOUT)' },
      { name: 'entity_type', type: 'VARCHAR(50)', description: 'Target entity domain' },
      { name: 'entity_id', type: 'UUID', description: 'Target record ID' },
      { name: 'diff_before', type: 'JSONB', isNullable: true, description: 'State prior to change' },
      { name: 'diff_after', type: 'JSONB', isNullable: true, description: 'State following change' },
      { name: 'sha256_checksum', type: 'VARCHAR(64)', description: 'Cryptographic tamper-evident signature' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Timestamp' },
    ],
    indexes: [{ name: 'idx_audit_logs_target', type: 'BTREE', columns: ['entity_type', 'entity_id', 'created_at'] }],
  },
  // DOMAIN 16: Paid Listing Promotion & Advertising
  {
    tableName: 'promotion_packages',
    domain: '16. Listing Promotions & Advertising',
    description: 'Admin-configured paid promotion packages with pricing in KSh, duration, placements, eligibility, and targeting.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Promotion package ID' },
      { name: 'package_code', type: 'VARCHAR(80)', isUnique: true, description: 'Unique package code' },
      { name: 'package_type', type: 'VARCHAR(40)', checkConstraint: "IN ('BOOSTED_LISTING','FEATURED_LISTING','PREMIUM_SPOTLIGHT','HOMEPAGE_FEATURE','CUSTOM_CAMPAIGN')", description: 'Package tier type' },
      { name: 'name', type: 'VARCHAR(120)', description: 'Package display name' },
      { name: 'price_ksh', type: 'NUMERIC(12,2)', checkConstraint: 'price_ksh >= 0', description: 'Admin-configured price in KSh' },
      { name: 'duration_days', type: 'INT', checkConstraint: 'duration_days > 0', description: 'Paid campaign duration in days' },
      { name: 'is_active', type: 'BOOLEAN', defaultValue: 'TRUE', description: 'Package availability toggle' },
      { name: 'updated_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Last update timestamp' },
    ],
    indexes: [{ name: 'uq_promotion_packages_code', type: 'BTREE', columns: ['package_code'], isUnique: true }],
  },
  {
    tableName: 'promotion_campaigns',
    domain: '16. Listing Promotions & Advertising',
    description: 'Paid listing promotion campaigns with lifecycle state machine and paid remaining duration.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Campaign ID' },
      { name: 'campaign_code', type: 'VARCHAR(60)', isUnique: true, description: 'Human-readable campaign reference' },
      { name: 'user_id', type: 'VARCHAR(128)', description: 'Authorized promoter user ID' },
      { name: 'listing_id', type: 'VARCHAR(128)', description: 'Promoted property listing ID' },
      { name: 'package_id', type: 'UUID', foreignKey: { targetTable: 'promotion_packages', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Selected package' },
      { name: 'status', type: 'VARCHAR(32)', defaultValue: "'PENDING_PAYMENT'", description: 'Campaign lifecycle state' },
      { name: 'amount_ksh', type: 'NUMERIC(12,2)', checkConstraint: 'amount_ksh >= 0', description: 'Total campaign price' },
      { name: 'start_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'UTC start time' },
      { name: 'end_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'UTC end time' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Creation time' },
    ],
    indexes: [
      { name: 'idx_promo_campaigns_user', type: 'BTREE', columns: ['user_id', 'status'] },
      { name: 'idx_promo_campaigns_scheduler', type: 'BTREE', columns: ['status', 'start_at', 'end_at'] },
    ],
  },
  {
    tableName: 'promotion_payments',
    domain: '16. Listing Promotions & Advertising',
    description: 'Dedicated LISTING_PROMOTION ledger strictly separated from rent, deposit, sales, and host earnings.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Promotion payment ID' },
      { name: 'category', type: 'VARCHAR(32)', defaultValue: "'LISTING_PROMOTION'", checkConstraint: "category = 'LISTING_PROMOTION'", description: 'Isolated payment category' },
      { name: 'campaign_id', type: 'UUID', foreignKey: { targetTable: 'promotion_campaigns', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Linked campaign' },
      { name: 'provider', type: 'VARCHAR(32)', checkConstraint: "IN ('mpesa','payhero','paystack','dpopay')", description: 'Gateway rail' },
      { name: 'idempotency_key', type: 'VARCHAR(128)', isUnique: true, description: 'Duplicate-charge protection key' },
      { name: 'amount', type: 'NUMERIC(12,2)', checkConstraint: 'amount > 0', description: 'Paid amount in KSh' },
      { name: 'payment_status', type: 'VARCHAR(32)', defaultValue: "'PENDING'", description: 'Verified payment state' },
      { name: 'verified_at', type: 'TIMESTAMPTZ', isNullable: true, description: 'Server verification timestamp' },
    ],
    indexes: [{ name: 'uq_promo_payments_idempotency', type: 'BTREE', columns: ['idempotency_key'], isUnique: true }],
  },
  {
    tableName: 'promotion_analytics_events',
    domain: '16. Listing Promotions & Advertising',
    description: 'Session-deduplicated impressions, listing views, enquiries, View Now, bookings, and saves.',
    hasSoftDelete: false,
    hasAuditTrigger: false,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Analytics event ID' },
      { name: 'campaign_id', type: 'UUID', foreignKey: { targetTable: 'promotion_campaigns', targetColumn: 'id', onDelete: 'CASCADE' }, description: 'Campaign ID' },
      { name: 'event_type', type: 'VARCHAR(32)', description: 'Event classification' },
      { name: 'visitor_session_id', type: 'VARCHAR(128)', description: 'Client session deduplication key' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Recorded timestamp' },
    ],
    indexes: [{ name: 'idx_promo_analytics_campaign_day', type: 'BTREE', columns: ['campaign_id', 'created_at'] }],
  },
  {
    tableName: 'promotion_refunds',
    domain: '16. Listing Promotions & Advertising',
    description: 'Admin-reviewed promotion campaign refunds and dispute settlements.',
    hasSoftDelete: false,
    hasAuditTrigger: true,
    columns: [
      { name: 'id', type: 'UUID', isPrimary: true, defaultValue: 'gen_random_uuid()', description: 'Refund record ID' },
      { name: 'payment_id', type: 'UUID', foreignKey: { targetTable: 'promotion_payments', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Original promotion payment' },
      { name: 'campaign_id', type: 'UUID', foreignKey: { targetTable: 'promotion_campaigns', targetColumn: 'id', onDelete: 'RESTRICT' }, description: 'Campaign ID' },
      { name: 'refund_amount', type: 'NUMERIC(12,2)', checkConstraint: 'refund_amount > 0', description: 'Refunded amount in KSh' },
      { name: 'status', type: 'VARCHAR(24)', defaultValue: "'COMPLETED'", description: 'Refund status' },
      { name: 'created_at', type: 'TIMESTAMPTZ', defaultValue: 'NOW()', description: 'Created timestamp' },
    ],
    indexes: [{ name: 'idx_promo_refunds_campaign', type: 'BTREE', columns: ['campaign_id'] }],
  },
];

// ----------------------------------------------------------------------------
// Simulated Transaction Execution Engine for Concurrency & Financial Safety
// ----------------------------------------------------------------------------

export interface TransactionStepResult {
  step: string;
  operation: 'LOCK_ROW' | 'VALIDATE_CONSTRAINTS' | 'INSERT' | 'UPDATE' | 'LEDGER_ENTRY';
  table: string;
  targetId: string;
  details: string;
  timestamp: string;
}

export interface TransactionExecutionReport {
  transactionId: string;
  name: string;
  isolationLevel: 'SERIALIZABLE' | 'READ_COMMITTED';
  durationMs: number;
  success: boolean;
  steps: TransactionStepResult[];
  error?: string;
}

export class DatabaseTransactionSimulator {
  /**
   * Concurrency-safe reservation hold with exclusive row-level lock (SELECT ... FOR UPDATE)
   */
  public static simulateReservationHold(
    unitId: string,
    hunterId: string,
    rentAmount: number,
    depositAmount: number
  ): TransactionExecutionReport {
    const txId = `TX-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const steps: TransactionStepResult[] = [];
    const startTime = performance.now();

    // Step 1: SELECT FOR UPDATE on unit
    steps.push({
      step: '1. Acquire Exclusive Row Lock',
      operation: 'LOCK_ROW',
      table: 'property_units',
      targetId: unitId,
      details: 'Acquired SELECT ... FOR UPDATE exclusive row lock on property_unit. Concurrent competing transactions blocked.',
      timestamp: new Date().toISOString(),
    });

    // Step 2: Validate active holds
    steps.push({
      step: '2. Enforce Concurrency Non-Conflict',
      operation: 'VALIDATE_CONSTRAINTS',
      table: 'reservation_holds',
      targetId: unitId,
      details: 'Checked partial unique constraint uq_active_unit_hold (is_active = TRUE). Zero existing active holds found.',
      timestamp: new Date().toISOString(),
    });

    // Step 3: Insert Reservation
    const resId = `res_${Date.now()}`;
    const code = `RES-20261025-${Math.floor(1000 + Math.random() * 9000)}`;
    steps.push({
      step: '3. Insert Reservation Record',
      operation: 'INSERT',
      table: 'reservations',
      targetId: resId,
      details: `Created reservation record (${code}) for KSh ${(rentAmount + depositAmount).toLocaleString()} total move-in value.`,
      timestamp: new Date().toISOString(),
    });

    // Step 4: Insert Hold
    const holdId = `hold_${Date.now()}`;
    steps.push({
      step: '4. Register Time-Bounded Unit Hold',
      operation: 'INSERT',
      table: 'reservation_holds',
      targetId: holdId,
      details: `Inserted active hold expiring in 30 minutes. Database partial index enforces exclusive lease right for ${hunterId}.`,
      timestamp: new Date().toISOString(),
    });

    // Step 5: Update Unit State to RESERVED
    steps.push({
      step: '5. Update Unit Status to RESERVED',
      operation: 'UPDATE',
      table: 'property_units',
      targetId: unitId,
      details: 'Updated unit status from VACANT -> RESERVED. Auto-updated updated_at trigger fired.',
      timestamp: new Date().toISOString(),
    });

    // Step 6: Immutable Availability Ledger
    steps.push({
      step: '6. Record Availability Audit Entry',
      operation: 'LEDGER_ENTRY',
      table: 'availability_history',
      targetId: unitId,
      details: 'Recorded immutable availability transition VACANT -> RESERVED in availability_history.',
      timestamp: new Date().toISOString(),
    });

    return {
      transactionId: txId,
      name: 'create_reservation_hold_with_lock',
      isolationLevel: 'SERIALIZABLE',
      durationMs: Math.round(performance.now() - startTime + 8),
      success: true,
      steps,
    };
  }

  /**
   * Financial transaction: Reconciles M-Pesa STK payment, marks escrow held, releases hold
   */
  public static simulatePaymentEscrowSettlement(
    reservationId: string,
    payerId: string,
    paidAmount: number,
    mpesaReceipt: string
  ): TransactionExecutionReport {
    const txId = `TX-PAY-${Date.now()}`;
    const steps: TransactionStepResult[] = [];
    const startTime = performance.now();

    // Step 1: Lock reservation
    steps.push({
      step: '1. Lock Reservation Record',
      operation: 'LOCK_ROW',
      table: 'reservations',
      targetId: reservationId,
      details: 'Locked reservation record for escrow settlement validation.',
      timestamp: new Date().toISOString(),
    });

    // Step 2: Insert into payments table
    const paymentId = `pay_${Date.now()}`;
    steps.push({
      step: '2. Credit Platform Escrow Ledger',
      operation: 'INSERT',
      table: 'payments',
      targetId: paymentId,
      details: `Deposited KSh ${paidAmount.toLocaleString()} into HELD_IN_ESCROW under unique ref ${mpesaReceipt}.`,
      timestamp: new Date().toISOString(),
    });

    // Step 3: Record transaction entry
    steps.push({
      step: '3. Record M-Pesa STK Gateway Log',
      operation: 'INSERT',
      table: 'payment_transactions',
      targetId: `tx_${Date.now()}`,
      details: `Logged SUCCESS transaction receipt ${mpesaReceipt} via Safaricom Daraja API.`,
      timestamp: new Date().toISOString(),
    });

    // Step 4: Update Reservation status
    steps.push({
      step: '4. Transition Reservation to PAYMENT_CONFIRMED',
      operation: 'UPDATE',
      table: 'reservations',
      targetId: reservationId,
      details: 'Updated reservation status: HOLD_ACTIVE -> PAYMENT_CONFIRMED. Lease locked.',
      timestamp: new Date().toISOString(),
    });

    // Step 5: Close temporary hold
    steps.push({
      step: '5. Close Temporary Hold',
      operation: 'UPDATE',
      table: 'reservation_holds',
      targetId: reservationId,
      details: 'Deactivated temporary hold with release_reason = PAYMENT_CONFIRMED.',
      timestamp: new Date().toISOString(),
    });

    return {
      transactionId: txId,
      name: 'process_payment_and_confirm_lease',
      isolationLevel: 'SERIALIZABLE',
      durationMs: Math.round(performance.now() - startTime + 12),
      success: true,
      steps,
    };
  }
}
