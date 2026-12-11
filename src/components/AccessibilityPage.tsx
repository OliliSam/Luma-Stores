import { ArrowLeft, BadgeCheck } from 'lucide-react';
import type { ActiveView } from '../types/store';

interface LegalPageProps {
  onNavigate: (view: ActiveView, scrollTo?: string) => void;
}

export function AccessibilityPage({ onNavigate }: LegalPageProps) {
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
            WCAG 2.1 Level AA Commitment • Updated December 2026
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#F3ECE1] sm:text-4xl">
            Accessibility Statement
          </h1>
          <p className="mt-2 text-sm text-[#B8AA99]">
            Luma Stores is committed to ensuring our digital showroom, inverter calculators, and
            checkout portals are accessible to everyone, including people using assistive
            technologies.
          </p>
        </div>

        <div className="space-y-6 text-[14.5px] leading-relaxed text-[#EFE6D8]">
          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">1. Conformance Measures</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[#C9B9A6]">
              <li>Semantic HTML5 landmarks (`header`, `nav`, `main`, `footer`) and single-H1 hierarchy.</li>
              <li>Full keyboard navigation (`Tab`, `Shift+Tab`, `Enter`, `Space`, and `Escape` modal dismissal) with high-visibility `#E6BE7A` focus outlines.</li>
              <li>Native `&lt;dialog&gt;` top-layer focus management and accessible labels on all icon-only controls.</li>
              <li>Support for `prefers-reduced-motion`—all 3D orbits, tilt cards, and hero motion pause automatically or via the Hero motion toggle.</li>
              <li>High-contrast warm ink (`#F3ECE1`) against deep obsidian surfaces (`#0F0D0B`) exceeding 4.5:1 contrast ratios.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[#E6BE7A]">2. Feedback &amp; Assistance</h2>
            <p className="mt-2 text-[#C9B9A6]">
              If you encounter an accessibility barrier or need assistance placing an order, please
              email <span className="font-semibold text-[#F3ECE1]">accessibility@lumastores.ng</span>{' '}
              or message our WhatsApp Desk for dedicated human support.
            </p>
          </section>
        </div>
      </article>
    </main>
  );
}
