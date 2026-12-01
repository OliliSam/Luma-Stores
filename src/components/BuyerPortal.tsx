import { useMemo, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  CreditCard,
  Eye,
  Heart,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  User,
  Zap,
} from 'lucide-react';
import { DELIVERY_ZONES } from '@/data/products';
import { useCart } from '@/state/CartContext';
import { useStore } from '@/state/StoreContext';
import type { ActiveView, OrderStatus, Product } from '@/types/store';
import { formatNaira } from '@/utils/currency';
import { getInitials, type UserProfile } from '@/utils/profile';
import { hasPermission, ROLE_LABELS, type AuthSession } from '@/utils/rbac';
import { buildGeneralConciergeUrl, LUMA_WHATSAPP_DISPLAY } from '@/utils/whatsapp';
import { CatalogSection } from './CatalogSection';
import { InteractiveCard3D } from './InteractiveCard3D';
import { LumaLogo } from './LumaLogo';

interface BuyerPortalProps {
  profile: UserProfile;
  session: AuthSession;
  cartCount: number;
  isMotionPaused: boolean;
  onNavigate: (view: ActiveView) => void;
  onInspectProduct: (product: Product) => void;
  onOpenCart: () => void;
  onLogout: () => void;
}

type BuyerTab = 'showroom' | 'checkout' | 'whatsapp' | 'orders' | 'warranties' | 'saved';

const ORDER_STEPS: Array<{ id: OrderStatus; label: string }> = [
  { id: 'pending_verification', label: 'Confirmed' },
  { id: 'packed_at_hub', label: 'Hub Packed' },
  { id: 'out_for_dispatch', label: 'Out for Dispatch' },
  { id: 'delivered', label: 'Delivered & Tested' },
];

const WHATSAPP_TOPICS = [
  {
    title: 'Confirm Stock & Same-Day Lagos Dispatch',
    desc: 'Check live warehouse stock in Lekki or Ikeja before placing your order.',
    topic: 'Stock & Same-Day Lagos Dispatch Check',
  },
  {
    title: 'Inverter & Generator Sizing Advice',
    desc: 'Tell us your inverter kVA and battery bank so we recommend safe appliances.',
    topic: 'Inverter & Generator Sizing Advice',
  },
  {
    title: 'Pay-on-Delivery (POS / Transfer) Request',
    desc: 'Verify if your Lagos, Abuja, or Port Harcourt LGA qualifies for doorstep POS.',
    topic: 'Pay on Delivery Eligibility Check',
  },
  {
    title: 'Book Live Video or Showroom Inspection',
    desc: 'See any AC, fridge, or hybrid inverter live via WhatsApp video call.',
    topic: 'Live Video Showroom Inspection',
  },
];

