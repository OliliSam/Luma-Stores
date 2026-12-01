import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DELIVERY_ZONES, PRODUCTS } from '@/data/products';
import type {
  DeliveryTierId,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductCategory,
  StockStatus,
  StoreSettings,
} from '@/types/store';

export const STORE_STORAGE_KEY = 'luma_store_v1';

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'Luma Stores Nigeria',
  whatsappNumber: '+2348070864314',
  freeShippingThresholdNaira: 950000,
  bankName: 'Wema Bank / Providus',
  accountName: 'LUMA STORES LTD',
  accountNumber: '9930184721',
  enablePodGlobally: true,
  operatingHours: 'Mon–Sat, 8:30am–6:00pm WAT',
};

const VALID_CATEGORIES: ReadonlySet<ProductCategory> = new Set([
  'Inverter AC',
  'Refrigeration',
  'Washing & Drying',
  'Power & Solar',
  'Cooking & Kitchen',
]);

const VALID_STOCK: ReadonlySet<StockStatus> = new Set(['in_stock', 'low_stock', 'preorder']);

const VALID_ORDER_STATUS: ReadonlySet<OrderStatus> = new Set([
  'pending_verification',
  'packed_at_hub',
  'out_for_dispatch',
  'delivered',
]);

const VALID_PAYMENT_METHODS: ReadonlySet<PaymentMethod> = new Set([
  'card_gateway',
  'bank_transfer_nuban',
  'bnpl',
  'pay_on_delivery',
]);

const CATEGORY_DEFAULT_IMAGES: Record<ProductCategory, string> = {
  'Inverter AC': '/images/prod-ac.jpg',
  Refrigeration: '/images/prod-fridge.jpg',
  'Washing & Drying': '/images/prod-washer.jpg',
  'Power & Solar': '/images/prod-inverter.jpg',
  'Cooking & Kitchen': '/images/prod-cooker.jpg',
};

const SEED_ORDERS: OrderRecord[] = [
  {
    id: 'LUMA-ORD-8421',
    createdAt: '2026-11-28T10:15:00.000Z',
    status: 'delivered',
    customerName: 'Adaeze Nwosu',
    customerPhone: '+234 803 456 7890',
    deliveryAddress: 'Plot 18, Admiralty Road, Lekki Phase 1',
    tierId: 'lagos_island',
    lga: 'Lekki Phase 1',
    paymentMethod: 'card_gateway',
    subtotalNaira: 685000,
    deliveryFeeNaira: 12000,
    totalNaira: 697000,
    recommendedInverterKva: 2.5,
    items: [
      {
        productId: 'lg-dualcool-15hp',
        sku: 'LUMA-AC-LG15',
        name: 'LG DualCool Inverter Split AC (1.5HP)',
        quantity: 1,
        unitPriceNaira: 685000,
        warrantyText: '10-Yr Compressor / 2-Yr LG NG Warranty',
        serialNumber: 'LGNG-2026-88412A',
      },
    ],
  },
  {
    id: 'LUMA-ORD-8439',
    createdAt: '2026-11-30T14:40:00.000Z',
    status: 'out_for_dispatch',
    customerName: 'Ibrahim Bello',
    customerPhone: '+234 809 221 7743',
    deliveryAddress: '19 Mississippi Street, Maitama',
    tierId: 'abuja_fct',
    lga: 'Maitama',
    paymentMethod: 'bank_transfer_nuban',
    subtotalNaira: 545000,
    deliveryFeeNaira: 25000,
    totalNaira: 570000,
    recommendedInverterKva: 2.5,
    items: [
      {
        productId: 'thermocool-washer-9kg',
        sku: 'LUMA-WM-HT9K',
        name: 'Haier Thermocool Direct-Drive Front Load Washer (9kg)',
        quantity: 1,
        unitPriceNaira: 545000,
        warrantyText: '12-Yr Direct Motion Motor / 2-Yr Full Warranty',
        serialNumber: 'HTNG-2026-54091B',
      },
    ],
  },
];

interface PersistedStoreState {
  products: Product[];
  orders: OrderRecord[];
  savedIds: string[];
  settings: StoreSettings;
}

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function safeImageUrl(raw: unknown, category: ProductCategory): string {
  if (typeof raw === 'string' && /^\/images\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/i.test(raw)) {
    return raw;
  }
  return CATEGORY_DEFAULT_IMAGES[category];
}

