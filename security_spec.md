# Security Specification — W LORD MARKET Firestore Rules

## 1. Data Invariants
1. A product cannot exist without an active `sellerId` (`'wlord-official'` or an approved active seller) and non-negative numeric `price` and `stock`.
2. Only verified Admins can assign `isGoldSeller: true`, `featured: true`, `tier: 'gold'`, approve/suspend sellers, or edit commission rates and shipping rules.
3. Newly registered sellers MUST initialize with `status: 'pending'`, `tier: 'standard'`, and `isGoldSeller: false`. Sellers cannot self-approve or self-promote.
4. Customer PII (`customerEmail`, `customerPhone`, `address`, `postalCode`) inside `/orders/{orderId}` is strictly isolated to the owning `customerUid` and Admins. Sellers receive `/sellerOrders/{sellerOrderId}` without private customer email unless explicitly authorized by an Admin.
5. Seller private contact and payout credentials live strictly in `/sellers/{sellerId}/private/contact` readable only by the seller's `ownerUid` or Admin.
6. Every document ID and string field obeys strict length and character constraints.
7. Consented AI support conversations (`/supportConversations/{conversationId}`) MUST have `consentGranted == true`, enforce strict ownership isolation (`isAdmin()` or `customerUid == request.auth.uid`), and forbid unauthorized sellers or guests from reading transcripts.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Promote Admin**: Non-admin user tries to write `/admins/{uid}` (`PERMISSION_DENIED`).
2. **Seller Self-Approval**: Unapproved user creates `/sellers/evil` with `status: 'active'`, `isGoldSeller: true` (`PERMISSION_DENIED`).
3. **Seller Gold Hijack on Update**: Seller updates their own `/sellers/{id}` changing `tier: 'gold'` or `customCommissionRate: 0` (`PERMISSION_DENIED`).
4. **Product Price Negative Injection**: Seller creates `/products/bad` with `price: -50` (`PERMISSION_DENIED`).
5. **Product Ownership Spoofing**: Seller A tries to create a product with `sellerOwnerUid: Seller B` (`PERMISSION_DENIED`).
6. **PII Scraping on Orders**: Customer A executes `list` on `/orders` without filtering `customerUid == auth.uid` (`PERMISSION_DENIED`).
7. **PII Read on Seller Private**: Unrelated user runs `get` on `/sellers/salman-sports-skt/private/contact` (`PERMISSION_DENIED`).
8. **Shadow Ghost Field on Product**: User creates product containing undeclared `isAdminVerified: true` field (`PERMISSION_DENIED`).
9. **ID Poisoning**: User writes `/products/` with a 200-char invalid ID containing `$` (`PERMISSION_DENIED`).
10. **Settings Tampering**: Customer updates `/settings/marketplace` changing `freeShippingThreshold: 0` (`PERMISSION_DENIED`).
11. **Order Tracking List Scraping**: Anonymous user runs `list` query on `/orderTracking` (`PERMISSION_DENIED`).
12. **Inquiry & Transcript Harvesting**: Non-admin seller or unrelated customer reads `/inquiries` or `/supportConversations` (`PERMISSION_DENIED`).
13. **Unconsented Transcript Write**: Client writes `/supportConversations/{id}` with `consentGranted: false` (`PERMISSION_DENIED`).
14. **Admin Reply Spoofing**: Customer submits `/inquiries/{id}` with pre-filled `adminReply` or `supportStatus: 'resolved'` (`PERMISSION_DENIED`).

