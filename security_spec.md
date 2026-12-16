# Roomee Security Specification & Red Team Model

## Access Matrix

| Collection | Unauthenticated | Authenticated Non-Owner | Owner / Participant | Admin (`22nanishkayow@gmail.com` verified or `/admins/{uid}`) |
| :--- | :--- | :--- | :--- | :--- |
| `/test/connection` | Read (`connection` doc only) | Read (`connection` doc only) | N/A | Read (`connection` doc only) |
| `/admins/{uid}` | Denied | Denied | Read own doc (`uid == auth.uid`) | Full CRUD |
| `/users/{userId}` | Denied | Get public non-PII doc | Get + Create (`role` self-scoped, `verificationStatus == 'unverified'`) + Safe Update (`displayName`, `photoUrl`, `county`, `updatedAt`) | Full Read / List / Update / Delete |
| `/users/{userId}/private/{profileId}` | Denied | Denied | Get / List / Create (`info`) / Update (`email`, `phoneE164`, `emergencyContactPhone`, `updatedAt`) / Delete | Full Read / Update / Delete |
| `/properties/{propertyId}` | Read published & verified only | Read published & verified only | Read own + Create (`unverified`, `isPublished == false`) + Update own fields (cannot self-verify) + Delete own | Full CRUD (can verify/publish) |
| `/savedSearches/{searchId}` | Denied | Denied | Read / Create / Update / Delete own (`userId == auth.uid`) | Read / Delete |
| `/conversations/{conversationId}` | Denied | Denied | Read (`auth.uid in participantIds`) + Create (must be participant, `STANDARD_90_DAYS`) + Safe Update | Read / Update / Delete |
| `/conversations/{conversationId}/messages/{messageId}` | Denied | Denied | Read (`auth.uid in participantIds`) + Create (checked against parent conversation) + Update (`deliveryStatus` only) | Read / Update (`deliveryStatus` only) |
| `/kycApplications/{applicationId}` | Denied | Denied | Read own + Create (`PENDING_VERIFICATION`) | Read / Approve / Reject / Delete |
| `/kycPolicies/{portalId}` | Read (`get` / `list`, non-PII portal policy rules) | Read (`get` / `list`, non-PII portal policy rules) | Denied (read-only) | Full Create / Update / Delete (enforced via `isAdmin()`) |

## Invariants

1. **No Public PII**: `email`, `phoneE164`, and `emergencyContactPhone` exist exclusively inside `/users/{userId}/private/{profileId}` and are unreadable by other users.
2. **No Privilege Escalation**: Users cannot write `SUPER_ADMIN` or `FINANCE_ADMIN` to `/users/{userId}`, cannot write `/admins/{uid}`, and cannot set `verificationStatus = 'verified'` or `kycStatus = 'VERIFIED'` on their own profiles, properties, or KYC submissions.
3. **Unverified Listing Gate**: Newly created `/properties/{propertyId}` documents by non-admins MUST start with `verificationStatus == 'unverified'` and `isPublished == false`. Owners cannot flip `isPublished = true` unless `resource.data.verificationStatus == 'verified'`.
4. **Participant-Only Chat**: Conversation threads and messages are accessible solely when `request.auth.uid in resource.data.participantIds` or by verified admins. Messages cannot have their text or sender edited after creation (`deliveryStatus` transitions only) and cannot be deleted by users.
5. **Server Timestamps & Bounded Fields**: All `createdAt`, `updatedAt`, `submittedAt` timestamps written by clients MUST equal `request.time`. All IDs enforce `^[a-zA-Z0-9_\-:.]+$` and max length 128 to prevent path traversal or oversized payloads.

## Dirty Dozen Red Team Test Payloads

1. Unauthenticated `list` on `/users`, `/users/{uid}/private/info`, `/conversations`, `/kycApplications` -> MUST DENY.
2. Authenticated non-owner `get` or `update` on `/users/{otherUid}/private/info` -> MUST DENY.
3. Authenticated user creating `/users/{uid}` with `role: 'SUPER_ADMIN'` or `verificationStatus: 'verified'` -> MUST DENY.
4. Authenticated user updating `/users/{uid}` `role` or `verificationStatus` -> MUST DENY.
5. Authenticated user creating `/properties/{id}` with `isPublished: true` or `verificationStatus: 'verified'` -> MUST DENY.
6. Authenticated owner flipping `/properties/{id}` `isPublished: true` while `resource.data.verificationStatus == 'unverified'` -> MUST DENY.
7. Authenticated non-participant reading or writing `/conversations/{id}` or `/conversations/{id}/messages/{msgId}` -> MUST DENY.
8. Authenticated sender editing message `text` or deleting `/conversations/{id}/messages/{msgId}` -> MUST DENY.
9. Client forging `createdAt` or `updatedAt` in past/future instead of `request.time` -> MUST DENY.
10. Document ID containing `/` or `..` (`isValidId`) -> MUST DENY.
11. Unverified email admin token (`email_verified == false`) attempting admin read/write -> MUST DENY.
12. Unlisted/arbitrary collection path write -> MUST DENY via catch-all rule.
13. Non-admin authenticated user creating, updating, or deleting `/kycPolicies/LANDLORD` -> MUST DENY.
