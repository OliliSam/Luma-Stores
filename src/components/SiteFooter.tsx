import { BadgeCheck, MapPin, MessageCircle } from 'lucide-react';
import { useStore } from '../state/StoreContext';
import type { ActiveView } from '../types/store';
import { buildGeneralConciergeUrl, LUMA_WHATSAPP_DISPLAY } from '../utils/whatsapp';
import { LumaLogo } from './LumaLogo';

interface SiteFooterProps {
  onNavigate: (view: ActiveView, scrollTo?: string) => void;
  onOpenAuth: (portal?: 'buyer' | 'seller' | 'admin') => void;
}

export function SiteFooter({ onNavigate, onOpenAuth }: SiteFooterProps) {
  const { settings } = useStore();

  return (
    <footer className="relative z-10 border-t border-[#D4A373]/20 bg-[#0C0A08]/95 backdrop-blur-lg">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-12">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('store');
              }}
              aria-label="Luma Stores Home"
              className="inline-flex items-center"
            >
              <LumaLogo size="lg" showDescriptor />
            </a>
            <p className="max-w-sm text-[13.5px] leading-relaxed text-[#B8AA99]">
              Factory-sealed inverter ACs, refrigerators, washers, and hybrid solar systems stocked
              locally in Lagos and Abuja—unboxed and power-tested at your doorstep before balance
              confirmation.
            </p>
            <a
              href={buildGeneralConciergeUrl('Showroom & Dispatch Inquiry')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#63B995]/40 bg-[#1F5E4B]/80 px-4 py-2 text-[12.5px] font-semibold text-[#F3ECE1] transition-colors hover:bg-[#27765E]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>WhatsApp Desk ({LUMA_WHATSAPP_DISPLAY})</span>
            </a>
          </div>

          <div className="space-y-3 md:col-span-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4A373]">
              Showroom &amp; Portals
            </h2>
            <ul className="space-y-2 text-[13.5px] text-[#EFE6D8]">
              <li>
                <a
                  href="/showroom"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('store', 'catalog');
                  }}
                  className="inline-flex min-h-[36px] items-center hover:text-[#E6BE7A]"
                >
                  Public Merchant Showroom
                </a>
              </li>
              <li>
                <a
                  href="/#hubs"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('store', 'hubs');
                  }}
                  className="inline-flex min-h-[36px] items-center hover:text-[#E6BE7A]"
                >
                  Lagos &amp; Abuja Experience Hubs
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('buyer')}
                  className="inline-flex min-h-[36px] items-center hover:text-[#E6BE7A]"
                >
                  Buyer Portal &amp; Order Tracking
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('seller')}
                  className="inline-flex min-h-[36px] items-center hover:text-[#E6BE7A]"
                >
                  Apply as Verified Merchant
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenAuth('admin')}
                  className="inline-flex min-h-[36px] items-center text-[#B8AA99] hover:text-[#E6BE7A]"
                >
                  Store Operations Admin
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4A373]">
              Dispatch Hubs
            </h2>
            <div className="space-y-3 text-[13px] leading-relaxed text-[#C9B9A6]">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E6BE7A]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#F3ECE1]">Lagos Hub</p>
                  <p>Lekki Phase 1 &amp; Ikeja • Same-day dispatch before 2:00 PM WAT</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#E6BE7A]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#F3ECE1]">Abuja FCT Hub</p>
                  <p>Wuse II &amp; Maitama • Insured 24-hour doorstep delivery</p>
                </div>
              </div>
              <p className="text-[11.5px] text-[#B8AA99]">{settings.operatingHours}</p>
            </div>
          </div>

          <div className="space-y-3 md:col-span-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4A373]">
              Assurance
            </h2>
            <ul className="space-y-2.5 text-[12.5px] text-[#C9B9A6]">
              <li className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#63B995]" aria-hidden="true" />
                <span>135V–290V Nigerian Grid &amp; Inverter Verified</span>
              </li>
              <li className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#63B995]" aria-hidden="true" />
                <span>Paystack, NUBAN, CredPal &amp; Carbon Zero</span>
              </li>
              <li className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#63B995]" aria-hidden="true" />
                <span>Official Manufacturer Warranty Cards</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#F3ECE1]/10 pt-6 text-[12px] text-[#B8AA99] sm:flex-row sm:items-center">
          <p>&copy; 2026 Luma Stores Nigeria Ltd. All rights reserved.</p>
          <nav className="flex flex-wrap items-center gap-4 sm:gap-6" aria-label="Legal and Accessibility">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('privacy');
              }}
              className="inline-flex min-h-[40px] items-center hover:text-[#E6BE7A]"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('terms');
              }}
              className="inline-flex min-h-[40px] items-center hover:text-[#E6BE7A]"
            >
              Terms of Use
            </a>
            <a
              href="/accessibility"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('accessibility');
              }}
              className="inline-flex min-h-[40px] items-center hover:text-[#E6BE7A]"
            >
              Accessibility
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
