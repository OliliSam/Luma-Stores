import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { DELIVERY_ZONES, PRODUCTS } from '@/data/products';
import { useStore } from '@/state/StoreContext';
import type {
  BnplProvider,
  CartItem,
  CheckoutState,
  CheckoutSummary,
  DeliveryTierId,
  DeliveryZone,
  GatewayProvider,
  PaymentMethod,
  PodEligibilityStatus,
  Product,
} from '@/types/store';
import { formatNaira, recommendInverterKva } from '@/utils/currency';

const STORAGE_KEY = 'luma_cart_v1';
const MAX_ITEM_QTY = 99;
const DEFAULT_ZONE = DELIVERY_ZONES[0];

const VALID_PAYMENT_METHODS: ReadonlySet<PaymentMethod> = new Set([
  'card_gateway',
  'bank_transfer_nuban',
  'bnpl',
  'pay_on_delivery',
]);
const VALID_GATEWAYS: ReadonlySet<GatewayProvider> = new Set(['paystack', 'flutterwave']);
const VALID_BNPL_PROVIDERS: ReadonlySet<BnplProvider> = new Set(['credpal', 'carbon_zero']);
const VALID_TENORS: ReadonlySet<3 | 6 | 12> = new Set([3, 6, 12]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampQty(qty: number): number {
  if (!Number.isFinite(qty)) return 1;
  return Math.min(MAX_ITEM_QTY, Math.max(1, Math.floor(qty)));
}

function sanitizeHydratedItems(rawItems: unknown, catalog: Product[] = PRODUCTS): CartItem[] {
  if (!Array.isArray(rawItems)) return [];
  const byId = new Map<string, CartItem>();

  for (const entry of rawItems) {
    if (!isPlainRecord(entry)) continue;
    const rawId =
      typeof entry.productId === 'string'
        ? entry.productId
        : isPlainRecord(entry.product) && typeof entry.product.id === 'string'
          ? entry.product.id
          : null;
    if (!rawId) continue;

    const canonicalProduct = catalog.find((p) => p.id === rawId);
    if (!canonicalProduct) continue;

    if (typeof entry.quantity !== 'number' || !Number.isFinite(entry.quantity) || entry.quantity <= 0) {
      continue;
    }
    const qty = clampQty(entry.quantity);
    const existing = byId.get(canonicalProduct.id);
    byId.set(canonicalProduct.id, {
      product: canonicalProduct,
      quantity: Math.min(MAX_ITEM_QTY, (existing?.quantity ?? 0) + qty),
    });
  }

  return Array.from(byId.values());
}

export function hydrateCheckoutState(
  rawJson: string | null,
  catalog: Product[] = PRODUCTS,
): CheckoutState {
  const base: CheckoutState = {
    items: [],
    selectedTierId: DEFAULT_ZONE.id,
    selectedLga: DEFAULT_ZONE.lgas[0],
    paymentMethod: 'card_gateway',
    gatewayProvider: 'paystack',
    bnplProvider: 'credpal',
    bnplTenorMonths: 6,
    transferReference: 'LUMA-TX-482910',
    customerName: '',
    customerPhone: '',
    deliveryAddress: '',
    customerNote: '',
  };

  if (!rawJson) return base;

  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainRecord(parsed)) return base;

    const validZone =
      DELIVERY_ZONES.find((z) => z.id === parsed.selectedTierId) ?? DEFAULT_ZONE;
    const selectedLga =
      typeof parsed.selectedLga === 'string' && validZone.lgas.includes(parsed.selectedLga)
        ? parsed.selectedLga
        : validZone.lgas[0];

    const hydrated: CheckoutState = {
      ...base,
      items: sanitizeHydratedItems(parsed.items, catalog),
      selectedTierId: validZone.id,
      selectedLga,
      paymentMethod: VALID_PAYMENT_METHODS.has(parsed.paymentMethod as PaymentMethod)
        ? (parsed.paymentMethod as PaymentMethod)
        : base.paymentMethod,
      gatewayProvider: VALID_GATEWAYS.has(parsed.gatewayProvider as GatewayProvider)
        ? (parsed.gatewayProvider as GatewayProvider)
        : base.gatewayProvider,
      bnplProvider: VALID_BNPL_PROVIDERS.has(parsed.bnplProvider as BnplProvider)
        ? (parsed.bnplProvider as BnplProvider)
        : base.bnplProvider,
      bnplTenorMonths: VALID_TENORS.has(parsed.bnplTenorMonths as 3 | 6 | 12)
        ? (parsed.bnplTenorMonths as 3 | 6 | 12)
        : base.bnplTenorMonths,
    };

    return syncPodPaymentFallback(hydrated);
  } catch {
    return base;
  }
}

export function isProductPodEligibleInZone(product: Product, zone: DeliveryZone): boolean {
  return (
    zone.podAllowed &&
    product.podEligible &&
    product.stockStatus !== 'preorder' &&
    product.priceNaira <= zone.podMaxOrderNaira
  );
}

