import { MapPin, ShieldCheck, Truck } from 'lucide-react';
import { DELIVERY_ZONES } from '@/data/products';
import { useCart } from '@/state/CartContext';
import type { DeliveryTierId } from '@/types/store';
import { formatNaira } from '@/utils/currency';

interface DeliveryEstimatorProps {
  compact?: boolean;
}

export function DeliveryEstimator({ compact = false }: DeliveryEstimatorProps) {
  const { state, zone, summary, dispatch } = useCart();

  return (
    <div className="rounded-2xl border border-[#D4A373]/20 bg-[#1D1713]/90 p-4 backdrop-blur-md sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
          <h3 className="text-[13.5px] font-semibold text-[#F3ECE1]">
            Delivery Zone &amp; Pay-on-Delivery Check
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#13241D] px-2.5 py-1 text-[11.5px] font-medium text-[#63B995] ring-1 ring-[#63B995]/25">
          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
          {zone.etaLabel}
        </span>
      </div>

      <div className={`mt-3 grid gap-3 ${compact ? 'grid-cols-1' : 'sm:grid-cols-2'}`}>
        <div>
          <label
            htmlFor={compact ? 'drawer-zone' : 'catalog-zone'}
            className="mb-1 block text-[11.5px] font-medium text-[#B8AA99]"
          >
            State / Delivery Tier
          </label>
          <select
            id={compact ? 'drawer-zone' : 'catalog-zone'}
            value={state.selectedTierId}
            onChange={(e) =>
              dispatch({ type: 'SET_ZONE', tierId: e.target.value as DeliveryTierId })
            }
            className="min-h-[40px] w-full rounded-xl border border-[#F3ECE1]/15 bg-[#120F0D] px-3 py-2 text-[13px] font-medium text-[#F3ECE1]"
          >
            {DELIVERY_ZONES.map((z) => (
              <option key={z.id} value={z.id} className="bg-[#171310] text-[#F3ECE1]">
                {z.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={compact ? 'drawer-lga' : 'catalog-lga'}
            className="mb-1 block text-[11.5px] font-medium text-[#B8AA99]"
          >
            City / LGA Hub
          </label>
          <select
            id={compact ? 'drawer-lga' : 'catalog-lga'}
            value={state.selectedLga}
            onChange={(e) => dispatch({ type: 'SET_LGA', lga: e.target.value })}
            className="min-h-[40px] w-full rounded-xl border border-[#F3ECE1]/15 bg-[#120F0D] px-3 py-2 text-[13px] font-medium text-[#F3ECE1]"
          >
            {zone.lgas.map((lga) => (
              <option key={lga} value={lga} className="bg-[#171310] text-[#F3ECE1]">
                {lga}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F3ECE1]/10 pt-3 text-[12px]">
        <div className="text-[#C9B9A6]">
          <span className="font-semibold text-[#F3ECE1] tabular-nums">
            {summary.itemCount > 0 && summary.deliveryFeeNaira === 0
              ? 'FREE Delivery'
              : `Est. Fee: ${formatNaira(zone.baseFeeNaira)}`}
          </span>
          {zone.freeShippingThresholdNaira && (
            <span className="ml-1.5 text-[#9E8C78]">
              (Free in Lagos from {formatNaira(zone.freeShippingThresholdNaira)})
            </span>
          )}
        </div>

        <div className="inline-flex items-center gap-1.5 font-medium">
          <ShieldCheck
            className={`h-3.5 w-3.5 ${zone.podAllowed ? 'text-[#63B995]' : 'text-[#9E8C78]'}`}
            aria-hidden="true"
          />
          <span className={zone.podAllowed ? 'text-[#63B995]' : 'text-[#B8AA99]'}>
            {zone.podAllowed
              ? `POD eligible up to ${formatNaira(zone.podMaxOrderNaira)}`
              : 'Prepaid / BNPL Only (Interstate)'}
          </span>
        </div>
      </div>
    </div>
  );
}
