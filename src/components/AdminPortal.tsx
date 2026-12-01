import { useCallback, useEffect, useMemo, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  ClipboardList,
  Clock,
  KeyRound,
  LogOut,
  Package,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import { DELIVERY_ZONES } from '@/data/products';
import {
  fetchAdminOverview,
  reviewSellerApplication,
  updateAdminUserStatus,
  type AdminAccountSummary,
  type AdminOverviewStats,
} from '@/services/authApi';
import { useStore } from '@/state/StoreContext';
import type { ActiveView, OrderStatus, StockStatus } from '@/types/store';
import { formatNaira } from '@/utils/currency';
import { getInitials, type UserProfile } from '@/utils/profile';
import {
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  type AuthSession,
  type Permission,
  type UserRole,
} from '@/utils/rbac';
import { InteractiveCard3D } from './InteractiveCard3D';
import { LumaLogo } from './LumaLogo';

interface AdminPortalProps {
  profile: UserProfile;
  session: AuthSession;
  onNavigate: (view: ActiveView) => void;
  onLogout: () => void;
}

type AdminTab = 'approvals' | 'users' | 'orders' | 'catalog' | 'settings';

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_verification: 'Pending Verification',
  packed_at_hub: 'Packed at Hub',
  out_for_dispatch: 'Out for Dispatch',
  delivered: 'Delivered',
};

const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, { next: OrderStatus; cta: string }>> = {
  pending_verification: { next: 'packed_at_hub', cta: 'Verify & Pack' },
  packed_at_hub: { next: 'out_for_dispatch', cta: 'Dispatch Order' },
  out_for_dispatch: { next: 'delivered', cta: 'Mark Delivered' },
};

const PERMISSION_DESCRIPTIONS: Array<{ key: Permission; label: string }> = [
  { key: 'view:buyer_portal', label: 'Access Buyer Portal & Showroom' },
  { key: 'manage:own_orders', label: 'Place & track personal orders' },
  { key: 'view:seller_portal', label: 'Access Seller Operations Portal' },
  { key: 'manage:catalog_pricing', label: 'Edit catalog prices & stock' },
  { key: 'manage:orders_dispatch', label: 'Advance order dispatch states' },
  { key: 'view:admin_portal', label: 'Access Admin Command Center' },
  { key: 'approve:sellers', label: 'Approve / reject merchant applications' },
  { key: 'manage:users', label: 'Activate / suspend user accounts' },
  { key: 'manage:own_profile', label: 'Manage own Member profile' },
];

const ROLES_ORDER: UserRole[] = ['guest', 'buyer', 'seller', 'admin'];

const EMPTY_STATS: AdminOverviewStats = {
  totalAccounts: 0,
  activeBuyers: 0,
  activeSellers: 0,
  pendingSellers: 0,
  rejectedAccounts: 0,
  adminCount: 0,
  activeSessionsCount: 0,
};

