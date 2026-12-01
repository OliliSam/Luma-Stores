import { useCallback, useEffect, useState } from 'react';
import { domAnimation, LazyMotion } from 'motion/react';
import { MessageCircle, ShoppingBag } from 'lucide-react';
import { AccessDeniedPanel } from './components/AccessDeniedPanel';
import { AdminPortal } from './components/AdminPortal';
import { BuyerPortal } from './components/BuyerPortal';
import { CartDrawer } from './components/CartDrawer';
import { HeroPortal } from './components/HeroPortal';
import { MePage } from './components/MePage';
import { PortalAuthModal } from './components/PortalAuthModal';
import { ProductModal } from './components/ProductModal';
import { SellerPortal } from './components/SellerPortal';
import { Vintage3DBackdrop } from './components/Vintage3DBackdrop';
import { useCart } from './state/CartContext';
import type { ActiveView, Product } from './types/store';
import { fetchSession, logoutSession } from './services/authApi';
import { formatNaira } from './utils/currency';
import { loadUserProfile, saveUserProfile, type UserProfile } from './utils/profile';
import {
  canAccessView,
  GUEST_SESSION,
  type AuthSession,
} from './utils/rbac';
import { buildGeneralConciergeUrl, LUMA_WHATSAPP_DISPLAY } from './utils/whatsapp';

function parseViewFromHash(): ActiveView {
  if (typeof window === 'undefined') return 'store';
  const h = window.location.hash;
  if (h === '#buyer') return 'buyer';
  if (h === '#seller') return 'seller';
  if (h === '#admin') return 'admin';
  if (h === '#me') return 'me';
  return 'store';
}

const VIEW_LABELS: Record<ActiveView, string> = {
  store: 'Luma Stores Home',
  buyer: 'Buyer Portal',
  seller: 'Seller Portal',
  admin: 'Admin Portal',
  me: 'Me Profile',
};

