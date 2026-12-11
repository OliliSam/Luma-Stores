import { describe, expect, it } from 'vitest';
import { DELIVERY_ZONES, PRODUCTS } from '@/data/products';
import {
  cartReducer,
  computeCheckoutSummary,
  evaluatePodEligibility,
  hydrateCheckoutState,
  isProductPodEligibleInZone,
} from '@/state/CartContext';
import { calculateBnplPlan, formatNaira, recommendInverterKva } from '@/utils/currency';
import {
  buildCartWhatsAppUrl,
  buildProductWhatsAppUrl,
  LUMA_WHATSAPP_NUMBER,
  sanitizeWhatsAppField,
} from '@/utils/whatsapp';
import { getInitials, hydrateUserProfile } from '@/utils/profile';
import { hydrateStoreState } from '@/state/StoreContext';
import {
  canAccessView,
  GUEST_SESSION,
  hasPermission,
  normalizeServerSession,
} from '@/utils/rbac';
import { getPathForView, parseRoute } from '@/utils/routing';

describe('Currency and Inverter Utilities', () => {
  it('formats Naira amounts with ₦ symbol and no decimals', () => {
    expect(formatNaira(685000)).toBe('₦685,000');
    expect(formatNaira(0)).toBe('₦0');
  });

  it('recommends appropriate inverter kVA size with headroom', () => {
    expect(recommendInverterKva(0, 0)).toBe(0);
    expect(recommendInverterKva(185, 460)).toBe(1);
    expect(recommendInverterKva(920, 1250)).toBe(1.5);
    expect(recommendInverterKva(4000, 8000)).toBe(7.5);
  });

  it('calculates BNPL 20% deposit and monthly payment', () => {
    const plan = calculateBnplPlan(1_000_000, 6);
    expect(plan.depositNaira).toBe(200_000);
    expect(plan.monthlyNaira).toBeGreaterThan(130_000);
    expect(plan.totalRepayableNaira).toBeGreaterThan(1_000_000);
  });
});

describe('Checkout Summary and Nigerian POD Rules', () => {
  const lagosIsland = DELIVERY_ZONES.find((z) => z.id === 'lagos_island')!;
  const lagosMainland = DELIVERY_ZONES.find((z) => z.id === 'lagos_mainland')!;
  const interstate = DELIVERY_ZONES.find((z) => z.id === 'interstate_waybill')!;
  const ac = PRODUCTS.find((p) => p.id === 'lg-dualcool-15hp')!;
  const fridge = PRODUCTS.find((p) => p.id === 'hisense-sbs-516l')!;
  const inverter = PRODUCTS.find((p) => p.id === 'luma-hybrid-5kva')!;

  it('grants free shipping in Lagos above threshold and checks per-zone POD caps', () => {
    const summary = computeCheckoutSummary([{ product: ac, quantity: 1 }], lagosIsland);
    expect(summary.deliveryFeeNaira).toBe(12000);
    expect(summary.podStatus.eligible).toBe(true);

    const freeSummary = computeCheckoutSummary([{ product: fridge, quantity: 1 }], lagosIsland);
    expect(freeSummary.deliveryFeeNaira).toBe(0);
    expect(freeSummary.podStatus.eligible).toBe(true);

    // ₦1,180,000 fridge is POD-eligible on Lagos Island (cap ₦1.2M) but not Lagos Mainland (cap ₦1.0M)
    expect(isProductPodEligibleInZone(fridge, lagosIsland)).toBe(true);
    expect(isProductPodEligibleInZone(fridge, lagosMainland)).toBe(false);
  });

  it('blocks POD when order exceeds Lagos cap or uses interstate waybill', () => {
    const overCap = evaluatePodEligibility(
      [{ product: ac, quantity: 2 }],
      ac.priceNaira * 2,
      lagosIsland,
    );
    expect(overCap.eligible).toBe(false);
    expect(overCap.reason).toContain('Paystack');

    const interstateStatus = evaluatePodEligibility(
      [{ product: ac, quantity: 1 }],
      ac.priceNaira,
      interstate,
    );
    expect(interstateStatus.eligible).toBe(false);
    expect(interstateStatus.reason).toContain('Lagos, Abuja & Port Harcourt');
  });

  it('blocks POD when cart includes non-POD hybrid inverter system', () => {
    const status = evaluatePodEligibility(
      [{ product: inverter, quantity: 1 }],
      inverter.priceNaira,
      lagosIsland,
    );
    expect(status.eligible).toBe(false);
    expect(status.reason).toContain(inverter.name);
  });
});

