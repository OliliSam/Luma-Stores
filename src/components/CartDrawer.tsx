import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Building2,
  Check,
  Copy,
  CreditCard,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useCart } from '@/state/CartContext';
import { useStore } from '@/state/StoreContext';
import type { BnplProvider, GatewayProvider, PaymentMethod } from '@/types/store';
import { calculateBnplPlan, formatNaira } from '@/utils/currency';
import { buildCartWhatsAppUrl } from '@/utils/whatsapp';
import { DeliveryEstimator } from './DeliveryEstimator';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderPlaced: () => void;
}

export function CartDrawer({ isOpen, onClose, onOrderPlaced }: CartDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const { state, zone, summary, dispatch } = useCart();
  const { placeOrder, settings } = useStore();

  const [copiedKey, setCopiedKey] = useState<'acct' | 'amt' | null>(null);
  const [countdownSec, setCountdownSec] = useState(15 * 60);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
      closeBtnRef.current?.focus();
      setDemoNotice(null);
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  useEffect(() => {
    if (!isOpen || state.paymentMethod !== 'bank_transfer_nuban') return;
    const interval = window.setInterval(() => {
      setCountdownSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isOpen, state.paymentMethod]);

  const copyText = async (text: string, key: 'acct' | 'amt') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const formattedCountdown = `${String(Math.floor(countdownSec / 60)).padStart(2, '0')}:${String(
    countdownSec % 60,
  ).padStart(2, '0')}`;

  const bnplPlan = calculateBnplPlan(summary.totalNaira, state.bnplTenorMonths);

  const paymentOptions: Array<{
    id: PaymentMethod;
    title: string;
    subtitle: string;
    icon: typeof CreditCard;
    disabled?: boolean;
  }> = [
    {
      id: 'card_gateway',
      title: 'Paystack / Flutterwave',
      subtitle: 'Card, USSD, or OPay (Preview)',
      icon: CreditCard,
    },
    {
      id: 'bank_transfer_nuban',
      title: 'Instant Bank Transfer',
      subtitle: 'Dedicated NUBAN account (Demo)',
      icon: Building2,
    },
    {
      id: 'bnpl',
      title: 'Pay in Installments (BNPL)',
      subtitle: 'CredPal or Carbon Zero estimate',
      icon: ShieldCheck,
    },
    {
      id: 'pay_on_delivery',
      title: 'Pay on Delivery (POS / Transfer)',
      subtitle: summary.podStatus.eligible
        ? `Available for ${zone.label}`
        : 'Unavailable for current zone/order',
      icon: Banknote,
      disabled: !summary.podStatus.eligible,
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cart-drawer-title"
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="luma-liquid-glass my-0 mr-0 ml-auto h-[100svh] max-h-[100svh] w-[min(100vw,540px)] max-w-none overflow-y-auto rounded-none border-l border-[#D4A373]/25 p-0 text-[#F3ECE1] sm:rounded-l-3xl"
    >
      <div className="relative z-10 flex min-h-full flex-col justify-between">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#F3ECE1]/10 bg-[#120F0C]/80 px-5 py-4 backdrop-blur-xl sm:px-6">
          <div>
            <h2 id="cart-drawer-title" className="text-[18px] font-bold text-[#F3ECE1]">
              Your Luma Stores Bag ({summary.itemCount})
            </h2>
            <p className="text-[12px] text-[#B8AA99]">
              Official Warranty • Real-Time Inverter Sizing
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            aria-label="Close shopping bag"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#F3ECE1]/15 bg-[#1D1713] text-[#F3ECE1] transition-colors hover:border-[#D4A373]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 px-5 py-5 sm:px-6">
          {state.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4A373]/30 bg-[#120F0D] px-6 py-12 text-center">
              <p className="text-[15px] font-semibold text-[#F3ECE1]">Your bag is empty</p>
              <p className="mt-1 text-[13px] text-[#B8AA99]">
                Add an inverter AC, refrigerator, or hybrid solar kit to preview wattage load,
                delivery fees, and Nigerian payment options.
              </p>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="mt-4 min-h-[40px] rounded-full bg-[#F3ECE1] px-5 py-2 text-[12.5px] font-semibold text-[#100E0C]"
              >
                Browse Showroom
              </button>
            </div>
          ) : (
            <>
              <ul className="space-y-3">
                {state.items.map(({ product, quantity }) => (
                  <li
                    key={product.id}
                    className="flex gap-3.5 rounded-2xl border border-[#F3ECE1]/10 bg-[#1D1713] p-3.5"
                  >
                    <img
                      src={product.imageUrl}
                      alt={product.imageAlt}
                      width={80}
                      height={80}
                      className="h-20 w-20 shrink-0 rounded-xl bg-[#251E18] object-cover"
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-bold text-[#F3ECE1]">
                            {product.name}
                          </p>
                          <p className="text-[11.5px] text-[#B8AA99]">
                            {product.runningWatts}W • {product.sku}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'REMOVE_ITEM', productId: product.id })
                          }
                          aria-label={`Remove ${product.name} from bag`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#9E8C78] hover:bg-[#251E18] hover:text-[#F3ECE1]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-[#F3ECE1]/15 bg-[#120F0D]">
                          <button
                            type="button"
                            onClick={() =>
                              dispatch({
                                type: 'UPDATE_QTY',
                                productId: product.id,
                                quantity: quantity - 1,
                              })
                            }
                            aria-label={`Decrease quantity of ${product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center text-[#F3ECE1]"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="tabular-nums min-w-6 text-center text-[12.5px] font-semibold">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              dispatch({
                                type: 'UPDATE_QTY',
                                productId: product.id,
                                quantity: quantity + 1,
                              })
                            }
                            aria-label={`Increase quantity of ${product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center text-[#F3ECE1]"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <span className="tabular-nums text-[14px] font-bold text-[#E6BE7A]">
                          {formatNaira(product.priceNaira * quantity)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="rounded-2xl border border-[#63B995]/25 bg-[#13241D]/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#63B995]">
                    <Zap className="h-4 w-4" aria-hidden="true" />
                    Combined Inverter Load Check
                  </span>
                  <span className="tabular-nums rounded-full bg-[#0F1C17] px-2.5 py-0.5 text-[11.5px] font-bold text-[#63B995] ring-1 ring-[#63B995]/30">
                    Rec. ≥ {summary.recommendedInverterKva}kVA
                  </span>
                </div>
                <p className="tabular-nums mt-1.5 text-[12px] text-[#C9B9A6]">
                  Total steady draw:{' '}
                  <strong className="text-[#F3ECE1]">{summary.totalRunningWatts}W</strong> • Peak
                  startup surge:{' '}
                  <strong className="text-[#E6BE7A]">{summary.peakSurgeWatts}W</strong>
                </p>
              </div>

              <DeliveryEstimator compact />

              <div className="space-y-3 rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4">
                <h2 className="text-[13.5px] font-bold text-[#F3ECE1]">
                  Delivery Contact Details
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="cust-name"
                      className="mb-1 block text-[11.5px] font-medium text-[#B8AA99]"
                    >
                      Full Name
                    </label>
                    <input
                      id="cust-name"
                      type="text"
                      autoComplete="name"
                      maxLength={120}
                      placeholder="e.g. Chidi Okafor"
                      value={state.customerName}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CUSTOMER',
                          field: 'customerName',
                          value: e.target.value,
                        })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#F3ECE1]/15 bg-[#171310] px-3 py-2 text-[13px] text-[#F3ECE1] placeholder:text-[#7D6E5D]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="cust-phone"
                      className="mb-1 block text-[11.5px] font-medium text-[#B8AA99]"
                    >
                      Nigerian Phone / WhatsApp
                    </label>
                    <input
                      id="cust-phone"
                      type="tel"
                      autoComplete="tel"
                      maxLength={40}
                      placeholder="e.g. 0803 123 4567"
                      value={state.customerPhone}
                      onChange={(e) =>
                        dispatch({
                          type: 'UPDATE_CUSTOMER',
                          field: 'customerPhone',
                          value: e.target.value,
                        })
                      }
                      className="min-h-[40px] w-full rounded-xl border border-[#F3ECE1]/15 bg-[#171310] px-3 py-2 text-[13px] text-[#F3ECE1] placeholder:text-[#7D6E5D]"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="cust-address"
                    className="mb-1 block text-[11.5px] font-medium text-[#B8AA99]"
                  >
                    Street / Estate / Nearest Landmark
                  </label>
                  <input
                    id="cust-address"
                    type="text"
                    autoComplete="street-address"
                    maxLength={250}
                    placeholder="e.g. House 8, Orchid Road (near Mega Chicken), Lekki"
                    value={state.deliveryAddress}
                    onChange={(e) =>
                      dispatch({
                        type: 'UPDATE_CUSTOMER',
                        field: 'deliveryAddress',
                        value: e.target.value,
                      })
                    }
                    className="min-h-[40px] w-full rounded-xl border border-[#F3ECE1]/15 bg-[#171310] px-3 py-2 text-[13px] text-[#F3ECE1] placeholder:text-[#7D6E5D]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-[13.5px] font-bold text-[#F3ECE1]">Select Payment Option</h2>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {paymentOptions.map((opt) => {
                    const Icon = opt.icon;
                    const active = state.paymentMethod === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={opt.disabled}
                        onClick={() => {
                          dispatch({ type: 'SET_PAYMENT_METHOD', method: opt.id });
                          setDemoNotice(null);
                        }}
                        className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition-colors ${
                          opt.disabled
                            ? 'cursor-not-allowed border-[#F3ECE1]/10 bg-[#120F0D] opacity-50'
                            : active
                              ? 'border-[#E6BE7A] bg-[#241C15] ring-1 ring-[#E6BE7A]'
                              : 'border-[#F3ECE1]/15 bg-[#1D1713] hover:border-[#D4A373]/50'
                        }`}
                      >
                        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#E6BE7A]" aria-hidden="true" />
                        <span>
                          <span className="block text-[12.5px] font-bold text-[#F3ECE1]">
                            {opt.title}
                          </span>
                          <span className="block text-[11px] text-[#B8AA99]">{opt.subtitle}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!summary.podStatus.eligible && summary.podStatus.reason && (
                  <p className="flex items-start gap-2 rounded-xl border border-[#D4A373]/30 bg-[#251B12] px-3 py-2 text-[11.5px] text-[#E6BE7A]">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{summary.podStatus.reason}</span>
                  </p>
                )}

                {state.paymentMethod === 'card_gateway' && (
                  <div className="rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4 text-[12.5px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F3ECE1]">Gateway Provider</span>
                      <span className="rounded-full bg-[#1D1713] px-2 py-0.5 text-[10.5px] font-semibold text-[#B8AA99]">
                        Demo Preview
                      </span>
                    </div>
                    <div className="mt-2.5 flex gap-2">
                      {(['paystack', 'flutterwave'] as GatewayProvider[]).map((gw) => (
                        <button
                          key={gw}
                          type="button"
                          onClick={() => dispatch({ type: 'SET_GATEWAY', provider: gw })}
                          className={`min-h-[34px] flex-1 rounded-xl border px-3 py-1.5 text-[12px] font-semibold capitalize ${
                            state.gatewayProvider === gw
                              ? 'border-[#E6BE7A] bg-[#E6BE7A] text-[#100E0C]'
                              : 'border-[#F3ECE1]/15 bg-[#171310] text-[#F3ECE1]'
                          }`}
                        >
                          {gw}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDemoNotice(
                          `Simulated ${state.gatewayProvider === 'paystack' ? 'Paystack' : 'Flutterwave'} session initialized for ${formatNaira(summary.totalNaira)} (Demo Preview — no live charge processed).`,
                        )
                      }
                      className="mt-3 min-h-[40px] w-full rounded-full bg-[#F3ECE1] px-4 py-2 text-[12.5px] font-semibold text-[#100E0C] hover:bg-[#E6BE7A]"
                    >
                      Preview {state.gatewayProvider === 'paystack' ? 'Paystack' : 'Flutterwave'} Checkout ({formatNaira(summary.totalNaira)})
                    </button>
                  </div>
                )}

                {state.paymentMethod === 'bank_transfer_nuban' && (
                  <div className="rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#F3ECE1]">
                        Virtual NUBAN Transfer (Demo)
                      </span>
                      <span className="tabular-nums rounded-full bg-[#13241D] px-2.5 py-0.5 text-[11px] font-semibold text-[#63B995]">
                        Expires {formattedCountdown}
                      </span>
                    </div>
                    <div className="mt-3 space-y-2 rounded-xl border border-[#F3ECE1]/10 bg-[#171310] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[#B8AA99]">Bank</span>
                        <span className="font-semibold text-[#F3ECE1]">{settings.bankName}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#B8AA99]">Account Name</span>
                        <span className="font-semibold text-[#F3ECE1]">{settings.accountName}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#B8AA99]">Account Number</span>
                        <button
                          type="button"
                          onClick={() => copyText(settings.accountNumber, 'acct')}
                          className="tabular-nums inline-flex items-center gap-1.5 font-bold text-[#E6BE7A]"
                        >
                          <span>{settings.accountNumber}</span>
                          {copiedKey === 'acct' ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#B8AA99]">Exact Amount</span>
                        <button
                          type="button"
                          onClick={() => copyText(String(summary.totalNaira), 'amt')}
                          className="tabular-nums inline-flex items-center gap-1.5 font-bold text-[#F3ECE1]"
                        >
                          <span>{formatNaira(summary.totalNaira)}</span>
                          {copiedKey === 'amt' ? (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDemoNotice(
                          `Transfer reference ${state.transferReference} marked pending verification (Demo Preview). Tap "Confirm Order on WhatsApp" below to send your receipt directly to dispatch.`,
                        )
                      }
                      className="mt-3 min-h-[40px] w-full rounded-full bg-[#F3ECE1] px-4 py-2 text-[12.5px] font-semibold text-[#100E0C] hover:bg-[#E6BE7A]"
                    >
                      I Have Sent the Transfer (Demo)
                    </button>
                  </div>
                )}

                {state.paymentMethod === 'bnpl' && (
                  <div className="rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4 text-[12.5px]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#F3ECE1]">Installment Estimator</span>
                      <span className="rounded-full bg-[#1D1713] px-2 py-0.5 text-[10.5px] font-semibold text-[#B8AA99]">
                        Subject to BVN Check
                      </span>
                    </div>
                    <div className="mt-2.5 flex gap-2">
                      {(['credpal', 'carbon_zero'] as BnplProvider[]).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => dispatch({ type: 'SET_BNPL_PROVIDER', provider: p })}
                          className={`min-h-[34px] flex-1 rounded-xl border px-3 py-1.5 text-[12px] font-semibold ${
                            state.bnplProvider === p
                              ? 'border-[#E6BE7A] bg-[#E6BE7A] text-[#100E0C]'
                              : 'border-[#F3ECE1]/15 bg-[#171310] text-[#F3ECE1]'
                          }`}
                        >
                          {p === 'credpal' ? 'CredPal' : 'Carbon Zero'}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2.5 flex gap-2">
                      {([3, 6, 12] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => dispatch({ type: 'SET_BNPL_TENOR', months: m })}
                          className={`min-h-[32px] flex-1 rounded-xl border px-2 py-1 text-[11.5px] font-semibold ${
                            state.bnplTenorMonths === m
                              ? 'border-[#C87941] bg-[#C87941] text-[#0F0D0B]'
                              : 'border-[#F3ECE1]/15 bg-[#171310] text-[#F3ECE1]'
                          }`}
                        >
                          {m} Months
                        </button>
                      ))}
                    </div>
                    <div className="tabular-nums mt-3 flex justify-between rounded-xl border border-[#F3ECE1]/10 bg-[#171310] p-3">
                      <span>
                        20% Deposit:{' '}
                        <strong className="text-[#F3ECE1]">
                          {formatNaira(bnplPlan.depositNaira)}
                        </strong>
                      </span>
                      <span>
                        Monthly:{' '}
                        <strong className="text-[#E6BE7A]">
                          {formatNaira(bnplPlan.monthlyNaira)}/mo
                        </strong>
                      </span>
                    </div>
                  </div>
                )}

                {demoNotice && (
                  <p
                    role="status"
                    className="rounded-xl border border-[#63B995]/30 bg-[#13241D] px-3.5 py-2.5 text-[12px] font-medium text-[#63B995]"
                  >
                    {demoNotice}
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer Totals */}
        {state.items.length > 0 && (
          <div className="sticky bottom-0 border-t border-[#F3ECE1]/10 bg-[#171310]/95 px-5 py-4 backdrop-blur-md sm:px-6">
            <div className="space-y-1 text-[13px]">
              <div className="flex justify-between text-[#B8AA99]">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium text-[#F3ECE1]">
                  {formatNaira(summary.subtotalNaira)}
                </span>
              </div>
              <div className="flex justify-between text-[#B8AA99]">
                <span>Delivery ({zone.state})</span>
                <span className="tabular-nums font-medium text-[#F3ECE1]">
                  {summary.deliveryFeeNaira === 0 ? 'FREE' : formatNaira(summary.deliveryFeeNaira)}
                </span>
              </div>
              <div className="flex justify-between pt-1 text-[16px] font-extrabold text-[#F3ECE1]">
                <span>Total</span>
                <span className="tabular-nums text-[#E6BE7A]">
                  {formatNaira(summary.totalNaira)}
                </span>
              </div>
            </div>

            <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  placeOrder({
                    customerName: state.customerName.trim() || 'LUMA Buyer',
                    customerPhone: state.customerPhone.trim(),
                    deliveryAddress: state.deliveryAddress.trim() || state.selectedLga,
                    tierId: state.selectedTierId,
                    lga: state.selectedLga,
                    paymentMethod: state.paymentMethod,
                    subtotalNaira: summary.subtotalNaira,
                    deliveryFeeNaira: summary.deliveryFeeNaira,
                    totalNaira: summary.totalNaira,
                    recommendedInverterKva: summary.recommendedInverterKva,
                    items: state.items.map((item) => ({
                      productId: item.product.id,
                      sku: item.product.sku,
                      name: item.product.name,
                      quantity: item.quantity,
                      unitPriceNaira: item.product.priceNaira,
                      warrantyText: item.product.warrantyText,
                      serialNumber: `LUMA-${Math.floor(100000 + Math.random() * 900000)}`,
                    })),
                  });
                  dispatch({ type: 'CLEAR_CART' });
                  dialogRef.current?.close();
                  onOrderPlaced();
                }}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#E6BE7A] px-4 py-2.5 text-[13px] font-semibold text-[#100E0C] transition-colors hover:bg-[#F3ECE1]"
              >
                <span>Place Demo Order &amp; Track</span>
              </button>

              <a
                href={buildCartWhatsAppUrl(state, summary, zone)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#1F5E4B] px-4 py-2.5 text-[13px] font-semibold text-[#F3ECE1] ring-1 ring-[#63B995]/35 transition-colors hover:bg-[#27765E]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Order on WhatsApp</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