export function AdminPortal({
  profile,
  session,
  onNavigate,
  onLogout,
}: AdminPortalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const {
    products,
    orders,
    settings,
    updateProduct,
    resetCatalog,
    updateOrderStatus,
    updateSettings,
    resetSettings,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('approvals');
  const [accounts, setAccounts] = useState<AdminAccountSummary[]>([]);
  const [stats, setStats] = useState<AdminOverviewStats>(EMPTY_STATS);
  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'buyer' | 'seller' | 'admin'>('all');
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [settingsDraft, setSettingsDraft] = useState(settings);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const loadOverview = useCallback(async () => {
    setLoadingDirectory(true);
    try {
      const overview = await fetchAdminOverview();
      if (overview) {
        setAccounts(overview.accounts);
        setStats(overview.stats);
      }
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const pendingMerchants = useMemo(
    () => accounts.filter((a) => a.role === 'seller' && a.status === 'pending_admin_approval'),
    [accounts],
  );

  const rejectedMerchants = useMemo(
    () => accounts.filter((a) => a.role === 'seller' && a.status === 'rejected'),
    [accounts],
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return accounts.filter((a) => {
      if (roleFilter !== 'all' && a.role !== roleFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.businessName.toLowerCase().includes(q) ||
        a.hubCity.toLowerCase().includes(q)
      );
    });
  }, [accounts, roleFilter, userSearch]);

  const filteredOrders = useMemo(
    () => (orderFilter === 'all' ? orders : orders.filter((o) => o.status === orderFilter)),
    [orders, orderFilter],
  );

  const totalGmvNaira = useMemo(
    () => orders.reduce((sum, o) => sum + o.totalNaira, 0),
    [orders],
  );

  const activeOrderCount = useMemo(
    () => orders.filter((o) => o.status !== 'delivered').length,
    [orders],
  );

  const handleReviewMerchant = async (
    applicationId: string,
    decision: 'approve' | 'reject',
  ) => {
    setBusyUserId(applicationId);
    try {
      const ok = await reviewSellerApplication(applicationId, decision);
      if (ok) {
        await loadOverview();
        setAdminNotice(
          decision === 'approve'
            ? 'Merchant application approved. Seller credentials are now active.'
            : 'Merchant application rejected and any pending session cleared.',
        );
      } else {
        setAdminNotice('Unable to process merchant review.');
      }
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleAccountStatus = async (
    account: AdminAccountSummary,
    nextStatus: 'active' | 'rejected',
  ) => {
    setBusyUserId(account.id);
    try {
      const res = await updateAdminUserStatus(account.id, nextStatus);
      if (!res.ok) {
        setAdminNotice(res.error);
        return;
      }
      await loadOverview();
      setAdminNotice(
        nextStatus === 'active'
          ? `Reactivated ${account.email}.`
          : `Suspended ${account.email} and revoked active sessions.`,
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSaveCatalogPrice = (productId: string, fallbackPrice: number) => {
    const raw = priceDrafts[productId];
    const numeric = raw !== undefined ? Number(raw.replace(/[^0-9]/g, '')) : fallbackPrice;
    if (!Number.isFinite(numeric) || numeric < 5000) {
      setAdminNotice('Enter a valid price (minimum ₦5,000).');
      return;
    }
    updateProduct(productId, { priceNaira: Math.round(numeric) });
    setAdminNotice(`Updated product price to ${formatNaira(Math.round(numeric))}.`);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(settingsDraft);
    setAdminNotice('Platform settlement & storefront settings saved.');
  };

  return (
    <div className="relative z-10 min-h-[100svh] px-5 py-6 sm:px-10 sm:py-8 lg:px-14">
      {/* Top Bar */}
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={() => onNavigate('store')}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-4 py-1.5 text-[12.5px] font-medium text-[#F3ECE1] backdrop-blur-md transition-all hover:scale-105 hover:border-[#D4A373] hover:text-[#E6BE7A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Home</span>
          </button>

          <LumaLogo className="hidden sm:inline-flex" />
        </div>

        <nav aria-label="Admin Portal Navigation" className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4A373]/40 bg-[#171310]/90 px-3.5 py-1.5 text-[12px] font-semibold text-[#E6BE7A]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#63B995]" aria-hidden="true" />
            <span>
              {session.name} • {ROLE_LABELS[session.role]}
            </span>
          </span>

          <button
            type="button"
            onClick={() => onNavigate('buyer')}
            className="min-h-[38px] rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#C9B9A6] hover:border-[#D4A373] hover:text-[#F3ECE1]"
          >
            Buyer Portal
          </button>

          <button
            type="button"
            onClick={() => onNavigate('seller')}
            className="min-h-[38px] rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#C9B9A6] hover:border-[#D4A373] hover:text-[#F3ECE1]"
          >
            Seller Portal
          </button>

          <span
            aria-current="page"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#E6BE7A] px-4 py-1.5 text-[12.5px] font-semibold text-[#100E0C]"
          >
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Admin Portal</span>
          </span>

          <button
            type="button"
            onClick={() => onNavigate('me')}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#D4A373]/30 bg-[#171310]/85 pr-3.5 pl-1.5 py-1 text-[12px] font-medium text-[#F3ECE1] hover:border-[#E6BE7A]"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center overflow-hidden rounded-full bg-[#251E18] text-[10px] font-bold text-[#E6BE7A]">
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt=""
                  width={24}
                  height={24}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile.fullName)
              )}
            </span>
            <span>Me</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#EFE6D8] hover:border-rose-400/50 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </nav>
      </header>

      <main className="mx-auto mt-10 max-w-7xl pb-24">
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.55 }}
          className="flex flex-wrap items-end justify-between gap-4"
        >
          <div>
            <p className="text-[11.5px] font-semibold tracking-[0.16em] text-[#D4A373] uppercase">
              Luma Stores • Governance &amp; Store Operations
            </p>
            <h1 className="mt-2 text-[clamp(1.9rem,3.6vw,3rem)] leading-tight font-bold tracking-[-0.03em] text-[#F3ECE1]">
              Admin Command Portal
            </h1>
            <p className="mt-1.5 max-w-2xl text-[14px] text-[#B8AA99]">
              Approve Nigerian merchant onboarding, govern buyer and seller accounts, audit
              orders &amp; inventory, and configure official settlement settings.
            </p>
          </div>

          <span className="rounded-full border border-[#63B995]/30 bg-[#13241D] px-3.5 py-1.5 text-[11.5px] font-medium text-[#63B995]">
            {stats.activeSessionsCount} Active Session
            {stats.activeSessionsCount === 1 ? '' : 's'} • RBAC Strictly Enforced
          </span>
        </m.div>

        {adminNotice && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-[#63B995]/35 bg-[#13241D]/90 px-4 py-3 text-[13px] font-medium text-[#63B995]"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {adminNotice}
            </span>
            <button
              type="button"
              onClick={() => setAdminNotice(null)}
              className="text-[12px] underline hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Executive KPI Strip */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <InteractiveCard3D className="p-5" index={0}>
            <span className="text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
              Pending Merchant Queue
            </span>
            <p className="tabular-nums mt-2 text-[28px] font-extrabold text-[#FDBA74]">
              {stats.pendingSellers}
            </p>
            <p className="mt-1 text-[12px] text-[#B8AA99]">
              Awaiting Store Operations verification
            </p>
          </InteractiveCard3D>

          <InteractiveCard3D className="p-5" index={1}>
            <span className="text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
              Verified Accounts
            </span>
            <p className="tabular-nums mt-2 text-[28px] font-extrabold text-[#F3ECE1]">
              {stats.activeBuyers + stats.activeSellers + stats.adminCount}
            </p>
            <p className="mt-1 text-[12px] text-[#63B995]">
              {stats.activeBuyers} Buyers • {stats.activeSellers} Sellers • {stats.adminCount} Admin
            </p>
          </InteractiveCard3D>

          <InteractiveCard3D className="p-5" index={2}>
            <span className="text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
              Store Gross Volume
            </span>
            <p className="tabular-nums mt-2 text-[28px] font-extrabold text-[#E6BE7A]">
              {formatNaira(totalGmvNaira)}
            </p>
            <p className="mt-1 text-[12px] text-[#B8AA99]">
              {orders.length} total • {activeOrderCount} in fulfillment
            </p>
          </InteractiveCard3D>

          <InteractiveCard3D className="p-5" index={3}>
            <span className="text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
              Active Catalog &amp; Sessions
            </span>
            <p className="tabular-nums mt-2 text-[28px] font-extrabold text-[#F3ECE1]">
              {products.length} SKUs
            </p>
            <p className="mt-1 text-[12px] text-[#B8AA99]">
              {stats.rejectedAccounts} suspended/rejected accounts
            </p>
          </InteractiveCard3D>
        </div>

        {/* Admin Section Tabs */}
        <div
          role="tablist"
          aria-label="Admin Portal Sections"
          className="mt-10 flex flex-wrap gap-2.5 border-b border-[#F3ECE1]/10 pb-4"
        >
          {[
            {
              id: 'approvals' as const,
              label: `Merchant Approvals (${pendingMerchants.length})`,
              icon: ShieldCheck,
            },
            {
              id: 'users' as const,
              label: `Users & RBAC (${accounts.length})`,
              icon: Users,
            },
            {
              id: 'orders' as const,
              label: `Orders Oversight (${orders.length})`,
              icon: ClipboardList,
            },
            {
              id: 'catalog' as const,
              label: `Catalog Control (${products.length})`,
              icon: Sliders,
            },
            {
              id: 'settings' as const,
              label: 'Platform Settings',
              icon: Settings,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-full px-5 py-2 text-[13px] font-semibold transition-all ${
                  active
                    ? 'bg-[#E6BE7A] text-[#100E0C]'
                    : 'border border-[#F3ECE1]/15 bg-[#171310] text-[#C9B9A6] hover:border-[#D4A373]/60 hover:text-[#F3ECE1]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Merchant Approvals */}
        {activeTab === 'approvals' && (
          <div className="mt-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3ECE1]/12 bg-[#171310] px-5 py-4">
              <div>
                <h2 className="text-[16px] font-bold text-[#F3ECE1]">
                  Merchant Onboarding &amp; CAC Verification Queue
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#B8AA99]">
                  New seller applications stay blocked (`403`) until explicitly approved here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadOverview()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#120F0D] px-4 py-1.5 text-[12px] font-medium text-[#F3ECE1] hover:border-[#D4A373]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Refresh Queue</span>
              </button>
            </div>

            {loadingDirectory ? (
              <div className="rounded-2xl border border-[#F3ECE1]/12 bg-[#171310] p-8 text-center text-[13px] text-[#B8AA99]">
                Loading merchant onboarding directory...
              </div>
            ) : pendingMerchants.length === 0 ? (
              <div className="rounded-2xl border border-[#F3ECE1]/12 bg-[#171310] p-8 text-center">
                <ShieldCheck className="mx-auto h-8 w-8 text-[#63B995]" aria-hidden="true" />
                <p className="mt-3 text-[15px] font-semibold text-[#F3ECE1]">
                  No pending seller applications
                </p>
                <p className="mt-1 text-[13px] text-[#B8AA99]">
                  Merchant applications submitted from the Seller portal gate will appear here.
                </p>
              </div>
            ) : (
              pendingMerchants.map((app, idx) => (
                <InteractiveCard3D key={app.id} index={idx} className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#D4A373]/30 bg-[#241C15] px-2.5 py-0.5 text-[11px] font-semibold text-[#E6BE7A]">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span>Pending Admin Approval</span>
                        </span>
                        <span className="font-mono text-[11px] text-[#9E8C78]">{app.id}</span>
                      </div>

                      <h3 className="mt-2 text-[17px] font-bold text-[#F3ECE1]">
                        {app.businessName || app.name}
                      </h3>
                      <p className="mt-1 text-[13px] text-[#C9B9A6]">
                        Contact: <strong className="text-[#F3ECE1]">{app.name}</strong> •{' '}
                        {app.email} • {app.phone || 'No phone provided'}
                      </p>
                      <p className="mt-1 text-[12.5px] text-[#9E8C78]">
                        Hub City: <span className="text-[#EFE6D8]">{app.hubCity || 'Unassigned'}</span>
                        {app.cacNumber ? ` • CAC: ${app.cacNumber}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={busyUserId === app.id}
                        onClick={() => void handleReviewMerchant(app.id, 'approve')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#63B995] px-4 py-1.5 text-[12.5px] font-semibold text-[#0B1713] hover:bg-[#7AD0AA] disabled:opacity-50"
                      >
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                        <span>Approve Merchant</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyUserId === app.id}
                        onClick={() => void handleReviewMerchant(app.id, 'reject')}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-rose-400/35 bg-[#120F0D] px-4 py-1.5 text-[12.5px] font-medium text-rose-200 hover:border-rose-400 disabled:opacity-50"
                      >
                        <UserX className="h-4 w-4" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                </InteractiveCard3D>
              ))
            )}

            {rejectedMerchants.length > 0 && (
              <div className="rounded-2xl border border-[#F3ECE1]/10 bg-[#14100D] p-5">
                <h3 className="text-[13px] font-semibold tracking-wider text-[#9E8C78] uppercase">
                  Previously Rejected / Suspended Merchants ({rejectedMerchants.length})
                </h3>
                <div className="mt-3 space-y-2.5">
                  {rejectedMerchants.map((app) => (
                    <div
                      key={app.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F3ECE1]/10 bg-[#171310] px-4 py-3 text-[13px]"
                    >
                      <div>
                        <span className="font-semibold text-[#F3ECE1]">
                          {app.businessName || app.name}
                        </span>{' '}
                        <span className="text-[#9E8C78]">({app.email})</span>
                      </div>
                      <button
                        type="button"
                        disabled={busyUserId === app.id}
                        onClick={() => void handleReviewMerchant(app.id, 'approve')}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#63B995]/40 bg-[#13241D] px-3.5 py-1 text-[12px] font-semibold text-[#63B995] hover:bg-[#193329] disabled:opacity-50"
                      >
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Re-Approve Seller</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Users & RBAC Directory */}
        {activeTab === 'users' && (
          <div className="mt-8 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(['all', 'buyer', 'seller', 'admin'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={roleFilter === r}
                    onClick={() => setRoleFilter(r)}
                    className={`min-h-[36px] rounded-full px-4 py-1 text-[12px] font-semibold transition-colors ${
                      roleFilter === r
                        ? 'bg-[#D4A373] text-[#100E0C]'
                        : 'border border-[#F3ECE1]/15 bg-[#171310] text-[#C9B9A6] hover:border-[#D4A373]/50'
                    }`}
                  >
                    {r === 'all' ? 'All Roles' : ROLE_LABELS[r]}
                  </button>
                ))}
              </div>

              <label className="relative flex w-full items-center sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3 h-4 w-4 text-[#9E8C78]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, email, hub..."
                  aria-label="Search accounts"
                  className="h-10 w-full rounded-full border border-[#F3ECE1]/15 bg-[#171310] pr-4 pl-9 text-[13px] text-[#F3ECE1] placeholder:text-[#7D7062] focus:border-[#D4A373] focus:outline-none"
                />
              </label>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[#F3ECE1]/12 bg-[#171310]">
              <table className="w-full min-w-[720px] text-left text-[13px]">
                <thead className="border-b border-[#F3ECE1]/10 bg-[#120F0D] text-[11px] font-semibold tracking-wider text-[#9E8C78] uppercase">
                  <tr>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Hub / Phone</th>
                    <th className="px-4 py-3 text-right">Governance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3ECE1]/8">
                  {filteredUsers.map((acc) => {
                    const isSelf = acc.id === session.userId;
                    const isProtectedAdmin = acc.role === 'admin';
                    return (
                      <tr key={acc.id} className="hover:bg-[#1E1813]/60">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#F3ECE1]">
                            {acc.businessName || acc.name}
                          </div>
                          <div className="text-[12px] text-[#9E8C78]">{acc.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full border border-[#D4A373]/30 bg-[#241C15] px-2.5 py-0.5 text-[11px] font-semibold text-[#E6BE7A]">
                            {ROLE_LABELS[acc.role]}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              acc.status === 'active'
                                ? 'bg-[#13241D] text-[#63B995]'
                                : acc.status === 'pending_admin_approval'
                                  ? 'bg-[#2C2014] text-[#FDBA74]'
                                  : 'bg-rose-500/15 text-rose-200'
                            }`}
                          >
                            {acc.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[12px] text-[#C9B9A6]">
                          {acc.hubCity || '—'} {acc.phone ? `• ${acc.phone}` : ''}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {isSelf || isProtectedAdmin ? (
                            <span className="inline-flex items-center gap-1 text-[11.5px] text-[#9E8C78]">
                              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                              {isSelf ? 'Current Admin' : 'Protected Admin'}
                            </span>
                          ) : acc.status === 'active' ? (
                            <button
                              type="button"
                              disabled={busyUserId === acc.id}
                              onClick={() => void handleToggleAccountStatus(acc, 'rejected')}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-rose-400/35 bg-[#120F0D] px-3 py-1 text-[11.5px] font-medium text-rose-200 hover:border-rose-400 disabled:opacity-50"
                            >
                              <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Suspend</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyUserId === acc.id}
                              onClick={() => void handleToggleAccountStatus(acc, 'active')}
                              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#63B995] px-3 py-1 text-[11.5px] font-semibold text-[#0B1713] hover:bg-[#7AD0AA] disabled:opacity-50"
                            >
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Activate</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-[#9E8C78]">
                        No accounts match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Read-only RBAC Policy Matrix */}
            <div className="rounded-2xl border border-[#F3ECE1]/12 bg-[#171310] p-6">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-[#D4A373]" aria-hidden="true" />
                <h2 className="text-[16px] font-bold text-[#F3ECE1]">
                  Server-Enforced RBAC Capability Matrix
                </h2>
              </div>
              <p className="mt-1 text-[12.5px] text-[#B8AA99]">
                Role permissions are resolved from signed `HttpOnly` session cookies and enforced
                by server endpoints.
              </p>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[12.5px]">
                  <thead className="border-b border-[#F3ECE1]/10 text-[11px] font-semibold tracking-wider text-[#9E8C78] uppercase">
                    <tr>
                      <th className="py-2 pr-4">Capability</th>
                      {ROLES_ORDER.map((r) => (
                        <th key={r} className="px-3 py-2 text-center">
                          {ROLE_LABELS[r]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3ECE1]/8">
                    {PERMISSION_DESCRIPTIONS.map((perm) => (
                      <tr key={perm.key}>
                        <td className="py-2.5 pr-4 text-[#EFE6D8]">
                          <span className="font-medium">{perm.label}</span>
                          <span className="ml-2 font-mono text-[11px] text-[#9E8C78]">
                            ({perm.key})
                          </span>
                        </td>
                        {ROLES_ORDER.map((role) => {
                          const allowed = ROLE_PERMISSIONS[role].has(perm.key);
                          return (
                            <td key={role} className="px-3 py-2.5 text-center">
                              {allowed ? (
                                <span className="inline-flex rounded-full bg-[#13241D] px-2 py-0.5 text-[11px] font-semibold text-[#63B995]">
                                  Allow
                                </span>
                              ) : (
                                <span className="text-[#6F6254]">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Orders Oversight */}
        {activeTab === 'orders' && (
          <div className="mt-8 space-y-5">
            <div className="flex flex-wrap gap-2">
              {(
                ['all', 'pending_verification', 'packed_at_hub', 'out_for_dispatch', 'delivered'] as const
              ).map((status) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={orderFilter === status}
                  onClick={() => setOrderFilter(status)}
                  className={`min-h-[34px] rounded-full px-3.5 py-1 text-[12px] font-medium transition-colors ${
                    orderFilter === status
                      ? 'bg-[#63B995] text-[#0B1713]'
                      : 'border border-[#F3ECE1]/15 bg-[#171310] text-[#C9B9A6]'
                  }`}
                >
                  {status === 'all' ? 'All Orders' : ORDER_STATUS_LABELS[status]}
                </button>
              ))}
            </div>

            {filteredOrders.map((order, idx) => {
              const transition = NEXT_ORDER_STATUS[order.status];
              const zoneLabel =
                DELIVERY_ZONES.find((z) => z.id === order.tierId)?.label ?? order.tierId;
              return (
                <InteractiveCard3D key={order.id} index={idx} className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums text-[15px] font-extrabold text-[#E6BE7A]">
                          {order.id}
                        </span>
                        <span className="rounded-full bg-[#241C15] px-2.5 py-0.5 text-[11px] font-semibold text-[#F3ECE1] ring-1 ring-[#D4A373]/30">
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                        <span className="rounded-full bg-[#13241D] px-2.5 py-0.5 text-[11px] font-semibold text-[#63B995]">
                          {order.paymentMethod.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <p className="mt-2 text-[14px] font-semibold text-[#F3ECE1]">
                        {order.customerName} • {order.customerPhone}
                      </p>
                      <p className="mt-0.5 text-[12.5px] text-[#B8AA99]">
                        {zoneLabel} ({order.lga}) — {order.deliveryAddress}
                      </p>
                      <p className="mt-2 text-[12.5px] text-[#C9B9A6]">
                        {order.items.map((item) => `${item.quantity}× ${item.name}`).join(', ')}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <span className="tabular-nums text-[18px] font-extrabold text-[#F3ECE1]">
                        {formatNaira(order.totalNaira)}
                      </span>
                      {transition && (
                        <button
                          type="button"
                          onClick={() => {
                            updateOrderStatus(order.id, transition.next);
                            setAdminNotice(
                              `Order ${order.id} updated to ${ORDER_STATUS_LABELS[transition.next]}.`,
                            );
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#E6BE7A] px-4 py-1.5 text-[12px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
                        >
                          <Package className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{transition.cta}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </InteractiveCard3D>
              );
            })}
          </div>
        )}

        {/* Tab 4: Catalog Control */}
        {activeTab === 'catalog' && (
          <div className="mt-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F3ECE1]/12 bg-[#171310] px-5 py-4">
              <p className="text-[13px] text-[#B8AA99]">
                Adjust published ₦ pricing, stock levels, or restore the factory-seeded catalog.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetCatalog();
                  setPriceDrafts({});
                  setAdminNotice('Storefront catalog restored to default inventory.');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#120F0D] px-4 py-1.5 text-[12px] font-medium text-[#F3ECE1] hover:border-[#D4A373]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Restore Default Catalog</span>
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {products.map((product, idx) => (
                <InteractiveCard3D key={product.id} index={idx} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold tracking-wider text-[#D4A373] uppercase">
                        {product.category} • {product.sku}
                      </span>
                      <h3 className="mt-1 text-[15px] font-bold text-[#F3ECE1]">{product.name}</h3>
                    </div>
                    <select
                      aria-label={`Stock status for ${product.name}`}
                      value={product.stockStatus}
                      onChange={(e) => {
                        updateProduct(product.id, {
                          stockStatus: e.target.value as StockStatus,
                        });
                        setAdminNotice(`${product.sku} stock status updated.`);
                      }}
                      className="h-9 rounded-lg border border-[#F3ECE1]/15 bg-[#120F0D] px-2.5 text-[12px] text-[#F3ECE1]"
                    >
                      <option value="in_stock">In Stock</option>
                      <option value="low_stock">Low Stock</option>
                      <option value="preorder">Pre-Order</option>
                    </select>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <input
                      type="text"
                      aria-label={`Price in Naira for ${product.name}`}
                      value={priceDrafts[product.id] ?? String(product.priceNaira)}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({
                          ...prev,
                          [product.id]: e.target.value,
                        }))
                      }
                      className="tabular-nums h-9 flex-1 rounded-lg border border-[#F3ECE1]/15 bg-[#120F0D] px-3 text-[13px] text-[#F3ECE1]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCatalogPrice(product.id, product.priceNaira)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#E6BE7A] px-3.5 py-1.5 text-[12px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Update ₦</span>
                    </button>
                  </div>
                </InteractiveCard3D>
              ))}
            </div>
          </div>
        )}

        {/* Tab 5: Platform Settings */}
        {activeTab === 'settings' && (
          <form
            onSubmit={handleSaveSettings}
            className="mt-8 space-y-6 rounded-2xl border border-[#F3ECE1]/12 bg-[#171310] p-6 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3ECE1]/10 pb-4">
              <div>
                <h2 className="text-[17px] font-bold text-[#F3ECE1]">
                  Platform Settlement &amp; Storefront Settings
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#B8AA99]">
                  Governs official NUBAN transfer accounts, free delivery threshold, and global
                  Pay-on-Delivery policy.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetSettings();
                  setAdminNotice('Platform settings reset to Luma Stores defaults.');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#120F0D] px-4 py-1.5 text-[12px] font-medium text-[#F3ECE1] hover:border-[#D4A373]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]">
                  Official Store Name
                </span>
                <input
                  type="text"
                  value={settingsDraft.storeName}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, storeName: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]">
                  Official WhatsApp Desk
                </span>
                <input
                  type="text"
                  value={settingsDraft.whatsappNumber}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, whatsappNumber: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]">
                  Lagos Free Delivery Threshold (₦)
                </span>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={settingsDraft.freeShippingThresholdNaira}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      freeShippingThresholdNaira: Number(e.target.value) || 0,
                    }))
                  }
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]">
                  Operating Hours
                </span>
                <input
                  type="text"
                  value={settingsDraft.operatingHours}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, operatingHours: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]">
                  Settlement Bank Name
                </span>
                <input
                  type="text"
                  value={settingsDraft.bankName}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, bankName: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]">
                  Settlement Account Name
                </span>
                <input
                  type="text"
                  value={settingsDraft.accountName}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, accountName: e.target.value }))
                  }
                  className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]">
                  10-Digit NUBAN Account Number
                </span>
                <input
                  type="text"
                  pattern="\d{10}"
                  maxLength={10}
                  value={settingsDraft.accountNumber}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, accountNumber: e.target.value }))
                  }
                  className="tabular-nums min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2.5 text-[13px] text-[#F3ECE1]">
              <input
                type="checkbox"
                checked={settingsDraft.enablePodGlobally}
                onChange={(e) =>
                  setSettingsDraft((prev) => ({
                    ...prev,
                    enablePodGlobally: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[#63B995]"
              />
              Enable Pay on Delivery (POS / Transfer) for eligible Lagos, Abuja &amp; PH zones
            </label>

            <div className="border-t border-[#F3ECE1]/10 pt-4">
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E6BE7A] px-6 py-2.5 text-[13.5px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
              >
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Save Platform Settings</span>
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
