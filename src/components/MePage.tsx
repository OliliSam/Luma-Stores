import { useEffect, useRef, useState } from 'react';
import { m, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Zap,
} from 'lucide-react';
import { DELIVERY_ZONES } from '@/data/products';
import type { DeliveryTierId } from '@/types/store';
import { createDefaultProfile, getInitials, type UserProfile } from '@/utils/profile';
import { ROLE_LABELS, type AuthSession } from '@/utils/rbac';
import { buildGeneralConciergeUrl, LUMA_WHATSAPP_DISPLAY } from '@/utils/whatsapp';
import { InteractiveCard3D } from './InteractiveCard3D';
import { LumaLogo } from './LumaLogo';

interface MePageProps {
  profile: UserProfile;
  session: AuthSession;
  cartCount: number;
  onSaveProfile: (updated: UserProfile) => void;
  onBackToStore: () => void;
  onOpenCart: () => void;
  onLogout: () => void;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Resize an uploaded raster image cleanly to a 320x320 square JPEG via canvas
 * so profile pictures stay crisp, safe, and lightweight inside localStorage.
 */
async function processAvatarUpload(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image size must be 2 MB or smaller.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = bitmapUrl;
    });

    const size = 320;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing unavailable in this browser.');

    const minDim = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - minDim) / 2;
    const sy = (img.naturalHeight - minDim) / 2;
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function MePage({
  profile,
  session,
  cartCount,
  onSaveProfile,
  onBackToStore,
  onOpenCart,
  onLogout,
}: MePageProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const currentZone =
    DELIVERY_ZONES.find((z) => z.id === draft.preferredTierId) ?? DELIVERY_ZONES[0];

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    try {
      const dataUrl = await processAvatarUpload(file);
      const next = { ...draft, avatarDataUrl: dataUrl };
      setDraft(next);
      // Save picture immediately even if user isn't currently editing text fields
      onSaveProfile(next);
      setStatusMessage('Profile picture updated.');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to upload photo.');
    }
  };

  const handleRemoveAvatar = () => {
    const next = { ...draft, avatarDataUrl: '' };
    setDraft(next);
    onSaveProfile(next);
    setStatusMessage('Profile picture removed.');
  };

  const handleTierChange = (tierId: DeliveryTierId) => {
    const nextZone = DELIVERY_ZONES.find((z) => z.id === tierId) ?? DELIVERY_ZONES[0];
    setDraft((prev) => ({
      ...prev,
      preferredTierId: nextZone.id,
      preferredLga: nextZone.lgas[0],
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!draft.fullName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!draft.phone.trim()) {
      setFormError('Please enter a valid Nigerian phone or WhatsApp number.');
      return;
    }
    if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
      setFormError('Please enter a valid email address.');
      return;
    }

    onSaveProfile(draft);
    setIsEditing(false);
    setStatusMessage('Profile saved and synced with your Bag checkout & WhatsApp orders.');
  };

  const handleCancel = () => {
    setDraft(profile);
    setFormError(null);
    setIsEditing(false);
  };

  const handleResetDefaults = () => {
    const defaults = createDefaultProfile();
    setDraft(defaults);
    onSaveProfile(defaults);
    setFormError(null);
    setIsEditing(false);
    setStatusMessage('Profile reset to default showroom template.');
  };

  return (
    <div className="relative z-10 min-h-[100svh] px-5 py-6 sm:px-10 sm:py-8 lg:px-14">
      {/* Top Bar */}
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4">
        <div className="flex items-center gap-4 sm:gap-6">
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-4 py-1.5 text-[12.5px] font-medium text-[#F3ECE1] backdrop-blur-md transition-all hover:scale-105 hover:border-[#D4A373] hover:text-[#E6BE7A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Showroom</span>
          </button>

          <a
            href="#hero"
            onClick={(e) => {
              e.preventDefault();
              onBackToStore();
            }}
            aria-label="LUMA Home"
            className="hidden sm:inline-flex"
          >
            <LumaLogo />
          </a>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/20 bg-[#171310]/85 px-3.5 py-1.5 text-[12px] font-medium text-[#EFE6D8] hover:border-rose-400/50 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#F3ECE1] px-4 py-1.5 text-[12.5px] font-semibold text-[#100E0C] transition-all hover:scale-105 hover:bg-[#E6BE7A]"
            aria-label={`Open shopping bag, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bag</span>
            <span className="tabular-nums inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C87941] px-1.5 text-[11px] font-bold text-[#0F0D0B]">
              {cartCount}
            </span>
          </button>
        </div>
      </header>

      {/* Main Profile Content */}
      <main id="me-main" className="mx-auto mt-10 max-w-6xl pb-24">
        <m.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="text-[11.5px] font-semibold tracking-[0.16em] text-[#D4A373] uppercase">
            Luma Stores Member Profile
          </p>
          <h1
            id="me-heading"
            tabIndex={-1}
            className="mt-2 text-[clamp(2rem,4vw,3.1rem)] leading-[1.08] font-bold tracking-[-0.03em] text-[#F3ECE1]"
          >
            Your Contact &amp; Delivery Details
          </h1>
          <p className="mt-2 max-w-xl text-[14.5px] text-[#B8AA99]">
            Manage your profile picture, Nigerian contact details, and default delivery zone. Saved
            details automatically pre-fill your Bag checkout and WhatsApp order summaries.
          </p>
        </m.div>

        {statusMessage && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-[#63B995]/35 bg-[#13241D]/90 px-4 py-3 text-[13px] font-medium text-[#63B995]"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              {statusMessage}
            </span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="text-[12px] underline hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          {/* Left Column: Avatar Card + Quick Official WhatsApp Support */}
          <div className="space-y-6 lg:col-span-4">
            <InteractiveCard3D className="p-6 sm:p-7" index={0}>
              <div className="flex flex-col items-center text-center">
                {/* Circular Vintage Brass Avatar Frame */}
                <div className="relative">
                  <div className="h-32 w-32 overflow-hidden rounded-full border-2 border-[#E6BE7A]/65 bg-gradient-to-br from-[#282019] to-[#120F0D] shadow-[0_18px_48px_-12px_rgba(230,190,122,0.4)]">
                    {draft.avatarDataUrl ? (
                      <img
                        src={draft.avatarDataUrl}
                        alt={`${draft.fullName}'s profile avatar`}
                        width={128}
                        height={128}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[32px] font-extrabold tracking-wider text-[#E6BE7A]">
                        {getInitials(draft.fullName)}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Upload new profile picture"
                    className="absolute right-0 bottom-0 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#100E0C] bg-[#E6BE7A] text-[#100E0C] shadow-lg transition-transform hover:scale-110"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="sr-only"
                  aria-label="Choose profile picture file"
                />

                <h2 className="mt-4 text-[20px] font-bold text-[#F3ECE1]">{profile.fullName}</h2>
                <p className="mt-0.5 text-[13px] text-[#B8AA99]">{profile.email}</p>

                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#63B995]/30 bg-[#13241D] px-3 py-1 text-[11.5px] font-semibold text-[#63B995]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{ROLE_LABELS[session.role]} • {currentZone.state}</span>
                </div>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4A373]/40 bg-[#120F0D] px-4 py-1.5 text-[12px] font-semibold text-[#F3ECE1] transition-colors hover:border-[#E6BE7A] hover:text-[#E6BE7A]"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{draft.avatarDataUrl ? 'Change Photo' : 'Upload Photo'}</span>
                  </button>

                  {draft.avatarDataUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/15 bg-[#120F0D] px-3.5 py-1.5 text-[12px] font-medium text-[#B8AA99] transition-colors hover:border-[#C87941] hover:text-[#F3ECE1]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  )}
                </div>

                {uploadError && (
                  <p role="alert" className="mt-3 text-[12px] text-[#FCA5A5]">
                    {uploadError}
                  </p>
                )}

                <p className="mt-3 text-[11px] text-[#9E8C78]">
                  JPG, PNG, or WebP up to 2 MB. Resized locally in your browser.
                </p>
              </div>
            </InteractiveCard3D>

            <InteractiveCard3D className="p-6" index={1}>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.18em] text-[#63B995] uppercase">
                  Official Concierge Desk
                </p>
                <p className="mt-2 text-[14px] font-bold text-[#F3ECE1]">
                  Direct WhatsApp Support
                </p>
                <p className="tabular-nums mt-1 text-[13px] font-semibold text-[#E6BE7A]">
                  {LUMA_WHATSAPP_DISPLAY}
                </p>
                <p className="mt-1.5 text-[12.5px] text-[#B8AA99]">
                  Verify live stock, inverter sizing, or track Lagos/interstate dispatch directly.
                </p>
                <a
                  href={buildGeneralConciergeUrl(
                    `Profile Support (${profile.fullName} - ${currentZone.label})`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full bg-[#1F5E4B] px-4 py-2 text-[12.5px] font-semibold text-[#F3ECE1] ring-1 ring-[#63B995]/35 transition-colors hover:bg-[#27765E]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Message LUMA on WhatsApp</span>
                </a>
              </div>
            </InteractiveCard3D>
          </div>

          {/* Right Column: View & Edit Contact Info Form */}
          <div className="lg:col-span-8">
            <div className="rounded-3xl border border-[#F3ECE1]/12 bg-[#171310]/92 p-6 backdrop-blur-md sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F3ECE1]/10 pb-5">
                <div>
                  <h2 className="text-[20px] font-bold text-[#F3ECE1]">
                    Contact &amp; Delivery Information
                  </h2>
                  <p className="text-[12.5px] text-[#B8AA99]">
                    {profile.updatedAt
                      ? `Last updated ${new Date(profile.updatedAt).toLocaleString('en-NG')}`
                      : 'Update your details so checkout stays effortless'}
                  </p>
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(true);
                      setStatusMessage(null);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#F3ECE1] px-5 py-2 text-[12.5px] font-semibold text-[#100E0C] transition-all hover:scale-105 hover:bg-[#E6BE7A]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Profile</span>
                  </button>
                )}
              </div>

              {isEditing ? (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  {formError && (
                    <p
                      role="alert"
                      className="rounded-xl border border-[#C87941]/40 bg-[#251812] px-4 py-2.5 text-[13px] text-[#FDBA74]"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="me-full-name"
                        className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                      >
                        Full Name *
                      </label>
                      <input
                        id="me-full-name"
                        type="text"
                        required
                        autoComplete="name"
                        maxLength={120}
                        value={draft.fullName}
                        onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                        className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="me-email"
                        className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                      >
                        Email Address
                      </label>
                      <input
                        id="me-email"
                        type="email"
                        autoComplete="email"
                        maxLength={160}
                        value={draft.email}
                        onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                        className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="me-phone"
                        className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                      >
                        Primary Phone / WhatsApp *
                      </label>
                      <input
                        id="me-phone"
                        type="tel"
                        required
                        autoComplete="tel"
                        maxLength={40}
                        value={draft.phone}
                        onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                        className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="me-alt-phone"
                        className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                      >
                        Alternate / Estate Gate Phone
                      </label>
                      <input
                        id="me-alt-phone"
                        type="tel"
                        maxLength={40}
                        placeholder="Optional backup line"
                        value={draft.whatsappAlt}
                        onChange={(e) => setDraft({ ...draft, whatsappAlt: e.target.value })}
                        className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1] placeholder:text-[#7D6E5D]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="me-zone"
                        className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                      >
                        Preferred State / Delivery Tier
                      </label>
                      <select
                        id="me-zone"
                        value={draft.preferredTierId}
                        onChange={(e) => handleTierChange(e.target.value as DeliveryTierId)}
                        className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                      >
                        {DELIVERY_ZONES.map((z) => (
                          <option key={z.id} value={z.id} className="bg-[#171310]">
                            {z.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="me-lga"
                        className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                      >
                        City / LGA Hub
                      </label>
                      <select
                        id="me-lga"
                        value={draft.preferredLga}
                        onChange={(e) => setDraft({ ...draft, preferredLga: e.target.value })}
                        className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                      >
                        {currentZone.lgas.map((lga) => (
                          <option key={lga} value={lga} className="bg-[#171310]">
                            {lga}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="me-address"
                      className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                    >
                      Street / Estate / Nearest Landmark
                    </label>
                    <input
                      id="me-address"
                      type="text"
                      autoComplete="street-address"
                      maxLength={250}
                      value={draft.streetAddress}
                      onChange={(e) => setDraft({ ...draft, streetAddress: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="me-power"
                      className="mb-1.5 block text-[12px] font-medium text-[#C9B9A6]"
                    >
                      Home Power / Inverter Setup
                    </label>
                    <input
                      id="me-power"
                      type="text"
                      maxLength={120}
                      placeholder="e.g. 5kVA Solar Hybrid + 10kVA Gen"
                      value={draft.powerSetup}
                      onChange={(e) => setDraft({ ...draft, powerSetup: e.target.value })}
                      className="min-h-[42px] w-full rounded-xl border border-[#F3ECE1]/20 bg-[#120F0D] px-3.5 py-2 text-[13.5px] text-[#F3ECE1]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3ECE1]/10 pt-5">
                    <button
                      type="button"
                      onClick={handleResetDefaults}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#F3ECE1]/15 px-4 py-2 text-[12.5px] font-medium text-[#B8AA99] hover:text-[#F3ECE1]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset Defaults</span>
                    </button>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleCancel}
                        className="min-h-[42px] rounded-full border border-[#F3ECE1]/20 px-5 py-2 text-[13px] font-medium text-[#F3ECE1] hover:border-[#D4A373]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#E6BE7A] px-6 py-2 text-[13px] font-semibold text-[#100E0C] shadow-[0_8px_24px_-6px_rgba(230,190,122,0.5)] hover:bg-[#F3ECE1]"
                      >
                        <Save className="h-4 w-4" aria-hidden="true" />
                        <span>Save Profile</span>
                      </button>
                    </div>
                  </div>
                </form>
              ) : (
                <dl className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4">
                    <dt className="flex items-center gap-2 text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
                      <Phone className="h-3.5 w-3.5 text-[#E6BE7A]" aria-hidden="true" />
                      Phone &amp; WhatsApp
                    </dt>
                    <dd className="tabular-nums mt-1.5 text-[15px] font-semibold text-[#F3ECE1]">
                      {profile.phone}
                    </dd>
                    {profile.whatsappAlt && (
                      <dd className="tabular-nums mt-0.5 text-[12.5px] text-[#B8AA99]">
                        Alt: {profile.whatsappAlt}
                      </dd>
                    )}
                  </div>

                  <div className="rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4">
                    <dt className="flex items-center gap-2 text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
                      <Mail className="h-3.5 w-3.5 text-[#E6BE7A]" aria-hidden="true" />
                      Email Address
                    </dt>
                    <dd className="mt-1.5 truncate text-[15px] font-semibold text-[#F3ECE1]">
                      {profile.email || 'Not set'}
                    </dd>
                  </div>

                  <div className="rounded-2xl border border-[#F3ECE1]/10 bg-[#120F0D] p-4 sm:col-span-2">
                    <dt className="flex items-center gap-2 text-[11.5px] font-semibold tracking-wider text-[#9E8C78] uppercase">
                      <MapPin className="h-3.5 w-3.5 text-[#D4A373]" aria-hidden="true" />
                      Default Nigerian Delivery Address
                    </dt>
                    <dd className="mt-1.5 text-[15px] font-semibold text-[#F3ECE1]">
                      {profile.streetAddress}
                    </dd>
                    <dd className="mt-1 text-[13px] text-[#B8AA99]">
                      {profile.preferredLga}, {currentZone.label} • {currentZone.etaLabel}
                    </dd>
                  </div>

                  <div className="rounded-2xl border border-[#63B995]/25 bg-[#13241D]/60 p-4 sm:col-span-2">
                    <dt className="flex items-center gap-2 text-[11.5px] font-semibold tracking-wider text-[#63B995] uppercase">
                      <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                      Registered Home Power / Inverter Setup
                    </dt>
                    <dd className="mt-1.5 text-[15px] font-semibold text-[#F3ECE1]">
                      {profile.powerSetup || 'Not specified'}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