export function App() {
  const { summary, dispatch } = useCart();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMotionPaused, setIsMotionPaused] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(loadUserProfile);
  const [session, setSession] = useState<AuthSession>(GUEST_SESSION);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ActiveView>(parseViewFromHash);
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    pendingView?: 'buyer' | 'seller' | 'admin' | 'me';
  }>({ open: false });

  useEffect(() => {
    let cancelled = false;
    const syncSession = async () => {
      const next = await fetchSession();
      if (!cancelled) {
        setSession(next);
        setAuthLoading(false);
      }
    };

    void syncSession();

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncSession();
      }
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, []);

  useEffect(() => {
    dispatch({
      type: 'APPLY_PROFILE',
      profile: {
        customerName: profile.fullName,
        customerPhone: profile.phone,
        deliveryAddress: profile.streetAddress,
        tierId: profile.preferredTierId,
        lga: profile.preferredLga,
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onHashChange = () => setActiveView(parseViewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const commitNavigation = useCallback((view: ActiveView) => {
    setActiveView(view);
    if (typeof window !== 'undefined') {
      const targetHash = view === 'store' ? '#hero' : `#${view}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const navigateTo = useCallback(
    (view: ActiveView) => {
      if (view === 'store') {
        commitNavigation('store');
        return;
      }

      const access = canAccessView(session, view);
      if (access.allowed) {
        commitNavigation(view);
        return;
      }

      if (session.role === 'guest') {
        setAuthModal({ open: true, pendingView: view });
      } else {
        setActiveView(view);
      }
    },
    [session, commitNavigation],
  );

  // Called from Homepage "I am a Buyer" / "I am a Seller" / "Admin Portal" entry -> opens auth modal if not yet authorized
  const handleChoosePortalFromHome = useCallback(
    (portal: 'buyer' | 'seller' | 'admin') => {
      if (authLoading) return;
      const access = canAccessView(session, portal);
      if (access.allowed) {
        commitNavigation(portal);
        return;
      }
      setAuthModal({ open: true, pendingView: portal });
    },
    [authLoading, session, commitNavigation],
  );

  const handleLogout = useCallback(async () => {
    const guest = await logoutSession();
    setSession(guest);
    setIsCartOpen(false);
    setAuthModal({ open: false });
    commitNavigation('store');
  }, [commitNavigation]);

  const handleAuthenticated = useCallback(
    (nextSession: AuthSession) => {
      setSession(nextSession);

      if (nextSession.role === 'guest') {
        setAuthModal({ open: false });
        if (activeView !== 'store') {
          commitNavigation('store');
        }
        return;
      }

      if (authModal.pendingView) {
        const pending = authModal.pendingView;
        setAuthModal({ open: false });
        if (canAccessView(nextSession, pending).allowed) {
          commitNavigation(pending);
        }
      } else {
        setAuthModal({ open: false });
      }
    },
    [activeView, authModal.pendingView, commitNavigation],
  );

  const handleSaveProfile = useCallback(
    (updated: UserProfile) => {
      const saved = saveUserProfile(updated);
      setProfile(saved);
      dispatch({
        type: 'APPLY_PROFILE',
        profile: {
          customerName: saved.fullName,
          customerPhone: saved.phone,
          deliveryAddress: saved.streetAddress,
          tierId: saved.preferredTierId,
          lga: saved.preferredLga,
        },
      });
    },
    [dispatch],
  );

  const handleAddAndOpenBag = (product: Product) => {
    dispatch({ type: 'ADD_ITEM', product });
    setSelectedProduct(null);
    setIsCartOpen(true);
  };

  const viewAccess = canAccessView(session, activeView);

  return (
    <LazyMotion features={domAnimation} strict>
      <div className="relative min-h-screen bg-[#0F0D0B] text-[#F3ECE1]">
        {/* Persistent 3D looping architectural backdrop */}
        <Vintage3DBackdrop isPaused={isMotionPaused} />

        {authLoading && activeView !== 'store' ? (
          <div className="relative z-10 flex min-h-[100svh] items-center justify-center px-6">
            <div className="rounded-2xl border border-[#D4A373]/25 bg-[#171310]/90 px-6 py-4 text-sm text-[#EFE6D8] shadow-2xl">
              Verifying authorization session...
            </div>
          </div>
        ) : activeView !== 'store' && !viewAccess.allowed ? (
          <AccessDeniedPanel
            session={session}
            attemptedPortal={VIEW_LABELS[activeView]}
            requiredPermission={viewAccess.requiredPermission}
            onBackToStore={() => commitNavigation('store')}
            onSignOutAndSwitch={() => {
              const target =
                activeView === 'buyer' || activeView === 'seller' || activeView === 'admin'
                  ? activeView
                  : 'me';
              if (session.role !== 'guest') {
                void handleLogout().then(() =>
                  setAuthModal({ open: true, pendingView: target }),
                );
              } else {
                setAuthModal({ open: true, pendingView: target });
              }
            }}
          />
        ) : (
          <>
            {activeView === 'me' && (
              <MePage
                profile={profile}
                session={session}
                cartCount={summary.itemCount}
                onSaveProfile={handleSaveProfile}
                onBackToStore={() => commitNavigation('store')}
                onOpenCart={() => setIsCartOpen(true)}
                onLogout={() => void handleLogout()}
              />
            )}

            {activeView === 'buyer' && (
              <>
                <BuyerPortal
                  profile={profile}
                  session={session}
                  cartCount={summary.itemCount}
                  isMotionPaused={isMotionPaused}
                  onNavigate={navigateTo}
                  onInspectProduct={(p) => setSelectedProduct(p)}
                  onOpenCart={() => setIsCartOpen(true)}
                  onLogout={() => void handleLogout()}
                />

                {/* Sticky Bag & WhatsApp Bar inside Buyer Portal */}
                <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-30 flex items-center justify-end gap-2.5 sm:right-6 sm:bottom-6 sm:left-auto">
                  {summary.itemCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsCartOpen(true)}
                      className="pointer-events-auto inline-flex min-h-[48px] items-center gap-2.5 rounded-full border border-[#D4A373]/40 bg-[#1D1713]/95 px-5 py-2.5 text-[13px] font-semibold text-[#F3ECE1] shadow-2xl backdrop-blur-md transition-transform hover:scale-[1.02]"
                    >
                      <ShoppingBag className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
                      <span className="tabular-nums">
                        Bag ({summary.itemCount}) • {formatNaira(summary.totalNaira)}
                      </span>
                    </button>
                  )}

                  <a
                    href={buildGeneralConciergeUrl('Quick Appliance Question')}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Chat with Luma Stores on WhatsApp (${LUMA_WHATSAPP_DISPLAY})`}
                    className="pointer-events-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#1F5E4B] text-[#F3ECE1] ring-1 ring-[#63B995]/40 shadow-2xl transition-transform hover:scale-105 hover:bg-[#27765E]"
                  >
                    <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  </a>
                </div>
              </>
            )}

            {activeView === 'seller' && (
              <SellerPortal
                profile={profile}
                session={session}
                cartCount={summary.itemCount}
                onNavigate={navigateTo}
                onOpenCart={() => setIsCartOpen(true)}
                onLogout={() => void handleLogout()}
              />
            )}

            {activeView === 'admin' && (
              <AdminPortal
                profile={profile}
                session={session}
                onNavigate={navigateTo}
                onLogout={() => void handleLogout()}
              />
            )}

            {activeView === 'store' && (
              <HeroPortal
                session={session}
                isPaused={isMotionPaused}
                onTogglePause={() => setIsMotionPaused((p) => !p)}
                onChoosePortal={handleChoosePortalFromHome}
                onLogout={() => void handleLogout()}
              />
            )}
          </>
        )}

        <ProductModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddAndOpenBag={handleAddAndOpenBag}
        />

        <CartDrawer
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          onOrderPlaced={() => navigateTo('buyer')}
        />

        <PortalAuthModal
          isOpen={authModal.open}
          session={session}
          intendedPortal={authModal.pendingView}
          onClose={() => setAuthModal({ open: false })}
          onAuthenticated={handleAuthenticated}
          onLogout={handleLogout}
        />
      </div>
    </LazyMotion>
  );
}

export default App;
