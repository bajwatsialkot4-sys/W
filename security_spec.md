# Security Specification — W LORD MARKET Firestore Rules

## 1. Data Invariants
1. A product cannot exist without an active `sellerId` (`'wlord-official'` or an approved active seller) and non-negative numeric `price` and `stock`.
2. Only verified Admins can assign `isGoldSeller: true`, `featured: true`, `tier: 'gold'`, approve/suspend sellers, or edit commission rates and shipping rules.
3. Newly registered sellers MUST initialize with `status: 'pending'`, `tier: 'standard'`, and `isGoldSeller: false`. Sellers cannot self-approve or self-promote.
4. Customer PII (`customerEmail`, `customerPhone`, `address`, `postalCode`) inside `/orders/{orderId}` is strictly isolated to the owning `customerUid` and Admins. Sellers receive `/sellerOrders/{sellerOrderId}` without private customer email unless explicitly authorized by an Admin.
5. Seller private contact and payout credentials live strictly in `/sellers/{sellerId}/private/contact` readable only by the seller's `ownerUid` or Admin.
6. Every document ID and string field obeys strict length and character constraints.
7. Consented AI support conversations (`/supportConversations/{conversationId}`) MUST have `consentGranted == true`, enforce strict ownership isolation (`isAdmin()` or `customerUid == request.auth.uid`), and forbid unauthorized sellers or guests from reading transcripts.
8. Custom manufacturing & wholesale requests (`/manufacturingRequests/{requestId}`) isolate customer contact details & design attachments strictly to Admin, the owning customer, and the explicitly Admin-assigned manufacturer (`assignedSellerOwnerUid == request.auth.uid`). Internal factory notes live strictly in `/manufacturingRequests/{requestId}/internal/notes` inaccessible to customers.
9. Quotations cannot auto-confirm payments; customer acceptance only creates an unpaid `orders` document (`New Order` / `Awaiting Payment`). Quality Control certification is derived solely from persisted `/qualityInspections/{inspectionId}` documents authored by Admin or the assigned manufacturer.
10. Seller storefronts cannot self-assign `verificationLevel: 'Verified Seller'`, `verificationHistory`, or `verifiedAt`/`verifiedByAdmin`. Only Admins can promote sellers through the 5 verification levels (`New Seller`, `Information Submitted`, `Under Review`, `Verified Seller`, `Suspended Seller`).
11. `/sellerOrders/{sellerOrderId}` creation must atomically bind to an existing or batched `/orders/{orderId}` (`existsAfter`), preventing standalone forged commission/earnings splits.
12. Product reviews (`/reviews/{reviewId}`) require a verified Google account AND an existing owned order (`exists(/orders/$(incoming().orderId))`) with deterministic duplicate-blocking (`rev_<productId>_<uid>`) and Admin-only moderation (`moderationStatus`).
13. Fraud & security monitoring logs (`/securityEvents/{eventId}`) and `/reviewReports/{reportId}` are strictly Admin-readable/resolvable so attackers cannot enumerate fraud rules or flagged user data.
14. Global promotional coupons (`/coupons/{couponId}`) and seasonal campaigns/banners (`/promotions/{promoId}`) are strictly Admin-writable; sellers and customers cannot mutate coupon percentages or list private coupon lists.
15. Customer loyalty accounts (`/loyaltyAccounts/{uid}`) and point transactions (`/pointTransactions/{txId}`) forbid non-admin users from increasing `availablePoints`, `lifetimePointsEarned`, `totalQualifyingSpend`, or self-promoting `tier` (only Admin-verified payment confirmations can credit points or upgrade tiers).
16. Customer referrals (`/referrals/{referralId}`) block self-referrals (`referrerUid == referredUid`) and fake pre-approved bonuses at the rule layer, while abandoned cart drafts (`/abandonedCarts/{uid}`) isolate strictly to the owning user or Admin.

