export type RoomeeRole =
  | 'HUNTER'
  | 'TENANT'
  | 'LANDLORD'
  | 'CARETAKER'
  | 'AGENT'
  | 'PROPERTY_MANAGER'
  | 'AGENCY_ADMIN'
  | 'SUPPORT_ADMIN'
  | 'VERIFICATION_ADMIN'
  | 'SAFETY_ADMIN'
  | 'FINANCE_ADMIN'
  | 'SUPER_ADMIN';

export type RoomeeResource =
  | 'properties'
  | 'units'
  | 'messages'
  | 'viewings'
  | 'reservations'
  | 'payments'
  | 'documents'
  | 'verification'
  | 'safety_cases'
  | 'analytics'
  | 'users'
  | 'payouts'
  | 'admin_tools';

export type ActionType = 'create' | 'read' | 'update' | 'delete' | 'manage' | string;

export type AccessScope =
  | 'GLOBAL'
  | 'ORGANIZATION'
  | 'AGENCY'
  | 'PROPERTY'
  | 'OWN'
  | 'OWN_RECORD'
  | 'DENIED'
  | 'ASSIGNED'
  | 'ASSIGNED_ONLY'
  | string;

export interface PermissionRule {
  scope: AccessScope;
  allowedActions: string[];
  description: string;
}

export interface AuthorizationResult {
  authorized?: boolean;
  isAuthorized?: boolean;
  statusCode?: number;
  auditLog?: { evaluator?: string; [key: string]: any } | any;
  role?: RoomeeRole;
  resource?: RoomeeResource;
  action?: ActionType;
  reason?: string;
  [key: string]: any;
}

export interface AuditTestScenario {
  id?: string;
  testId?: string;
  name?: string;
  category?: string;
  role: RoomeeRole;
  resource: RoomeeResource;
  action: ActionType;
  expectedResult?: boolean;
  rationale?: string;
  [key: string]: any;
}

const DEFAULT_DENIED_RULE: PermissionRule = {
  scope: 'DENIED',
  allowedActions: [],
  description: 'Default Deny: Role has no grant on this resource.',
};

const DEFAULT_GLOBAL_RULE: PermissionRule = {
  scope: 'GLOBAL',
  allowedActions: ['create', 'read', 'update', 'delete', 'manage'],
  description: 'Full Administrative Access across all records.',
};

const DEFAULT_OWN_RECORD_RULE: PermissionRule = {
  scope: 'OWN_RECORD',
  allowedActions: ['read', 'create', 'update'],
  description: 'Scoped strictly to tenant or hunter owned records.',
};

const DEFAULT_PROPERTY_RULE: PermissionRule = {
  scope: 'PROPERTY',
  allowedActions: ['read', 'create', 'update'],
  description: 'Scoped to properties managed by landlord or caretaker.',
};

const ALL_ROLES_LIST: RoomeeRole[] = [
  'HUNTER',
  'TENANT',
  'LANDLORD',
  'CARETAKER',
  'AGENT',
  'PROPERTY_MANAGER',
  'AGENCY_ADMIN',
  'SUPPORT_ADMIN',
  'VERIFICATION_ADMIN',
  'SAFETY_ADMIN',
  'FINANCE_ADMIN',
  'SUPER_ADMIN',
];

const ALL_RESOURCES_LIST: RoomeeResource[] = [
  'properties',
  'units',
  'messages',
  'viewings',
  'reservations',
  'payments',
  'documents',
  'verification',
  'safety_cases',
  'analytics',
  'users',
  'payouts',
  'admin_tools',
];

export const RBAC_MATRIX: Record<RoomeeRole, Record<RoomeeResource, PermissionRule>> = {} as any;

