import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  LogOut,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserPlus,
  X,
} from 'lucide-react';
import {
  applyForSellerAccount,
  loginAdminAccount,
  loginBuyerAccount,
  loginSellerAccount,
  registerBuyerAccount,
} from '@/services/authApi';
import { ROLE_LABELS, type AuthSession } from '@/utils/rbac';

interface PortalAuthModalProps {
  isOpen: boolean;
  session: AuthSession;
  intendedPortal?: 'buyer' | 'seller' | 'admin' | 'me';
  onClose: () => void;
  onAuthenticated: (nextSession: AuthSession) => void;
  onLogout?: () => Promise<void> | void;
}

type AuthTab = 'login' | 'secondary';

const HUB_CITIES = [
  'Lagos',
  'Abuja',
  'Port Harcourt',
  'Ibadan',
  'Kano',
  'Enugu',
];

export function PortalAuthModal({
  isOpen,
  session,
  intendedPortal = 'buyer',
  onClose,
  onAuthenticated,
  onLogout,
}: PortalAuthModalProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const isSellerPortal = intendedPortal === 'seller';
  const isAdminPortal = intendedPortal === 'admin';

  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Buyer registration fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');

  // Seller application fields
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [hubCity, setHubCity] = useState('Lagos');
  const [cacNumber, setCacNumber] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applicationSuccess, setApplicationSuccess] = useState<{
    applicationId: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      setTab('login');
      setEmail('');
      setPassword('');
      setFullName('');
      setPhone('');
      setBusinessName('');
      setContactName('');
      setHubCity('Lagos');
      setCacNumber('');
      setError(null);
      setApplicationSuccess(null);
      setIsSubmitting(false);

      if (!dialog.open) {
        dialog.showModal();
        closeBtnRef.current?.focus();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, intendedPortal]);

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

  const switchTab = (nextTab: AuthTab) => {
    setTab(nextTab);
    setError(null);
    setApplicationSuccess(null);
    setPassword('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = isAdminPortal
        ? await loginAdminAccount({ email, password })
        : isSellerPortal
          ? await loginSellerAccount({ email, password })
          : await loginBuyerAccount({ email, password });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onAuthenticated(res.session);
      dialogRef.current?.close();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBuyerRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await registerBuyerAccount({
        fullName,
        email,
        phone,
        password,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      onAuthenticated(res.session);
      dialogRef.current?.close();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSellerApplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await applyForSellerAccount({
        businessName,
        contactName,
        email,
        phone,
        hubCity,
        cacNumber,
        password,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      setApplicationSuccess({
        applicationId: res.applicationId,
        message: res.message,
      });
      setPassword('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOutClick = async () => {
    if (!onLogout) return;
    setIsSubmitting(true);
    try {
      await onLogout();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="rbac-auth-title"
      onClose={onClose}
      {...({ closedby: 'any' } as Record<string, string>)}
      className="luma-liquid-glass m-auto w-[min(94vw,520px)] max-h-[90svh] overflow-y-auto rounded-3xl p-6 text-[#F3ECE1] sm:p-7"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#F3ECE1]/10 pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-[#D4A373] uppercase">
            {isAdminPortal ? (
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            ) : isSellerPortal ? (
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
            ) : intendedPortal === 'buyer' ? (
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {isAdminPortal
              ? 'Admin Portal Authorization'
              : isSellerPortal
                ? 'Merchant Portal Authorization'
                : intendedPortal === 'me'
                  ? 'Account Authorization'
                  : 'Buyer Portal Authorization'}
          </p>
          <h2
            id="rbac-auth-title"
            className="mt-1 font-display text-2xl font-bold text-[#F3ECE1]"
          >
            {isAdminPortal
              ? 'Store Operations Admin Sign In'
              : isSellerPortal
                ? tab === 'login'
                  ? 'Authorized Merchant Sign In'
                  : 'Apply for Seller Account'
                : tab === 'login'
                  ? 'Sign In to Luma Stores'
                  : 'Create Buyer Account'}
          </h2>
          <p className="mt-1 text-xs text-[#A39585]">
            {isAdminPortal
              ? 'Restricted to verified Store Operations administrators provisioned on the server.'
              : isSellerPortal
                ? 'Merchant accounts require verified approval by Luma Stores before Seller Portal access is issued.'
                : 'Buyer accounts grant access strictly to the Showroom, Bag & Checkout, Orders, WhatsApp Desk, and Member Profile.'}
          </p>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] text-[#A39585] transition-colors hover:border-[#D4A373] hover:text-[#F3ECE1] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A373]"
          aria-label="Close authorization modal"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Read-only active session notice */}
      {session.role !== 'guest' && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4A373]/25 bg-[#120F0C] px-3.5 py-2.5 text-xs">
          <div>
            <p className="text-[#A39585]">
              Active Session:{' '}
              <strong className="text-[#F3ECE1]">{session.name}</strong>
            </p>
            <p className="mt-0.5 text-[11px] text-[#D4A373]">
              Role: {ROLE_LABELS[session.role]}
            </p>
          </div>
          {onLogout && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSignOutClick}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F3ECE1]/15 px-2.5 py-1.5 text-[11px] font-medium text-[#EFE6D8] hover:border-rose-400/50 hover:text-rose-200 disabled:opacity-50"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              Sign Out
            </button>
          )}
        </div>
      )}

      {/* Mode Switch Tabs (hidden for Admin Portal since admins cannot self-register) */}
      {!isAdminPortal && (
        <div
          role="tablist"
          aria-label="Authorization action"
          className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-[#F3ECE1]/10 bg-[#120F0C] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'login'}
            onClick={() => switchTab('login')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              tab === 'login'
                ? 'bg-[#D4A373] text-[#110E0B]'
                : 'text-[#A39585] hover:text-[#F3ECE1]'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            {isSellerPortal ? 'Merchant Sign In' : 'Sign In'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'secondary'}
            onClick={() => switchTab('secondary')}
            className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              tab === 'secondary'
                ? 'bg-[#D4A373] text-[#110E0B]'
                : 'text-[#A39585] hover:text-[#F3ECE1]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            {isSellerPortal ? 'Apply as Merchant' : 'Create Account'}
          </button>
        </div>
      )}

      {/* Sign In Form (Buyer, Seller, or Admin depending on portal) */}
      {(isAdminPortal || tab === 'login') && (
        <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-[#EFE6D8]">
              {isAdminPortal
                ? 'Store Operations Admin Email'
                : isSellerPortal
                  ? 'Authorized Merchant Email'
                  : 'Email Address'}
            </span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                isAdminPortal
                  ? 'ops-admin@lumastores.ng'
                  : isSellerPortal
                    ? 'merchant@yourbusiness.ng'
                    : 'you@example.com'
              }
              className="mt-1.5 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[#EFE6D8]">Password</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4A373] px-4 text-sm font-semibold text-[#110E0B] transition-colors hover:bg-[#E0B78D] disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {isSubmitting
              ? 'Verifying Credentials...'
              : isAdminPortal
                ? 'Verify & Enter Admin Portal'
                : isSellerPortal
                  ? 'Verify & Enter Seller Portal'
                  : 'Sign In'}
          </button>
        </form>
      )}

      {/* Buyer Account Creation Form */}
      {!isAdminPortal && tab === 'secondary' && !isSellerPortal && (
        <form onSubmit={handleBuyerRegisterSubmit} className="mt-5 space-y-3.5">
          <label className="block">
            <span className="text-xs font-medium text-[#EFE6D8]">Full Name</span>
            <input
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Chidi Okonkwo"
              className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-medium text-[#EFE6D8]">
                Email Address
              </span>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[#EFE6D8]">
                Phone / WhatsApp
              </span>
              <input
                type="tel"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+234 800 000 0000"
                className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[#EFE6D8]">
              Password (minimum 8 characters)
            </span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
            />
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4A373] px-4 text-sm font-semibold text-[#110E0B] transition-colors hover:bg-[#E0B78D] disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            {isSubmitting ? 'Creating Buyer Account...' : 'Create Buyer Account'}
          </button>
        </form>
      )}

      {/* Seller Account Application Form (Pending Admin Approval, zero auto-login) */}
      {!isAdminPortal && tab === 'secondary' && isSellerPortal && (
        <>
          {applicationSuccess ? (
            <div className="mt-5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-5 text-sm">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300"
                  aria-hidden="true"
                />
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    Pending Admin Approval
                  </p>
                  <h3 className="mt-1 font-display text-lg font-bold text-[#F3ECE1]">
                    Seller Application Submitted
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#EFE6D8]">
                    {applicationSuccess.message}
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-[#A39585]">
                    Reference ID: {applicationSuccess.applicationId}
                  </p>
                  <p className="mt-3 text-xs text-[#A39585]">
                    You will not have Seller Portal access until Luma Store
                    Operations reviews and approves your application.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="mt-4 h-10 w-full rounded-lg border border-[#F3ECE1]/20 bg-[#120F0C] text-xs font-semibold text-[#F3ECE1] hover:border-[#D4A373]"
              >
                Return to Home
              </button>
            </div>
          ) : (
            <form onSubmit={handleSellerApplySubmit} className="mt-5 space-y-3.5">
              <div className="rounded-lg border border-[#D4A373]/25 bg-[#120F0C] px-3 py-2 text-[11px] text-[#A39585]">
                Merchant applications require administrative verification before
                Seller Portal permissions are granted.
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-[#EFE6D8]">
                    Business / Store Name
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Kano ColdChain Distributors"
                    className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#EFE6D8]">
                    Primary Contact Name
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Sadiq Bello"
                    className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-[#EFE6D8]">
                    Work Email
                  </span>
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ops@business.ng"
                    className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#EFE6D8]">
                    Phone / WhatsApp
                  </span>
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+234 800 000 0000"
                    className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-[#EFE6D8]">
                    Dispatch Hub City
                  </span>
                  <select
                    value={hubCity}
                    onChange={(e) => setHubCity(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] focus:border-[#D4A373] focus:outline-none"
                  >
                    {HUB_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-[#EFE6D8]">
                    CAC RC / BN Number (optional)
                  </span>
                  <input
                    type="text"
                    value={cacNumber}
                    onChange={(e) => setCacNumber(e.target.value)}
                    placeholder="RC-1829402"
                    className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-[#EFE6D8]">
                  Requested Account Password (min. 8 characters)
                </span>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Set password for post-approval sign in"
                  className="mt-1 h-10 w-full rounded-lg border border-[#F3ECE1]/15 bg-[#120F0C] px-3 text-sm text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
                />
              </label>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4A373] px-4 text-sm font-semibold text-[#110E0B] transition-colors hover:bg-[#E0B78D] disabled:opacity-60"
              >
                <Store className="h-4 w-4" aria-hidden="true" />
                {isSubmitting
                  ? 'Submitting Application...'
                  : 'Submit Merchant Application'}
              </button>
            </form>
          )}
        </>
      )}
    </dialog>
  );
}
