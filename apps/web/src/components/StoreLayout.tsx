import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  LayoutGrid,
  MapPin,
  MessageCircle,
  PackageSearch,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  WifiOff,
} from 'lucide-react';
import { BUSINESS_INFO, buildGeneralWhatsAppUrl } from '@feni/shared';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { resolveImageUrl } from '../lib/api';

export function StoreLayout({ children }: { children: React.ReactNode }) {
  const { totalItems } = useCart();
  const { user } = useAuth();
  const { isOnline } = useSettings();
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate(`/products${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 pb-20 md:pb-0">
      {/* Top Info Strip */}
      <div className="bg-teal-900 text-teal-50 text-xs py-1.5 px-4 no-print">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-teal-300" />
              {BUSINESS_INFO.addressBn} ({BUSINESS_INFO.addressEn})
            </span>
          </div>
          <div className="flex items-center gap-4">
            <a href={`tel:${BUSINESS_INFO.phone}`} className="inline-flex items-center gap-1 hover:text-white">
              <Phone className="h-3.5 w-3.5 text-teal-300" />
              {BUSINESS_INFO.phone}
            </a>
            <Link to="/admin" className="inline-flex items-center gap-1 text-teal-200 hover:text-white font-medium">
              <ShieldCheck className="h-3.5 w-3.5" />
              স্টাফ প্যানেল (Admin)
            </Link>
          </div>
        </div>
      </div>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-amber-600 text-white text-xs sm:text-sm py-2 px-4 text-center font-medium flex items-center justify-center gap-2 no-print">
          <WifiOff className="h-4 w-4" />
          আপনি অফলাইনে আছেন — সংরক্ষিত ক্যাটালগ দেখতে পারবেন, তবে অর্ডার কনফার্ম করতে ইন্টারনেট সংযোগ প্রয়োজন।
        </div>
      )}

      {/* Main Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur no-print">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={resolveImageUrl('/images/fb/logo.jpg')}
              alt={BUSINESS_INFO.nameBn}
              className="h-10 w-10 rounded-xl object-cover border border-teal-200 shadow-sm"
            />
            <div>
              <div className="text-base sm:text-lg font-bold text-teal-900 leading-tight">
                {BUSINESS_INFO.nameBn}
              </div>
              <div className="text-[11px] font-medium text-slate-500 leading-tight">
                {BUSINESS_INFO.nameEn}
              </div>
            </div>
          </Link>

          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-md relative">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ম্যাট্রেস, ফোম, বালিশ, পর্দা বা SKU খুঁজুন..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-4 pr-11 py-2 text-sm focus:border-teal-600 focus:bg-white"
            />
            <button
              type="submit"
              aria-label="খুঁজুন"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-teal-700 p-1.5 text-white hover:bg-teal-800"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/products"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800"
            >
              পণ্যসমূহ
            </Link>
            <Link
              to="/gallery"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800"
            >
              গ্যালারী (Photos)
            </Link>
            <Link
              to="/track"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800"
            >
              অর্ডার ট্র্যাক
            </Link>
            <Link
              to="/account"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <User className="h-4 w-4 text-teal-700" />
              <span className="hidden sm:inline">{user ? user.name.split(' ')[0] : 'অ্যাকাউন্ট'}</span>
            </Link>
            <Link
              to="/cart"
              className="relative inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-teal-800 shadow-sm"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">কার্ট</span>
              {totalItems > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1.5 text-xs font-bold text-slate-900">
                  {totalItems}
                </span>
              )}
            </Link>
          </nav>
        </div>

        {/* Mobile Search Bar */}
        <form onSubmit={handleSearch} className="md:hidden px-4 pb-3">
          <div className="relative">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম বা SKU দিয়ে খুঁজুন..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-3.5 pr-10 py-2 text-sm"
            />
            <button
              type="submit"
              aria-label="খুঁজুন"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-teal-700 p-1.5 text-white"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </form>
      </header>

      {/* Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="mt-12 border-t border-slate-200 bg-white py-8 px-4 no-print">
        <div className="mx-auto max-w-7xl grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm text-slate-600">
          <div>
            <h4 className="font-bold text-teal-900 text-base">{BUSINESS_INFO.nameBn}</h4>
            <p className="text-xs text-slate-500">{BUSINESS_INFO.nameEn} • {BUSINESS_INFO.proprietor}</p>
            <p className="mt-2">{BUSINESS_INFO.addressBn}</p>
            <p className="text-xs text-slate-500">{BUSINESS_INFO.addressEn}</p>
            <p className="mt-2 text-xs text-slate-600">{BUSINESS_INFO.taglineBn}</p>
          </div>
          <div>
            <h4 className="font-semibold text-slate-800 mb-2">গ্রাহক সেবা ও তথ্য</h4>
            <ul className="space-y-1.5">
              <li><Link to="/products" className="hover:text-teal-700">সকল পণ্য (All Products)</Link></li>
              <li><Link to="/track" className="hover:text-teal-700">অর্ডার ট্র্যাকিং (Track Order)</Link></li>
              <li><Link to="/account" className="hover:text-teal-700">আমার অর্ডার ও ঠিকানা</Link></li>
              <li><a href={BUSINESS_INFO.facebookUrl} target="_blank" rel="noreferrer" className="hover:text-teal-700">Facebook পেজ</a></li>
              <li><a href={BUSINESS_INFO.youtubeUrl} target="_blank" rel="noreferrer" className="hover:text-teal-700">YouTube চ্যানেল</a></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-slate-800 mb-2">যোগাযোগ ও পেমেন্ট</h4>
            <p>WhatsApp: <strong className="text-slate-900">{BUSINESS_INFO.phone}</strong></p>
            <p className="text-xs mt-0.5">শোরুম ফোন: {BUSINESS_INFO.secondaryPhones.join(' • ')}</p>
            <p className="text-xs mt-0.5">ইমেইল: {BUSINESS_INFO.email}</p>
            <p className="mt-1">bKash / Nagad / Cash on Delivery</p>
            <a
              href={buildGeneralWhatsAppUrl()}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp কাস্টমার কেয়ার
            </a>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href={buildGeneralWhatsAppUrl()}
        target="_blank"
        rel="noreferrer"
        aria-label="WhatsApp Customer Care"
        className="fixed bottom-20 md:bottom-6 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-emerald-700 transition no-print"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp সহায়তা</span>
      </a>

      {/* Persistent Mobile Bottom Navigation */}
      <nav
        aria-label="মোবাইল নেভিগেশন"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white grid grid-cols-5 py-1.5 no-print"
      >
        {[
          { to: '/', label: 'হোম', icon: Home },
          { to: '/products', label: 'পণ্য', icon: LayoutGrid },
          { to: '/cart', label: 'কার্ট', icon: ShoppingBag, badge: totalItems },
          { to: '/track', label: 'ট্র্যাক', icon: PackageSearch },
          { to: '/account', label: 'অ্যাকাউন্ট', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          const active = location.pathname === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`relative flex flex-col items-center justify-center py-1 text-[11px] font-semibold ${
                active ? 'text-teal-700' : 'text-slate-600'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {item.badge ? (
                <span className="absolute top-0 right-3 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-900">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
