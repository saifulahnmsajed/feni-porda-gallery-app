import React, { useEffect, useState } from 'react';
import { Download, Edit3, Plus, Search, Upload } from 'lucide-react';
import { CATEGORIES, formatBDT, type Product, type ProductStatus } from '@feni/shared';
import { API_BASE_URL, api, getStoredToken } from '../../lib/api';
import { ErrorBanner, LoadingState, SuccessBanner } from '../../components/UiStates';

export function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Form State
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [categoryId, setCategoryId] = useState('mattress');
  const [status, setStatus] = useState<ProductStatus>('active');
  const [featured, setFeatured] = useState(false);
  const [descBn, setDescBn] = useState('');
  const [imagesText, setImagesText] = useState('/images/products/orthopedic-mattress.svg');
  const [variants, setVariants] = useState<
    Array<{
      id?: string;
      sku: string;
      size: string;
      qualityGrade: string;
      materialOrColor: string;
      purchaseCost: number;
      sellingPrice: number;
      offerPrice: string;
      stockQty: number;
      lowStockThreshold: number;
      isActive: boolean;
    }>
  >([]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await api.getProducts({
        includeAll: true,
        q: q || undefined,
        category: category !== 'all' ? category : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      setProducts(res.products);
    } catch (err: any) {
      setError(err.message || 'পণ্য লোড ব্যর্থ হয়েছে');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [category, statusFilter]);

  function openNew() {
    setEditing(null);
    setNameBn('');
    setNameEn('');
    setCategoryId('mattress');
    setStatus('active');
    setFeatured(false);
    setDescBn('');
    setImagesText('/images/products/orthopedic-mattress.svg');
    setVariants([
      {
        sku: `FPG-${Math.floor(1000 + Math.random() * 9000)}`,
        size: '6x7 ft',
        qualityGrade: 'Premium',
        materialOrColor: '',
        purchaseCost: 0,
        sellingPrice: 1000,
        offerPrice: '',
        stockQty: 0,
        lowStockThreshold: 3,
        isActive: true,
      },
    ]);
    setShowForm(true);
  }

  function openEdit(p: Product) {
    setEditing(p);
    setNameBn(p.nameBn);
    setNameEn(p.nameEn);
    setCategoryId(p.categoryId);
    setStatus(p.status);
    setFeatured(p.featured);
    setDescBn(p.descriptionBn);
    setImagesText(p.images.join(', '));
    setVariants(
      p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        qualityGrade: v.qualityGrade,
        materialOrColor: v.materialOrColor || '',
        purchaseCost: v.purchaseCost ?? 0,
        sellingPrice: v.sellingPrice,
        offerPrice: v.offerPrice ? String(v.offerPrice) : '',
        stockQty: v.stockQty,
        lowStockThreshold: v.lowStockThreshold,
        isActive: v.isActive,
      })),
    );
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const payload = {
        categoryId,
        nameBn,
        nameEn,
        descriptionBn: descBn,
        descriptionEn: nameEn,
        images: imagesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        status,
        featured,
        variants: variants.map((v) => ({
          ...(v.id ? { id: v.id } : {}),
          sku: v.sku,
          size: v.size,
          qualityGrade: v.qualityGrade,
          materialOrColor: v.materialOrColor || null,
          purchaseCost: Number(v.purchaseCost),
          sellingPrice: Number(v.sellingPrice),
          offerPrice: v.offerPrice ? Number(v.offerPrice) : null,
          stockQty: Number(v.stockQty),
          lowStockThreshold: Number(v.lowStockThreshold),
          isActive: v.isActive,
        })),
      };
      await api.saveProduct(payload, editing?.id);
      setShowForm(false);
      setSuccess(editing ? 'পণ্য আপডেট হয়েছে' : 'নতুন পণ্য যোগ হয়েছে');
      load();
    } catch (err: any) {
      setError(err.message || 'সংরক্ষণ করা যায়নি');
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadImage(file, file.name);
      setImagesText((prev) => (prev.trim() ? `${prev.trim()}, ${res.url}` : res.url));
    } catch (err: any) {
      setError(err.message || 'ছবি আপলোড ব্যর্থ হয়েছে');
    }
  }

  async function handleCsvExport() {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/api/admin/products/export-csv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'feni-porda-catalog.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleCsvImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const res = await api.importProductsCsv(text);
      setSuccess(`CSV ইমপোর্ট সম্পন্ন: ${res.created} নতুন, ${res.updated} আপডেট।`);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">পণ্য ক্যাটালগ ও ভ্যারিয়েন্ট (Catalog)</h1>
          <p className="text-xs text-slate-500">ক্রয় মূল্য (Purchase Cost), বিক্রয় মূল্য, SKU এবং Draft/Active/Archived অবস্থা</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCsvExport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            CSV এক্সপোর্ট
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50">
            <Upload className="h-4 w-4" />
            CSV ইমপোর্ট
            <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
          </label>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            নতুন পণ্য যোগ করুন
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {success && <SuccessBanner message={success} />}

      {/* Filter bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="নাম বা SKU খুঁজুন..."
            className="w-full rounded-xl border border-slate-300 pl-3 pr-9 py-2 text-sm"
          />
          <button type="button" onClick={load} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500">
            <Search className="h-4 w-4" />
          </button>
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">সব ক্যাটাগরি</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.nameBn}</option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="all">সব স্ট্যাটাস</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="p-3.5">পণ্য (Product)</th>
                <th className="p-3.5">অবস্থা</th>
                <th className="p-3.5">SKU / ভ্যারিয়েন্ট</th>
                <th className="p-3.5">ক্রয় মূল্য (Cost)</th>
                <th className="p-3.5">বিক্রয় মূল্য</th>
                <th className="p-3.5">মজুদ (Stock)</th>
                <th className="p-3.5 text-right">একশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="p-3.5">
                    <div className="font-bold text-slate-900">{p.nameBn}</div>
                    <div className="text-xs text-slate-500">{p.nameEn}</div>
                  </td>
                  <td className="p-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        p.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.status === 'draft'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="p-3.5 text-xs">
                    {p.variants.map((v) => (
                      <div key={v.id} className="py-0.5 font-mono">
                        {v.sku} <span className="text-slate-500">({v.size})</span>
                      </div>
                    ))}
                  </td>
                  <td className="p-3.5 text-xs">
                    {p.variants.map((v) => (
                      <div key={v.id} className="py-0.5">{formatBDT(v.purchaseCost)}</div>
                    ))}
                  </td>
                  <td className="p-3.5 text-xs font-semibold">
                    {p.variants.map((v) => (
                      <div key={v.id} className="py-0.5 text-teal-800">
                        {formatBDT(v.offerPrice ?? v.sellingPrice)}
                      </div>
                    ))}
                  </td>
                  <td className="p-3.5 text-xs">
                    {p.variants.map((v) => (
                      <div
                        key={v.id}
                        className={`py-0.5 font-bold ${
                          v.stockQty === 0
                            ? 'text-rose-600'
                            : v.stockQty <= v.lowStockThreshold
                              ? 'text-amber-600'
                              : 'text-slate-800'
                        }`}
                      >
                        {v.stockQty} পিস
                      </div>
                    ))}
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      এডিট
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Form */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl space-y-4 my-8 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editing ? 'পণ্য সম্পাদনা (Edit Product)' : 'নতুন পণ্য যোগ (New Product)'}
              </h2>
              <button type="button" onClick={() => setShowForm(false)} className="text-sm text-slate-500">
                বন্ধ করুন ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">বাংলা নাম *</label>
                <input
                  required
                  value={nameBn}
                  onChange={(e) => setNameBn(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">English Name *</label>
                <input
                  required
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">ক্যাটাগরি</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">অবস্থা (Status)</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ProductStatus)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="active">Active (ক্রেতারা দেখবে)</option>
                  <option value="draft">Draft (গোপন)</option>
                  <option value="archived">Archived (আর্কাইভড)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">বিবরণ (Description)</label>
              <textarea
                rows={2}
                value={descBn}
                onChange={(e) => setDescBn(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs font-semibold mb-1">ছবির URL (কমা দিয়ে একাধিক)</label>
                <input
                  value={imagesText}
                  onChange={(e) => setImagesText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <label className="cursor-pointer rounded-xl border border-teal-300 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
                ছবি আপলোড
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
              হোমপেজে ফিচার্ড হিসেবে দেখান (Featured)
            </label>

            <div className="border-t border-slate-200 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">ভ্যারিয়েন্ট ও SKU</h3>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((prev) => [
                      ...prev,
                      {
                        sku: `FPG-${Math.floor(1000 + Math.random() * 9000)}`,
                        size: '5x7 ft',
                        qualityGrade: 'Standard',
                        materialOrColor: '',
                        purchaseCost: 0,
                        sellingPrice: 1000,
                        offerPrice: '',
                        stockQty: 0,
                        lowStockThreshold: 3,
                        isActive: true,
                      },
                    ])
                  }
                  className="text-xs font-bold text-teal-700 hover:underline"
                >
                  + ভ্যারিয়েন্ট যোগ করুন
                </button>
              </div>

              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <input
                    required
                    placeholder="SKU"
                    value={v.sku}
                    onChange={(e) => setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x)))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono"
                  />
                  <input
                    required
                    placeholder="Size (6x7 ft)"
                    value={v.size}
                    onChange={(e) => setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, size: e.target.value } : x)))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                  />
                  <input
                    required
                    placeholder="Grade"
                    value={v.qualityGrade}
                    onChange={(e) => setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, qualityGrade: e.target.value } : x)))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                  />
                  <input
                    placeholder="Material/Color"
                    value={v.materialOrColor}
                    onChange={(e) => setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, materialOrColor: e.target.value } : x)))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                  />
                  <div>
                    <span className="text-[10px] text-slate-500">Cost (৳)</span>
                    <input
                      type="number"
                      min={0}
                      value={v.purchaseCost}
                      onChange={(e) => setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, purchaseCost: Number(e.target.value) } : x)))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500">Sell Price (৳)</span>
                    <input
                      type="number"
                      min={1}
                      value={v.sellingPrice}
                      onChange={(e) => setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, sellingPrice: Number(e.target.value) } : x)))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500">Offer Price</span>
                    <input
                      type="number"
                      value={v.offerPrice}
                      onChange={(e) => setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, offerPrice: e.target.value } : x)))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-500">Initial Stock (পিস)</span>
                    <input
                      type="number"
                      min={0}
                      disabled={Boolean(v.id)}
                      value={v.stockQty}
                      onChange={(e) => setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, stockQty: Number(e.target.value) } : x)))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 disabled:bg-slate-200"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-bold text-white hover:bg-teal-800"
              >
                সংরক্ষণ করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