function sanitizeProduct(raw: unknown): Product | null {
  if (!isPlainRecord(raw)) return null;
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || typeof raw.sku !== 'string') {
    return null;
  }
  const category = VALID_CATEGORIES.has(raw.category as ProductCategory)
    ? (raw.category as ProductCategory)
    : 'Inverter AC';
  const priceNaira =
    typeof raw.priceNaira === 'number' && Number.isFinite(raw.priceNaira) && raw.priceNaira > 0
      ? Math.min(50_000_000, Math.round(raw.priceNaira))
      : null;
  if (priceNaira === null) return null;

  const runningWatts =
    typeof raw.runningWatts === 'number' && Number.isFinite(raw.runningWatts) && raw.runningWatts > 0
      ? Math.round(raw.runningWatts)
      : 500;
  const surgeWatts =
    typeof raw.surgeWatts === 'number' && Number.isFinite(raw.surgeWatts) && raw.surgeWatts >= runningWatts
      ? Math.round(raw.surgeWatts)
      : Math.round(runningWatts * 1.4);

  const stockStatus = VALID_STOCK.has(raw.stockStatus as StockStatus)
    ? (raw.stockStatus as StockStatus)
    : 'in_stock';

  const existingSeed = PRODUCTS.find((p) => p.id === raw.id);

  return {
    id: raw.id.slice(0, 64),
    sku: raw.sku.slice(0, 40),
    name: raw.name.slice(0, 140),
    category,
    brand: typeof raw.brand === 'string' ? raw.brand.slice(0, 60) : 'LUMA Select',
    capacityLabel:
      typeof raw.capacityLabel === 'string' ? raw.capacityLabel.slice(0, 80) : 'Standard Edition',
    priceNaira,
    compareAtNaira:
      typeof raw.compareAtNaira === 'number' && raw.compareAtNaira > priceNaira
        ? Math.round(raw.compareAtNaira)
        : undefined,
    bnplMonthlyNaira: Math.round((priceNaira * 0.8 * 1.192) / 6),
    runningWatts,
    surgeWatts,
    minInverterKva:
      typeof raw.minInverterKva === 'number' && raw.minInverterKva > 0
        ? raw.minInverterKva
        : 2.5,
    voltageRange:
      typeof raw.voltageRange === 'string' ? raw.voltageRange.slice(0, 40) : '140V – 270V',
    inverterReady: typeof raw.inverterReady === 'boolean' ? raw.inverterReady : true,
    warrantyText:
      typeof raw.warrantyText === 'string'
        ? raw.warrantyText.slice(0, 100)
        : '2-Yr Official Nigeria Warranty',
    serviceNote:
      typeof raw.serviceNote === 'string'
        ? raw.serviceNote.slice(0, 180)
        : 'Factory-sealed unit with Nigerian warranty card.',
    stockStatus,
    podEligible: typeof raw.podEligible === 'boolean' ? raw.podEligible : true,
    installationOption:
      typeof raw.installationOption === 'string'
        ? raw.installationOption.slice(0, 120)
        : 'Optional certified technician installation',
    cityEtas: existingSeed?.cityEtas ?? {
      lagos_island: 'Same Day',
      lagos_mainland: 'Same Day',
      abuja_fct: '1–2 Days',
      port_harcourt: '2–3 Days',
      interstate_waybill: '3–5 Days',
    },
    highlights: Array.isArray(raw.highlights)
      ? raw.highlights.filter((h): h is string => typeof h === 'string').slice(0, 4)
      : [
          'Tested for Nigerian grid voltage stability',
          'Includes official brand warranty card',
        ],
    imageUrl: safeImageUrl(raw.imageUrl, category),
    imageAlt:
      typeof raw.imageAlt === 'string' ? raw.imageAlt.slice(0, 160) : raw.name.slice(0, 140),
    accentGradient:
      existingSeed?.accentGradient ?? 'linear-gradient(135deg, #282019 0%, #14100D 100%)',
  };
}

