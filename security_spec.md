# Vortex SalesDesk Security Specification

## Data Invariants
1. Every lead, message, and settings document belongs strictly to a single verified user (`owner_id == request.auth.uid == userId`).
2. Phone numbers on leads must match Indian E.164 format (`^\+91[6-9]\d{9}$`).
3. Every message must reference an existing parent lead owned by the same user (`exists` / `get` Master Gate check).
4. Timestamps (`created_at`, `updated_at`, `last_message_at`) must equal `request.time` on creation/update as enforced by the rules.
5. Immutable fields (`owner_id`, `lead_id`, `created_at`) cannot change on update.
6. No client-side secrets or WhatsApp access tokens are ever stored in Firestore or browser storage.

## Dirty Dozen Adversarial Payloads
1. **Cross-user lead read**: User B attempts `GET /users/userA/leads/lead1`. Expected: `PERMISSION_DENIED`.
2. **Identity spoofing on create**: User A creates a lead with `owner_id: "userB"`. Expected: `PERMISSION_DENIED`.
3. **Unverified email write**: User with `email_verified: false` attempts to create a lead. Expected: `PERMISSION_DENIED`.
4. **Invalid phone format**: Creating a lead with `phone_e164: "9876543210"` or `"+15551234567"`. Expected: `PERMISSION_DENIED`.
5. **Shadow field injection**: Creating or updating a lead with an extra key `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **Oversized string poisoning**: Updating `notes` with a 5,000-character string. Expected: `PERMISSION_DENIED`.
7. **ID poisoning**: Creating a lead with document ID containing spaces or >128 chars. Expected: `PERMISSION_DENIED`.
8. **Invalid status enum**: Setting lead `status` to `"SUPER_ADMIN"`. Expected: `PERMISSION_DENIED`.
9. **Timestamp forgery**: Setting `created_at` to a client-supplied past timestamp on create. Expected: `PERMISSION_DENIED`.
10. **Immutable owner mutation**: Updating `owner_id` on an existing lead. Expected: `PERMISSION_DENIED`.
11. **Orphaned message write**: Creating a message under a non-existent `leadId`. Expected: `PERMISSION_DENIED`.
12. **Blanket query scraping**: Unauthenticated or cross-user `list` query on `/users/userA/leads`. Expected: `PERMISSION_DENIED`.
