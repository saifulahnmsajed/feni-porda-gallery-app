import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CATEGORIES, formatBDT, type Product, type ProductStatus } from '@feni/shared';
import { API_BASE_URL, api, getStoredToken, resolveImageUrl } from '../../lib/api';
import { ConfirmModal, ErrorBanner, LoadingState, SuccessBanner } from '../../components/UiStates';

const PAGE_SIZE = 25;

export function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Form State
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [categoryId, setCategoryId] = useState('curtain');
  const [status, setStatus] = useState<ProductStatus>('active');
  const [featured, setFeatured] = useState(false);
  const [descBn, setDescBn] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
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
      setPage(1);
      setSelectedIds([]);
    } catch (err: any) {
      setError(err.message || 'পণ্য লোড ব্যর্থ হয়েছে');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [category, statusFilter]);

  const filteredProducts = lowStockOnly
    ? products.filter((p) => p.variants.some((v) => v.stockQty <= v.lowStockThreshold))
    : products;

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const paginated = filteredProducts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const activeCount = products.filter((p) => p.status === 'active').length;
  const draftCount = products.filter((p) => p.status === 'draft').length;
  const lowStockCount = products.filter((p) =>
    p.variants.some((v) => v.stockQty <= v.lowStockThreshold),
  ).length;

  function openNew() {
    setEditing(null);
    setNameBn('');
    setNameEn('');
    setCategoryId('curtain');
    setStatus('active');
    setFeatured(false);
    setDescBn('');
    setImages(['/images/fb/curtain-col-1.jpg']);
    setNewImageUrl('');
    setVariants([
      {
        sku: `FPG-${Math.floor(1000 + Math.random() * 9000)}`,
        size: '5x7 ft',
        qualityGrade: 'Premium',
        materialOrColor: '',
        purchaseCost: 0,
        sellingPrice: 1000,
        offerPrice: '',
        stockQty: 10,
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
    setImages(p.images);
    setNewImageUrl('');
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
        images,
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

  async function handleQuickToggle(p: Product, patch: { status?: ProductStatus; featured?: boolean }) {
    setError('');
    try {
      const res = await api.quickUpdateProduct(p.id, patch);
      setProducts((prev) => prev.map((item) => (item.id === p.id ? res.product : item)));
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleBulkStatus(targetStatus: ProductStatus) {
    if (selectedIds.length === 0) return;
    setError('');
    setSuccess('');
    try {
      const res = await api.bulkUpdateProductStatus(selectedIds, targetStatus);
      setSuccess(`${res.updated}টি পণ্যের অবস্থা "${targetStatus}" করা হয়েছে।`);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setError('');
    setSuccess('');
    try {
      const res = await api.deleteOrArchiveProduct(deleteTarget.id);
      setDeleteTarget(null);
      setSuccess(res.message);
      load();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadImage(file, file.name);
      setImages((prev) => [...prev, res.url]);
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

  function toggleSelectAllOnPage() {
    const pageIds = paginated.map((p) => p.id);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">পণ্য ব্যবস্থাপনা (Product Management)</h1>
          <p className="text-xs text-slate-500">
            মোট পণ্য: <strong>{products.length}</strong> • Active: <strong>{activeCount}</strong> • Draft: <strong>{draftCount}</strong> • কম স্টক: <strong className="text-amber-700">{lowStockCount}</strong>
          </p>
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

      {/* Filter & Bulk Action Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap gap-3 items-center">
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
          <button
            type="button"
            onClick={() => {
              setLowStockOnly((v) => !v);
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
              lowStockOnly
                ? 'border-amber-500 bg-amber-50 text-amber-900'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            কম স্টক ({lowStockCount})
          </button>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-teal-50 border border-teal-200 px-3.5 py-2 text-xs">
            <span className="font-bold text-teal-900">{selectedIds.length}টি পণ্য নির্বাচিত হয়েছে</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleBulkStatus('active')}
                className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white"
              >
                সব Active করুন
              </button>
              <button
                type="button"
                onClick={() => handleBulkStatus('draft')}
                className="rounded-lg bg-amber-600 px-3 py-1 font-bold text-white"
              >
                Draft করুন
              </button>
              <button
                type="button"
                onClick={() => handleBulkStatus('archived')}
                className="rounded-lg bg-slate-700 px-3 py-1 font-bold text-white"
              >
                Archive করুন
              </button>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="p-3.5 w-10">
                    <input
                      type="checkbox"
                      checked={paginated.length > 0 && paginated.every((p) => selectedIds.includes(p.id))}
                      onChange={toggleSelectAllOnPage}
                    />
                  </th>
                  <th className="p-3.5">ছবি ও পণ্য</th>
                  <th className="p-3.5">অবস্থা</th>
                  <th className="p-3.5">SKU / ভ্যারিয়েন্ট</th>
                  <th className="p-3.5">ক্রয় (Cost)</th>
                  <th className="p-3.5">বিক্রয় মূল্য</th>
                  <th className="p-3.5">মজুদ</th>
                  <th className="p-3.5 text-right">একশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginated.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id),
                          )
                        }
                      />
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveImageUrl(p.images[0])}
                          alt={p.nameBn}
                          className="h-11 w-11 rounded-lg object-cover border border-slate-200 shrink-0"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{p.nameBn}</div>
                          <div className="text-xs text-slate-500">{p.nameEn}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label={`Status for ${p.nameEn}`}
                          value={p.status}
                          onChange={(e) => handleQuickToggle(p, { status: e.target.value as ProductStatus })}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border-0 cursor-pointer ${
                            p.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : p.status === 'draft'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          <option value="active">active</option>
                          <option value="draft">draft</option>
                          <option value="archived">archived</option>
                        </select>
                        <button
                          type="button"
                          title="হোমপেজে ফিচার্ড টগল"
                          onClick={() => handleQuickToggle(p, { featured: !p.featured })}
                          className={`p-1 rounded ${p.featured ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}`}
                        >
                          <Star className="h-4 w-4 fill-current" />
                        </button>
                      </div>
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
                    <td className="p-3.5 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        এডিট
                      </button>
                      <button
                        type="button"
                        aria-label="মুছুন বা আর্কাইভ"
                        onClick={() => setDeleteTarget(p)}
                        className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                পৃষ্ঠা {page} / {totalPages} (মোট {filteredProducts.length}টি পণ্য)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  আগের পাতা
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-semibold disabled:opacity-40"
                >
                  পরের পাতা
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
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

            {/* Visual Image Manager */}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">পণ্যের ছবি (Product Photos)</label>
                <label className="cursor-pointer rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800">
                  + ছবি আপলোড
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                {images.map((img, i) => (
                  <div key={img + i} className="relative h-16 w-16 rounded-lg border border-slate-200 overflow-hidden">
                    <img src={resolveImageUrl(img)} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-0.5 right-0.5 rounded-full bg-rose-600 p-0.5 text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="অথবা ছবির URL পেস্ট করুন..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (newImageUrl.trim()) {
                      setImages((prev) => [...prev, newImageUrl.trim()]);
                      setNewImageUrl('');
                    }
                  }}
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold"
                >
                  যোগ করুন
                </button>
              </div>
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
                <div key={idx} className="relative grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  {!v.id && variants.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute -top-2 -right-2 rounded-full bg-rose-600 p-1 text-white shadow"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        danger
        title="পণ্য মুছুন বা আর্কাইভ করুন"
        message={`আপনি কি "${deleteTarget?.nameBn}" পণ্যটি মুছে ফেলতে চান? (পূর্বের অর্ডার/বিক্রয় থাকলে এটি নিরাপদে Archived হবে)`}
        confirmLabel="হ্যাঁ, নিশ্চিত করুন"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
