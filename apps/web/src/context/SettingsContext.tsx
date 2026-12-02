import React, { createContext, useContext, useEffect, useState } from 'react';
import { BUSINESS_INFO, DEFAULT_DELIVERY_AREAS, type ShopSettings } from '@feni/shared';
import { api } from '../lib/api';

interface SettingsContextValue {
  settings: ShopSettings;
  isOnline: boolean;
  refreshSettings: () => Promise<void>;
}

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

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<ShopSettings>(FALLBACK_SETTINGS);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  async function refreshSettings() {
    try {
      const data = await api.getSettings();
      setSettings(data);
    } catch {
      // keep cached/fallback settings offline
    }
  }

  useEffect(() => {
    refreshSettings();
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, isOnline, refreshSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
