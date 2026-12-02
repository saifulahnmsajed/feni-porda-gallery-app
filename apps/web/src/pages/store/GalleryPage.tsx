import { useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { BUSINESS_INFO, buildGeneralWhatsAppUrl } from '@feni/shared';
import { FB_GALLERY_PHOTOS } from '../../lib/fbGallery';
import { resolveImageUrl } from '../../lib/api';

export function GalleryPage() {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            পর্দা সেকশন ফটো গ্যালারী ({FB_GALLERY_PHOTOS.length}টি পর্দার ছবি)
          </h1>
          <p className="text-sm text-slate-500">
            {BUSINESS_INFO.nameBn} — দেশী-বিদেশী, চায়না ডিজাইনার ও সিল্ক নেট ঝালর পর্দার আসল কালেকশন
          </p>
        </div>
        <a
          href={buildGeneralWhatsAppUrl('আসসালামু আলাইকুম, গ্যালারী থেকে একটি পণ্যের ছবি সম্পর্কে জানতে চাই।')}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-4 w-4" />
          ছবি পাঠিয়ে দাম জানুন (WhatsApp)
        </a>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {FB_GALLERY_PHOTOS.map((src, idx) => (
          <button
            key={src}
            type="button"
            onClick={() => setSelected(src)}
            className="group relative aspect-square overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm hover:border-teal-500 transition"
          >
            <img
              src={resolveImageUrl(src)}
              alt={`Feni Porda Gallery #${idx + 1}`}
              loading="lazy"
              className="h-full w-full object-cover group-hover:scale-105 transition duration-300"
            />
            <span className="absolute bottom-1.5 right-1.5 rounded bg-slate-900/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              #{idx + 1}
            </span>
          </button>
        ))}
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          onClick={() => setSelected(null)}
        >
          <div className="relative max-w-3xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute -top-10 right-0 rounded-full bg-white/20 p-2 text-white hover:bg-white/30"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={resolveImageUrl(selected)}
              alt="Full preview"
              className="w-full max-h-[80vh] object-contain rounded-2xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
}
