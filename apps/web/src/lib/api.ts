import { FeniApiClient } from '@feni/shared';
import { getStaticDemoHandler } from './staticAdminDemo';

export const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || '';
export const IS_STATIC_DEMO = (import.meta as any).env?.VITE_STATIC_DEMO === 'true';

const TOKEN_KEY = 'feni_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const baseClient = new FeniApiClient({
  baseUrl: API_BASE_URL,
  getToken: () => getStoredToken(),
});

// On static GitHub Pages / PWA preview (no Node.js backend), serve full in-memory demo storefront & admin panel
export const api: FeniApiClient = IS_STATIC_DEMO
  ? (new Proxy(baseClient, {
      get(target, prop, receiver) {
        const handler = getStaticDemoHandler(prop, getStoredToken);
        if (handler) return handler;
        return Reflect.get(target, prop, receiver);
      },
    }) as FeniApiClient)
  : baseClient;

export function resolveImageUrl(url?: string): string {
  const base = ((import.meta as any).env?.BASE_URL || '/').replace(/\/$/, '');
  if (!url) return `${base}/images/products/orthopedic-mattress.svg`;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/uploads/') && API_BASE_URL) {
    return `${API_BASE_URL}${url}`;
  }
  if (url.startsWith('/images/')) {
    return `${base}${url}`;
  }
  return url;
}
