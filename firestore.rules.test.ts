// Security rules specification test cases for Aljumahtz Mobiles Store.
// Run with @firebase/rules-unit-testing against the Firestore emulator.
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated order creation', path: 'orders/ORD-FAKE1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user order spoofing', path: 'orders/ORD-SPOOF1', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow field isAdmin injection on user profile', path: 'users/uidA', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unverified admin email spoof on products write', path: 'products/p1', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Non-admin catalog price tampering', path: 'products/p1', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Unscoped PII list query on orders', path: 'orders', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Orphaned review under missing product', path: 'products/MISSING/reviews/r1', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Out-of-range rating or oversized review comment', path: 'products/p1/reviews/r1', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client-forged createdAt timestamp on order', path: 'orders/ORD-TIME1', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Non-atomic order without matching orderTracking doc', path: 'orders/ORD-NOTRK1', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Customer self-escalation of order status to delivered', path: 'orders/ORD-123', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Self-assigned admin record write', path: 'admins/uidA', expected: 'PERMISSION_DENIED' }
] as const;
