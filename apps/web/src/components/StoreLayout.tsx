import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUp,
  Facebook,
  Home,
  LayoutGrid,
  Menu,
  MessageCircle,
  PackageSearch,
  Phone,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  WifiOff,
  X,
  Youtube,
} from 'lucide-react';
import { BUSINESS_INFO, buildGeneralWhatsAppUrl, formatBDT } from '@feni/shared';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { resolveImageUrl } from '../lib/api';

const CATEGORY_NAV = [
  { to: '/', label: 'হোম' },
  { to: '/products?category=curtain', label: 'পর্দা (Curtain)' },
  { to: '/products?category=sofa_cover', label: 'সোফার কাভার' },
  { to: '/products?category=sofa_mat', label: 'সোফার ম্যাট' },
  { to: '/products?category=mattress', label: 'ম্যাট্রেস' },
  { to: '/products?category=foam', label: 'ফোম' },
  { to: '/products?category=pillow', label: 'বালিশ' },
  { to: '/products?category=pillow_cover', label: 'বালিশের কাভার' },
  { to: '/products', label: 'সব পণ্য' },
  { to: '/track', label: 'অর্ডার ট্র্যাক' },
];

export function StoreLayout({ children }: { children: React.ReactNode }) {
  const { totalItems, subtotal } = useCart();
  const { user } = useAuth();
  const { isOnline } = useSettings();
  const [search, setSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate(`/products${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ''}`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-white pb-16 md:pb-0">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-amber-600 text-white text-xs sm:text-sm py-2 px-4 text-center font-medium flex items-center justify-center gap-2 no-print">
          <WifiOff className="h-4 w-4" />
          আপনি অফলাইনে আছেন — সংরক্ষিত ক্যাটালগ দেখতে পারবেন, তবে অর্ডার কনফার্ম করতে ইন্টারনেট সংযোগ প্রয়োজন।
        </div>
      )}

      {/* Two-Tier Sticky Header */}
      <header className="sticky top-0 z-30 bg-white shadow-sm no-print">
        {/* Upper White Bar */}
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img
              src={resolveImageUrl('/images/fb/logo.jpg')}
              alt={BUSINESS_INFO.nameBn}
              className="h-11 w-11 rounded-xl object-cover border border-teal-200 shadow-sm"
            />
            <div>
              <div className="text-base sm:text-xl font-extrabold text-teal-800 leading-tight">
                {BUSINESS_INFO.nameBn}
              </div>
              <div className="text-[11px] font-medium text-slate-500 leading-tight">
                {BUSINESS_INFO.nameEn} • {BUSINESS_INFO.phone}
              </div>
            </div>
          </Link>

          {/* Center Pill Search */}
          <form onSubmit={handleSearch} className="hidden md:flex flex-1 max-w-lg relative">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="পর্দা, ম্যাট্রেস, ফোম, বালিশ বা কোড খুঁজুন..."
              className="w-full rounded-full border border-slate-300 bg-slate-50 pl-5 pr-12 py-2.5 text-sm focus:border-teal-700 focus:bg-white"
            />
            <button
              type="submit"
              aria-label="খুঁজুন"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-teal-700 p-2 text-white hover:bg-teal-800"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <Link
              to="/account"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <User className="h-4 w-4 text-teal-700" />
              <span>{user ? user.name.split(' ')[0] : 'অ্যাকাউন্ট'}</span>
            </Link>

            <Link
              to="/admin"
              className="hidden lg:inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin
            </Link>

            <Link
              to="/cart"
              className="inline-flex items-center gap-2 rounded-full bg-teal-700 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-teal-800 shadow-sm"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>CART / {formatBDT(subtotal)}</span>
              {totalItems > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-400 px-1.5 text-[11px] font-extrabold text-slate-900">
                  {totalItems}
                </span>
              )}
            </Link>

            <button
              type="button"
              aria-label="মেনু"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="md:hidden rounded-xl border border-slate-300 p-2 text-teal-800"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Lower Deep-Teal Category Navigation Bar (Desktop) */}
        <nav aria-label="প্রধান মেনু" className="hidden md:block bg-teal-800 text-white">
          <div className="mx-auto max-w-7xl px-4 flex flex-wrap items-center gap-0.5">
            {CATEGORY_NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="whitespace-nowrap px-3 py-2.5 text-xs font-semibold hover:bg-teal-700 transition"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>

        {/* Mobile Search + Dropdown Menu */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নাম বা SKU কোড দিয়ে খুঁজুন..."
              className="w-full rounded-full border border-slate-300 bg-slate-50 pl-4 pr-10 py-2 text-xs"
            />
            <button
              type="submit"
              aria-label="খুঁজুন"
              className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full bg-teal-700 p-1.5 text-white"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </form>
          {mobileMenuOpen && (
            <div className="mt-2 grid grid-cols-2 gap-1.5 pb-2">
              {CATEGORY_NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-900"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
              >
                Admin Panel
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 bg-slate-50/60">{children}</main>

      {/* Social & Direct Call Banner */}
      <section className="border-t border-slate-200 bg-white py-8 px-4 text-center no-print">
        <div className="mx-auto max-w-4xl">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600 mb-4">
            আমাদের সাথে যুক্ত থাকুন ও সরাসরি অর্ডার করুন
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a
              href={BUSINESS_INFO.facebookUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Facebook"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow hover:scale-105 transition"
            >
              <Facebook className="h-6 w-6" />
            </a>
            <a
              href={BUSINESS_INFO.youtubeUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="YouTube"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow hover:scale-105 transition"
            >
              <Youtube className="h-6 w-6" />
            </a>
            <a
              href={buildGeneralWhatsAppUrl()}
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow hover:scale-105 transition"
            >
              <MessageCircle className="h-6 w-6" />
            </a>
            <a
              href={`tel:${BUSINESS_INFO.phone}`}
              aria-label="Call Showroom"
              className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-700 text-white shadow hover:scale-105 transition"
            >
              <Phone className="h-6 w-6" />
            </a>
          </div>
        </div>
      </section>

      {/* Dark Charcoal 4-Column Footer */}
      <footer className="bg-slate-900 text-slate-300 pt-10 pb-6 px-4 no-print">
        <div className="mx-auto max-w-7xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs sm:text-sm pb-8 border-b border-slate-800">
          <div>
            <h4 className="font-bold text-white uppercase tracking-wide mb-3">ABOUT US</h4>
            <p className="font-semibold text-teal-300">{BUSINESS_INFO.nameBn} ({BUSINESS_INFO.nameEn})</p>
            <p className="text-xs text-slate-400 mt-1">Proprietor: {BUSINESS_INFO.proprietor}</p>
            <p className="mt-2 text-xs text-slate-400 leading-relaxed">{BUSINESS_INFO.taglineBn}</p>
          </div>

          <div>
            <h4 className="font-bold text-white uppercase tracking-wide mb-3">INFORMATION</h4>
            <ul className="space-y-2 text-xs">
              <li><Link to="/products" className="hover:text-white">সব পণ্য (All Products)</Link></li>
              <li><Link to="/products?category=curtain" className="hover:text-white">পর্দা কালেকশন (Curtains)</Link></li>
              <li><Link to="/track" className="hover:text-white">অর্ডার ট্র্যাকিং (Track Order)</Link></li>
              <li><Link to="/account" className="hover:text-white">আমার অ্যাকাউন্ট (My Account)</Link></li>
              <li><Link to="/cart" className="hover:text-white">শপিং কার্ট (Cart)</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-white uppercase tracking-wide mb-3">OUR LOCATION</h4>
            <p className="text-xs text-slate-300 leading-relaxed">{BUSINESS_INFO.addressBn}</p>
            <p className="text-[11px] text-slate-400 mt-1">{BUSINESS_INFO.addressEn}</p>
            <p className="text-xs mt-2">WhatsApp: <strong className="text-white">{BUSINESS_INFO.phone}</strong></p>
            <p className="text-xs mt-0.5">ফোন: {BUSINESS_INFO.secondaryPhones.join(' • ')}</p>
            <p className="text-xs mt-0.5">{BUSINESS_INFO.email}</p>
          </div>

          <div>
            <h4 className="font-bold text-white uppercase tracking-wide mb-3">PAYMENT METHODS</h4>
            <div className="flex flex-wrap gap-2">
              <span className="rounded bg-slate-800 border border-slate-700 px-2.5 py-1 text-[11px] font-bold text-white">
                CASH ON DELIVERY
              </span>
              <span className="rounded bg-pink-700 px-2.5 py-1 text-[11px] font-bold text-white">
                bKash
              </span>
              <span className="rounded bg-orange-600 px-2.5 py-1 text-[11px] font-bold text-white">
                Nagad
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-3">
              bKash Merchant: <span className="font-mono font-bold text-white">{BUSINESS_INFO.demoPaymentNumber}</span>
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-7xl pt-5 text-center text-xs text-slate-500">
          Copyright © {new Date().getFullYear()} {BUSINESS_INFO.nameBn} ({BUSINESS_INFO.nameEn}) • All Rights Reserved
        </div>
      </footer>

      {/* Floating WhatsApp Button (Bottom Left) */}
      <a
        href={buildGeneralWhatsAppUrl()}
        target="_blank"
        rel="noreferrer"
        aria-label="WhatsApp Customer Care"
        className="fixed bottom-20 md:bottom-6 left-4 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-lg hover:bg-emerald-700 transition no-print"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>

      {/* Go To Top Button (Bottom Right) */}
      <button
        type="button"
        aria-label="উপরে যান"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        className="fixed bottom-20 md:bottom-6 right-4 z-40 flex h-10 w-10 items-center justify-center rounded-full bg-slate-800/80 text-white shadow-lg hover:bg-slate-900 transition no-print"
      >
        <ArrowUp className="h-4 w-4" />
      </button>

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
