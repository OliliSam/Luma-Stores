import { useMemo, useRef, useState } from 'react';
import { m, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Gauge,
  MapPin,
  Maximize2,
  MessageCircle,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { SHOWROOM_HUBS } from '@/data/products';
import { isProductPodEligibleInZone, useCart } from '@/state/CartContext';
import { useStore } from '@/state/StoreContext';
import type { PowerFilter, Product, ProductCategory } from '@/types/store';
import { formatNaira } from '@/utils/currency';
import { buildGeneralConciergeUrl, buildProductWhatsAppUrl } from '@/utils/whatsapp';
import { DeliveryEstimator } from './DeliveryEstimator';
import { InteractiveCard3D } from './InteractiveCard3D';

interface CatalogSectionProps {
  isMotionPaused: boolean;
  onInspectProduct: (product: Product) => void;
  canMutateBuyerBag?: boolean;
  onRequireBuyerAuth?: (product: Product, intent: 'add' | 'save') => void;
}

const CATEGORIES: Array<'All' | ProductCategory> = [
  'All',
  'Inverter AC',
  'Refrigeration',
  'Washing & Drying',
  'Power & Solar',
  'Cooking & Kitchen',
];

const POWER_FILTERS: Array<{ id: PowerFilter; label: string }> = [
  { id: 'all', label: 'All Loads' },
  { id: 'inverter_ready', label: 'Inverter-Ready' },
  { id: 'low_wattage', label: 'Low Wattage (≤ 500W)' },
  { id: 'heavy_duty', label: 'Heavy Duty (> 1,000W)' },
];

const MARQUEE_ITEMS = [
  '135V–290V GRID TOLERANCE',
  'SAME-DAY LAGOS DISPATCH',
  'OFFICIAL NG WARRANTY',
  'INVERTER WATTAGE VERIFIED',
  'PAYSTACK • NUBAN • CREDPAL',
  'UNBOX & POWER-TEST ON ARRIVAL',
];

const REVEAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function CatalogSection({
  isMotionPaused,
  onInspectProduct,
  canMutateBuyerBag = true,
  onRequireBuyerAuth,
}: CatalogSectionProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { state, zone, dispatch } = useCart();
  const { products, savedIds, toggleSaved } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [powerFilter, setPowerFilter] = useState<PowerFilter>('all');
  const [podOnly, setPodOnly] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [activeHubIdx, setActiveHubIdx] = useState(0);

  // Chapter-level scroll blending refs (sections fade in when reached & blend out into the next)
  const chapter1Ref = useRef<HTMLElement | null>(null);
  const chapter3Ref = useRef<HTMLElement | null>(null);

  const { scrollYProgress: ch1Scroll } = useScroll({
    target: chapter1Ref,
    offset: ['start 92%', 'end 10%'],
  });
  const ch1Opacity = useTransform(ch1Scroll, [0, 0.14, 0.85, 1], [0.15, 1, 1, 0.2]);
  const ch1Scale = useTransform(ch1Scroll, [0, 0.14, 0.85, 1], [0.96, 1, 1, 0.96]);

  const { scrollYProgress: ch3Scroll } = useScroll({
    target: chapter3Ref,
    offset: ['start 92%', 'end 15%'],
  });
  const ch3Opacity = useTransform(ch3Scroll, [0, 0.24, 1], [0.1, 1, 1]);
  const ch3Scale = useTransform(ch3Scroll, [0, 0.24, 1], [0.95, 1, 1]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      if (selectedCategory !== 'All' && product.category !== selectedCategory) return false;
      if (powerFilter === 'inverter_ready' && !product.inverterReady) return false;
      if (powerFilter === 'low_wattage' && product.runningWatts > 500) return false;
      if (powerFilter === 'heavy_duty' && product.runningWatts <= 1000) return false;
      if (podOnly && !isProductPodEligibleInZone(product, zone)) return false;
      return true;
    });
  }, [products, selectedCategory, powerFilter, podOnly, zone]);

  const spotlightProduct = filteredProducts[0] ?? products[0];
  const gridProducts =
    filteredProducts.length > 1 ? filteredProducts.slice(1) : filteredProducts;

  const handleQuickAdd = (product: Product) => {
    if (!canMutateBuyerBag && onRequireBuyerAuth) {
      onRequireBuyerAuth(product, 'add');
      return;
    }
    dispatch({ type: 'ADD_ITEM', product });
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  const handleToggleSave = (product: Product) => {
    if (!canMutateBuyerBag && onRequireBuyerAuth) {
      onRequireBuyerAuth(product, 'save');
      return;
    }
    toggleSaved(product.id);
  };

  return (
    <div className="relative z-10 overflow-x-clip">
      {/* Seamless Vintage Marquee Bridge blending Hero -> Showroom */}
      <m.div
        initial={prefersReducedMotion ? false : { opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: false, amount: 0.4 }}
        transition={{ duration: prefersReducedMotion ? 0 : 0.5 }}
        aria-hidden="true"
        className="relative overflow-hidden border-y border-[#D4A373]/18 bg-gradient-to-r from-[#120F0C]/90 via-[#1D1610]/95 to-[#120F0C]/90 py-3.5 backdrop-blur-md"
      >
        <div
          data-paused={isMotionPaused ? 'true' : 'false'}
          className="luma-marquee-track flex w-max items-center gap-8 text-[11.5px] font-semibold tracking-[0.22em] text-[#D4A373] uppercase"
        >
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={`${item}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
              <span>{item}</span>
              <span className="h-1.5 w-1.5 rotate-45 bg-[#C87941]" />
            </span>
          ))}
        </div>
      </m.div>

      {/* Chapter 1: Asymmetric Editorial Showroom & Flagship Spotlight */}
      <m.section
        ref={chapter1Ref}
        id="catalog"
        style={
          prefersReducedMotion
            ? undefined
            : { opacity: ch1Opacity, scale: ch1Scale }
        }
        className="relative mx-auto max-w-7xl px-5 pt-16 pb-24 sm:px-8 lg:px-12 lg:pt-24 lg:pb-32"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-[360px] w-[780px] -translate-x-1/2 rounded-full bg-[#C87941]/14 blur-[125px]"
        />

        {/* Editorial Split Intro (appears only when reached) */}
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.25 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.7, ease: REVEAL_EASE }}
          className="grid gap-8 lg:grid-cols-12 lg:items-end"
        >
          <div className="lg:col-span-7">
            <p className="text-[11.5px] font-semibold tracking-[0.16em] text-[#D4A373] uppercase">
              Lagos &amp; Abuja Stock
            </p>
            <h2
              id="catalog-heading"
              tabIndex={-1}
              className="mt-2.5 text-[clamp(1.9rem,3.8vw,3.15rem)] leading-[1.08] font-bold tracking-[-0.03em] text-[#F3ECE1]"
            >
              Home appliances rated for Nigerian power.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#B8AA99]">
              Every model lists real running watts, compressor startup surge, recommended inverter
              size, and voltage tolerance before you place an order.
            </p>
          </div>

          <div className="lg:col-span-5">
            <DeliveryEstimator />
          </div>
        </m.div>

        {/* Flagship Feature Bento Card */}
        {spotlightProduct && (
          <InteractiveCard3D className="mt-10 p-5 sm:p-7 lg:p-8" index={0}>
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#282019] to-[#14100D] p-3 ring-1 ring-[#D4A373]/20 lg:col-span-6">
                <img
                  src={spotlightProduct.imageUrl}
                  alt={spotlightProduct.imageAlt}
                  width={720}
                  height={540}
                  loading="lazy"
                  style={{ filter: 'contrast(1.04) saturate(1.05)' }}
                  className="aspect-[4/3] w-full rounded-xl object-cover transition-all duration-700 group-hover:-translate-y-1.5 group-hover:scale-[1.07]"
                />
                <div className="absolute top-5 left-5 flex flex-wrap gap-2 transition-transform duration-500 group-hover:translate-x-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#100E0C]/85 px-3 py-1 text-[11px] font-semibold text-[#E6BE7A] ring-1 ring-[#D4A373]/40 backdrop-blur-md">
                    Featured Stock
                  </span>
                  <span className="rounded-full bg-[#13241D]/90 px-3 py-1 text-[11px] font-semibold text-[#63B995] ring-1 ring-[#63B995]/30 backdrop-blur-md">
                    {spotlightProduct.cityEtas[zone.id]} Dispatch
                  </span>
                </div>
              </div>

              <div className="flex flex-col justify-between lg:col-span-6">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-semibold tracking-[0.16em] text-[#D4A373] uppercase">
                    <span>{spotlightProduct.brand}</span>
                    <span aria-hidden="true">•</span>
                    <span>{spotlightProduct.category}</span>
                  </div>
                  <h3 className="mt-2 text-[clamp(1.45rem,2.4vw,2rem)] leading-tight font-bold text-[#F3ECE1] transition-colors duration-300 group-hover:text-[#E6BE7A]">
                    {spotlightProduct.name}
                  </h3>
                  <p className="mt-2 text-[13.5px] text-[#B8AA99]">
                    {spotlightProduct.serviceNote}
                  </p>

                  <dl className="mt-5 grid grid-cols-3 gap-3 rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0C]/80 p-3.5 text-[12px] transition-colors duration-300 group-hover:border-[#D4A373]/30">
                    <div>
                      <dt className="text-[#9E8C78]">Running Load</dt>
                      <dd className="tabular-nums mt-0.5 font-bold text-[#F3ECE1]">
                        {spotlightProduct.runningWatts}W
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#9E8C78]">Min Inverter</dt>
                      <dd className="tabular-nums mt-0.5 font-bold text-[#63B995]">
                        ≥ {spotlightProduct.minInverterKva} kVA
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#9E8C78]">Grid Input</dt>
                      <dd className="tabular-nums mt-0.5 font-bold text-[#E6BE7A]">
                        {spotlightProduct.voltageRange}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#F3ECE1]/10 pt-5">
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="tabular-nums text-[26px] font-extrabold text-[#F3ECE1]">
                        {formatNaira(spotlightProduct.priceNaira)}
                      </span>
                      {spotlightProduct.compareAtNaira && (
                        <span className="tabular-nums text-[14px] text-[#9E8C78] line-through">
                          {formatNaira(spotlightProduct.compareAtNaira)}
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums text-[12px] text-[#B8AA99]">
                      or {formatNaira(spotlightProduct.bnplMonthlyNaira)}/mo •{' '}
                      {spotlightProduct.warrantyText}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleQuickAdd(spotlightProduct)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#F3ECE1] px-6 py-2.5 text-[13px] font-semibold text-[#100E0C] transition-all hover:scale-105 hover:bg-[#E6BE7A] hover:shadow-[0_0_24px_rgba(230,190,122,0.5)] active:scale-[0.98]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {addedId === spotlightProduct.id ? 'Added to Bag' : 'Add to Bag'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectProduct(spotlightProduct)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D4A373]/35 bg-[#120F0D] px-5 py-2.5 text-[13px] font-medium text-[#F3ECE1] transition-all hover:scale-105 hover:border-[#E6BE7A] hover:text-[#E6BE7A]"
                    >
                      <Maximize2 className="h-4 w-4" aria-hidden="true" />
                      <span>Full Specs</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSave(spotlightProduct)}
                      aria-label={`Save ${spotlightProduct.name} to Buyer Portal`}
                      aria-pressed={savedIds.includes(spotlightProduct.id)}
                      className={`inline-flex h-[44px] w-[44px] items-center justify-center rounded-full border transition-all hover:scale-105 ${
                        savedIds.includes(spotlightProduct.id)
                          ? 'border-[#E6BE7A] bg-[#251E18] text-[#E6BE7A]'
                          : 'border-[#F3ECE1]/20 bg-[#120F0D] text-[#C9B9A6] hover:border-[#E6BE7A]'
                      }`}
                    >
                      <Bookmark
                        className={`h-4 w-4 ${savedIds.includes(spotlightProduct.id) ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </InteractiveCard3D>
        )}

        {/* Filter Bar (reveals on scroll reach) */}
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.25 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.55, ease: REVEAL_EASE }}
          className="mt-12 space-y-4"
        >
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter by appliance category"
          >
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  aria-pressed={active}
                  className={`min-h-[40px] rounded-full px-4 py-2 text-[13px] font-medium transition-all hover:-translate-y-0.5 ${
                    active
                      ? 'bg-[#E6BE7A] text-[#100E0C] shadow-[0_8px_24px_-6px_rgba(230,190,122,0.5)]'
                      : 'border border-[#F3ECE1]/15 bg-[#171310]/80 text-[#C9B9A6] hover:border-[#E6BE7A]/60 hover:text-[#F3ECE1]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3ECE1]/10 bg-[#171310]/85 px-4 py-3 backdrop-blur-md">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 pr-1 text-[12px] font-semibold text-[#E6BE7A]">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Power Filter:
              </span>
              {POWER_FILTERS.map((pf) => {
                const active = powerFilter === pf.id;
                return (
                  <button
                    key={pf.id}
                    type="button"
                    onClick={() => setPowerFilter(pf.id)}
                    aria-pressed={active}
                    className={`min-h-[34px] rounded-full px-3 py-1 text-[12px] font-medium transition-all hover:scale-105 ${
                      active
                        ? 'bg-[#63B995] text-[#0B1713] shadow-[0_0_16px_rgba(99,185,149,0.4)]'
                        : 'border border-[#F3ECE1]/10 bg-[#120F0D] text-[#C9B9A6] hover:border-[#63B995]/50 hover:text-[#F3ECE1]'
                    }`}
                  >
                    {pf.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setPodOnly((v) => !v)}
                aria-pressed={podOnly}
                className={`min-h-[34px] rounded-full px-3 py-1 text-[12px] font-medium transition-all hover:scale-105 ${
                  podOnly
                    ? 'bg-[#C87941] text-[#0F0D0B] shadow-[0_0_16px_rgba(200,121,65,0.4)]'
                    : 'border border-[#F3ECE1]/10 bg-[#120F0D] text-[#C9B9A6] hover:border-[#C87941]/55 hover:text-[#F3ECE1]'
                }`}
              >
                Pay on Delivery Eligible
              </button>
            </div>

            <p aria-live="polite" className="text-[12.5px] font-medium text-[#B8AA99]">
              Showing <span className="font-bold text-[#F3ECE1]">{filteredProducts.length}</span>{' '}
              appliance{filteredProducts.length === 1 ? '' : 's'} for {zone.state}
            </p>
          </div>
        </m.div>

        {/* Staggered 3D Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-[#D4A373]/30 bg-[#171310]/80 px-6 py-14 text-center">
            <p className="text-[16px] font-semibold text-[#F3ECE1]">
              No appliances match this exact power or POD combination in {zone.label}.
            </p>
            <p className="mx-auto mt-2 max-w-md text-[13.5px] text-[#B8AA99]">
              Reset filters to see all inverter-ready models, or chat with our Lagos desk for a
              custom voltage or solar bundle recommendation.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setPowerFilter('all');
                  setPodOnly(false);
                }}
                className="min-h-[42px] rounded-full bg-[#F3ECE1] px-5 py-2 text-[13px] font-semibold text-[#100E0C]"
              >
                Reset All Filters
              </button>
              <a
                href={buildGeneralConciergeUrl('Custom Appliance Sizing')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#63B995]/50 px-5 py-2 text-[13px] font-semibold text-[#63B995]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Ask on WhatsApp
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {gridProducts.map((product, index) => {
              const inBagQty =
                state.items.find((i) => i.product.id === product.id)?.quantity ?? 0;
              const isJustAdded = addedId === product.id;
              const isMiddleColumn = index % 3 === 1;

              return (
                <div
                  key={product.id}
                  className={isMiddleColumn ? 'luma-scroll-parallax-offset lg:mt-6' : ''}
                >
                  <InteractiveCard3D index={index} interactive className="h-full p-5">
                    <div>
                      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#231C16] to-[#120F0D] p-2.5 ring-1 ring-[#D4A373]/18 transition-colors duration-300 group-hover:ring-[#E6BE7A]/45">
                        <img
                          src={product.imageUrl}
                          alt={product.imageAlt}
                          width={600}
                          height={600}
                          loading="lazy"
                          onClick={() => onInspectProduct(product)}
                          style={{ filter: 'contrast(1.03) saturate(1.04)' }}
                          className="aspect-square w-full cursor-pointer rounded-xl object-cover transition-all duration-500 group-hover:-translate-y-1.5 group-hover:scale-[1.06]"
                        />

                        <div className="pointer-events-none absolute top-3.5 right-3.5 left-3.5 flex flex-wrap items-start justify-between gap-2 transition-transform duration-300 group-hover:-translate-y-0.5">
                          {product.inverterReady ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#101F19]/92 px-2.5 py-1 text-[11px] font-semibold text-[#63B995] ring-1 ring-[#63B995]/35 backdrop-blur-md">
                              <Gauge className="h-3 w-3" aria-hidden="true" />
                              Inverter • {product.runningWatts}W
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#241A10]/92 px-2.5 py-1 text-[11px] font-semibold text-[#E6BE7A] ring-1 ring-[#D4A373]/35 backdrop-blur-md">
                              <Gauge className="h-3 w-3" aria-hidden="true" />
                              Grid / ≥{product.minInverterKva}kVA
                            </span>
                          )}

                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#100E0C]/88 px-2.5 py-1 text-[11px] font-medium text-[#F3ECE1] ring-1 ring-[#F3ECE1]/15 backdrop-blur-md">
                            <span
                              aria-hidden="true"
                              className="luma-filament-dot h-1.5 w-1.5 rounded-full bg-[#63B995]"
                            />
                            {product.cityEtas[zone.id]}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between gap-2 text-[11.5px] font-semibold tracking-wider text-[#D4A373] uppercase">
                          <span>{product.brand}</span>
                          <span className="text-[#63B995]">
                            {product.stockStatus === 'low_stock'
                              ? 'Low Stock'
                              : product.stockStatus === 'preorder'
                                ? 'Pre-Order'
                                : 'In Stock'}
                          </span>
                        </div>

                        <h3 className="mt-1.5 text-[17.5px] leading-snug font-bold text-[#F3ECE1]">
                          <button
                            type="button"
                            onClick={() => onInspectProduct(product)}
                            className="text-left transition-colors duration-300 group-hover:text-[#E6BE7A]"
                          >
                            {product.name}
                          </button>
                        </h3>

                        <p className="mt-1 text-[12.5px] text-[#B8AA99]">{product.capacityLabel}</p>
                      </div>

                      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-[#F3ECE1]/10 bg-[#0F0C0A]/85 p-3 text-[11px] transition-colors duration-300 group-hover:border-[#D4A373]/30">
                        <div>
                          <dt className="text-[#9E8C78]">Running</dt>
                          <dd className="tabular-nums mt-0.5 font-semibold text-[#F3ECE1]">
                            {product.runningWatts}W
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#9E8C78]">Min Inverter</dt>
                          <dd className="tabular-nums mt-0.5 font-semibold text-[#63B995]">
                            ≥{product.minInverterKva} kVA
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#9E8C78]">Grid Input</dt>
                          <dd className="tabular-nums mt-0.5 font-semibold text-[#E6BE7A]">
                            {product.voltageRange}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="mt-5 border-t border-[#F3ECE1]/10 pt-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <span className="tabular-nums text-[22px] font-bold tracking-tight text-[#F3ECE1]">
                            {formatNaira(product.priceNaira)}
                          </span>
                          {product.compareAtNaira && (
                            <span className="tabular-nums ml-2 text-[13px] text-[#9E8C78] line-through">
                              {formatNaira(product.compareAtNaira)}
                            </span>
                          )}
                        </div>
                        {isProductPodEligibleInZone(product, zone) && (
                          <span className="rounded-full border border-[#D4A373]/30 bg-[#251E18] px-2.5 py-0.5 text-[11px] font-medium text-[#E6BE7A]">
                            POD OK
                          </span>
                        )}
                      </div>

                      <p className="tabular-nums mt-0.5 text-[12px] text-[#B8AA99]">
                        or from{' '}
                        <span className="font-semibold text-[#F3ECE1]">
                          {formatNaira(product.bnplMonthlyNaira)}/mo
                        </span>{' '}
                        via CredPal / Carbon Zero
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleQuickAdd(product)}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#F3ECE1] px-4 py-2 text-[12.5px] font-semibold text-[#100E0C] transition-all duration-300 group-hover:bg-[#E6BE7A] group-hover:shadow-[0_8px_24px_-6px_rgba(230,190,122,0.5)] hover:scale-[1.03] active:scale-[0.97]"
                        >
                          {isJustAdded ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              <span>Added ({inBagQty})</span>
                            </>
                          ) : (
                            <>
                              <Plus className="h-4 w-4" aria-hidden="true" />
                              <span>{inBagQty > 0 ? `Add (${inBagQty})` : 'Add to Bag'}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onInspectProduct(product)}
                          aria-label={`Inspect power specs for ${product.name}`}
                          className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-full border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[12.5px] font-medium text-[#F3ECE1] transition-all hover:scale-105 hover:border-[#E6BE7A] hover:text-[#E6BE7A]"
                        >
                          <Maximize2 className="h-4 w-4" aria-hidden="true" />
                          <span>Specs</span>
                        </button>

                        <a
                          href={buildProductWhatsAppUrl(product, zone, state.selectedLga)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Ask about ${product.name} on WhatsApp`}
                          className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-[#63B995]/30 bg-[#13241D] text-[#63B995] transition-all hover:scale-110 hover:bg-[#63B995] hover:text-[#0B1713]"
                        >
                          <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        </a>

                        <button
                          type="button"
                          onClick={() => handleToggleSave(product)}
                          aria-label={`Save ${product.name}`}
                          aria-pressed={savedIds.includes(product.id)}
                          className={`inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border transition-all hover:scale-110 ${
                            savedIds.includes(product.id)
                              ? 'border-[#E6BE7A] bg-[#251E18] text-[#E6BE7A]'
                              : 'border-[#F3ECE1]/20 bg-[#120F0D] text-[#C9B9A6] hover:border-[#E6BE7A]'
                          }`}
                        >
                          <Bookmark
                            className={`h-4 w-4 ${savedIds.includes(product.id) ? 'fill-current' : ''}`}
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>
                  </InteractiveCard3D>
                </div>
              );
            })}
          </div>
        )}
      </m.section>

      {/* Experience Hubs */}
      <m.section
        ref={chapter3Ref}
        id="hubs"
        style={
          prefersReducedMotion
            ? undefined
            : { opacity: ch3Opacity, scale: ch3Scale }
        }
        className="relative mx-auto max-w-5xl px-5 py-20 sm:px-8 lg:px-12 lg:py-24"
      >
        <InteractiveCard3D index={0} className="p-7 sm:p-10">
          <div>
            <p className="text-[11.5px] font-semibold tracking-[0.2em] text-[#C87941] uppercase">
              Experience Centers &amp; Pickup Hubs
            </p>
            <h2 className="mt-2.5 text-[26px] font-bold tracking-[-0.02em] text-[#F3ECE1]">
              Walk in, inspect, or pick up same day.
            </h2>

            <div className="mt-5 flex flex-wrap gap-2">
              {SHOWROOM_HUBS.map((hub, idx) => (
                <button
                  key={hub.city}
                  type="button"
                  onClick={() => setActiveHubIdx(idx)}
                  aria-pressed={activeHubIdx === idx}
                  className={`min-h-[36px] rounded-full px-4 py-1.5 text-[12px] font-semibold transition-all hover:scale-105 ${
                    activeHubIdx === idx
                      ? 'bg-[#E6BE7A] text-[#100E0C]'
                      : 'border border-[#F3ECE1]/15 bg-[#120F0D] text-[#C9B9A6] hover:text-[#F3ECE1]'
                  }`}
                >
                  {hub.city}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-3">
              {SHOWROOM_HUBS.map((hub, idx) => {
                const isActive = activeHubIdx === idx;
                return (
                  <div
                    key={hub.city}
                    className={`flex items-start justify-between gap-4 rounded-2xl border p-4 transition-all ${
                      isActive
                        ? 'border-[#D4A373]/55 bg-[#241C15]'
                        : 'border-[#F3ECE1]/10 bg-[#120F0D]/70 opacity-75'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <MapPin
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          isActive ? 'text-[#E6BE7A]' : 'text-[#9E8C78]'
                        }`}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-[14px] font-bold text-[#F3ECE1]">{hub.city}</p>
                        <p className="text-[12.5px] text-[#B8AA99]">{hub.address}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11.5px] font-medium text-[#63B995]">
                      {hub.hours}
                    </span>
                  </div>
                );
              })}
            </div>

            <a
              href={buildGeneralConciergeUrl(
                `Visit ${SHOWROOM_HUBS[activeHubIdx].city} Showroom`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#E6BE7A] hover:underline"
            >
              <span>
                Book a live video or showroom inspection in {SHOWROOM_HUBS[activeHubIdx].city}
              </span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </InteractiveCard3D>
      </m.section>
    </div>
  );
}
