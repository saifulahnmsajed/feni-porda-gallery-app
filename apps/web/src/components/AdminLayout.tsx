import React, { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Boxes,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  Receipt,
  Settings,
  ShoppingBag,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import { BUSINESS_INFO, type UserRole } from '@feni/shared';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from './UiStates';

interface NavItem {
  to: string;
  label: string;
  icon: any;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/admin', label: 'ড্যাশবোর্ড (Dashboard)', icon: LayoutDashboard, roles: ['owner', 'salesperson', 'inventory_staff'] },
  { to: '/admin/pos', label: 'কাউন্টার বিক্রয় (POS)', icon: Receipt, roles: ['owner', 'salesperson'] },
  { to: '/admin/orders', label: 'অনলাইন অর্ডার (Orders)', icon: PackageCheck, roles: ['owner', 'salesperson'] },
  { to: '/admin/products', label: 'পণ্য তালিকা (Catalog)', icon: ShoppingBag, roles: ['owner', 'inventory_staff'] },
  { to: '/admin/inventory', label: 'স্টক ইন ও ক্রয় (Inventory)', icon: Boxes, roles: ['owner', 'inventory_staff', 'salesperson'] },
  { to: '/admin/ledger', label: 'বাকি হিসাব (Due Ledger)', icon: BookOpen, roles: ['owner', 'salesperson'] },
  { to: '/admin/money', label: 'টাকা ও ক্যাশ (Money)', icon: Wallet, roles: ['owner', 'salesperson'] },
  { to: '/admin/reports', label: 'রিপোর্ট (Reports)', icon: BarChart3, roles: ['owner', 'salesperson', 'inventory_staff'] },
  { to: '/admin/settings', label: 'সেটিংস (Settings)', icon: Settings, roles: ['owner'] },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (loading) return <LoadingState />;
  if (!user || user.role === 'customer') {
    return <Navigate to="/admin/login" replace />;
  }

  const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-screen flex bg-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col bg-teal-950 text-teal-50 shrink-0 no-print">
        <div className="p-5 border-b border-teal-900">
          <div className="text-lg font-bold text-white">{BUSINESS_INFO.nameBn}</div>
          <div className="text-xs text-teal-300">স্টাফ ম্যানেজমেন্ট প্যানেল</div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active ? 'bg-teal-700 text-white shadow-sm' : 'text-teal-100 hover:bg-teal-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-teal-900 space-y-2 text-xs">
          <div className="font-semibold text-white">{user.name}</div>
          <div className="uppercase tracking-wider text-teal-300">{user.role}</div>
          <div className="flex gap-2 pt-2">
            <Link
              to="/"
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-teal-900 px-2.5 py-2 text-teal-100 hover:bg-teal-800"
            >
              <Store className="h-3.5 w-3.5" />
              শপ দেখুন
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-rose-900/60 px-2.5 py-2 text-rose-100 hover:bg-rose-800"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-72 bg-teal-950 text-teal-50 flex flex-col">
            <div className="p-4 border-b border-teal-900 flex items-center justify-between">
              <div>
                <div className="font-bold text-white">{BUSINESS_INFO.nameBn}</div>
                <div className="text-xs text-teal-300">{user.name} ({user.role})</div>
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} className="p-1.5 text-teal-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium ${
                      active ? 'bg-teal-700 text-white' : 'text-teal-100 hover:bg-teal-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t border-teal-900 flex gap-2">
              <Link to="/" className="flex-1 rounded-xl bg-teal-900 py-2.5 text-center text-xs font-semibold">
                কাস্টমার শপ
              </Link>
              <button
                type="button"
                onClick={logout}
                className="rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-semibold text-white"
              >
                লগআউট
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between no-print">
          <button
            type="button"
            aria-label="মেনু খুলুন"
            onClick={() => setDrawerOpen(true)}
            className="rounded-xl border border-slate-300 p-2 text-slate-700"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="font-bold text-teal-900 text-sm">{BUSINESS_INFO.nameBn} — Admin</div>
          <Link to="/admin/pos" className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white">
            POS
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}