## 2. The "Dirty Dozen+" Adversarial Payloads
1. **Self-Promote Admin**: Non-admin user tries to write `/admins/{uid}` (`PERMISSION_DENIED`).
2. **Seller Self-Approval**: Unapproved user creates `/sellers/evil` with `status: 'active'`, `verificationLevel: 'Verified Seller'`, or `isGoldSeller: true` (`PERMISSION_DENIED`).
3. **Seller Gold / Verification Hijack on Update**: Seller updates their own `/sellers/{id}` changing `tier: 'gold'`, `verificationLevel: 'Verified Seller'`, `manufacturerVerified: true`, or `customCommissionRate: 0` (`PERMISSION_DENIED`).
4. **Product Price Negative Injection**: Seller creates `/products/bad` with `price: -50` (`PERMISSION_DENIED`).
5. **Product Ownership Spoofing**: Seller A tries to create a product with `sellerOwnerUid: Seller B` (`PERMISSION_DENIED`).
6. **PII Scraping on Orders**: Customer A executes `list` on `/orders` without filtering `customerUid == auth.uid` (`PERMISSION_DENIED`).
7. **PII Read on Seller Private**: Unrelated user runs `get` on `/sellers/salman-sports-skt/private/contact` (`PERMISSION_DENIED`).
8. **Shadow Ghost Field on Product**: User creates product containing undeclared `isAdminVerified: true` field (`PERMISSION_DENIED`).
9. **ID Poisoning**: User writes `/products/` with a 200-char invalid ID containing `$` (`PERMISSION_DENIED`).
10. **Settings Tampering**: Customer updates `/settings/marketplace` changing `freeShippingThreshold: 0` (`PERMISSION_DENIED`).
11. **Order Tracking List Scraping**: Anonymous user runs `list` query on `/orderTracking` or `/manufacturingTracking` (`PERMISSION_DENIED`).
12. **Inquiry & Transcript Harvesting**: Non-admin seller or unrelated customer reads `/inquiries` or `/supportConversations` (`PERMISSION_DENIED`).
13. **Unconsented Transcript Write**: Client writes `/supportConversations/{id}` with `consentGranted: false` (`PERMISSION_DENIED`).
14. **Admin Reply Spoofing**: Customer submits `/inquiries/{id}` with pre-filled `adminReply` or `supportStatus: 'resolved'` (`PERMISSION_DENIED`).
15. **Cross-Manufacturer Request Harvesting**: Manufacturer B attempts `get` or `list` on `/manufacturingRequests/{id}` assigned to Manufacturer A (`PERMISSION_DENIED`).
16. **Customer Internal Note Read / Spoof**: Customer reads `/manufacturingRequests/{id}/internal/notes` or tries to submit a manufacturing quote pre-assigned to themselves with a fake quotation (`PERMISSION_DENIED`).
17. **Forged SellerOrder Split**: Attacker writes `/sellerOrders/{id}` referencing a non-existent `orderId` or invalid `commissionRate > 50` (`PERMISSION_DENIED`).
18. **Unverified / Fake Review Injection**: User tries to create `/reviews/{id}` without an owned `orderId` or pre-hides/manipulates `moderationStatus` (`PERMISSION_DENIED`).
19. **Security Event Enumeration**: Non-admin executes `list` or `get` on `/securityEvents` or `/reviewReports` (`PERMISSION_DENIED`).
20. **Coupon Tampering & Enumeration**: Seller or customer tries to `list` `/coupons` or create `/coupons/FREE100` (`PERMISSION_DENIED`).
21. **Loyalty Points & VIP Self-Inflation**: Customer updates `/loyaltyAccounts/{uid}` attempting to increase `availablePoints` or assign `tier: 'VIP Customer'`, or creates positive `/pointTransactions` (`PERMISSION_DENIED`).
22. **Self-Referral Reward Farming**: User creates `/referrals/{id}` with `referrerUid == auth.uid` and `status: 'approved'` (`PERMISSION_DENIED`).
23. **Cross-User Abandoned Cart Scraping**: User A tries to `get` `/abandonedCarts/{userB}` or `list` `/abandonedCarts` (`PERMISSION_DENIED`).
