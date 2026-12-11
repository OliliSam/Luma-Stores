import type { ActiveView } from '../types/store';

export interface ParsedRoute {
  view: ActiveView;
  scrollTo?: string;
}

export const VIEW_TITLES: Record<ActiveView, string> = {
  store: 'Luma Stores | Home Appliances & Inverter-Ready Living in Nigeria',
  buyer: 'Buyer Portal | Luma Stores',
  seller: 'Merchant Portal | Luma Stores',
  admin: 'Store Operations Admin | Luma Stores',
  me: 'Member Profile | Luma Stores',
  privacy: 'Privacy Policy | Luma Stores',
  terms: 'Terms of Use | Luma Stores',
  accessibility: 'Accessibility Statement | Luma Stores',
  not_found: 'Page Not Found | Luma Stores',
};

const PATH_TO_VIEW: Record<string, ParsedRoute> = {
  '/': { view: 'store' },
  '/index.html': { view: 'store' },
  '/showroom': { view: 'store', scrollTo: 'catalog' },
  '/hubs': { view: 'store', scrollTo: 'hubs' },
  '/buyer': { view: 'buyer' },
  '/seller': { view: 'seller' },
  '/merchant': { view: 'seller' },
  '/admin': { view: 'admin' },
  '/me': { view: 'me' },
  '/privacy': { view: 'privacy' },
  '/privacy-policy': { view: 'privacy' },
  '/terms': { view: 'terms' },
  '/terms-of-use': { view: 'terms' },
  '/accessibility': { view: 'accessibility' },
};

export function parseRoute(pathname: string, hash = ''): ParsedRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  if (cleanPath === '/') {
    if (hash === '#buyer') return { view: 'buyer' };
    if (hash === '#seller') return { view: 'seller' };
    if (hash === '#admin') return { view: 'admin' };
    if (hash === '#me') return { view: 'me' };
    if (hash === '#catalog' || hash === '#showroom') return { view: 'store', scrollTo: 'catalog' };
    if (hash === '#hubs') return { view: 'store', scrollTo: 'hubs' };
  }
  return PATH_TO_VIEW[cleanPath.toLowerCase()] ?? { view: 'not_found' };
}

export function getPathForView(view: ActiveView, scrollTo?: string): string {
  if (view === 'store') {
    if (scrollTo === 'catalog') return '/showroom';
    if (scrollTo === 'hubs') return '/#hubs';
    return '/';
  }
  if (view === 'not_found') return '/404';
  return `/${view}`;
}
