import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  BUSINESS_INFO,
  DEFAULT_DELIVERY_AREAS,
  type CartItem,
  type ShopSettings,
  type UserProfile,
} from '@feni/shared';
import { getMobileToken, mobileApi, setMobileToken } from '../lib/api';

const CART_KEY = 'feni_mobile_cart_v1';

const FALLBACK_SETTINGS: ShopSettings = {
  shopNameBn: BUSINESS_INFO.nameBn,
  shopNameEn: BUSINESS_INFO.nameEn,
  addressBn: BUSINESS_INFO.addressBn,
  addressEn: BUSINESS_INFO.addressEn,
  phone: BUSINESS_INFO.phone,
  whatsappNumber: BUSINESS_INFO.phone,
  paymentNumber: BUSINESS_INFO.demoPaymentNumber,
  paymentAccountType: 'Personal',
  enabledPaymentMethods: ['cod', 'bkash', 'nagad'],
  deliveryAreas: [...DEFAULT_DELIVERY_AREAS],
  maxSalespersonDiscountPercent: 15,
};

interface MobileContextValue {
  user: UserProfile | null;
  settings: ShopSettings;
  cart: CartItem[];
  totalItems: number;
  subtotal: number;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: { name: string; phone: string; email?: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (item: CartItem) => void;
  updateQty: (variantId: string, qty: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
}

const MobileContext = createContext<MobileContextValue | null>(null);

export function MobileAppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<ShopSettings>(FALLBACK_SETTINGS);
  const [cart, setCart] = useState<CartItem[]>([]);

  useEffect(() => {
    mobileApi.getSettings().then(setSettings).catch(() => {});
    AsyncStorage.getItem(CART_KEY)
      .then((raw) => {
        if (raw) setCart(JSON.parse(raw));
      })
      .catch(() => {});
    getMobileToken()
      .then((tok) => {
        if (tok) return mobileApi.getMe().then((r) => setUser(r.user));
      })
      .catch(() => setMobileToken(null));
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(CART_KEY, JSON.stringify(cart)).catch(() => {});
  }, [cart]);

  async function login(identifier: string, password: string) {
    const res = await mobileApi.loginWithPassword(identifier, password);
    await setMobileToken(res.token);
    setUser(res.user);
  }

  async function register(payload: { name: string; phone: string; email?: string; password: string }) {
    const res = await mobileApi.registerCustomer(payload);
    await setMobileToken(res.token);
    setUser(res.user);
  }

  async function logout() {
    await setMobileToken(null);
    setUser(null);
  }

  function addToCart(item: CartItem) {
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === item.variantId);
      if (existing) {
        return prev.map((i) =>
          i.variantId === item.variantId ? { ...i, qty: i.qty + item.qty, unitPrice: item.unitPrice } : i,
        );
      }
      return [...prev, item];
    });
  }

  function updateQty(variantId: string, qty: number) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.variantId !== variantId));
    } else {
      setCart((prev) => prev.map((i) => (i.variantId === variantId ? { ...i, qty } : i)));
    }
  }

  function removeFromCart(variantId: string) {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  }

  function clearCart() {
    setCart([]);
  }

  const totalItems = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);

  return (
    <MobileContext.Provider
      value={{
        user,
        settings,
        cart,
        totalItems,
        subtotal,
        login,
        register,
        logout,
        addToCart,
        updateQty,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </MobileContext.Provider>
  );
}

export function useMobileApp() {
  const ctx = useContext(MobileContext);
  if (!ctx) throw new Error('useMobileApp must be used inside MobileAppProvider');
  return ctx;
}
