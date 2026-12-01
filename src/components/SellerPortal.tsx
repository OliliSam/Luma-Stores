import { useMemo, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  LogOut,
  MapPin,
  MessageCircle,
  PackageCheck,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Shield,
  ShoppingBag,
  Sliders,
  Truck,
} from 'lucide-react';
import { DELIVERY_ZONES } from '@/data/products';
import { useStore } from '@/state/StoreContext';
import type {
  ActiveView,
  OrderStatus,
  ProductCategory,
  StockStatus,
} from '@/types/store';
import { formatNaira } from '@/utils/currency';
import { getInitials, type UserProfile } from '@/utils/profile';
import { hasPermission, ROLE_LABELS, type AuthSession } from '@/utils/rbac';
import { buildGeneralConciergeUrl } from '@/utils/whatsapp';
import { InteractiveCard3D } from './InteractiveCard3D';
import { LumaLogo } from './LumaLogo';

interface SellerPortalProps {
  profile: UserProfile;
  session: AuthSession;
  cartCount: number;
  onNavigate: (view: ActiveView) => void;
  onOpenCart: () => void;
  onLogout: () => void;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_verification: 'Pending Verification',
  packed_at_hub: 'Packed at Hub',
  out_for_dispatch: 'Out for Dispatch',
  delivered: 'Delivered',
};

const NEXT_STATUS: Partial<Record<OrderStatus, { next: OrderStatus; cta: string }>> = {
  pending_verification: { next: 'packed_at_hub', cta: 'Verify & Mark Packed' },
  packed_at_hub: { next: 'out_for_dispatch', cta: 'Dispatch Rider' },
  out_for_dispatch: { next: 'delivered', cta: 'Mark Delivered' },
};

