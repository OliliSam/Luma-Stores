import { ArrowLeft, BadgeCheck } from 'lucide-react';
import type { ActiveView } from '../types/store';

interface LegalPageProps {
  onNavigate: (view: ActiveView, scrollTo?: string) => void;
}

export function TermsOfUsePage({ onNavigate }: LegalPageProps) {
  return (
    <main id="main-content" className="relative z-10 mx-auto max-w-4xl px-5 py-12 sm:px-8 lg:py-16">
      <button
        type="button"
        onClick={() => onNavigate('store', 'catalog')}
        className="mb-8 inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#D4A373]/30 bg-[#1D1713]/85 px-4 py-1.5 text-[12.5px] font-semibold text-[#F3ECE1] transition-colors hover:border-[#E6BE7A]"
      >
        <ArrowLeft className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
        Back to Merchant Showroom
      </button>

      <article className="luma-liquid-glass rounded-3xl p-6 sm:p-10">
        <div className="mb-8 border-b border-[#F3ECE1]/10 pb-6">
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4A373]">
            <BadgeCheck className="h-4 w-4 text-[#63B995]" aria-hidden="true" />
            Commercial &amp; Showroom Terms • Effective December 2026
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#F3ECE1] sm:text-4xl">
            Terms of Use
          </h1>
          <p className="mt-2 text-sm text-[#B8AA99]">
            These Terms govern your access to the Luma Stores public Merchant Showroom, Buyer
            checkout, and Verified Merchant Portal.
          </p>
        </div>

        <div className="space-y-6 text-[14.5px] leading-relaxed text-[#EFE6D8]">
          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">1. Showroom Listings &amp; Pricing</h2>
            <p className="mt-2 text-[#C9B9A6]">
              All prices are listed in Nigerian Naira (NGN). Wattage, surge load, and minimum
              inverter kVA ratings are provided as engineering guidance; buyers remain responsible
              for verifying site wiring and breaker capacity before commissioning heavy-duty units.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">2. Delivery, Inspection &amp; POD</h2>
            <p className="mt-2 text-[#C9B9A6]">
              Pay-on-Delivery (POD) eligibility depends on delivery zone, item category, and order
              ceiling. On arrival, our dispatch team conducts a physical seal and power-on test
              prior to final settlement. Interstate waybill shipments require pre-dispatch
              verification.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">3. Merchant Portal &amp; Approvals</h2>
            <p className="mt-2 text-[#C9B9A6]">
              Seller accounts require administrative approval before listing inventory or managing
              dispatch. Merchants warrant that all listed units are factory-sealed, authentic, and
              covered by valid manufacturer warranties.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">4. Governing Law</h2>
            <p className="mt-2 text-[#C9B9A6]">
              These Terms are governed by the laws of the Federal Republic of Nigeria. For warranty
              or commercial disputes, contact{' '}
              <span className="font-semibold text-[#F3ECE1]">legal@lumastores.ng</span>.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