export function BuyerPortal({
  profile,
  session,
  cartCount,
  isMotionPaused,
  onNavigate,
  onInspectProduct,
  onOpenCart,
  onLogout,
}: BuyerPortalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { products, orders, savedIds, settings, toggleSaved } = useStore();
  const { state: cartState, summary, dispatch } = useCart();

  const [activeTab, setActiveTab] = useState<BuyerTab>('showroom');

  const savedProducts = useMemo(
    () => products.filter((p) => savedIds.includes(p.id)),
    [products, savedIds],
  );

  const warrantyEntries = useMemo(
    () =>
      orders.flatMap((order) =>
        order.items.map((item) => ({
          orderId: order.id,
          orderDate: order.createdAt,
          status: order.status,
          ...item,
        })),
      ),
    [orders],
  );

  return (
    <div className="relative z-10 min-h-[100svh] pb-24">
      {/* Buyer Portal Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#F3ECE1]/10 bg-[#0F0D0B]/90 px-5 py-4 backdrop-blur-md sm:px-10 lg:px-14">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={() => onNavigate('store')}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#F3ECE1]/20 bg-[#171310] px-3.5 py-1.5 text-[12px] font-medium text-[#F3ECE1] transition-colors hover:border-[#D4A373] hover:text-[#E6BE7A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Home</span>
            </button>

            <LumaLogo className="hidden sm:inline-flex" />
          </div>

          <nav aria-label="Buyer Portal Navigation" className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4A373]/30 bg-[#171310] px-3.5 py-1.5 text-[12px] font-medium text-[#E6BE7A]">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {session.name} • {ROLE_LABELS[session.role]}
              </span>
            </span>

            {hasPermission(session, 'view:seller_portal') && (
              <button
                type="button"
                onClick={() => onNavigate('seller')}
                className="min-h-[38px] rounded-full border border-[#F3ECE1]/20 bg-[#171310] px-3.5 py-1.5 text-[12px] font-medium text-[#C9B9A6] hover:border-[#C87941] hover:text-[#F3ECE1]"
              >
                Seller Portal
              </button>
            )}

            {hasPermission(session, 'view:admin_portal') && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="min-h-[38px] rounded-full bg-[#E6BE7A] px-3.5 py-1.5 text-[12px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
              >
                Admin Portal
              </button>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#171310] px-3.5 py-1.5 text-[12px] font-medium text-[#EFE6D8] hover:border-rose-400/50 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('me')}
              aria-label={`Open Me profile for ${profile.fullName}`}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#D4A373]/30 bg-[#171310] pr-3 pl-1.5 py-1 text-[12px] font-medium text-[#F3ECE1] hover:border-[#E6BE7A]"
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

            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#F3ECE1] px-4 py-1.5 text-[12.5px] font-semibold text-[#100E0C] hover:bg-[#E6BE7A]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Bag ({cartCount})</span>
            </button>
          </nav>
        </div>

        {/* Buyer Portal Section Tabs */}
        <div
          role="tablist"
          aria-label="Buyer Portal Workspace"
          className="mx-auto mt-4 flex max-w-7xl flex-wrap gap-2"
        >
          {[
            { id: 'showroom' as const, label: 'Showroom', icon: Store },
            { id: 'checkout' as const, label: `Bag & Checkout (${cartCount})`, icon: CreditCard },
            { id: 'whatsapp' as const, label: 'WhatsApp Desk', icon: MessageCircle },
            { id: 'orders' as const, label: `Orders (${orders.length})`, icon: Truck },
            { id: 'warranties' as const, label: `Warranties (${warrantyEntries.length})`, icon: ShieldCheck },
            { id: 'saved' as const, label: `Saved (${savedProducts.length})`, icon: Heart },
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
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 py-1.5 text-[12.5px] font-semibold transition-all ${
                  active
                    ? 'bg-[#E6BE7A] text-[#100E0C]'
                    : 'border border-[#F3ECE1]/12 bg-[#171310] text-[#C9B9A6] hover:border-[#D4A373]/50 hover:text-[#F3ECE1]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Tab 1: Full Showroom */}
      {activeTab === 'showroom' && (
        <CatalogSection isMotionPaused={isMotionPaused} onInspectProduct={onInspectProduct} />
      )}

      {/* Tab 2: Bag & Checkout Summary */}
      {activeTab === 'checkout' && (
        <main className="mx-auto mt-10 max-w-4xl px-5 sm:px-8">
          <m.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-[#D4A373]/25 bg-[#171310]/92 p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F3ECE1]/10 pb-5">
              <div>
                <p className="text-[11.5px] font-semibold tracking-wider text-[#D4A373] uppercase">
                  Luma Stores Bag &amp; Checkout
                </p>
                <h1 className="mt-1 text-[26px] font-bold text-[#F3ECE1]">
                  {summary.itemCount > 0
                    ? `${summary.itemCount} appliance${summary.itemCount === 1 ? '' : 's'} ready for checkout`
                    : 'Your shopping bag is currently empty'}
                </h1>
              </div>

              <button
                type="button"
                onClick={onOpenCart}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#E6BE7A] px-5 py-2 text-[13px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
              >
                <CreditCard className="h-4 w-4" aria-hidden="true" />
                <span>{summary.itemCount > 0 ? 'Open Checkout Drawer' : 'Open Bag'}</span>
              </button>
            </div>

            {cartState.items.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-[14px] text-[#B8AA99]">
                  Browse the Showroom tab to add inverter ACs, refrigerators, washers, or solar kits
                  to your bag.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('showroom')}
                  className="mt-4 min-h-[40px] rounded-full bg-[#F3ECE1] px-5 py-2 text-[13px] font-semibold text-[#100E0C]"
                >
                  Go to Showroom
                </button>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {cartState.items.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4"
                  >
                    <div className="flex items-center gap-3.5">
                      <img
                        src={product.imageUrl}
                        alt={product.imageAlt}
                        width={64}
                        height={64}
                        className="h-16 w-16 rounded-xl bg-[#251E18] object-cover"
                      />
                      <div>
                        <p className="text-[14.5px] font-bold text-[#F3ECE1]">{product.name}</p>
                        <p className="text-[12px] text-[#B8AA99]">
                          Qty: {quantity} • {product.runningWatts * quantity}W running
                        </p>
                      </div>
                    </div>
                    <p className="tabular-nums text-[16px] font-bold text-[#E6BE7A]">
                      {formatNaira(product.priceNaira * quantity)}
                    </p>
                  </div>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#F3ECE1]/10 pt-5">
                  <div>
                    <p className="text-[12.5px] text-[#B8AA99]">
                      Combined Load Check: ≥{summary.recommendedInverterKva}kVA Inverter
                    </p>
                    <p className="tabular-nums text-[22px] font-extrabold text-[#F3ECE1]">
                      Total: {formatNaira(summary.totalNaira)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCart}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#1F5E4B] px-6 py-2.5 text-[13.5px] font-semibold text-[#F3ECE1] ring-1 ring-[#63B995]/35 hover:bg-[#27765E]"
                  >
                    <span>Proceed to Paystack / Transfer / POD</span>
                  </button>
                </div>
              </div>
            )}
          </m.div>
        </main>
      )}

      {/* Tab 3: Dedicated WhatsApp Desk Tab */}
      {activeTab === 'whatsapp' && (
        <main className="mx-auto mt-10 max-w-5xl px-5 sm:px-8">
          <div className="rounded-3xl border border-[#63B995]/30 bg-[#171310]/92 p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F3ECE1]/10 pb-5">
              <div>
                <p className="text-[11.5px] font-semibold tracking-wider text-[#63B995] uppercase">
                  Official Luma Stores Concierge
                </p>
                <h1 className="mt-1 text-[26px] font-bold text-[#F3ECE1]">
                  Direct WhatsApp Desk ({LUMA_WHATSAPP_DISPLAY})
                </h1>
                <p className="mt-1 text-[13.5px] text-[#B8AA99]">
                  {settings.operatingHours} • Real staff in Lekki, Ikeja &amp; Abuja.
                </p>
              </div>
              <a
                href={buildGeneralConciergeUrl(`Buyer Support (${profile.fullName})`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#1F5E4B] px-5 py-2 text-[13px] font-semibold text-[#F3ECE1] ring-1 ring-[#63B995]/40 hover:bg-[#27765E]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Open WhatsApp Chat</span>
              </a>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {WHATSAPP_TOPICS.map((item, idx) => (
                <InteractiveCard3D key={item.title} index={idx} className="p-5">
                  <div>
                    <h2 className="text-[16px] font-bold text-[#F3ECE1]">{item.title}</h2>
                    <p className="mt-1.5 text-[13px] text-[#B8AA99]">{item.desc}</p>
                  </div>
                  <a
                    href={buildGeneralConciergeUrl(item.topic)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#63B995] hover:underline"
                  >
                    <span>Message Desk Now</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </InteractiveCard3D>
              ))}
            </div>
          </div>
        </main>
      )}

      {/* Tab 4: Orders */}
      {activeTab === 'orders' && (
        <main className="mx-auto mt-10 max-w-6xl space-y-6 px-5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-[24px] font-bold text-[#F3ECE1]">Your Orders &amp; Dispatch</h1>
            <button
              type="button"
              onClick={() => onNavigate('me')}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#D4A373]/35 bg-[#171310] px-4 py-1.5 text-[12.5px] font-medium text-[#F3ECE1]"
            >
              <User className="h-3.5 w-3.5 text-[#E6BE7A]" aria-hidden="true" />
              <span>Edit Delivery Profile</span>
            </button>
          </div>

          {orders.map((order, idx) => {
            const zoneLabel =
              DELIVERY_ZONES.find((z) => z.id === order.tierId)?.label ?? order.tierId;
            const currentStepIndex = ORDER_STEPS.findIndex((s) => s.id === order.status);

            return (
              <InteractiveCard3D key={order.id} index={idx} className="p-6 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F3ECE1]/10 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="tabular-nums text-[15px] font-extrabold text-[#E6BE7A]">
                        {order.id}
                      </span>
                      <span className="rounded-full bg-[#13241D] px-2.5 py-0.5 text-[11px] font-semibold text-[#63B995]">
                        {ORDER_STEPS[currentStepIndex]?.label ?? 'Confirmed'}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] text-[#B8AA99]">
                      {new Date(order.createdAt).toLocaleDateString('en-NG', {
                        dateStyle: 'medium',
                      })}{' '}
                      • {order.lga}, {zoneLabel}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="tabular-nums text-[20px] font-extrabold text-[#F3ECE1]">
                      {formatNaira(order.totalNaira)}
                    </p>
                    <p className="text-[11.5px] text-[#9E8C78]">
                      Inverter Check: ≥{order.recommendedInverterKva}kVA
                    </p>
                  </div>
                </div>

                <ol className="mt-5 grid gap-3 sm:grid-cols-4">
                  {ORDER_STEPS.map((step, sIdx) => {
                    const completed = sIdx <= currentStepIndex;
                    return (
                      <li
                        key={step.id}
                        className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-[12px] font-semibold ${
                          completed
                            ? 'border-[#63B995]/40 bg-[#13241D]/80 text-[#F3ECE1]'
                            : 'border-[#F3ECE1]/10 bg-[#120F0D] text-[#7D6E5D]'
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            completed ? 'text-[#63B995]' : 'text-[#52473C]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{step.label}</span>
                      </li>
                    );
                  })}
                </ol>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#F3ECE1]/10 pt-4">
                  <ul className="space-y-1 text-[13px] text-[#C9B9A6]">
                    {order.items.map((item) => (
                      <li key={`${order.id}-${item.sku}`} className="flex items-center gap-2">
                        <Package className="h-3.5 w-3.5 text-[#D4A373]" aria-hidden="true" />
                        <span>
                          {item.name} ×{item.quantity} ({item.sku})
                        </span>
                      </li>
                    ))}
                  </ul>

                  <a
                    href={buildGeneralConciergeUrl(
                      `Order Status Inquiry for ${order.id} (${order.lga})`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#63B995]/40 bg-[#13241D] px-4 py-1.5 text-[12px] font-semibold text-[#63B995]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ping Dispatch</span>
                  </a>
                </div>
              </InteractiveCard3D>
            );
          })}
        </main>
      )}

      {/* Tab 5: Warranties */}
      {activeTab === 'warranties' && (
        <main className="mx-auto mt-10 max-w-6xl px-5 sm:px-8">
          <h1 className="mb-6 text-[24px] font-bold text-[#F3ECE1]">Registered Serials &amp; Cover</h1>
          <div className="grid gap-6 md:grid-cols-2">
            {warrantyEntries.map((entry, idx) => (
              <InteractiveCard3D
                key={`${entry.orderId}-${entry.sku}-${idx}`}
                index={idx}
                className="p-6"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#13241D] px-2.5 py-0.5 text-[11px] font-semibold text-[#63B995]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Active Manufacturer Cover
                  </span>
                  <h2 className="mt-2.5 text-[17px] font-bold text-[#F3ECE1]">{entry.name}</h2>
                  <p className="mt-1 text-[12.5px] text-[#E6BE7A]">{entry.warrantyText}</p>
                </div>

                <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-3.5 text-[12px]">
                  <div>
                    <dt className="text-[#9E8C78]">Serial Number</dt>
                    <dd className="tabular-nums mt-0.5 font-bold text-[#F3ECE1]">
                      {entry.serialNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#9E8C78]">Order Ref</dt>
                    <dd className="tabular-nums mt-0.5 font-bold text-[#D4A373]">
                      {entry.orderId}
                    </dd>
                  </div>
                </dl>
              </InteractiveCard3D>
            ))}
          </div>
        </main>
      )}

      {/* Tab 6: Saved */}
      {activeTab === 'saved' && (
        <main className="mx-auto mt-10 max-w-6xl px-5 sm:px-8">
          <h1 className="mb-6 text-[24px] font-bold text-[#F3ECE1]">Saved Appliances</h1>
          {savedProducts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#D4A373]/30 bg-[#171310]/80 p-10 text-center">
              <Bookmark className="mx-auto h-7 w-7 text-[#D4A373]" aria-hidden="true" />
              <p className="mt-2 text-[16px] font-semibold text-[#F3ECE1]">
                No saved appliances yet
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {savedProducts.map((product, idx) => (
                <InteractiveCard3D key={product.id} index={idx} className="p-5">
                  <div>
                    <img
                      src={product.imageUrl}
                      alt={product.imageAlt}
                      width={500}
                      height={500}
                      className="aspect-square w-full rounded-2xl bg-[#251E18] object-cover"
                    />
                    <h2 className="mt-4 text-[16px] font-bold text-[#F3ECE1]">{product.name}</h2>
                    <p className="mt-1 flex items-center gap-1.5 text-[12px] text-[#63B995]">
                      <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                      {product.runningWatts}W • ≥{product.minInverterKva}kVA Inverter
                    </p>
                    <p className="tabular-nums mt-2 text-[20px] font-extrabold text-[#E6BE7A]">
                      {formatNaira(product.priceNaira)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#F3ECE1]/10 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'ADD_ITEM', product });
                        onOpenCart();
                      }}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#F3ECE1] px-4 py-2 text-[12.5px] font-semibold text-[#100E0C] hover:bg-[#E6BE7A]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add to Bag</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectProduct(product)}
                      aria-label={`Inspect ${product.name}`}
                      className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full border border-[#F3ECE1]/20 text-[#F3ECE1]"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSaved(product.id)}
                      aria-label={`Remove ${product.name} from saved`}
                      className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-full border border-[#F3ECE1]/20 text-[#B8AA99]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </InteractiveCard3D>
              ))}
            </div>
          )}
        </main>
      )}
    </div>
  );
}
