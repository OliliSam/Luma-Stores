import { useEffect, useRef } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Plus,
  ShieldCheck,
  Truck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useCart } from '@/state/CartContext';
import type { Product } from '@/types/store';
import { calculateBnplPlan, formatNaira } from '@/utils/currency';
import { buildProductWhatsAppUrl } from '@/utils/whatsapp';

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onAddAndOpenBag: (product: Product) => void;
}

export function ProductModal({ product, onClose, onAddAndOpenBag }: ProductModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const { state, zone } = useCart();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (product && !dialog.open) {
      dialog.showModal();
      closeBtnRef.current?.focus();
    } else if (!product && dialog.open) {
      dialog.close();
    }
  }, [product]);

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

  const bnpl6 = product ? calculateBnplPlan(product.priceNaira, 6) : null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="product-modal-title"
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="luma-liquid-glass m-auto w-[min(94vw,860px)] max-h-[90svh] overflow-y-auto rounded-3xl p-0 text-[#F3ECE1]"
    >
      {product && (
        <div className="relative z-10 grid md:grid-cols-12">
          <div className="relative border-b border-[#F3ECE1]/10 bg-[#0F0C0A]/55 p-6 md:col-span-5 md:flex md:flex-col md:justify-between md:border-r md:border-b-0">
            <div className="overflow-hidden rounded-2xl bg-[#251E18]/80 p-2 ring-1 ring-[#F3ECE1]/10">
              <img
                src={product.imageUrl}
                alt={product.imageAlt}
                width={600}
                height={600}
                className="aspect-square w-full rounded-xl object-cover"
              />
            </div>
            <div className="mt-4 rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D]/75 p-3.5 text-[12px]">
              <p className="font-semibold text-[#E6BE7A]">SKU: {product.sku}</p>
              <p className="mt-0.5 text-[#B8AA99]">{product.serviceNote}</p>
            </div>
          </div>

          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-[11.5px] font-semibold tracking-wider text-[#D4A373] uppercase">
                    {product.brand} • {product.category}
                  </span>
                  <h2
                    id="product-modal-title"
                    className="mt-1 text-[22px] leading-snug font-bold tracking-[-0.02em] text-[#F3ECE1]"
                  >
                    {product.name}
                  </h2>
                </div>

                <button
                  ref={closeBtnRef}
                  type="button"
                  autoFocus
                  onClick={() => dialogRef.current?.close()}
                  aria-label="Close product specification dialog"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#F3ECE1]/15 bg-[#1D1713] text-[#F3ECE1] transition-colors hover:border-[#D4A373]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-baseline gap-3">
                <span className="tabular-nums text-[28px] font-extrabold tracking-tight text-[#F3ECE1]">
                  {formatNaira(product.priceNaira)}
                </span>
                {product.compareAtNaira && (
                  <span className="tabular-nums text-[15px] text-[#9E8C78] line-through">
                    {formatNaira(product.compareAtNaira)}
                  </span>
                )}
              </div>
              {bnpl6 && (
                <p className="tabular-nums mt-1 text-[12.5px] text-[#B8AA99]">
                  Installment preview:{' '}
                  <strong className="text-[#F3ECE1]">{formatNaira(bnpl6.depositNaira)}</strong>{' '}
                  deposit +{' '}
                  <strong className="text-[#E6BE7A]">{formatNaira(bnpl6.monthlyNaira)}/mo</strong> × 6
                  mos (CredPal / Carbon Zero)
                </p>
              )}

              <div className="mt-5 rounded-2xl border border-[#63B995]/25 bg-[#13241D]/70 p-4">
                <div className="flex items-center gap-2 text-[12.5px] font-bold text-[#63B995]">
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>Power &amp; Inverter Compatibility</span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-[12.5px] sm:grid-cols-4">
                  <div>
                    <dt className="text-[#B8AA99]">Running</dt>
                    <dd className="tabular-nums font-bold text-[#F3ECE1]">{product.runningWatts}W</dd>
                  </div>
                  <div>
                    <dt className="text-[#B8AA99]">Startup Surge</dt>
                    <dd className="tabular-nums font-bold text-[#F3ECE1]">{product.surgeWatts}W</dd>
                  </div>
                  <div>
                    <dt className="text-[#B8AA99]">Min Inverter</dt>
                    <dd className="tabular-nums font-bold text-[#63B995]">
                      ≥ {product.minInverterKva}kVA
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#B8AA99]">AC Input</dt>
                    <dd className="tabular-nums font-bold text-[#E6BE7A]">{product.voltageRange}</dd>
                  </div>
                </dl>
              </div>

              <ul className="mt-5 space-y-2 text-[13px] text-[#C9B9A6]">
                {product.highlights.map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#63B995]" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 space-y-2 rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4 text-[12.5px]">
                <div className="flex items-center gap-2 text-[#F3ECE1]">
                  <Truck className="h-4 w-4 shrink-0 text-[#E6BE7A]" aria-hidden="true" />
                  <span>
                    <strong>{zone.label}:</strong> {product.cityEtas[zone.id]} ({zone.dispatchNote})
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#F3ECE1]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#63B995]" aria-hidden="true" />
                  <span>
                    <strong>Warranty:</strong> {product.warrantyText}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#F3ECE1]">
                  <Wrench className="h-4 w-4 shrink-0 text-[#D4A373]" aria-hidden="true" />
                  <span>
                    <strong>Setup:</strong> {product.installationOption}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#F3ECE1]/10 pt-5">
              <button
                type="button"
                onClick={() => onAddAndOpenBag(product)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#F3ECE1] px-5 py-2.5 text-[13.5px] font-semibold text-[#100E0C] transition-colors hover:bg-[#E6BE7A]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add to Bag &amp; Checkout</span>
              </button>

              <a
                href={buildProductWhatsAppUrl(product, zone, state.selectedLga)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#63B995]/40 bg-[#13241D] px-5 py-2.5 text-[13.5px] font-semibold text-[#63B995] transition-colors hover:bg-[#63B995] hover:text-[#0B1713]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Ask on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