export function SellerPortal({
  profile,
  session,
  cartCount,
  onNavigate,
  onOpenCart,
  onLogout,
}: SellerPortalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const {
    products,
    orders,
    settings,
    updateProduct,
    addProduct,
    resetCatalog,
    updateOrderStatus,
    updateSettings,
    resetSettings,
  } = useStore();

  const [activeTab, setActiveTab] = useState<
    'orders' | 'inventory' | 'add' | 'zones' | 'settings'
  >('orders');
  const [settingsDraft, setSettingsDraft] = useState(settings);
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [sellerNotice, setSellerNotice] = useState<string | null>(null);

  // Add Product Form State
  const [newName, setNewName] = useState('');
  const [newBrand, setNewBrand] = useState('Hisense');
  const [newCategory, setNewCategory] = useState<ProductCategory>('Inverter AC');
  const [newCapacity, setNewCapacity] = useState('2.0 HP Inverter');
  const [newPrice, setNewPrice] = useState('790000');
  const [newRunningW, setNewRunningW] = useState('1150');
  const [newSurgeW, setNewSurgeW] = useState('1550');
  const [newMinKva, setNewMinKva] = useState('3.5');
  const [newVoltage, setNewVoltage] = useState('140V – 280V');
  const [newWarranty, setNewWarranty] = useState('5-Yr Compressor / 2-Yr Parts');
  const [newInverterReady, setNewInverterReady] = useState(true);
  const [newPodEligible, setNewPodEligible] = useState(true);

  const gmvNaira = useMemo(
    () => orders.reduce((sum, o) => sum + o.totalNaira, 0),
    [orders],
  );
  const activeOrdersCount = useMemo(
    () => orders.filter((o) => o.status !== 'delivered').length,
    [orders],
  );
  const lowStockCount = useMemo(
    () => products.filter((p) => p.stockStatus !== 'in_stock').length,
    [products],
  );

  const filteredOrders = useMemo(
    () => (orderFilter === 'all' ? orders : orders.filter((o) => o.status === orderFilter)),
    [orders, orderFilter],
  );

  const handlePriceSave = (productId: string, fallbackPrice: number) => {
    const raw = priceDrafts[productId];
    const numeric = raw !== undefined ? Number(raw.replace(/[^0-9]/g, '')) : fallbackPrice;
    if (!Number.isFinite(numeric) || numeric < 5000) {
      setSellerNotice('Enter a valid Naira price of at least ₦5,000.');
      return;
    }
    updateProduct(productId, { priceNaira: numeric });
    setSellerNotice(`Updated price to ${formatNaira(numeric)} — synced live to Showroom & Bag.`);
  };

  const handleAddAppliance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setSellerNotice('Please enter an appliance model name.');
      return;
    }
    const created = addProduct({
      name: newName,
      brand: newBrand,
      category: newCategory,
      capacityLabel: newCapacity,
      priceNaira: Number(newPrice) || 250000,
      runningWatts: Number(newRunningW) || 400,
      surgeWatts: Number(newSurgeW) || 700,
      minInverterKva: Number(newMinKva) || 2.5,
      voltageRange: newVoltage,
      inverterReady: newInverterReady,
      podEligible: newPodEligible,
      warrantyText: newWarranty,
    });
    setNewName('');
    setActiveTab('inventory');
    setSellerNotice(`Published "${created.name}" (${created.sku}) live to the Showroom.`);
  };

  return (
    <div className="relative z-10 min-h-[100svh] px-5 py-6 sm:px-10 sm:py-8 lg:px-14">
      {/* Header */}
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onNavigate('store')}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-4 py-1.5 text-[12.5px] font-medium text-[#F3ECE1] backdrop-blur-md transition-all hover:scale-105 hover:border-[#D4A373] hover:text-[#E6BE7A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>

          <LumaLogo className="hidden sm:inline-flex" />
        </div>

        <nav aria-label="Seller Portal Navigation" className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4A373]/30 bg-[#171310]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#E6BE7A]">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {session.name} • {ROLE_LABELS[session.role]}
            </span>
          </span>
          {hasPermission(session, 'view:buyer_portal') && (
            <button
              type="button"
              onClick={() => onNavigate('buyer')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-4 py-1.5 text-[12.5px] font-medium text-[#C9B9A6] hover:border-[#D4A373] hover:text-[#F3ECE1]"
            >
              <span>Buyer Portal</span>
            </button>
          )}
          <span
            aria-current="page"
            className="inline-flex min-h-[38px] items-center rounded-full bg-[#C87941] px-4 py-1.5 text-[12.5px] font-semibold text-[#0F0D0B]"
          >
            Seller Portal
          </span>
          {hasPermission(session, 'view:admin_portal') && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="min-h-[38px] rounded-full bg-[#E6BE7A] px-4 py-1.5 text-[12.5px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
            >
              Admin Portal
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('me')}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#D4A373]/30 bg-[#171310]/85 pr-3.5 pl-1.5 py-1 text-[12.5px] font-medium text-[#F3ECE1] hover:border-[#E6BE7A]"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-[#251E18] text-[10px] font-bold text-[#E6BE7A]">
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt=""
                  width={24}
                  height={24}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile.fullName)
              )}
            </span>
            <span>Me</span>
          </button>
          {hasPermission(session, 'view:buyer_portal') && (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#F3ECE1] px-4 py-1.5 text-[12.5px] font-semibold text-[#100E0C] hover:bg-[#E6BE7A]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bag ({cartCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#EFE6D8] hover:border-rose-400/50 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </nav>
      </header>

      <main className="mx-auto mt-10 max-w-7xl pb-24">
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.55 }}
          className="flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <p className="text-[11.5px] font-semibold tracking-[0.16em] text-[#C87941] uppercase">
              Luma Stores • Merchant &amp; Dispatch
            </p>
            <h1 className="mt-2 text-[clamp(1.9rem,3.6vw,3rem)] leading-tight font-bold tracking-[-0.03em] text-[#F3ECE1]">
              Seller Operations
            </h1>
            <p className="mt-1.5 max-w-2xl text-[14px] text-[#B8AA99]">
              Manage Nigerian ₦ pricing, inventory &amp; POD eligibility, publish new appliances, and
              dispatch orders across Lagos, Abuja &amp; Port Harcourt.
            </p>
          </div>

          <span className="rounded-full border border-[#63B995]/30 bg-[#13241D] px-3.5 py-1.5 text-[11.5px] font-medium text-[#63B995]">
            Verified Merchant Session • RBAC Enforced
          </span>
        </m.div>

        {sellerNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-[#63B995]/35 bg-[#13241D]/90 px-4 py-3 text-[13px] font-medium text-[#63B995]"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {sellerNotice}
            </span>
            <button
              type="button"
              onClick={() => setSellerNotice(null)}
              className="text-[12px] underline hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Seller KPI Strip */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <InteractiveCard3D className="p-5" index={0}>
            <span className="text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
              Gross Sales Volume
            </span>
            <p className="tabular-nums mt-2 text-[28px] font-extrabold text-[#E6BE7A]">
              {formatNaira(gmvNaira)}
            </p>
            <p className="mt-1 text-[12px] text-[#B8AA99]">{orders.length} recorded orders</p>
          </InteractiveCard3D>

          <InteractiveCard3D className="p-5" index={1}>
            <span className="text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
              Pending Fulfillment
            </span>
            <p className="tabular-nums mt-2 text-[28px] font-extrabold text-[#F3ECE1]">
              {activeOrdersCount}
            </p>
            <p className="mt-1 text-[12px] text-[#63B995]">Awaiting packing or rider drop</p>
          </InteractiveCard3D>

          <InteractiveCard3D className="p-5" index={2}>
            <span className="text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
              Live Catalog SKUs
            </span>
            <p className="tabular-nums mt-2 text-[28px] font-extrabold text-[#F3ECE1]">
              {products.length}
            </p>
            <p className="mt-1 text-[12px] text-[#B8AA99]">Synced instantly to Showroom</p>
          </InteractiveCard3D>

          <InteractiveCard3D className="p-5" index={3}>
            <span className="text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
              Low Stock / Pre-Order
            </span>
            <p className="tabular-nums mt-2 text-[28px] font-extrabold text-[#FDBA74]">
              {lowStockCount}
            </p>
            <p className="mt-1 text-[12px] text-[#B8AA99]">Units needing restock review</p>
          </InteractiveCard3D>
        </div>

        {/* Seller Tabs */}
        <div
          role="tablist"
          aria-label="Seller Portal Sections"
          className="mt-10 flex flex-wrap gap-2.5 border-b border-[#F3ECE1]/10 pb-4"
        >
          {[
            { id: 'orders' as const, label: `Orders & Dispatch (${orders.length})`, icon: ClipboardList },
            { id: 'inventory' as const, label: `Inventory & ₦ Pricing (${products.length})`, icon: Sliders },
            { id: 'add' as const, label: 'Add New Appliance', icon: Plus },
            { id: 'zones' as const, label: 'Nigerian Delivery Zones', icon: MapPin },
            { id: 'settings' as const, label: 'Settings', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 text-[13px] font-semibold transition-all ${
                  active
                    ? 'bg-[#E6BE7A] text-[#100E0C]'
                    : 'border border-[#F3ECE1]/15 bg-[#171310] text-[#C9B9A6] hover:border-[#D4A373]/60 hover:text-[#F3ECE1]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Orders & Dispatch */}
        {activeTab === 'orders' && (
          <div className="mt-8 space-y-5">
            <div className="flex flex-wrap gap-2">
              {(['all', 'pending_verification', 'packed_at_hub', 'out_for_dispatch', 'delivered'] as const).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setOrderFilter(status)}
                    aria-pressed={orderFilter === status}
                    className={`min-h-[34px] rounded-full px-3.5 py-1 text-[12px] font-medium transition-colors ${
                      orderFilter === status
                        ? 'bg-[#63B995] text-[#0B1713]'
                        : 'border border-[#F3ECE1]/15 bg-[#171310] text-[#C9B9A6]'
                    }`}
                  >
                    {status === 'all' ? 'All Orders' : STATUS_LABELS[status]}
                  </button>
                ),
              )}
            </div>

            {filteredOrders.map((order, idx) => {
              const transition = NEXT_STATUS[order.status];
              return (
                <InteractiveCard3D key={order.id} index={idx} className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="tabular-nums text-[15px] font-extrabold text-[#E6BE7A]">
                          {order.id}
                        </span>
                        <span className="rounded-full bg-[#241C15] px-2.5 py-0.5 text-[11px] font-semibold text-[#F3ECE1] ring-1 ring-[#D4A373]/30">
                          {STATUS_LABELS[order.status]}
                        </span>
                        <span className="rounded-full bg-[#13241D] px-2.5 py-0.5 text-[11px] font-semibold text-[#63B995]">
                          {order.paymentMethod.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13.5px] font-semibold text-[#F3ECE1]">
                        {order.customerName} • {order.customerPhone || 'No phone provided'}
                      </p>
                      <p className="text-[12.5px] text-[#B8AA99]">
                        {order.deliveryAddress || 'Address pending'} ({order.lga})
                      </p>
                      <ul className="mt-2 space-y-0.5 text-[12px] text-[#C9B9A6]">
                        {order.items.map((item) => (
                          <li key={`${order.id}-${item.sku}`}>
                            {item.quantity}× {item.name} ({item.sku})
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-col items-end gap-3">
                      <div className="text-right">
                        <p className="tabular-nums text-[20px] font-extrabold text-[#F3ECE1]">
                          {formatNaira(order.totalNaira)}
                        </p>
                        <p className="text-[11.5px] text-[#9E8C78]">
                          Load: ≥{order.recommendedInverterKva}kVA
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {transition && (
                          <button
                            type="button"
                            onClick={() => {
                              updateOrderStatus(order.id, transition.next);
                              setSellerNotice(
                                `${order.id} updated to "${STATUS_LABELS[transition.next]}" (synced to Buyer Portal).`,
                              );
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#E6BE7A] px-4 py-1.5 text-[12px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
                          >
                            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{transition.cta}</span>
                          </button>
                        )}
                        <a
                          href={buildGeneralConciergeUrl(
                            `Dispatch Update for ${order.id}: Status is ${STATUS_LABELS[order.status]}`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#63B995]/40 bg-[#13241D] px-4 py-1.5 text-[12px] font-semibold text-[#63B995]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Notify WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </InteractiveCard3D>
              );
            })}
          </div>
        )}

        {/* Tab 2: Inventory & Naira Price Manager */}
        {activeTab === 'inventory' && (
          <div className="mt-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#B8AA99]">
                Adjust Naira pricing, stock status, or Pay-on-Delivery eligibility — updates apply
                live to the Showroom &amp; Cart.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetCatalog();
                  setPriceDrafts({});
                  setSellerNotice('Catalog restored to default showroom inventory.');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/15 bg-[#171310] px-4 py-1.5 text-[12px] font-medium text-[#C9B9A6] hover:border-[#D4A373] hover:text-[#F3ECE1]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="space-y-4">
              {products.map((product) => {
                const draftVal = priceDrafts[product.id] ?? String(product.priceNaira);
                return (
                  <div
                    key={product.id}
                    className="flex flex-col justify-between gap-4 rounded-3xl border border-[#F3ECE1]/12 bg-[#171310]/90 p-5 lg:flex-row lg:items-center"
                  >
                    <div className="flex items-center gap-4">
                      <img
                        src={product.imageUrl}
                        alt={product.imageAlt}
                        width={64}
                        height={64}
                        className="h-16 w-16 shrink-0 rounded-xl bg-[#251E18] object-cover"
                      />
                      <div>
                        <p className="text-[11px] font-semibold tracking-wider text-[#D4A373] uppercase">
                          {product.sku} • {product.brand}
                        </p>
                        <h2 className="text-[15.5px] font-bold text-[#F3ECE1]">{product.name}</h2>
                        <p className="text-[12px] text-[#B8AA99]">
                          {product.runningWatts}W • ≥{product.minInverterKva}kVA •{' '}
                          {product.voltageRange}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-3">
                      <div>
                        <label
                          htmlFor={`price-${product.id}`}
                          className="mb-1 block text-[11px] font-medium text-[#9E8C78]"
                        >
                          Price (₦)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            id={`price-${product.id}`}
                            type="number"
                            min={5000}
                            step={5000}
                            value={draftVal}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [product.id]: e.target.value,
                              }))
                            }
                            className="tabular-nums min-h-[38px] w-32 rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3 py-1.5 text-[13px] font-semibold text-[#F3ECE1]"
                          />
                          <button
                            type="button"
                            onClick={() => handlePriceSave(product.id, product.priceNaira)}
                            className="min-h-[38px] rounded-xl bg-[#E6BE7A] px-3.5 py-1.5 text-[12px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
                          >
                            Update
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor={`stock-${product.id}`}
                          className="mb-1 block text-[11px] font-medium text-[#9E8C78]"
                        >
                          Stock Status
                        </label>
                        <select
                          id={`stock-${product.id}`}
                          value={product.stockStatus}
                          onChange={(e) => {
                            updateProduct(product.id, {
                              stockStatus: e.target.value as StockStatus,
                            });
                            setSellerNotice(`Updated stock status for ${product.sku}.`);
                          }}
                          className="min-h-[38px] rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3 py-1.5 text-[12.5px] font-medium text-[#F3ECE1]"
                        >
                          <option value="in_stock">In Stock</option>
                          <option value="low_stock">Low Stock</option>
                          <option value="preorder">Pre-Order</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          updateProduct(product.id, { podEligible: !product.podEligible });
                          setSellerNotice(
                            `${product.sku} POD ${!product.podEligible ? 'enabled' : 'disabled'}.`,
                          );
                        }}
                        aria-pressed={product.podEligible}
                        className={`min-h-[38px] rounded-xl border px-3.5 py-1.5 text-[12px] font-semibold ${
                          product.podEligible
                            ? 'border-[#63B995]/50 bg-[#13241D] text-[#63B995]'
                            : 'border-[#F3ECE1]/15 bg-[#120F0D] text-[#9E8C78]'
                        }`}
                      >
                        {product.podEligible ? 'POD Allowed' : 'Prepaid Only'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 3: Add New Appliance */}
        {activeTab === 'add' && (
          <form
            onSubmit={handleAddAppliance}
            className="mt-8 max-w-3xl space-y-5 rounded-3xl border border-[#F3ECE1]/12 bg-[#171310]/92 p-6 sm:p-8"
          >
            <h2 className="text-[20px] font-bold text-[#F3ECE1]">Publish New Nigerian Appliance</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="add-name"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Product Name *
                </label>
                <input
                  id="add-name"
                  type="text"
                  required
                  placeholder="e.g. Hisense 2.0HP Low-Volt Inverter Split AC"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-brand"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Brand
                </label>
                <input
                  id="add-brand"
                  type="text"
                  value={newBrand}
                  onChange={(e) => setNewBrand(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-category"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Category
                </label>
                <select
                  id="add-category"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ProductCategory)}
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                >
                  <option value="Inverter AC">Inverter AC</option>
                  <option value="Refrigeration">Refrigeration</option>
                  <option value="Washing & Drying">Washing &amp; Drying</option>
                  <option value="Power & Solar">Power &amp; Solar</option>
                  <option value="Cooking & Kitchen">Cooking &amp; Kitchen</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="add-price"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Price (₦)
                </label>
                <input
                  id="add-price"
                  type="number"
                  min={5000}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-capacity"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Capacity Label
                </label>
                <input
                  id="add-capacity"
                  type="text"
                  value={newCapacity}
                  onChange={(e) => setNewCapacity(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-run"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Running Watts
                </label>
                <input
                  id="add-run"
                  type="number"
                  min={20}
                  value={newRunningW}
                  onChange={(e) => setNewRunningW(e.target.value)}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-surge"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Startup Surge Watts
                </label>
                <input
                  id="add-surge"
                  type="number"
                  min={20}
                  value={newSurgeW}
                  onChange={(e) => setNewSurgeW(e.target.value)}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-kva"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Min Inverter (kVA)
                </label>
                <input
                  id="add-kva"
                  type="number"
                  step="0.5"
                  min="1"
                  value={newMinKva}
                  onChange={(e) => setNewMinKva(e.target.value)}
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="add-volt"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  AC Input Voltage Range
                </label>
                <input
                  id="add-volt"
                  type="text"
                  value={newVoltage}
                  onChange={(e) => setNewVoltage(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="add-warranty"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Official Warranty Summary
                </label>
                <input
                  id="add-warranty"
                  type="text"
                  value={newWarranty}
                  onChange={(e) => setNewWarranty(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2 text-[13px] text-[#F3ECE1]">
                <input
                  type="checkbox"
                  checked={newInverterReady}
                  onChange={(e) => setNewInverterReady(e.target.checked)}
                  className="h-4 w-4 accent-[#63B995]"
                />
                Inverter-Ready Certified
              </label>
              <label className="inline-flex items-center gap-2 text-[13px] text-[#F3ECE1]">
                <input
                  type="checkbox"
                  checked={newPodEligible}
                  onChange={(e) => setNewPodEligible(e.target.checked)}
                  className="h-4 w-4 accent-[#E6BE7A]"
                />
                Pay on Delivery Eligible
              </label>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E6BE7A] px-6 py-2.5 text-[13.5px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Publish to Live Showroom</span>
            </button>
          </form>
        )}

        {/* Tab 4: Nigerian Delivery Zones & POD Caps */}
        {activeTab === 'zones' && (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {DELIVERY_ZONES.map((z, idx) => (
              <InteractiveCard3D key={z.id} index={idx} className="p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11.5px] font-semibold tracking-wider text-[#D4A373] uppercase">
                      {z.state}
                    </p>
                    <h2 className="mt-1 text-[17px] font-bold text-[#F3ECE1]">{z.label}</h2>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#13241D] px-2.5 py-1 text-[11px] font-semibold text-[#63B995]">
                    <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                    {z.etaLabel}
                  </span>
                </div>

                <p className="mt-2 text-[12.5px] text-[#B8AA99]">{z.dispatchNote}</p>

                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-3.5 text-[12px]">
                  <div>
                    <dt className="text-[#9E8C78]">Base Fee</dt>
                    <dd className="tabular-nums mt-0.5 font-bold text-[#F3ECE1]">
                      {formatNaira(z.baseFeeNaira)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#9E8C78]">POD Cap</dt>
                    <dd className="tabular-nums mt-0.5 font-bold text-[#E6BE7A]">
                      {z.podAllowed ? formatNaira(z.podMaxOrderNaira) : 'Disabled'}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-[11.5px] text-[#9E8C78]">
                  Covered LGAs: {z.lgas.join(', ')}
                </p>

                {!z.podAllowed && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] text-[#FDBA74]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Prepaid / BNPL only for interstate cargo protection.
                  </p>
                )}
              </InteractiveCard3D>
            ))}
          </div>
        )}

        {/* Tab 5: Seller Store & Settlement Settings */}
        {activeTab === 'settings' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateSettings(settingsDraft);
              setSellerNotice('Store & settlement settings saved and applied to Checkout.');
            }}
            className="mt-8 max-w-3xl space-y-5 rounded-3xl border border-[#F3ECE1]/12 bg-[#171310]/92 p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3ECE1]/10 pb-4">
              <div>
                <h2 className="text-[20px] font-bold text-[#F3ECE1]">
                  Luma Stores Merchant Settings
                </h2>
                <p className="text-[12.5px] text-[#B8AA99]">
                  Configure official dispatch contact, Lagos free-delivery threshold, and bank
                  transfer settlement details.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetSettings();
                  setSellerNotice('Store settings restored to Luma Stores defaults.');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/15 px-3.5 py-1.5 text-[12px] text-[#C9B9A6] hover:text-[#F3ECE1]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="set-store-name"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Store Display Name
                </label>
                <input
                  id="set-store-name"
                  type="text"
                  required
                  value={settingsDraft.storeName}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, storeName: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="set-whatsapp"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Official WhatsApp Dispatch Line
                </label>
                <input
                  id="set-whatsapp"
                  type="tel"
                  required
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, whatsappNumber: e.target.value }))
                  }
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="set-free-ship"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Lagos Free Delivery Threshold (₦)
                </label>
                <input
                  id="set-free-ship"
                  type="number"
                  min={0}
                  step={10000}
                  value={settingsDraft.freeShippingThresholdNaira}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      freeShippingThresholdNaira: Number(e.target.value) || 0,
                    }))
                  }
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="set-hours"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Operating Hours
                </label>
                <input
                  id="set-hours"
                  type="text"
                  value={settingsDraft.operatingHours}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, operatingHours: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="set-bank"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Settlement Bank Name
                </label>
                <input
                  id="set-bank"
                  type="text"
                  value={settingsDraft.bankName}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, bankName: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="set-acct-name"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  Settlement Account Name
                </label>
                <input
                  id="set-acct-name"
                  type="text"
                  value={settingsDraft.accountName}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, accountName: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>

              <div>
                <label
                  htmlFor="set-acct-num"
                  className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                >
                  10-Digit NUBAN Account Number
                </label>
                <input
                  id="set-acct-num"
                  type="text"
                  pattern="\d{10}"
                  maxLength={10}
                  value={settingsDraft.accountNumber}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, accountNumber: e.target.value }))
                  }
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2.5 text-[13px] text-[#F3ECE1]">
              <input
                type="checkbox"
                checked={settingsDraft.enablePodGlobally}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({
                    ...prev,
                    enablePodGlobally: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#63B995]"
              />
              Enable Pay on Delivery (POS / Transfer) for eligible Lagos, Abuja &amp; PH zones
            </label>

            <div className="border-t border-[#F3ECE1]/10 pt-4">
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E6BE7A] px-6 py-2.5 text-[13.5px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Save Store Settings</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
