import { useCallback, useEffect, useState } from 'react';
import { domAnimation, LazyMotion } from 'motion/react';
import { MessageCircle, PackageCheck } from 'lucide-react';
import { AccessDeniedPanel } from './components/AccessDeniedPanel';
import { AccessibilityPage } from './components/AccessibilityPage';
import { AdminPortal } from './components/AdminPortal';
import { BuyerPortal } from './components/BuyerPortal';
import { CartDrawer } from './components/CartDrawer';
import { CatalogSection } from './components/CatalogSection';
import { HeroPortal } from './components/HeroPortal';
import { MePage } from './components/MePage';
import { NotFoundPage } from './components/NotFoundPage';
import { PortalAuthModal } from './components/PortalAuthModal';
import { PrivacyPolicyPage } from './components/PrivacyPolicyPage';
import { ProductModal } from './components/ProductModal';
import { SellerPortal } from './components/SellerPortal';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';
import { TermsOfUsePage } from './components/TermsOfUsePage';
import { Vintage3DBackdrop } from './components/Vintage3DBackdrop';
import { useCart } from './state/CartContext';
import { useStore } from './state/StoreContext';
import type { ActiveView, Product } from './types/store';
import { fetchSession, logoutSession } from './services/authApi';
import { formatNaira } from './utils/currency';
import {
  createDefaultProfile,
  loadUserProfile,
  PROFILE_STORAGE_KEY,
  saveUserProfile,
  type UserProfile,
} from './utils/profile';
import {
  canAccessView,
  GUEST_SESSION,
  hasPermission,
  type AuthSession,
} from './utils/rbac';
import { getPathForView, parseRoute, VIEW_TITLES } from './utils/routing';
import { buildGeneralConciergeUrl, LUMA_WHATSAPP_DISPLAY } from './utils/whatsapp';

const VIEW_LABELS: Record<ActiveView, string> = {
  store: 'Luma Stores Home',
  buyer: 'Buyer Portal',
  seller: 'Seller Portal',
  admin: 'Admin Portal',
  me: 'Me Profile',
  privacy: 'Privacy Policy',
  terms: 'Terms of Use',
  accessibility: 'Accessibility Statement',
  not_found: 'Page Not Found',
};

function getInitialRoute() {
  if (typeof window === 'undefined') return { view: 'store' as ActiveView };
  return parseRoute(window.location.pathname, window.location.hash);
}

