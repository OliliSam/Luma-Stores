import { ArrowLeft, KeyRound, LogOut, ShieldAlert } from 'lucide-react';
import { ROLE_LABELS, type AuthSession, type Permission } from '@/utils/rbac';
import { LumaLogo } from './LumaLogo';

interface AccessDeniedPanelProps {
  session: AuthSession;
  attemptedPortal: string;
  requiredPermission?: Permission;
  onBackToStore: () => void;
  onSignOutAndSwitch: () => void;
}

export function AccessDeniedPanel({
  session,
  attemptedPortal,
  requiredPermission,
  onBackToStore,
  onSignOutAndSwitch,
}: AccessDeniedPanelProps) {
  const isSignedIn = session.role !== 'guest';

  return (
    <div className="relative z-10 flex min-h-[100svh] flex-col justify-between px-5 py-6 sm:px-10 sm:py-8 lg:px-14">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-4 py-1.5 text-[12.5px] font-medium text-[#F3ECE1] hover:border-[#D4A373]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Home</span>
        </button>
        <LumaLogo />
      </header>

      <main className="mx-auto my-auto max-w-lg rounded-2xl border border-[#C87941]/35 bg-[#171310]/95 p-7 text-center shadow-2xl sm:p-9">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#251812] text-[#FDBA74] ring-1 ring-[#C87941]/40">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>

        <p className="mt-4 text-[11px] font-semibold tracking-wider text-[#D4A373] uppercase">
          403 — Role Access Restricted
        </p>
        <h1 className="mt-1.5 text-[24px] font-bold text-[#F3ECE1]">
          {attemptedPortal} requires verified authorization
        </h1>
        <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#B8AA99]">
          Your current session is <strong className="text-[#F3ECE1]">{ROLE_LABELS[session.role]}</strong>
          {requiredPermission ? (
            <>
              , which does not carry the{' '}
              <code className="rounded bg-[#120F0D] px-1.5 py-0.5 text-[12px] text-[#E6BE7A]">
                {requiredPermission}
              </code>{' '}
              permission.
            </>
          ) : (
            '.'
          )}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {isSignedIn ? (
            <>
              <button
                type="button"
                onClick={onBackToStore}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#E6BE7A] px-5 py-2 text-[13px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
              >
                <span>Return to Permitted View</span>
              </button>
              <button
                type="button"
                onClick={onSignOutAndSwitch}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#F3ECE1]/20 px-5 py-2 text-[13px] font-medium text-[#F3ECE1] hover:border-[#D4A373]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out &amp; Sign In Differently</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onSignOutAndSwitch}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#E6BE7A] px-5 py-2 text-[13px] font-semibold text-[#100E0C] hover:bg-[#F3ECE1]"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={onBackToStore}
                className="min-h-[42px] rounded-full border border-[#F3ECE1]/20 px-5 py-2 text-[13px] font-medium text-[#F3ECE1] hover:border-[#D4A373]"
              >
                Return to Home
              </button>
            </>
          )}
        </div>
      </main>

      <div aria-hidden="true" />
    </div>
  );
}
