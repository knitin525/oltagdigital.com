import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatInr } from '@/lib/format';

interface BundleRow {
    id: number;
    title: string;
    slug: string;
    short_description: string;
    full_description: string;
    price_inr: string;
    sale_price_inr: string;
    effective_price_paise: number;
    combined_value_paise: number;
    license_type: 'personal' | 'commercial' | 'extended' | 'custom';
    license_terms: string | null;
    status: 'draft' | 'published' | 'archived';
    is_featured: boolean;
    sales_count: number;
    product_ids: number[];
    products: { id: number; title: string }[];
}

export default function AdminBundlesIndex({
    bundles,
    products,
}: {
    bundles: BundleRow[];
    products: { id: number; title: string; status: string }[];
}) {
    const [editingId, setEditingId] = useState<number | null>(null);

    const form = useForm<{
        _method?: string;
        title: string;
        slug: string;
        short_description: string;
        full_description: string;
        price_inr: string;
        sale_price_inr: string;
        license_type: 'personal' | 'commercial' | 'extended' | 'custom';
        license_terms: string;
        status: 'draft' | 'published' | 'archived';
        is_featured: boolean;
        product_ids: number[];
        thumbnail: File | null;
    }>({
        title: '',
        slug: '',
        short_description: '',
        full_description: '',
        price_inr: '999',
        sale_price_inr: '',
        license_type: 'commercial',
        license_terms: '',
        status: 'published',
        is_featured: true,
        product_ids: [],
        thumbnail: null,
    });

    const toggleProduct = (id: number) => {
        const exists = form.data.product_ids.includes(id);
        form.setData(
            'product_ids',
            exists
                ? form.data.product_ids.filter((x) => x !== id)
                : [...form.data.product_ids, id]
        );
    };

    const startEdit = (b: BundleRow) => {
        setEditingId(b.id);
        form.setData({
            _method: 'PUT',
            title: b.title,
            slug: b.slug,
            short_description: b.short_description,
            full_description: b.full_description,
            price_inr: b.price_inr,
            sale_price_inr: b.sale_price_inr,
            license_type: b.license_type,
            license_terms: b.license_terms || '',
            status: b.status,
            is_featured: b.is_featured,
            product_ids: b.product_ids,
            thumbnail: null,
        });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingId) {
            form.post(`/admin/bundles/${editingId}`, {
                forceFormData: true,
                onSuccess: () => {
                    setEditingId(null);
                    form.reset();
                },
            });
        } else {
            form.post('/admin/bundles', {
                forceFormData: true,
                onSuccess: () => form.reset(),
            });
        }
    };

    return (
        <AdminLayout title="Bundles">
            <Head title="Bundles" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form
                    onSubmit={submit}
                    className="lg:col-span-5 rounded-2xl bg-white border border-zinc-200 p-6 space-y-4 h-fit"
                >
                    <h2 className="font-display font-bold text-base text-zinc-900">
                        {editingId ? 'Edit Bundle' : 'Create Bundle'}
                    </h2>
                    <input
                        type="text"
                        required
                        placeholder="Bundle title *"
                        value={form.data.title}
                        onChange={(e) => form.setData('title', e.target.value)}
                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                    />
                    <input
                        type="text"
                        required
                        placeholder="Short description *"
                        value={form.data.short_description}
                        onChange={(e) => form.setData('short_description', e.target.value)}
                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                    />
                    <textarea
                        rows={3}
                        required
                        placeholder="Full description *"
                        value={form.data.full_description}
                        onChange={(e) => form.setData('full_description', e.target.value)}
                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <input
                            type="number"
                            required
                            placeholder="Price ₹ *"
                            value={form.data.price_inr}
                            onChange={(e) => form.setData('price_inr', e.target.value)}
                            className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                        />
                        <input
                            type="number"
                            placeholder="Sale ₹"
                            value={form.data.sale_price_inr}
                            onChange={(e) => form.setData('sale_price_inr', e.target.value)}
                            className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <select
                            value={form.data.status}
                            onChange={(e) =>
                                form.setData('status', e.target.value as BundleRow['status'])
                            }
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                        >
                            <option value="draft">Draft</option>
                            <option value="published">Published</option>
                            <option value="archived">Archived</option>
                        </select>
                        <label className="flex items-center gap-2 text-xs text-zinc-700">
                            <input
                                type="checkbox"
                                checked={form.data.is_featured}
                                onChange={(e) => form.setData('is_featured', e.target.checked)}
                            />
                            Featured
                        </label>
                    </div>
                    <div>
                        <div className="text-xs font-medium text-zinc-700 mb-2">
                            Included Products ({form.data.product_ids.length} selected)
                        </div>
                        <div className="max-h-44 overflow-y-auto space-y-1.5 rounded-xl bg-[#F8F9FB] border border-zinc-200 p-3">
                            {products.map((p) => (
                                <label key={p.id} className="flex items-center gap-2 text-xs text-zinc-700">
                                    <input
                                        type="checkbox"
                                        checked={form.data.product_ids.includes(p.id)}
                                        onChange={() => toggleProduct(p.id)}
                                    />
                                    <span className="truncate">{p.title}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                    <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => form.setData('thumbnail', e.target.files?.[0] ?? null)}
                        className="block w-full text-xs text-zinc-600"
                    />
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="flex-1 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                        >
                            {editingId ? 'Update Bundle' : 'Create Bundle'}
                        </button>
                        {editingId && (
                            <button
                                type="button"
                                onClick={() => {
                                    setEditingId(null);
                                    form.reset();
                                }}
                                className="px-3 py-2.5 rounded-xl bg-zinc-100 text-xs text-zinc-700"
                            >
                                Cancel
                            </button>
                        )}
                    </div>
                </form>

                <div className="lg:col-span-7 space-y-4">
                    {bundles.map((b) => (
                        <div
                            key={b.id}
                            className="rounded-2xl bg-white border border-zinc-200 p-5 flex items-start justify-between gap-4"
                        >
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-2">
                                    <h3 className="font-display font-bold text-base text-zinc-900">{b.title}</h3>
                                    <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-[11px] capitalize text-zinc-700">
                                        {b.status}
                                    </span>
                                </div>
                                <div className="text-xs text-zinc-600">
                                    {formatInr(b.effective_price_paise)} (Value{' '}
                                    {formatInr(b.combined_value_paise)}) • {b.sales_count} sales
                                </div>
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {b.products.map((p) => (
                                        <span
                                            key={p.id}
                                            className="px-2 py-0.5 rounded bg-[#F8F9FB] border border-zinc-200 text-[11px] text-zinc-700"
                                        >
                                            {p.title}
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => startEdit(b)}
                                    className="text-xs font-semibold text-[#28A745] hover:underline"
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    onClick={() => router.delete(`/admin/bundles/${b.id}`)}
                                    className="text-zinc-400 hover:text-rose-600"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </AdminLayout>
    );
}
