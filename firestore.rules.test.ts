/**
 * Verification matrix matching security_spec.md Dirty Dozen adversarial payloads.
 * Run against the Firestore Rules Emulator when @firebase/rules-unit-testing is installed.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, case: 'Cross-user lead read', path: '/users/userA/leads/lead1', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 2, case: 'Identity spoofing on create', path: '/users/userA/leads/lead2', payload: { owner_id: 'userB' }, expect: 'PERMISSION_DENIED' },
  { id: 3, case: 'Unverified email write', path: '/users/userA/leads/lead3', auth: { uid: 'userA', email_verified: false }, expect: 'PERMISSION_DENIED' },
  { id: 4, case: 'Invalid phone format', path: '/users/userA/leads/lead4', payload: { phone_e164: '9876543210' }, expect: 'PERMISSION_DENIED' },
  { id: 5, case: 'Shadow field injection', path: '/users/userA/leads/lead5', payload: { isAdmin: true }, expect: 'PERMISSION_DENIED' },
  { id: 6, case: 'Oversized notes string', path: '/users/userA/leads/lead6', payload: { notes: 'x'.repeat(5000) }, expect: 'PERMISSION_DENIED' },
  { id: 7, case: 'Invalid lead doc ID', path: '/users/userA/leads/bad id with spaces', expect: 'PERMISSION_DENIED' },
  { id: 8, case: 'Invalid status enum', path: '/users/userA/leads/lead8', payload: { status: 'SUPER_ADMIN' }, expect: 'PERMISSION_DENIED' },
  { id: 9, case: 'Client-forged created_at timestamp', path: '/users/userA/leads/lead9', payload: { created_at: '2020-01-01T00:00:00Z' }, expect: 'PERMISSION_DENIED' },
  { id: 10, case: 'Immutable owner_id mutation', path: '/users/userA/leads/lead1', payload: { owner_id: 'userC' }, expect: 'PERMISSION_DENIED' },
  { id: 11, case: 'Orphaned message write', path: '/users/userA/leads/missing-lead/messages/msg1', expect: 'PERMISSION_DENIED' },
  { id: 12, case: 'Blanket cross-user list query', path: '/users/userA/leads', actor: 'anon', expect: 'PERMISSION_DENIED' },
] as const;