function sanitizeOrder(raw: unknown): OrderRecord | null {
  if (!isPlainRecord(raw)) return null;
  if (typeof raw.id !== 'string' || !Array.isArray(raw.items) || raw.items.length === 0) {
    return null;
  }

  const tierId = DELIVERY_ZONES.some((z) => z.id === raw.tierId)
    ? (raw.tierId as DeliveryTierId)
    : 'lagos_island';

  const items = raw.items
    .filter((i): i is Record<string, unknown> => isPlainRecord(i))
    .map((i) => ({
      productId: typeof i.productId === 'string' ? i.productId.slice(0, 64) : 'unknown',
      sku: typeof i.sku === 'string' ? i.sku.slice(0, 40) : 'SKU',
      name: typeof i.name === 'string' ? i.name.slice(0, 140) : 'Appliance',
      quantity:
        typeof i.quantity === 'number' && Number.isFinite(i.quantity)
          ? Math.max(1, Math.min(99, Math.floor(i.quantity)))
          : 1,
      unitPriceNaira:
        typeof i.unitPriceNaira === 'number' && Number.isFinite(i.unitPriceNaira)
          ? Math.max(0, Math.round(i.unitPriceNaira))
          : 0,
      warrantyText:
        typeof i.warrantyText === 'string'
          ? i.warrantyText.slice(0, 100)
          : '2-Yr Official Warranty',
      serialNumber:
        typeof i.serialNumber === 'string'
          ? i.serialNumber.slice(0, 40)
          : 'LUMA-SN-PENDING',
    }));

  if (items.length === 0) return null;

  return {
    id: raw.id.slice(0, 40),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt.slice(0, 40) : new Date().toISOString(),
    status: VALID_ORDER_STATUS.has(raw.status as OrderStatus)
      ? (raw.status as OrderStatus)
      : 'pending_verification',
    customerName: typeof raw.customerName === 'string' ? raw.customerName.slice(0, 120) : 'Guest Buyer',
    customerPhone: typeof raw.customerPhone === 'string' ? raw.customerPhone.slice(0, 40) : '',
    deliveryAddress: typeof raw.deliveryAddress === 'string' ? raw.deliveryAddress.slice(0, 250) : '',
    tierId,
    lga: typeof raw.lga === 'string' ? raw.lga.slice(0, 60) : 'Lekki Phase 1',
    paymentMethod: VALID_PAYMENT_METHODS.has(raw.paymentMethod as PaymentMethod)
      ? (raw.paymentMethod as PaymentMethod)
      : 'bank_transfer_nuban',
    subtotalNaira:
      typeof raw.subtotalNaira === 'number' && Number.isFinite(raw.subtotalNaira)
        ? Math.max(0, Math.round(raw.subtotalNaira))
        : 0,
    deliveryFeeNaira:
      typeof raw.deliveryFeeNaira === 'number' && Number.isFinite(raw.deliveryFeeNaira)
        ? Math.max(0, Math.round(raw.deliveryFeeNaira))
        : 0,
    totalNaira:
      typeof raw.totalNaira === 'number' && Number.isFinite(raw.totalNaira)
        ? Math.max(0, Math.round(raw.totalNaira))
        : 0,
    recommendedInverterKva:
      typeof raw.recommendedInverterKva === 'number' && Number.isFinite(raw.recommendedInverterKva)
        ? raw.recommendedInverterKva
        : 2.5,
    items,
  };
}

function sanitizeSettings(raw: unknown): StoreSettings {
  if (!isPlainRecord(raw)) return DEFAULT_STORE_SETTINGS;
  const cleanThreshold =
    typeof raw.freeShippingThresholdNaira === 'number' &&
    Number.isFinite(raw.freeShippingThresholdNaira) &&
    raw.freeShippingThresholdNaira >= 0
      ? Math.min(20_000_000, Math.round(raw.freeShippingThresholdNaira))
      : DEFAULT_STORE_SETTINGS.freeShippingThresholdNaira;

  return {
    storeName:
      typeof raw.storeName === 'string' && raw.storeName.trim()
        ? raw.storeName.trim().slice(0, 80)
        : DEFAULT_STORE_SETTINGS.storeName,
    whatsappNumber:
      typeof raw.whatsappNumber === 'string' && raw.whatsappNumber.trim()
        ? raw.whatsappNumber.trim().slice(0, 24)
        : DEFAULT_STORE_SETTINGS.whatsappNumber,
    freeShippingThresholdNaira: cleanThreshold,
    bankName:
      typeof raw.bankName === 'string' && raw.bankName.trim()
        ? raw.bankName.trim().slice(0, 60)
        : DEFAULT_STORE_SETTINGS.bankName,
    accountName:
      typeof raw.accountName === 'string' && raw.accountName.trim()
        ? raw.accountName.trim().slice(0, 80)
        : DEFAULT_STORE_SETTINGS.accountName,
    accountNumber:
      typeof raw.accountNumber === 'string' && /^\d{10}$/.test(raw.accountNumber.trim())
        ? raw.accountNumber.trim()
        : DEFAULT_STORE_SETTINGS.accountNumber,
    enablePodGlobally:
      typeof raw.enablePodGlobally === 'boolean'
        ? raw.enablePodGlobally
        : DEFAULT_STORE_SETTINGS.enablePodGlobally,
    operatingHours:
      typeof raw.operatingHours === 'string' && raw.operatingHours.trim()
        ? raw.operatingHours.trim().slice(0, 80)
        : DEFAULT_STORE_SETTINGS.operatingHours,
  };
}

