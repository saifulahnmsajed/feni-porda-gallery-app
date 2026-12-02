import React from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { IS_STATIC_DEMO } from './lib/api';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { SettingsProvider } from './context/SettingsContext';
import { StoreLayout } from './components/StoreLayout';
import { AdminLayout } from './components/AdminLayout';

import { HomePage } from './pages/store/HomePage';
import { ProductsPage } from './pages/store/ProductsPage';
import { ProductDetailPage } from './pages/store/ProductDetailPage';
import { CartPage } from './pages/store/CartPage';
import { CheckoutPage } from './pages/store/CheckoutPage';
import { TrackOrderPage } from './pages/store/TrackOrderPage';
import { AccountPage } from './pages/store/AccountPage';
import { OfflinePage } from './pages/store/OfflinePage';
import { GalleryPage } from './pages/store/GalleryPage';

import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminInventoryPage } from './pages/admin/AdminInventoryPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminPosPage } from './pages/admin/AdminPosPage';
import { AdminLedgerPage } from './pages/admin/AdminLedgerPage';
import { AdminMoneyPage } from './pages/admin/AdminMoneyPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { InvoicePage } from './pages/admin/InvoicePage';

export function App() {
  const Router = IS_STATIC_DEMO ? HashRouter : BrowserRouter;
  return (
    <SettingsProvider>
      <AuthProvider>
        <CartProvider>
          <Router>
            <Routes>
              {/* Storefront Routes */}
              <Route path="/" element={<StoreLayout><HomePage /></StoreLayout>} />
              <Route path="/products" element={<StoreLayout><ProductsPage /></StoreLayout>} />
              <Route path="/products/:slug" element={<StoreLayout><ProductDetailPage /></StoreLayout>} />
              <Route path="/cart" element={<StoreLayout><CartPage /></StoreLayout>} />
              <Route path="/checkout" element={<StoreLayout><CheckoutPage /></StoreLayout>} />
              <Route path="/track" element={<StoreLayout><TrackOrderPage /></StoreLayout>} />
              <Route path="/orders/:orderRef" element={<StoreLayout><TrackOrderPage /></StoreLayout>} />
              <Route path="/account" element={<StoreLayout><AccountPage /></StoreLayout>} />
              <Route path="/gallery" element={<StoreLayout><GalleryPage /></StoreLayout>} />
              <Route path="/offline" element={<StoreLayout><OfflinePage /></StoreLayout>} />

              {/* Invoice Print Route */}
              <Route path="/admin/invoice/:type/:id" element={<InvoicePage />} />

              {/* Admin Routes */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin" element={<AdminLayout><AdminDashboardPage /></AdminLayout>} />
              <Route path="/admin/products" element={<AdminLayout><AdminProductsPage /></AdminLayout>} />
              <Route path="/admin/inventory" element={<AdminLayout><AdminInventoryPage /></AdminLayout>} />
              <Route path="/admin/orders" element={<AdminLayout><AdminOrdersPage /></AdminLayout>} />
              <Route path="/admin/pos" element={<AdminLayout><AdminPosPage /></AdminLayout>} />
              <Route path="/admin/ledger" element={<AdminLayout><AdminLedgerPage /></AdminLayout>} />
              <Route path="/admin/money" element={<AdminLayout><AdminMoneyPage /></AdminLayout>} />
              <Route path="/admin/reports" element={<AdminLayout><AdminReportsPage /></AdminLayout>} />
              <Route path="/admin/settings" element={<AdminLayout><AdminSettingsPage /></AdminLayout>} />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Router>
        </CartProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}

export default App;
