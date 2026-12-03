import { FeniApiClient } from '@feni/shared';
import { STATIC_DEMO_PRODUCTS, STATIC_DEMO_SETTINGS } from './staticDemoData';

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

// On static GitHub Pages preview (no Node.js backend), serve read-only demo catalog & settings
export const api: FeniApiClient = IS_STATIC_DEMO
  ? (new Proxy(baseClient, {
      get(target, prop, receiver) {
        if (prop === 'getSettings') {
          return async () => STATIC_DEMO_SETTINGS;
        }
        if (prop === 'getProducts') {
          return async (params?: any) => {
            let list = [...STATIC_DEMO_PRODUCTS];
            if (params?.category && params.category !== 'all') {
              list = list.filter((p) => p.categoryId === params.category);
            }
            if (params?.featured) {
              list = list.filter((p) => p.featured);
            }
            if (params?.q) {
              const q = String(params.q).toLowerCase();
              list = list.filter(
                (p) =>
                  p.nameBn.toLowerCase().includes(q) ||
                  p.nameEn.toLowerCase().includes(q) ||
                  p.variants.some((v) => v.sku.toLowerCase().includes(q)),
              );
            }
            if (params?.size) {
              const s = String(params.size).toLowerCase();
              list = list.filter((p) => p.variants.some((v) => v.size.toLowerCase().includes(s)));
            }
            if (params?.grade) {
              const g = String(params.grade).toLowerCase();
              list = list.filter((p) => p.variants.some((v) => v.qualityGrade.toLowerCase() === g));
            }
            if (params?.inStock) {
              list = list.filter((p) => p.variants.some((v) => v.stockQty > 0));
            }
            if (params?.minPrice !== undefined || params?.maxPrice !== undefined) {
              list = list.filter((p) =>
                p.variants.some((v) => {
                  const eff = v.offerPrice ?? v.sellingPrice;
                  if (params.minPrice !== undefined && eff < Number(params.minPrice)) return false;
                  if (params.maxPrice !== undefined && eff > Number(params.maxPrice)) return false;
                  return true;
                }),
              );
            }
            if (params?.sort === 'price_asc') {
              list.sort(
                (a, b) =>
                  Math.min(...a.variants.map((v) => v.offerPrice ?? v.sellingPrice)) -
                  Math.min(...b.variants.map((v) => v.offerPrice ?? v.sellingPrice)),
              );
            } else if (params?.sort === 'price_desc') {
              list.sort(
                (a, b) =>
                  Math.min(...b.variants.map((v) => v.offerPrice ?? v.sellingPrice)) -
                  Math.min(...a.variants.map((v) => v.offerPrice ?? v.sellingPrice)),
              );
            }
            return { products: list };
          };
        }
        if (prop === 'getProductBySlug') {
          return async (slug: string) => {
            const product = STATIC_DEMO_PRODUCTS.find((p) => p.slug === slug || p.id === slug);
            if (!product) throw new Error('পণ্য পাওয়া যায়নি');
            return { product };
          };
        }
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