export function App() {
  const { summary, dispatch } = useCart();
  const { toggleSaved } = useStore();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMotionPaused, setIsMotionPaused] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(loadUserProfile);
  const [session, setSession] = useState<AuthSession>(GUEST_SESSION);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ActiveView>(() => getInitialRoute().view);
  const [activeSection, setActiveSection] = useState<string | undefined>(
    () => getInitialRoute().scrollTo,
  );
  const [pendingBuyerAction, setPendingBuyerAction] = useState<{
    type: 'add' | 'save' | 'open_cart';
    product?: Product;
  } | null>(null);
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    pendingView?: 'buyer' | 'seller' | 'admin' | 'me';
  }>({ open: false });

  useEffect(() => {
    document.title = VIEW_TITLES[activeView];
  }, [activeView]);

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
    const syncFromLocation = () => {
      const parsed = parseRoute(window.location.pathname, window.location.hash);
      setActiveView(parsed.view);
      setActiveSection(parsed.scrollTo);
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, []);

  useEffect(() => {
    if (activeView === 'store' && activeSection) {
      const targetId = activeSection;
      const timer = window.setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [activeView, activeSection]);

  const commitNavigation = useCallback((view: ActiveView, scrollTo?: string) => {
    setActiveView(view);
    setActiveSection(scrollTo);
    if (typeof window !== 'undefined') {
      const targetPath = getPathForView(view, scrollTo);
      if (window.location.pathname + window.location.hash !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
      if (scrollTo) {
        window.setTimeout(() => {
          document.getElementById(scrollTo)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, []);

  const navigateTo = useCallback(
    (view: ActiveView, scrollTo?: string) => {
      const access = canAccessView(session, view);
      if (access.allowed) {
        commitNavigation(view, scrollTo);
        return;
      }

      if (
        session.role === 'guest' &&
        (view === 'buyer' || view === 'seller' || view === 'admin' || view === 'me')
      ) {
        setAuthModal({ open: true, pendingView: view });
      } else {
        setActiveView(view);
        setActiveSection(undefined);
      }
    },
    [session, commitNavigation],
  );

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
    setPendingBuyerAction(null);
    setAuthModal({ open: false });
    dispatch({ type: 'CLEAR_CART' });
    try {
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
      window.localStorage.removeItem('luma_cart_v1');
    } catch {
      // Ignore storage removal errors
    }
    setProfile(createDefaultProfile());
    commitNavigation('store');
  }, [commitNavigation, dispatch]);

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

      if (pendingBuyerAction && hasPermission(nextSession, 'view:buyer_portal')) {
        const action = pendingBuyerAction;
        setPendingBuyerAction(null);
        setAuthModal({ open: false });
        if (action.type === 'add' && action.product) {
          dispatch({ type: 'ADD_ITEM', product: action.product });
          setSelectedProduct(null);
          setIsCartOpen(true);
        } else if (action.type === 'save' && action.product) {
          toggleSaved(action.product.id);
        } else if (action.type === 'open_cart') {
          setIsCartOpen(true);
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
    [activeView, authModal.pendingView, commitNavigation, dispatch, pendingBuyerAction, toggleSaved],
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

  const canMutateBuyerBag = hasPermission(session, 'view:buyer_portal');

  const handleOpenCart = useCallback(() => {
    if (!canMutateBuyerBag) {
      setPendingBuyerAction({ type: 'open_cart' });
      setAuthModal({ open: true, pendingView: 'buyer' });
      return;
    }
    setIsCartOpen(true);
  }, [canMutateBuyerBag]);

  const handleAddAndOpenBag = useCallback(
    (product: Product) => {
      if (!canMutateBuyerBag) {
        setSelectedProduct(null);
        setPendingBuyerAction({ type: 'add', product });
        setAuthModal({ open: true, pendingView: 'buyer' });
        return;
      }
      dispatch({ type: 'ADD_ITEM', product });
      setSelectedProduct(null);
      setIsCartOpen(true);
    },
    [canMutateBuyerBag, dispatch],
  );

  const handleRequireBuyerAuth = useCallback((product: Product, intent: 'add' | 'save') => {
    setPendingBuyerAction({ type: intent, product });
    setAuthModal({ open: true, pendingView: 'buyer' });
  }, []);

  const viewAccess = canAccessView(session, activeView);
  const isPublicRoute =
    activeView === 'store' ||
    activeView === 'privacy' ||
    activeView === 'terms' ||
    activeView === 'accessibility' ||
    activeView === 'not_found';

  return (
    <LazyMotion features={domAnimation} strict>
      <div className="relative flex min-h-screen flex-col bg-[#0F0D0B] text-[#F3ECE1]">
        {/* Persistent 3D looping architectural backdrop */}
        <Vintage3DBackdrop isPaused={isMotionPaused} />

        {/* Dedicated Sticky Header */}
        <SiteHeader
          activeView={activeView}
          activeSection={activeSection}
          session={session}
          authLoading={authLoading}
          cartCount={summary.itemCount}
          onNavigate={navigateTo}
          onOpenAuth={(portal) => setAuthModal({ open: true, pendingView: portal ?? 'buyer' })}
          onOpenCart={handleOpenCart}
          onLogout={() => void handleLogout()}
        />

        <div className="flex-1">
          {authLoading && !isPublicRoute ? (
            <div className="relative z-10 flex min-h-[70svh] items-center justify-center px-6">
              <div className="luma-liquid-glass rounded-2xl px-6 py-4 text-sm text-[#EFE6D8]">
                Verifying authorization session...
              </div>
            </div>
          ) : !isPublicRoute && !viewAccess.allowed ? (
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
                  onOpenCart={handleOpenCart}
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
                    onOpenCart={handleOpenCart}
                    onLogout={() => void handleLogout()}
                  />

                  {/* Sticky Bag & WhatsApp Bar inside Buyer Portal */}
                  <div className="pointer-events-none fixed right-4 bottom-4 left-4 z-30 flex items-center justify-end gap-2.5 sm:right-6 sm:bottom-6 sm:left-auto">
                    {summary.itemCount > 0 && (
                      <button
                        type="button"
                        onClick={handleOpenCart}
                        className="pointer-events-auto inline-flex min-h-[48px] items-center gap-2.5 rounded-full border border-[#D4A373]/40 bg-[#1D1713]/95 px-5 py-2.5 text-[13px] font-semibold text-[#F3ECE1] shadow-2xl backdrop-blur-md transition-transform hover:scale-[1.02]"
                      >
                        <PackageCheck className="h-4 w-4 text-[#E6BE7A]" aria-hidden="true" />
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
                  onOpenCart={handleOpenCart}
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
                <main id="main-content" className="relative z-10">
                  <HeroPortal
                    isPaused={isMotionPaused}
                    onTogglePause={() => setIsMotionPaused((p) => !p)}
                    onChoosePortal={handleChoosePortalFromHome}
                    onExploreShowroom={() => commitNavigation('store', 'catalog')}
                  />
                  <CatalogSection
                    isMotionPaused={isMotionPaused}
                    onInspectProduct={(p) => setSelectedProduct(p)}
                    canMutateBuyerBag={canMutateBuyerBag}
                    onRequireBuyerAuth={handleRequireBuyerAuth}
                  />
                </main>
              )}

              {activeView === 'privacy' && <PrivacyPolicyPage onNavigate={navigateTo} />}
              {activeView === 'terms' && <TermsOfUsePage onNavigate={navigateTo} />}
              {activeView === 'accessibility' && <AccessibilityPage onNavigate={navigateTo} />}
              {activeView === 'not_found' && <NotFoundPage onNavigate={navigateTo} />}
            </>
          )}
        </div>

        {/* Dedicated Footer */}
        <SiteFooter
          onNavigate={navigateTo}
          onOpenAuth={(portal) => setAuthModal({ open: true, pendingView: portal ?? 'buyer' })}
        />

        <ProductModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddAndOpenBag={handleAddAndOpenBag}
        />

        <CartDrawer
          isOpen={isCartOpen && canMutateBuyerBag}
          onClose={() => setIsCartOpen(false)}
          onOrderPlaced={() => navigateTo('buyer')}
        />

        <PortalAuthModal
          isOpen={authModal.open}
          session={session}
          intendedPortal={authModal.pendingView}
          onClose={() => {
            setPendingBuyerAction(null);
            setAuthModal({ open: false });
          }}
          onAuthenticated={handleAuthenticated}
          onLogout={handleLogout}
        />
      </div>
    </LazyMotion>
  );
}

export default App;