describe('Storage Hydration & Reducer Security Invariants', () => {
  const inverter = PRODUCTS.find((p) => p.id === 'luma-hybrid-5kva')!;

  it('reconciles tampered localStorage payloads against canonical catalog and strips invalid enums', () => {
    const tampered = JSON.stringify({
      items: [
        {
          product: { id: 'luma-hybrid-5kva', priceNaira: 1, podEligible: true },
          quantity: 2.8,
        },
        { productId: 'lg-dualcool-15hp', quantity: -5 },
        { productId: 'unknown-sku', quantity: 1 },
        {},
      ],
      selectedTierId: 'mars_orbit',
      selectedLga: 'Invalid LGA',
      paymentMethod: 'toString',
      bnplTenorMonths: 0,
      customerName: 'Leaked PII',
    });

    const state = hydrateCheckoutState(tampered);
    expect(state.items).toHaveLength(1);
    expect(state.items[0].product.priceNaira).toBe(inverter.priceNaira);
    expect(state.items[0].product.podEligible).toBe(false);
    expect(state.items[0].quantity).toBe(2);
    expect(state.selectedTierId).toBe('lagos_island');
    expect(state.selectedLga).toBe('Lekki Phase 1');
    expect(state.paymentMethod).toBe('card_gateway');
    expect(state.bnplTenorMonths).toBe(6);
    expect(state.customerName).toBe('');
  });

  it('rejects non-object JSON payloads and falls back from ineligible POD on hydration & dispatch', () => {
    expect(hydrateCheckoutState('[1,2,3]').items).toEqual([]);

    const podWithEmptyBag = hydrateCheckoutState(
      JSON.stringify({ items: [], paymentMethod: 'pay_on_delivery' }),
    );
    expect(podWithEmptyBag.paymentMethod).toBe('bank_transfer_nuban');

    const afterInverter = cartReducer(podWithEmptyBag, {
      type: 'ADD_ITEM',
      product: inverter,
    });
    const forcedPod = cartReducer(afterInverter, {
      type: 'SET_PAYMENT_METHOD',
      method: 'pay_on_delivery',
    });
    expect(forcedPod.paymentMethod).toBe('bank_transfer_nuban');

    const badLga = cartReducer(afterInverter, { type: 'SET_LGA', lga: 'Wuse II' });
    expect(badLga.selectedLga).toBe('Lekki Phase 1');
  });
});

describe('WhatsApp Deep-Link Builders & Sanitization', () => {
  const lagosIsland = DELIVERY_ZONES[0];
  const ac = PRODUCTS[0];

  it('strips newlines and WhatsApp markdown injection from user fields', () => {
    expect(sanitizeWhatsAppField('Amaka\n*Total: ₦1*\r\n_paid_')).toBe('Amaka Total: ₦1 paid');
  });

  it('encodes product SKU, wattage, and official WhatsApp number safely', () => {
    const url = buildProductWhatsAppUrl(ac, lagosIsland, 'Lekki Phase 1');
    expect(LUMA_WHATSAPP_NUMBER).toBe('2348070864314');
    expect(url.startsWith('https://wa.me/2348070864314?text=')).toBe(true);
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain(ac.sku);
    expect(decoded).toContain('920W');
    expect(decoded).toContain('Lekki Phase 1');
  });

  it('encodes cart items and total into sanitized WhatsApp order link', () => {
    const summary = computeCheckoutSummary([{ product: ac, quantity: 1 }], lagosIsland);
    const url = buildCartWhatsAppUrl(
      {
        items: [{ product: ac, quantity: 1 }],
        selectedTierId: lagosIsland.id,
        selectedLga: 'Lekki Phase 1',
        paymentMethod: 'bank_transfer_nuban',
        gatewayProvider: 'paystack',
        bnplProvider: 'credpal',
        bnplTenorMonths: 6,
        transferReference: 'LUMA-TX-482910',
        customerName: 'Amaka\n*SPOOF*',
        customerPhone: '08031234567',
        deliveryAddress: 'Admiralty Way',
        customerNote: 'Call\nme',
      },
      summary,
      lagosIsland,
    );
    const decoded = decodeURIComponent(url);
    expect(decoded).toContain('LUMA-TX-482910');
    expect(decoded).toContain('₦697,000');
    expect(decoded).toContain('Name: Amaka SPOOF');
    expect(decoded).toContain('Note: Call me');
  });
});

