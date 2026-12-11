import { ArrowLeft, Compass } from 'lucide-react';
import type { ActiveView } from '../types/store';

interface NotFoundPageProps {
  onNavigate: (view: ActiveView, scrollTo?: string) => void;
}

export function NotFoundPage({ onNavigate }: NotFoundPageProps) {
  return (
    <main id="main-content" className="relative z-10 flex min-h-[70svh] items-center justify-center px-5 py-16">
      <div className="luma-liquid-glass max-w-lg rounded-3xl p-8 text-center sm:p-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#D4A373]">
          404 • Route Not Found
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#F3ECE1]">
          This showroom aisle doesn&apos;t exist
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#C9B9A6]">
          The page you requested may have moved or is not available. Return to the Luma Stores
          homepage or browse the live Merchant Showroom.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('store', 'catalog')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E6BE7A] px-5 py-2 text-[13px] font-semibold text-[#100E0C] transition-colors hover:bg-[#F3ECE1]"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
            Browse Showroom
          </button>
          <button
            type="button"
            onClick={() => onNavigate('store')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#D4A373]/35 bg-[#1D1713] px-5 py-2 text-[13px] font-semibold text-[#F3ECE1] transition-colors hover:border-[#E6BE7A]"
          >
            <ArrowLeft className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
            Return Home
          </button>
        </div>
      </div>
    </main>
  );
}