export function hydrateStoreState(rawJson: string | null): PersistedStoreState {
  const fallback: PersistedStoreState = {
    products: PRODUCTS,
    orders: SEED_ORDERS,
    savedIds: ['lg-dualcool-15hp', 'luma-hybrid-5kva'],
    settings: DEFAULT_STORE_SETTINGS,
  };

  if (!rawJson) return fallback;
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainRecord(parsed)) return fallback;

    const products = Array.isArray(parsed.products)
      ? parsed.products.map(sanitizeProduct).filter((p): p is Product => p !== null)
      : PRODUCTS;
    const orders = Array.isArray(parsed.orders)
      ? parsed.orders.map(sanitizeOrder).filter((o): o is OrderRecord => o !== null)
      : SEED_ORDERS;
    const savedIds = Array.isArray(parsed.savedIds)
      ? parsed.savedIds.filter((id): id is string => typeof id === 'string').slice(0, 50)
      : fallback.savedIds;

    return {
      products: products.length > 0 ? products : PRODUCTS,
      orders,
      savedIds,
      settings: sanitizeSettings(parsed.settings),
    };
  } catch {
    return fallback;
  }
}

export interface NewSellerProductInput {
  name: string;
  brand: string;
  category: ProductCategory;
  capacityLabel: string;
  priceNaira: number;
  runningWatts: number;
  surgeWatts: number;
  minInverterKva: number;
  voltageRange: string;
  inverterReady: boolean;
  podEligible: boolean;
  warrantyText: string;
}

interface StoreContextValue {
  products: Product[];
  orders: OrderRecord[];
  savedIds: string[];
  settings: StoreSettings;
  updateProduct: (
    productId: string,
    patch: Partial<Pick<Product, 'priceNaira' | 'stockStatus' | 'podEligible'>>,
  ) => void;
  addProduct: (input: NewSellerProductInput) => Product;
  resetCatalog: () => void;
  placeOrder: (order: Omit<OrderRecord, 'id' | 'createdAt' | 'status'>) => OrderRecord;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  toggleSaved: (productId: string) => void;
  updateSettings: (next: StoreSettings) => void;
  resetSettings: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<PersistedStoreState>(() => {
    if (typeof window === 'undefined') return hydrateStoreState(null);
    try {
      return hydrateStoreState(window.localStorage.getItem(STORE_STORAGE_KEY));
    } catch {
      return hydrateStoreState(null);
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORE_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors
    }
  }, [store]);