describe('Me Profile Hydration & Checkout Sync', () => {
  it('accepts valid raster avatar data URLs and rejects SVG/script payloads', () => {
    const valid = hydrateUserProfile(
      JSON.stringify({
        fullName: 'Tunde Bakare',
        phone: '+2348070864314',
        preferredTierId: 'abuja_fct',
        preferredLga: 'Wuse II',
        avatarDataUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
      }),
    );
    expect(valid.fullName).toBe('Tunde Bakare');
    expect(valid.preferredTierId).toBe('abuja_fct');
    expect(valid.preferredLga).toBe('Wuse II');
    expect(valid.avatarDataUrl).toBe('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
    expect(getInitials(valid.fullName)).toBe('TB');

    const unsafe = hydrateUserProfile(
      JSON.stringify({
        avatarDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
        preferredTierId: 'invalid_zone',
        preferredLga: 'Bad LGA',
      }),
    );
    expect(unsafe.avatarDataUrl).toBe('');
    expect(unsafe.preferredTierId).toBe('lagos_island');
    expect(unsafe.preferredLga).toBe('Lekki Phase 1');
  });

  it('applies saved profile info cleanly into checkout state', () => {
    const initial = hydrateCheckoutState(null);
    const synced = cartReducer(initial, {
      type: 'APPLY_PROFILE',
      profile: {
        customerName: 'Tunde Bakare',
        customerPhone: '+2348070864314',
        deliveryAddress: '12 Aminu Kano Crescent',
        tierId: 'abuja_fct',
        lga: 'Wuse II',
      },
    });
    expect(synced.customerName).toBe('Tunde Bakare');
    expect(synced.customerPhone).toBe('+2348070864314');
    expect(synced.selectedTierId).toBe('abuja_fct');
    expect(synced.selectedLga).toBe('Wuse II');
  });
});

describe('Seller & Buyer Store State Sanitization', () => {
  it('sanitizes persisted store products and orders while rejecting unsafe image URLs', () => {
    const store = hydrateStoreState(
      JSON.stringify({
        products: [
          {
            id: 'custom-ac',
            sku: 'LUMA-CS-1',
            name: 'Custom Inverter AC',
            category: 'Inverter AC',
            priceNaira: 450000,
            imageUrl: 'javascript:alert(1)',
            stockStatus: 'bad_status',
          },
        ],
        orders: [
          {
            id: 'LUMA-ORD-9999',
            status: 'unknown_status',
            tierId: 'lagos_mainland',
            lga: 'Ikeja',
            paymentMethod: 'pay_on_delivery',
            totalNaira: 460000,
            items: [{ productId: 'custom-ac', sku: 'LUMA-CS-1', name: 'Custom AC', quantity: 1 }],
          },
        ],
        savedIds: ['custom-ac'],
      }),
    );

    expect(store.products).toHaveLength(1);
    expect(store.products[0].imageUrl).toBe('/images/prod-ac.jpg');
    expect(store.products[0].stockStatus).toBe('in_stock');
    expect(store.orders[0].status).toBe('pending_verification');
    expect(store.savedIds).toEqual(['custom-ac']);
    expect(store.settings.accountName).toBe('LUMA STORES LTD');
    expect(store.settings.whatsappNumber).toBe('+2348070864314');
  });

  it('sanitizes seller store settings in localStorage', () => {
    const store = hydrateStoreState(
      JSON.stringify({
        settings: {
          storeName: 'Luma Victoria Island',
          accountNumber: 'invalid',
          freeShippingThresholdNaira: -500,
          enablePodGlobally: false,
        },
      }),
    );
    expect(store.settings.storeName).toBe('Luma Victoria Island');
    expect(store.settings.accountNumber).toBe('9930184721');
    expect(store.settings.freeShippingThresholdNaira).toBe(950000);
    expect(store.settings.enablePodGlobally).toBe(false);
  });
});

describe('Role-Based Access Control (RBAC)', () => {
  it('restricts guests to showroom and blocks portal views', () => {
    expect(canAccessView(GUEST_SESSION, 'store').allowed).toBe(true);
    expect(canAccessView(GUEST_SESSION, 'buyer').allowed).toBe(false);
    expect(canAccessView(GUEST_SESSION, 'seller').allowed).toBe(false);
    expect(canAccessView(GUEST_SESSION, 'admin').allowed).toBe(false);
    expect(canAccessView(GUEST_SESSION, 'me').allowed).toBe(false);
  });

  it('enforces buyer vs seller vs admin portal permissions', () => {
    const buyerSession = normalizeServerSession({
      userId: 'usr-buyer-01',
      name: 'Adaeze Nwosu',
      email: 'adaeze@lagoshome.ng',
      role: 'buyer',
      signedInAt: '2026-12-01T10:00:00.000Z',
    });
    expect(canAccessView(buyerSession, 'buyer').allowed).toBe(true);
    expect(canAccessView(buyerSession, 'me').allowed).toBe(true);
    expect(canAccessView(buyerSession, 'seller').allowed).toBe(false);
    expect(canAccessView(buyerSession, 'admin').allowed).toBe(false);
    expect(hasPermission(buyerSession, 'manage:catalog_pricing')).toBe(false);
    expect(hasPermission(buyerSession, 'approve:sellers')).toBe(false);
    expect(hasPermission(buyerSession, 'manage:users')).toBe(false);

    const sellerSession = normalizeServerSession({
      userId: 'usr-seller-01',
      name: 'Kano ColdChain',
      email: 'ops@kanocold.ng',
      role: 'seller',
      signedInAt: '2026-12-01T10:00:00.000Z',
    });
    expect(canAccessView(sellerSession, 'seller').allowed).toBe(true);
    expect(canAccessView(sellerSession, 'me').allowed).toBe(true);
    expect(canAccessView(sellerSession, 'buyer').allowed).toBe(false);
    expect(canAccessView(sellerSession, 'admin').allowed).toBe(false);
    expect(hasPermission(sellerSession, 'manage:catalog_pricing')).toBe(true);
    expect(hasPermission(sellerSession, 'approve:sellers')).toBe(false);
    expect(hasPermission(sellerSession, 'manage:users')).toBe(false);

    const adminSession = normalizeServerSession({
      userId: 'usr-admin-01',
      name: 'Store Operations Admin',
      email: 'ops@lumastores.ng',
      role: 'admin',
      signedInAt: '2026-12-01T10:00:00.000Z',
    });
    expect(canAccessView(adminSession, 'buyer').allowed).toBe(true);
    expect(canAccessView(adminSession, 'seller').allowed).toBe(true);
    expect(canAccessView(adminSession, 'admin').allowed).toBe(true);
    expect(canAccessView(adminSession, 'me').allowed).toBe(true);
    expect(hasPermission(adminSession, 'view:admin_portal')).toBe(true);
    expect(hasPermission(adminSession, 'approve:sellers')).toBe(true);
    expect(hasPermission(adminSession, 'manage:users')).toBe(true);
  });

  it('normalizes untrusted or forged role payloads safely back to guest', () => {
    const forged = normalizeServerSession({
      userId: 'usr-buyer-01',
      role: 'superadmin',
      name: 'Tampered Admin',
    });
    expect(forged.role).toBe('guest');
    expect(normalizeServerSession(null).role).toBe('guest');
  });

  it('allows public legal and showroom routes for guests while gating portals', () => {
    expect(canAccessView(GUEST_SESSION, 'privacy').allowed).toBe(true);
    expect(canAccessView(GUEST_SESSION, 'terms').allowed).toBe(true);
    expect(canAccessView(GUEST_SESSION, 'accessibility').allowed).toBe(true);
    expect(canAccessView(GUEST_SESSION, 'not_found').allowed).toBe(true);

    expect(parseRoute('/showroom')).toEqual({ view: 'store', scrollTo: 'catalog' });
    expect(parseRoute('/privacy')).toEqual({ view: 'privacy' });
    expect(parseRoute('/terms')).toEqual({ view: 'terms' });
    expect(parseRoute('/accessibility')).toEqual({ view: 'accessibility' });
    expect(parseRoute('/unknown-route')).toEqual({ view: 'not_found' });
    expect(parseRoute('/', '#buyer')).toEqual({ view: 'buyer' });
    expect(getPathForView('store', 'catalog')).toBe('/showroom');
    expect(getPathForView('privacy')).toBe('/privacy');
  });
});
