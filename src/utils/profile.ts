import { DELIVERY_ZONES } from '@/data/products';
import type { DeliveryTierId } from '@/types/store';

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  whatsappAlt: string;
  preferredTierId: DeliveryTierId;
  preferredLga: string;
  streetAddress: string;
  powerSetup: string;
  avatarDataUrl: string;
  updatedAt: string;
}

export const PROFILE_STORAGE_KEY = 'luma_profile_v1';

const DEFAULT_ZONE = DELIVERY_ZONES[0];

const SAFE_AVATAR_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeField(value: unknown, maxLen: number, fallback = ''): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : fallback;
}

export function createDefaultProfile(): UserProfile {
  return {
    fullName: 'Adaeze Nwosu',
    email: 'adaeze.nwosu@example.ng',
    phone: '+234 803 456 7890',
    whatsappAlt: '',
    preferredTierId: DEFAULT_ZONE.id,
    preferredLga: DEFAULT_ZONE.lgas[0],
    streetAddress: 'Plot 18, Admiralty Road, Lekki Phase 1',
    powerSetup: '3.5kVA Hybrid Inverter + Solar',
    avatarDataUrl: '',
    updatedAt: '',
  };
}

export function hydrateUserProfile(rawJson: string | null): UserProfile {
  const base = createDefaultProfile();
  if (!rawJson) return base;

  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainRecord(parsed)) return base;

    const validZone =
      DELIVERY_ZONES.find((z) => z.id === parsed.preferredTierId) ?? DEFAULT_ZONE;
    const preferredLga =
      typeof parsed.preferredLga === 'string' && validZone.lgas.includes(parsed.preferredLga)
        ? parsed.preferredLga
        : validZone.lgas[0];

    const rawAvatar = typeof parsed.avatarDataUrl === 'string' ? parsed.avatarDataUrl : '';
    const avatarDataUrl =
      rawAvatar && rawAvatar.length <= 280_000 && SAFE_AVATAR_DATA_URL_RE.test(rawAvatar)
        ? rawAvatar
        : '';

    return {
      fullName: safeField(parsed.fullName, 120, base.fullName),
      email: safeField(parsed.email, 160, base.email),
      phone: safeField(parsed.phone, 40, base.phone),
      whatsappAlt: safeField(parsed.whatsappAlt, 40, ''),
      preferredTierId: validZone.id,
      preferredLga,
      streetAddress: safeField(parsed.streetAddress, 250, base.streetAddress),
      powerSetup: safeField(parsed.powerSetup, 120, base.powerSetup),
      avatarDataUrl,
      updatedAt: safeField(parsed.updatedAt, 40, ''),
    };
  } catch {
    return base;
  }
}

export function loadUserProfile(): UserProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    return hydrateUserProfile(window.localStorage.getItem(PROFILE_STORAGE_KEY));
  } catch {
    return createDefaultProfile();
  }
}

export function saveUserProfile(profile: UserProfile): UserProfile {
  const sanitized = hydrateUserProfile(JSON.stringify(profile));
  const withTimestamp: UserProfile = {
    ...sanitized,
    updatedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(withTimestamp));
    } catch {
      // Ignore storage quota errors
    }
  }
  return withTimestamp;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ME';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