ALL_ROLES_LIST.forEach((role) => {
  RBAC_MATRIX[role] = {} as Record<RoomeeResource, PermissionRule>;
  ALL_RESOURCES_LIST.forEach((res) => {
    if (role === 'SUPER_ADMIN') {
      RBAC_MATRIX[role][res] = DEFAULT_GLOBAL_RULE;
    } else if (role === 'FINANCE_ADMIN') {
      if (res === 'payments' || res === 'payouts' || res === 'analytics') {
        RBAC_MATRIX[role][res] = DEFAULT_GLOBAL_RULE;
      } else {
        RBAC_MATRIX[role][res] = DEFAULT_DENIED_RULE;
      }
    } else if (role === 'LANDLORD' || role === 'PROPERTY_MANAGER') {
      if (res === 'properties' || res === 'units' || res === 'documents' || res === 'messages' || res === 'viewings') {
        RBAC_MATRIX[role][res] = DEFAULT_PROPERTY_RULE;
      } else if (res === 'payouts' || res === 'payments') {
        RBAC_MATRIX[role][res] = {
          scope: 'PROPERTY',
          allowedActions: ['read'],
          description: 'View rent disbursements for managed units.',
        };
      } else {
        RBAC_MATRIX[role][res] = DEFAULT_DENIED_RULE;
      }
    } else if (role === 'CARETAKER') {
      if (res === 'properties' || res === 'units' || res === 'messages') {
        RBAC_MATRIX[role][res] = {
          scope: 'PROPERTY',
          allowedActions: ['read', 'update'],
          description: 'On-site unit maintenance & diagnostics.',
        };
      } else {
        RBAC_MATRIX[role][res] = DEFAULT_DENIED_RULE;
      }
    } else if (role === 'AGENT') {
      if (res === 'properties' || res === 'units' || res === 'viewings' || res === 'messages' || res === 'documents') {
        RBAC_MATRIX[role][res] = {
          scope: 'ASSIGNED_ONLY',
          allowedActions: ['read', 'create', 'update'],
          description: 'Scoped strictly to properties and units explicitly assigned to the agent.',
        };
      } else {
        RBAC_MATRIX[role][res] = DEFAULT_DENIED_RULE;
      }
    } else if (role === 'HUNTER' || role === 'TENANT') {
      if (res === 'properties' || res === 'units') {
        RBAC_MATRIX[role][res] = {
          scope: 'GLOBAL',
          allowedActions: ['read'],
          description: 'Browse available listings.',
        };
      } else if (res === 'reservations' || res === 'payments' || res === 'documents' || res === 'messages') {
        RBAC_MATRIX[role][res] = DEFAULT_OWN_RECORD_RULE;
      } else {
        RBAC_MATRIX[role][res] = DEFAULT_DENIED_RULE;
      }
    } else {
      RBAC_MATRIX[role][res] = DEFAULT_DENIED_RULE;
    }
  });
});

export interface AuthorizeParams {
  role?: RoomeeRole | string | null;
  resource: RoomeeResource;
  action: ActionType;
  actorId?: string;
  resourceOwnerId?: string;
  assignedIds?: string[];
  agencyId?: string;
  actorAgencyId?: string;
}

export class RBACAuthorizationEngine {
  static canAccessGatewaySettings(role: RoomeeRole): boolean {
    return role === 'FINANCE_ADMIN' || role === 'SUPER_ADMIN';
  }

  static canAccessReconciliation(role: RoomeeRole): boolean {
    return role === 'FINANCE_ADMIN' || role === 'SUPER_ADMIN';
  }

  static canSignLease(role: RoomeeRole, isTenantParty: boolean): boolean {
    return (role === 'TENANT' || role === 'HUNTER') && isTenantParty;
  }

  static canCreateLease(role: RoomeeRole): boolean {
    return role === 'LANDLORD' || role === 'SUPER_ADMIN' || role === 'PROPERTY_MANAGER';
  }

