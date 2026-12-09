import React from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';

interface CollectionRow {
    id: number;
    title: string;
    slug: string;
    subtitle: string | null;
    sort_order: number;
    is_active: boolean;
    product_ids: number[];
    products: { id: number; title: string }[];
}

export default function AdminCollectionsIndex({
    collections,
    products,
}: {
    collections: CollectionRow[];
    products: { id: number; title: string }[];
}) {
    const form = useForm<{
        title: string;
        slug: string;
        subtitle: string;
        sort_order: number;
        is_active: boolean;
        product_ids: number[];
    }>({
        title: '',
        slug: '',
        subtitle: '',
        sort_order: 0,
        is_active: true,
        product_ids: [],
    });

    const toggleProduct = (id: number) => {
        const exists = form.data.product_ids.includes(id);
        form.setData(
            'product_ids',
            exists ? form.data.product_ids.filter((x) => x !== id) : [...form.data.product_ids, id]
        );
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/collections', { onSuccess: () => form.reset() });
    };

    return (
        <AdminLayout title="Homepage Collections">
            <Head title="Homepage Collections" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form
                    onSubmit={submit}
                    className="lg:col-span-5 rounded-2xl bg-white border border-zinc-200 p-6 space-y-4 h-fit"
                >
                    <h2 className="font-display font-bold text-base text-zinc-900">New Collection</h2>
                    <input
                        type="text"
                        required
                        placeholder="Collection title *"
                        value={form.data.title}
                        onChange={(e) => form.setData('title', e.target.value)}
                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                    />
                    <input
                        type="text"
                        placeholder="Subtitle"
                        value={form.data.subtitle}
                        onChange={(e) => form.setData('subtitle', e.target.value)}
                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                    />
                    <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-xl bg-[#F8F9FB] border border-zinc-200 p-3">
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
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="w-full py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                    >
                        Save Collection
                    </button>
                </form>

                <div className="lg:col-span-7 space-y-4">
                    {collections.map((c) => (
                        <div
                            key={c.id}
                            className="rounded-2xl bg-white border border-zinc-200 p-5 flex items-start justify-between gap-4"
                        >
                            <div>
                                <h3 className="font-display font-bold text-base text-zinc-900">{c.title}</h3>
                                {c.subtitle && <p className="text-xs text-zinc-500">{c.subtitle}</p>}
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                    {c.products.map((p) => (
                                        <span
                                            key={p.id}
                                            className="px-2 py-0.5 rounded bg-[#F8F9FB] border border-zinc-200 text-[11px] text-zinc-700"
                                        >
                                            {p.title}
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => router.delete(`/admin/collections/${c.id}`)}
                                className="text-zinc-400 hover:text-rose-600"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </AdminLayout>
    );
}
