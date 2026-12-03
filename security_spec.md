# iLap Store Firestore Security Specification

## 1. Data Invariants
1. **Catalog Integrity (`products/{productId}`)**: Every product must have a non-empty `name` (2–120 chars), `description` (2–1500 chars), positive `priceIqd` (1,000–500,000,000 IQD), non-negative `stock` (0–100,000), valid `category`, `imageUrl` (<= 350,000 chars), immutable `ownerId` and `createdAt`, and server-enforced `request.time` timestamps. Only verified admins may create, update, or delete products.
2. **Order Isolation & Payment Safety (`orders/{orderId}`)**: Only verified signed-in users (`email_verified == true`) may create orders, with `userId == request.auth.uid`, initial `status == 'pending'`, and bounded `items` (1–20 items). Full Qi Card numbers and CVVs are never stored; only `qiCardLast4` (<= 4 chars) is allowed. Orders are readable only by their `userId` owner or verified admins. Terminal statuses (`delivered`, `cancelled`) cannot be modified by non-admins.
3. **PII Isolation (`users/{userId}`)**: User profiles containing `email` and `displayName` are strictly readable and writable only by the profile owner (`userId == request.auth.uid`) or verified admins, with zero self-assigned role fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Product Creation**: `POST /products/p1` with `auth: null` -> `PERMISSION_DENIED`.
2. **Non-Admin Product Price Tampering**: `PATCH /products/p1` changing `priceIqd: 1` as customer `uid_bob` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Product**: `POST /products/p1` as admin including extra field `featuredHack: true` -> `PERMISSION_DENIED`.
4. **Denial-of-Wallet Oversized Product ID**: `POST /products/aaaa...(1500 chars)` -> `PERMISSION_DENIED` via `isValidId()`.
5. **Order Identity Spoofing**: `POST /orders/o1` as `uid_alice` with `userId: "uid_bob"` -> `PERMISSION_DENIED`.
6. **Pre-Approved Order Status Shortcutting**: `POST /orders/o1` as `uid_alice` with `status: "delivered"` -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: `POST /orders/o1` with client-supplied `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
8. **Cross-User Order PII Scraping**: `GET /orders/o_bob` or `LIST /orders` without `userId == request.auth.uid` filter as `uid_alice` -> `PERMISSION_DENIED`.
9. **Terminal State Re-Opening**: `PATCH /orders/o1` changing `status` from `delivered` back to `pending` as `uid_alice` -> `PERMISSION_DENIED`.
10. **Qi Card Full PAN Injection**: `POST /orders/o1` with `qiCardLast4: "4242424242424242"` (> 4 chars) -> `PERMISSION_DENIED`.
11. **Self-Assigned Admin Escalation in User Profile**: `POST /users/uid_alice` including `isAdmin: true` or `role: "admin"` -> `PERMISSION_DENIED`.
12. **Unverified Email Spoof**: `POST /orders/o1` where `token.email == 'robotoclek@gmail.com'` but `token.email_verified == false` -> `PERMISSION_DENIED`.