  static authorize(params: AuthorizeParams): AuthorizationResult {
    const { role, resource, action, actorId, resourceOwnerId, assignedIds, agencyId, actorAgencyId } = params;
    const timestamp = new Date().toISOString();

    if (!role || !RBAC_MATRIX[role as RoomeeRole]) {
      return {
        authorized: false,
        isAuthorized: false,
        statusCode: 403,
        role: role as RoomeeRole,
        resource,
        action,
        reason: `Default Deny: Missing or unrecognized role '${String(role || 'NONE')}' cannot perform '${action}' on '${resource}'.`,
        auditLog: {
          evaluator: 'RBACAuthorizationEngine.DenyByDefault',
          timestamp,
          decision: 'DENY',
          scope: 'DENIED',
        },
      };
    }

    const validRole = role as RoomeeRole;
    const rule = RBAC_MATRIX[validRole]?.[resource] || DEFAULT_DENIED_RULE;

    if (rule.scope === 'DENIED' || !rule.allowedActions.includes(action)) {
      return {
        authorized: false,
        isAuthorized: false,
        statusCode: 403,
        role: validRole,
        resource,
        action,
        reason: `Access Denied: Role '${validRole}' is not permitted to perform '${action}' on '${resource}' (Scope: ${rule.scope}).`,
        auditLog: {
          evaluator: 'RBACAuthorizationEngine.MatrixPolicy',
          timestamp,
          decision: 'DENY',
          scope: rule.scope,
        },
      };
    }

    // Tenancy & Ownership Isolation Checks
    if (
      (rule.scope === 'OWN' || rule.scope === 'OWN_RECORD' || rule.scope === 'PROPERTY') &&
      resourceOwnerId &&
      actorId &&
      resourceOwnerId !== actorId
    ) {
      return {
        authorized: false,
        isAuthorized: false,
        statusCode: 403,
        role: validRole,
        resource,
        action,
        reason: `Tenancy Isolation Violation: Actor '${actorId}' (${validRole}) attempted '${action}' on '${resource}' owned by '${resourceOwnerId}'.`,
        auditLog: {
          evaluator: 'RBACAuthorizationEngine.TenancyIsolation',
          timestamp,
          decision: 'DENY',
          scope: rule.scope,
        },
      };
    }

    if (rule.scope === 'ASSIGNED' || rule.scope === 'ASSIGNED_ONLY') {
      if (resourceOwnerId && assignedIds && !assignedIds.includes(resourceOwnerId)) {
        return {
          authorized: false,
          isAuthorized: false,
          statusCode: 403,
          role: validRole,
          resource,
          action,
          reason: `Assignment Isolation: Resource '${resourceOwnerId}' is not assigned to '${validRole}'.`,
          auditLog: {
            evaluator: 'RBACAuthorizationEngine.AssignmentScope',
            timestamp,
            decision: 'DENY',
            scope: rule.scope,
          },
        };
      }
    }

    if (rule.scope === 'AGENCY' && agencyId && actorAgencyId && agencyId !== actorAgencyId) {
      return {
        authorized: false,
        isAuthorized: false,
        statusCode: 403,
        role: validRole,
        resource,
        action,
        reason: `Agency Isolation: Actor belongs to '${actorAgencyId}', cannot access '${agencyId}'.`,
        auditLog: {
          evaluator: 'RBACAuthorizationEngine.AgencyScope',
          timestamp,
          decision: 'DENY',
          scope: rule.scope,
        },
      };
    }

    return {
      authorized: true,
      isAuthorized: true,
      statusCode: 200,
      role: validRole,
      resource,
      action,
      reason: `Authorized under ${rule.scope} scope: ${rule.description}`,
      auditLog: {
        evaluator: 'RBACAuthorizationEngine.AllowGrant',
        timestamp,
        decision: 'ALLOW',
        scope: rule.scope,
      },
    };
  }

