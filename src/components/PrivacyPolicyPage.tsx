import { ArrowLeft, BadgeCheck } from 'lucide-react';
import type { ActiveView } from '../types/store';

interface LegalPageProps {
  onNavigate: (view: ActiveView, scrollTo?: string) => void;
}

export function PrivacyPolicyPage({ onNavigate }: LegalPageProps) {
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
            NDPA 2023 Aligned • Effective December 2026
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#F3ECE1] sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-[#B8AA99]">
            Luma Stores Nigeria Ltd. (&ldquo;Luma Stores&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;)
            protects your personal data in accordance with the Nigeria Data Protection Act (NDPA)
            2023 and applicable privacy standards.
          </p>
        </div>

        <div className="space-y-6 text-[14.5px] leading-relaxed text-[#EFE6D8]">
          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">1. Information We Collect</h2>
            <p className="mt-2 text-[#C9B9A6]">
              When you browse the public Merchant Showroom, no personal account data is required.
              When you register as a Buyer, apply as a Merchant, or place an order, we collect:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[#C9B9A6]">
              <li>Identity &amp; contact details: full name, email address, and WhatsApp/phone number.</li>
              <li>Fulfillment details: Lagos, Abuja, or interstate delivery address and LGA/zone selection.</li>
              <li>Merchant verification data: business name, dispatch city, and optional CAC RC/BN registration number.</li>
              <li>Session security data: HTTP-only session tokens and hashed authentication credentials.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">2. How We Use Your Data</h2>
            <p className="mt-2 text-[#C9B9A6]">
              We process personal information solely to verify Buyer/Merchant/Admin portal access,
              schedule appliance delivery and unboxing inspections, issue official OEM warranty
              serial records, prevent fraud or abuse, and coordinate WhatsApp concierge support.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">3. Cookies &amp; Local Storage</h2>
            <p className="mt-2 text-[#C9B9A6]">
              Luma Stores uses a strictly necessary HTTP-only session cookie (`luma_sid`) for
              authenticated portal sessions. Shopping bag items and delivery preferences are stored
              locally in your browser and cleared upon sign-out. We do not sell personal data or
              run third-party advertising trackers.
            </p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">4. Your Rights &amp; Contact</h2>
            <p className="mt-2 text-[#C9B9A6]">
              Under the NDPA, you may request access, correction, portability, or deletion of your
              account data at any time by contacting our Data Protection Desk at{' '}
              <span className="font-semibold text-[#F3ECE1]">legal@lumastores.ng</span> or via our
              official WhatsApp Desk.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
