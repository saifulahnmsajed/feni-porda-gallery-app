import { FeniApiClient } from '@feni/shared';

export const API_BASE_URL = (import.meta as any).env?.VITE_API_URL || '';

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

export const api = new FeniApiClient({
  baseUrl: API_BASE_URL,
  getToken: () => getStoredToken(),
});

export function resolveImageUrl(url?: string): string {
  if (!url) return '/images/products/orthopedic-mattress.svg';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/uploads/') && API_BASE_URL) {
    return `${API_BASE_URL}${url}`;
  }
  return url;
}
