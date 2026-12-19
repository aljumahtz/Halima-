# Security Specification — Aljumahtz Mobiles Store

## 1. Data Invariants
1. **Default Deny**: All unrecognized paths are denied (`allow read, write: if false;`).
2. **Catalog Integrity**: Products (`products/{productId}`) and store configuration (`config/store`) are publicly readable so shoppers can browse without signing in, but mutations are strictly restricted to verified admins.
3. **Review Ownership**: Reviews live under `products/{productId}/reviews/{reviewId}`. Creation requires a verified authenticated user whose `userId` equals `request.auth.uid`, valid parent product existence (`exists()`), rating in `[1, 5]`, and server timestamp (`createdAt == request.time`). Deletion is allowed only for the review author or an admin.
4. **PII Isolation**: `users/{userId}` and `orders/{orderId}` hold PII (name, email, phone, street address). Neither allows blanket reads or unauthenticated reads. `users` is readable/writable strictly by `userId == request.auth.uid` or admin (`list` admin-only). `orders` is readable strictly by `resource.data.userId == request.auth.uid` or admin (`list` enforces `resource.data.userId == request.auth.uid` or admin).
5. **Payment Safety**: Orders never accept raw card numbers, CVVs, or mobile money PINs — only `paymentMethod`, `paymentProviderLabel`, `paymentReference`, and optional masked `paymentAccountHint` (e.g., `Visa •••• 4242` or `+255 754 *** 891`).
6. **Atomic Tracking Sync**: Every new `orders/{orderId}` must be created atomically with a matching non-PII `orderTracking/{orderId}` document via `writeBatch`, verified via `existsAfter()`. `orderTracking/{orderId}` permits single-document `get` by exact Order ID (no `list` scraping) so customers can track shipments without exposing PII.
7. **Admin Protection & Terminal State Locking**: Admin privileges require either `exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or the verified bootstrapped admin email (`aljumahbindaaud@gmail.com` with `email_verified == true`). Client writes to `admins/{userId}` are forbidden. Once an order reaches `delivered`, only an admin can update it.
8. **Temporal & ID Integrity**: All document IDs are validated with `isValidId()`. Timestamps (`createdAt`, `updatedAt`) must equal `request.time`. Every string and array enforces explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Order Creation**: Unauthenticated client writes to `orders/ORD-FAKE1` -> `PERMISSION_DENIED`.
2. **Cross-User Order Spoofing**: User A creates `orders/ORD-SPOOF1` with `userId: "user-b"` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on User Profile**: User A writes `users/uidA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
4. **Email Spoofing Admin Bypass**: Token has `email: "aljumahbindaaud@gmail.com"` but `email_verified: false` attempting `products/p1` write -> `PERMISSION_DENIED`.
5. **Non-Admin Catalog Tampering**: Regular customer updates `products/p1` price to `1` -> `PERMISSION_DENIED`.
6. **PII Scraping via List Orders**: Regular customer queries `orders` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
7. **Orphaned Review Creation**: Authenticated user creates review under nonexistent product `products/DOES_NOT_EXIST/reviews/r1` -> `PERMISSION_DENIED`.
8. **Out-of-Range Rating / Oversized Review**: Authenticated user submits `rating: 99` or 5000-char comment -> `PERMISSION_DENIED`.
9. **Client-Forged Timestamp**: Client creates `orders/ORD-TIME1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
10. **Non-Atomic Order Without Tracking Doc**: Client creates `orders/ORD-NOTRK1` alone without matching `orderTracking/ORD-NOTRK1` -> `PERMISSION_DENIED`.
11. **Order Status Self-Escalation**: Regular customer updates `orders/ORD-123` to `status: "delivered"` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Regular user writes `admins/<uid>` with `{ uid, role: "admin" }` -> `PERMISSION_DENIED`.