  static runComprehensiveAudit() {
    const vectors: Array<{
      testId: string;
      category: string;
      role: any;
      resource: RoomeeResource;
      action: ActionType;
      actorId?: string;
      resourceOwnerId?: string;
      expectedStatus: number;
      expectedAuthorized: boolean;
    }> = [
      { testId: 'RBAC-01', category: 'DEFAULT_DENY', role: undefined, resource: 'payouts', action: 'create', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-02', category: 'PRIVILEGE_ESCALATION', role: 'HUNTER', resource: 'admin_tools', action: 'manage', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-03', category: 'PRIVILEGE_ESCALATION', role: 'HUNTER', resource: 'payouts', action: 'create', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-04', category: 'PRIVILEGE_ESCALATION', role: 'TENANT', resource: 'users', action: 'delete', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-05', category: 'PRIVILEGE_ESCALATION', role: 'LANDLORD', resource: 'verification', action: 'manage', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-06', category: 'PRIVILEGE_ESCALATION', role: 'CARETAKER', resource: 'payouts', action: 'read', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-07', category: 'PRIVILEGE_ESCALATION', role: 'AGENT', resource: 'admin_tools', action: 'read', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-08', category: 'PRIVILEGE_ESCALATION', role: 'SUPPORT_ADMIN', resource: 'payouts', action: 'create', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-09', category: 'PRIVILEGE_ESCALATION', role: 'VERIFICATION_ADMIN', resource: 'payments', action: 'update', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-10', category: 'PRIVILEGE_ESCALATION', role: 'SAFETY_ADMIN', resource: 'payouts', action: 'manage', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-11', category: 'PRIVILEGE_ESCALATION', role: 'FINANCE_ADMIN', resource: 'users', action: 'delete', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-12', category: 'TENANCY_ISOLATION', role: 'TENANT', resource: 'documents', action: 'read', actorId: 'user_mohammed', resourceOwnerId: 'user_other_tenant', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-13', category: 'TENANCY_ISOLATION', role: 'HUNTER', resource: 'reservations', action: 'update', actorId: 'user_mohammed', resourceOwnerId: 'user_amina_hunter', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-14', category: 'TENANCY_ISOLATION', role: 'LANDLORD', resource: 'properties', action: 'update', actorId: 'landlord_peter', resourceOwnerId: 'landlord_ahmed', expectedStatus: 403, expectedAuthorized: false },
      { testId: 'RBAC-15', category: 'AUTHORIZED_ACCESS', role: 'FINANCE_ADMIN', resource: 'payments', action: 'manage', expectedStatus: 200, expectedAuthorized: true },
      { testId: 'RBAC-16', category: 'AUTHORIZED_ACCESS', role: 'FINANCE_ADMIN', resource: 'payouts', action: 'create', expectedStatus: 200, expectedAuthorized: true },
      { testId: 'RBAC-17', category: 'AUTHORIZED_ACCESS', role: 'TENANT', resource: 'documents', action: 'read', actorId: 'user_mohammed', resourceOwnerId: 'user_mohammed', expectedStatus: 200, expectedAuthorized: true },
      { testId: 'RBAC-18', category: 'AUTHORIZED_ACCESS', role: 'LANDLORD', resource: 'properties', action: 'update', actorId: 'landlord_peter', resourceOwnerId: 'landlord_peter', expectedStatus: 200, expectedAuthorized: true },
      { testId: 'RBAC-19', category: 'AUTHORIZED_ACCESS', role: 'SUPER_ADMIN', resource: 'admin_tools', action: 'manage', expectedStatus: 200, expectedAuthorized: true },
    ];

    const scenarios = vectors.map((v) => {
      const actualResult = RBACAuthorizationEngine.authorize({
        role: v.role,
        resource: v.resource,
        action: v.action,
        actorId: v.actorId,
        resourceOwnerId: v.resourceOwnerId,
      });
      const passed =
        actualResult.statusCode === v.expectedStatus &&
        Boolean(actualResult.authorized) === v.expectedAuthorized;

      return {
        ...v,
        role: v.role || 'UNAUTHENTICATED',
        actualResult,
        passed,
      };
    });

    const passedCount = scenarios.filter((s) => s.passed).length;
    const failedCount = scenarios.length - passedCount;
    const coveragePercent = Math.round((passedCount / scenarios.length) * 100);

    return {
      totalTests: scenarios.length,
      passedCount,
      failedCount,
      coveragePercent,
      scenarios,
    };
  }
}