export function evaluatePodEligibility(
  items: CartItem[],
  subtotalNaira: number,
  zone: DeliveryZone,
): PodEligibilityStatus {
  if (items.length === 0) {
    return { eligible: false, reason: 'Add an appliance to verify Pay on Delivery.' };
  }
  if (!zone.podAllowed) {
    return {
      eligible: false,
      reason: `Pay on Delivery is available in Lagos, Abuja & Port Harcourt only. Use Paystack, Bank Transfer, or BNPL for ${zone.label}.`,
    };
  }
  const ineligibleItem = items.find((i) => !i.product.podEligible);
  if (ineligibleItem) {
    return {
      eligible: false,
      reason: `${ineligibleItem.product.name} requires upfront payment or BNPL approval before dispatch.`,
    };
  }
  const preorderItem = items.find((i) => i.product.stockStatus === 'preorder');
  if (preorderItem) {
    return {
      eligible: false,
      reason: `${preorderItem.product.name} is a pre-order item and is not eligible for Pay on Delivery.`,
    };
  }
  if (subtotalNaira > zone.podMaxOrderNaira) {
    return {
      eligible: false,
      reason: `Orders above ${formatNaira(zone.podMaxOrderNaira)} in ${zone.label} require Paystack, Bank Transfer, or BNPL.`,
    };
  }
  return { eligible: true };
}

export function computeCheckoutSummary(
  items: CartItem[],
  zone: DeliveryZone,
): CheckoutSummary {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalNaira = items.reduce(
    (sum, item) => sum + item.product.priceNaira * item.quantity,
    0,
  );

  const freeThreshold = zone.freeShippingThresholdNaira;
  const qualifiesForFree =
    items.length > 0 && freeThreshold !== undefined && subtotalNaira >= freeThreshold;
  const deliveryFeeNaira = items.length === 0 || qualifiesForFree ? 0 : zone.baseFeeNaira;
  const freeShippingRemainingNaira =
    freeThreshold !== undefined && subtotalNaira > 0 && subtotalNaira < freeThreshold
      ? freeThreshold - subtotalNaira
      : 0;

  const totalRunningWatts = items.reduce(
    (sum, item) => sum + item.product.runningWatts * item.quantity,
    0,
  );

  const maxSurgeDelta = items.reduce((maxDelta, item) => {
    const delta = Math.max(0, item.product.surgeWatts - item.product.runningWatts);
    return Math.max(maxDelta, delta);
  }, 0);
  const peakSurgeWatts = totalRunningWatts + maxSurgeDelta;

  const recommendedInverterKva = recommendInverterKva(totalRunningWatts, peakSurgeWatts);
  const podStatus = evaluatePodEligibility(items, subtotalNaira, zone);

  return {
    itemCount,
    subtotalNaira,
    deliveryFeeNaira,
    freeShippingRemainingNaira,
    totalNaira: subtotalNaira + deliveryFeeNaira,
    totalRunningWatts,
    peakSurgeWatts,
    recommendedInverterKva,
    podStatus,
  };
}

export type CartAction =
  | { type: 'ADD_ITEM'; product: Product; quantity?: number }
  | { type: 'UPDATE_QTY'; productId: string; quantity: number }
  | { type: 'REMOVE_ITEM'; productId: string }
  | { type: 'CLEAR_CART' }
  | { type: 'SET_ZONE'; tierId: DeliveryTierId }
  | { type: 'SET_LGA'; lga: string }
  | { type: 'SET_PAYMENT_METHOD'; method: PaymentMethod }
  | { type: 'SET_GATEWAY'; provider: GatewayProvider }
  | { type: 'SET_BNPL_PROVIDER'; provider: BnplProvider }
  | { type: 'SET_BNPL_TENOR'; months: 3 | 6 | 12 }
  | { type: 'UPDATE_CUSTOMER'; field: 'customerName' | 'customerPhone' | 'deliveryAddress' | 'customerNote'; value: string }
  | {
      type: 'APPLY_PROFILE';
      profile: {
        customerName: string;
        customerPhone: string;
        deliveryAddress: string;
        tierId: DeliveryTierId;
        lga: string;
      };
    };

function syncPodPaymentFallback(nextState: CheckoutState): CheckoutState {
  const zone = DELIVERY_ZONES.find((z) => z.id === nextState.selectedTierId) ?? DEFAULT_ZONE;
  const summary = computeCheckoutSummary(nextState.items, zone);
  if (nextState.paymentMethod === 'pay_on_delivery' && !summary.podStatus.eligible) {
    return { ...nextState, paymentMethod: 'bank_transfer_nuban' };
  }
  return nextState;
}