  const updateProduct = useCallback(
    (
      productId: string,
      patch: Partial<Pick<Product, 'priceNaira' | 'stockStatus' | 'podEligible'>>,
    ) => {
      setStore((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id !== productId) return p;
          const nextPrice =
            typeof patch.priceNaira === 'number' && Number.isFinite(patch.priceNaira) && patch.priceNaira > 0
              ? Math.min(50_000_000, Math.round(patch.priceNaira))
              : p.priceNaira;
          return {
            ...p,
            ...patch,
            priceNaira: nextPrice,
            bnplMonthlyNaira: Math.round((nextPrice * 0.8 * 1.192) / 6),
          };
        }),
      }));
    },
    [],
  );

  const addProduct = useCallback((input: NewSellerProductInput): Product => {
    const cleanPrice = Math.max(5000, Math.min(50_000_000, Math.round(input.priceNaira)));
    const slug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 32);
    const id = `${slug || 'luma-item'}-${Date.now().toString(36)}`;
    const sku = `LUMA-${input.brand.slice(0, 2).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const created: Product = {
      id,
      sku,
      name: input.name.trim().slice(0, 140),
      brand: input.brand.trim().slice(0, 60) || 'LUMA Select',
      category: input.category,
      capacityLabel: input.capacityLabel.trim().slice(0, 80) || 'Standard Capacity',
      priceNaira: cleanPrice,
      bnplMonthlyNaira: Math.round((cleanPrice * 0.8 * 1.192) / 6),
      runningWatts: Math.max(20, Math.round(input.runningWatts)),
      surgeWatts: Math.max(Math.round(input.runningWatts), Math.round(input.surgeWatts)),
      minInverterKva: input.minInverterKva > 0 ? input.minInverterKva : 1.5,
      voltageRange: input.voltageRange.trim().slice(0, 40) || '140V – 270V',
      inverterReady: input.inverterReady,
      warrantyText: input.warrantyText.trim().slice(0, 100) || '2-Yr Official NG Warranty',
      serviceNote: 'Added via LUMA Seller Portal • Verified Nigerian voltage rating.',
      stockStatus: 'in_stock',
      podEligible: input.podEligible,
      installationOption: 'Optional Lagos & Abuja Technician Setup',
      cityEtas: {
        lagos_island: 'Same Day',
        lagos_mainland: 'Same Day',
        abuja_fct: '1–2 Days',
        port_harcourt: '2–3 Days',
        interstate_waybill: '3–5 Days',
      },
      highlights: [
        `Rated ${Math.round(input.runningWatts)}W steady / ${Math.round(input.surgeWatts)}W surge`,
        `Recommended minimum inverter: ≥${input.minInverterKva}kVA (${input.voltageRange})`,
        input.warrantyText.trim() || 'Official Nigeria manufacturer warranty',
      ],
      imageUrl: CATEGORY_DEFAULT_IMAGES[input.category],
      imageAlt: `${input.name.trim()} studio appliance render`,
      accentGradient: 'linear-gradient(135deg, #282019 0%, #14100D 100%)',
    };

    setStore((prev) => ({
      ...prev,
      products: [created, ...prev.products],
    }));
    return created;
  }, []);

  const resetCatalog = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      products: PRODUCTS,
    }));
  }, []);

  const placeOrder = useCallback(
    (orderInput: Omit<OrderRecord, 'id' | 'createdAt' | 'status'>): OrderRecord => {
      const order: OrderRecord = {
        ...orderInput,
        id: `LUMA-ORD-${Math.floor(1000 + Math.random() * 9000)}`,
        createdAt: new Date().toISOString(),
        status: 'pending_verification',
      };
      setStore((prev) => ({
        ...prev,
        orders: [order, ...prev.orders],
      }));
      return order;
    },
    [],
  );

  const updateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    if (!VALID_ORDER_STATUS.has(status)) return;
    setStore((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    }));
  }, []);

  const toggleSaved = useCallback((productId: string) => {
    setStore((prev) => {
      const exists = prev.savedIds.includes(productId);
      return {
        ...prev,
        savedIds: exists
          ? prev.savedIds.filter((id) => id !== productId)
          : [productId, ...prev.savedIds],
      };
    });
  }, []);

  const updateSettings = useCallback((next: StoreSettings) => {
    setStore((prev) => ({
      ...prev,
      settings: sanitizeSettings(next),
    }));
  }, []);

  const resetSettings = useCallback(() => {
    setStore((prev) => ({
      ...prev,
      settings: DEFAULT_STORE_SETTINGS,
    }));
  }, []);

  const value = useMemo(
    () => ({
      products: store.products,
      orders: store.orders,
      savedIds: store.savedIds,
      settings: store.settings,
      updateProduct,
      addProduct,
      resetCatalog,
      placeOrder,
      updateOrderStatus,
      toggleSaved,
      updateSettings,
      resetSettings,
    }),
    [
      store.products,
      store.orders,
      store.savedIds,
      store.settings,
      updateProduct,
      addProduct,
      resetCatalog,
      placeOrder,
      updateOrderStatus,
      toggleSaved,
      updateSettings,
      resetSettings,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within StoreProvider');
  }
  return ctx;
}
