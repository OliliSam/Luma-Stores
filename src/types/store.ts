export type PortalStage = 0 | 1 | 2 | 3;

export type ActiveView =
  | 'store'
  | 'buyer'
  | 'seller'
  | 'admin'
  | 'me'
  | 'privacy'
  | 'terms'
  | 'accessibility'
  | 'not_found';

export type ProductCategory =
  | 'Inverter AC'
  | 'Refrigeration'
  | 'Washing & Drying'
  | 'Power & Solar'
  | 'Cooking & Kitchen';

export type PowerFilter = 'all' | 'inverter_ready' | 'low_wattage' | 'heavy_duty';

export type StockStatus = 'in_stock' | 'low_stock' | 'preorder';

export type DeliveryTierId =
  | 'lagos_island'
  | 'lagos_mainland'
  | 'abuja_fct'
  | 'port_harcourt'
  | 'interstate_waybill';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  brand: string;
  capacityLabel: string;
  priceNaira: number;
  compareAtNaira?: number;
  bnplMonthlyNaira: number;
  runningWatts: number;
  surgeWatts: number;
  minInverterKva: number;
  voltageRange: string;
  inverterReady: boolean;
  warrantyText: string;
  serviceNote: string;
  stockStatus: StockStatus;
  podEligible: boolean;
  installationOption: string;
  cityEtas: Record<DeliveryTierId, string>;
  highlights: string[];
  imageUrl: string;
  imageAlt: string;
  accentGradient: string;
}

export interface DeliveryZone {
  id: DeliveryTierId;
  label: string;
  state: string;
  lgas: string[];
  baseFeeNaira: number;
  freeShippingThresholdNaira?: number;
  etaLabel: string;
  podAllowed: boolean;
  podMaxOrderNaira: number;
  dispatchNote: string;
}

export type PaymentMethod =
  | 'card_gateway'
  | 'bank_transfer_nuban'
  | 'bnpl'
  | 'pay_on_delivery';

export type GatewayProvider = 'paystack' | 'flutterwave';
export type BnplProvider = 'credpal' | 'carbon_zero';

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CheckoutState {
  items: CartItem[];
  selectedTierId: DeliveryTierId;
  selectedLga: string;
  paymentMethod: PaymentMethod;
  gatewayProvider: GatewayProvider;
  bnplProvider: BnplProvider;
  bnplTenorMonths: 3 | 6 | 12;
  transferReference: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  customerNote: string;
}

export interface PodEligibilityStatus {
  eligible: boolean;
  reason?: string;
}

export interface CheckoutSummary {
  itemCount: number;
  subtotalNaira: number;
  deliveryFeeNaira: number;
  freeShippingRemainingNaira: number;
  totalNaira: number;
  totalRunningWatts: number;
  peakSurgeWatts: number;
  recommendedInverterKva: number;
  podStatus: PodEligibilityStatus;
}

export type OrderStatus =
  | 'pending_verification'
  | 'packed_at_hub'
  | 'out_for_dispatch'
  | 'delivered';

export interface OrderLineItem {
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPriceNaira: number;
  warrantyText: string;
  serialNumber: string;
}

export interface StoreSettings {
  storeName: string;
  whatsappNumber: string;
  freeShippingThresholdNaira: number;
  bankName: string;
  accountName: string;
  accountNumber: string;
  enablePodGlobally: boolean;
  operatingHours: string;
}

export interface OrderRecord {
  id: string;
  createdAt: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  tierId: DeliveryTierId;
  lga: string;
  paymentMethod: PaymentMethod;
  subtotalNaira: number;
  deliveryFeeNaira: number;
  totalNaira: number;
  recommendedInverterKva: number;
  items: OrderLineItem[];
}
