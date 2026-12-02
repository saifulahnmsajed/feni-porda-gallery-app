import { Link } from 'react-router-dom';
import { WifiOff } from 'lucide-react';

export function OfflinePage() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <WifiOff className="mx-auto h-12 w-12 text-amber-600" />
        <h1 className="mt-4 text-xl font-bold text-slate-900">ইন্টারনেট সংযোগ নেই (Offline)</h1>
        <p className="mt-2 text-sm text-slate-600">
          আপনার ডিভাইসটি বর্তমানে অফলাইনে আছে। আপনি পূর্বে ভিজিট করা ক্যাটালগ দেখতে পারেন, তবে চেকআউট করতে ইন্টারনেট সংযোগ প্রয়োজন।
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/products" className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white">
            সংরক্ষিত ক্যাটালগ দেখুন
          </Link>
        </div>
      </div>
    </div>
  );
}
