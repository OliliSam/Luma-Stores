import { useState } from 'react';
import {
  Compass,
  Fingerprint,
  LogOut,
  Menu,
  PackageCheck,
  UserRound,
  Warehouse,
  X,
} from 'lucide-react';
import type { ActiveView } from '../types/store';
import { hasPermission, ROLE_LABELS, type AuthSession } from '../utils/rbac';
import { LumaLogo } from './LumaLogo';

interface SiteHeaderProps {
  activeView: ActiveView;
  activeSection?: string;
  session: AuthSession;
  authLoading: boolean;
  cartCount: number;
  onNavigate: (view: ActiveView, scrollTo?: string) => void;
  onOpenAuth: (portal?: 'buyer' | 'seller' | 'admin') => void;
  onOpenCart: () => void;
  onLogout: () => void;
}

export function SiteHeader({
  activeView,
  activeSection,
  session,
  authLoading,
  cartCount,
  onNavigate,
  onOpenAuth,
  onOpenCart,
  onLogout,
}: SiteHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isGuest = session.role === 'guest';
  const canViewAdmin = hasPermission(session, 'view:admin_portal');

  const handleNavClick = (view: ActiveView, scrollTo?: string) => {
    setMobileOpen(false);
    onNavigate(view, scrollTo);
  };

  const navItems: Array<{
    id: string;
    label: string;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'showroom',
      label: 'Merchant Showroom',
      active: activeView === 'store' && activeSection === 'catalog',
      onClick: () => handleNavClick('store', 'catalog'),
    },
    {
      id: 'hubs',
      label: 'Experience Hubs',
      active: activeView === 'store' && activeSection === 'hubs',
      onClick: () => handleNavClick('store', 'hubs'),
    },
    {
      id: 'buyer',
      label: 'Buyer Portal',
      active: activeView === 'buyer',
      onClick: () => handleNavClick('buyer'),
    },
    {
      id: 'seller',
      label: 'Merchant Portal',
      active: activeView === 'seller',
      onClick: () => handleNavClick('seller'),
    },
  ];

  if (canViewAdmin) {
    navItems.push({
      id: 'admin',
      label: 'Operations Admin',
      active: activeView === 'admin',
      onClick: () => handleNavClick('admin'),
    });
  }

  return (
    <header className="luma-header-glass sticky top-0 z-40 w-full">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-8 lg:px-12">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('store');
          }}
          aria-label="Luma Stores Home"
          className="inline-flex min-h-[44px] items-center rounded-xl py-0.5 transition-opacity hover:opacity-95"
        >
          <LumaLogo size="md" showDescriptor />
        </a>

        <nav className="hidden items-center gap-1.5 lg:flex" aria-label="Primary">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold tracking-[0.01em] transition-colors ${
                item.active
                  ? 'border border-[#D4A373]/40 bg-[#251E18]/90 text-[#E6BE7A]'
                  : 'border border-transparent text-[#D6C8B8] hover:border-[#D4A373]/25 hover:bg-[#1D1713]/75 hover:text-[#F3ECE1]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenCart();
            }}
            aria-label={`Open shopping bag (${cartCount} items)`}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#D4A373]/30 bg-[#1D1713]/85 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#F3ECE1] transition-colors hover:border-[#E6BE7A]/60 hover:bg-[#251E18]"
          >
            <PackageCheck className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
            <span className="hidden sm:inline">Bag</span>
            <span className="tabular-nums rounded-full bg-[#E6BE7A] px-1.5 py-0.5 text-[10.5px] leading-none font-bold text-[#100E0C]">
              {cartCount}
            </span>
          </button>

          {authLoading ? (
            <div
              aria-hidden="true"
              className="hidden h-[42px] w-28 animate-pulse rounded-full bg-[#251E18]/80 sm:block"
            />
          ) : isGuest ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuth('buyer');
              }}
              className="hidden min-h-[42px] items-center gap-2 rounded-full border border-[#D4A373]/40 bg-[#E6BE7A] px-4 py-1.5 text-[12.5px] font-semibold text-[#100E0C] transition-colors hover:bg-[#F3ECE1] sm:inline-flex"
            >
              <Fingerprint className="h-4 w-4" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={() => handleNavClick('me')}
                aria-current={activeView === 'me' ? 'page' : undefined}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#F3ECE1]/15 bg-[#1D1713]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#EFE6D8] transition-colors hover:border-[#E6BE7A]/50"
                title={`Signed in as ${session.name} (${ROLE_LABELS[session.role]})`}
              >
                <UserRound className="h-3.5 w-3.5 text-[#E6BE7A]" aria-hidden="true" />
                <span className="max-w-[110px] truncate">{session.name}</span>
                <span className="rounded-full bg-[#251E18] px-2 py-0.5 text-[10px] uppercase tracking-[0.06em] text-[#D4A373]">
                  {session.role}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-full border border-[#F3ECE1]/15 bg-[#1D1713]/85 text-[#D6C8B8] transition-colors hover:border-rose-400/40 hover:text-rose-200"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="luma-mobile-nav"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#D4A373]/30 bg-[#1D1713]/85 text-[#F3ECE1] transition-colors hover:border-[#E6BE7A]/60 lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="luma-mobile-nav"
          className="luma-liquid-glass mx-4 mb-4 rounded-2xl p-4 lg:hidden"
        >
          <div className="mb-3 flex items-center justify-between border-b border-[#F3ECE1]/10 pb-3 text-[11px] uppercase tracking-[0.14em] text-[#D4A373]">
            <span className="inline-flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              Lagos Same-Day • Abuja 24h
            </span>
            <span>{isGuest ? 'Guest' : ROLE_LABELS[session.role]}</span>
          </div>

          <div className="grid gap-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-current={item.active ? 'page' : undefined}
                className={`flex min-h-[46px] w-full items-center justify-between rounded-xl px-3.5 text-left text-[13.5px] font-semibold transition-colors ${
                  item.active
                    ? 'border border-[#D4A373]/40 bg-[#251E18] text-[#E6BE7A]'
                    : 'text-[#EFE6D8] hover:bg-[#1D1713]/80'
                }`}
              >
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F3ECE1]/10 pt-3">
            {isGuest ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth('buyer');
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#E6BE7A] px-4 text-[13px] font-semibold text-[#100E0C]"
                >
                  <Fingerprint className="h-4 w-4" aria-hidden="true" />
                  Buyer Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth('seller');
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[#D4A373]/40 bg-[#1D1713] px-4 text-[13px] font-semibold text-[#F3ECE1]"
                >
                  <Warehouse className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
                  Merchant
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNavClick('me')}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[#F3ECE1]/15 bg-[#1D1713] px-4 text-[13px] font-semibold text-[#F3ECE1]"
                >
                  <UserRound className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
                  Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onLogout();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-rose-400/30 bg-rose-950/35 px-4 text-[13px] font-semibold text-rose-200"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
