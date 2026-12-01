# Luma Stores (`LU | MA`)

Inverter-ready Nigerian home appliance commerce platform featuring a warm, dark-vintage editorial interface, looping split-aperture portal animation, procedural ambient Web Audio soundscape, and server-enforced Role-Based Access Control (RBAC) across dedicated **Buyer**, **Seller**, and **Admin** portals.

## Key Capabilities

- **Looping Split-Aperture Hero & 3D Backdrop**: Smooth Contra-style `LU | MA` stage transitions (`Slit` → `Pill` → `Circle` → `2:1 Stadium`), click-reactive 3D mesh canvas, and calm Web Audio synth ambience.
- **Server-Enforced RBAC (`server/authHandler.ts`)**:
  - `scrypt` password hashing with timing-safe verification (`crypto.timingSafeEqual`)
  - Opaque `HttpOnly; SameSite=Lax` `luma_sid` session cookies and IP/email rate limiting
  - **Buyer Portal**: Showroom catalog, Bag & Checkout (Paystack/Flutterwave preview, Virtual NUBAN transfer, CredPal/Carbon Zero BNPL, Lagos/Abuja/PH Pay-on-Delivery eligibility), WhatsApp concierge (`+234 807 086 4314`), Orders, and editable Member Profile (`Me`).
  - **Seller Portal**: Pending merchant applications stay blocked (`403`) until verified by Store Operations Admin; once approved, sellers manage inventory, Naira (`₦`) pricing, order dispatch, delivery zones, and store settings.
  - **Admin Portal**: Merchant onboarding approvals queue, Buyers/Sellers user governance (suspend/activate with immediate session revocation), RBAC permissions matrix, order oversight, catalog control, and platform settlement configuration.

## Local Development

```bash
npm install
cp .env.example .env.local # configure LUMA_ADMIN_EMAIL & LUMA_ADMIN_PASSWORD
npm run dev
```

## Verification

```bash
npm test
npm run build
```