// Keep pure ADD_ITEM working for dynamically added Seller products
export function cartReducer(state: CheckoutState, action: CartAction): CheckoutState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const qtyToAdd = clampQty(action.quantity ?? 1);
      const existing = state.items.find((i) => i.product.id === action.product.id);
      const items = existing
        ? state.items.map((i) =>
            i.product.id === action.product.id
              ? { ...i, quantity: Math.min(MAX_ITEM_QTY, i.quantity + qtyToAdd) }
              : i,
          )
        : [...state.items, { product: action.product, quantity: qtyToAdd }];
      return syncPodPaymentFallback({ ...state, items });
    }
    case 'UPDATE_QTY': {
      if (!Number.isFinite(action.quantity)) return state;
      const items =
        action.quantity <= 0
          ? state.items.filter((i) => i.product.id !== action.productId)
          : state.items.map((i) =>
              i.product.id === action.productId
                ? { ...i, quantity: clampQty(action.quantity) }
                : i,
            );
      return syncPodPaymentFallback({ ...state, items });
    }
    case 'REMOVE_ITEM': {
      const items = state.items.filter((i) => i.product.id !== action.productId);
      return syncPodPaymentFallback({ ...state, items });
    }
    case 'CLEAR_CART':
      return syncPodPaymentFallback({ ...state, items: [] });
    case 'SET_ZONE': {
      const zone = DELIVERY_ZONES.find((z) => z.id === action.tierId);
      if (!zone) return state;
      return syncPodPaymentFallback({
        ...state,
        selectedTierId: zone.id,
        selectedLga: zone.lgas[0],
      });
    }
    case 'SET_LGA': {
      const zone = DELIVERY_ZONES.find((z) => z.id === state.selectedTierId) ?? DEFAULT_ZONE;
      if (!zone.lgas.includes(action.lga)) return state;
      return { ...state, selectedLga: action.lga };
    }
    case 'SET_PAYMENT_METHOD': {
      if (!VALID_PAYMENT_METHODS.has(action.method)) return state;
      return syncPodPaymentFallback({ ...state, paymentMethod: action.method });
    }
    case 'SET_GATEWAY':
      return VALID_GATEWAYS.has(action.provider)
        ? { ...state, gatewayProvider: action.provider }
        : state;
    case 'SET_BNPL_PROVIDER':
      return VALID_BNPL_PROVIDERS.has(action.provider)
        ? { ...state, bnplProvider: action.provider }
        : state;
    case 'SET_BNPL_TENOR':
      return VALID_TENORS.has(action.months)
        ? { ...state, bnplTenorMonths: action.months }
        : state;
    case 'UPDATE_CUSTOMER':
      return { ...state, [action.field]: action.value.slice(0, 250) };
    case 'APPLY_PROFILE': {
      const zone = DELIVERY_ZONES.find((z) => z.id === action.profile.tierId) ?? DEFAULT_ZONE;
      const validLga = zone.lgas.includes(action.profile.lga)
        ? action.profile.lga
        : zone.lgas[0];
      return syncPodPaymentFallback({
        ...state,
        customerName: action.profile.customerName.slice(0, 120),
        customerPhone: action.profile.customerPhone.slice(0, 40),
        deliveryAddress: action.profile.deliveryAddress.slice(0, 250),
        selectedTierId: zone.id,
        selectedLga: validLga,
      });
    }
    default:
      return state;
  }
}

interface CartContextValue {
  state: CheckoutState;
  zone: DeliveryZone;
  summary: CheckoutSummary;
  dispatch: React.Dispatch<CartAction>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { products } = useStore();
  const [state, dispatch] = useReducer(cartReducer, undefined, () => {
    if (typeof window === 'undefined') return hydrateCheckoutState(null, products);
    try {
      return hydrateCheckoutState(window.localStorage.getItem(STORAGE_KEY), products);
    } catch {
      return hydrateCheckoutState(null, products);
    }
  });

  // Reconcile cart items against live Seller-updated product catalog
  const liveItems = useMemo(
    () =>
      state.items
        .map((item) => {
          const liveProduct = products.find((p) => p.id === item.product.id);
          return liveProduct ? { product: liveProduct, quantity: item.quantity } : null;
        })
        .filter((i): i is CartItem => i !== null),
    [state.items, products],
  );

  const liveState = useMemo(() => ({ ...state, items: liveItems }), [state, liveItems]);

  // Persist only non-PII cart items (by ID + qty) and delivery/payment preferences
  useEffect(() => {
    try {
      const persistedPayload = {
        items: liveItems.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
        })),
        selectedTierId: state.selectedTierId,
        selectedLga: state.selectedLga,
        paymentMethod: state.paymentMethod,
        gatewayProvider: state.gatewayProvider,
        bnplProvider: state.bnplProvider,
        bnplTenorMonths: state.bnplTenorMonths,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistedPayload));
    } catch {
      // Ignore storage quota errors in restricted browsing modes
    }
  }, [
    liveItems,
    state.selectedTierId,
    state.selectedLga,
    state.paymentMethod,
    state.gatewayProvider,
    state.bnplProvider,
    state.bnplTenorMonths,
  ]);

  const zone = useMemo(
    () => DELIVERY_ZONES.find((z) => z.id === state.selectedTierId) ?? DEFAULT_ZONE,
    [state.selectedTierId],
  );

  const summary = useMemo(
    () => computeCheckoutSummary(liveItems, zone),
    [liveItems, zone],
  );

  const value = useMemo(
    () => ({ state: liveState, zone, summary, dispatch }),
    [liveState, zone, summary],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
