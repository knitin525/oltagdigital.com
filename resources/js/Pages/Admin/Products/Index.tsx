import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Copy, Edit, Eye, Music, PackagePlus, Search, Star, Trash2, Volume2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatDate } from '@/lib/format';

interface AdminProductRow {
    id: number;
    title: string;
    slug: string;
    category: string | null;
    asset_type?: string;
    asset_type_label: string;
    access_type: 'free' | 'subscription';
    file_size_formatted: string;
    status: string;
    is_trashed: boolean;
    is_featured: boolean;
    is_free: boolean;
    is_demo: boolean;
    sales_count: number;
    download_count: number;
    has_sales: boolean;
    thumbnail_url: string | null;
    updated_at: string;
}

interface Props {
    products: {
        data: AdminProductRow[];
        links: { url: string | null; label: string; active: boolean }[];
    };
    categories: { id: number; name: string }[];
    filters: {
        q: string;
        status: string;
        category_id: string;
        sort: string;
    };
}

export default function AdminProductsIndex({ products, categories, filters }: Props) {
    const [q, setQ] = useState(filters.q || '');

    const applyFilter = (patch: Partial<typeof filters>) => {
        const next = { ...filters, q, ...patch };
        const clean: Record<string, string> = {};
        Object.entries(next).forEach(([k, v]) => {
            if (v) clean[k] = v;
        });
        router.get('/admin/products', clean, { preserveState: true, replace: true });
    };

    const runStatusAction = (id: number, action: string) => {
        router.post(`/admin/products/${id}/status`, { action }, { preserveScroll: true });
    };

    const handleDelete = (p: AdminProductRow) => {
        const msg = p.has_sales
            ? `Remove "${p.title}" from the storefront? Existing buyers will keep their download access and order history.`
            : `Permanently delete unused draft "${p.title}"? This cannot be undone.`;
        if (window.confirm(msg)) {
            router.delete(`/admin/products/${p.id}`, { preserveScroll: true });
        }
    };

    return (
        <AdminLayout title="Manage Products">
            <Head title="Manage Products" />

            <div className="space-y-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter({ q });
                        }}
                        className="relative flex-1 max-w-md"
                    >
                        <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="search"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search title, slug, or file format..."
                            className="w-full rounded-xl bg-white border border-zinc-300 pl-9 pr-3 py-2 text-sm text-zinc-900"
                        />
                    </form>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <select
                            value={filters.status}
                            onChange={(e) => applyFilter({ status: e.target.value })}
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-800"
                        >
                            <option value="">All statuses</option>
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                            <option value="scheduled">Scheduled</option>
                            <option value="unpublished">Unpublished</option>
                            <option value="archived">Archived</option>
                            <option value="trashed">Removed (Sold)</option>
                        </select>

                        <select
                            value={filters.category_id}
                            onChange={(e) => applyFilter({ category_id: e.target.value })}
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-800"
                        >
                            <option value="">All categories</option>
                            {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={filters.sort}
                            onChange={(e) => applyFilter({ sort: e.target.value })}
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-800"
                        >
                            <option value="updated_desc">Last Updated</option>
                            <option value="downloads_desc">Most Downloads</option>
                            <option value="size_desc">Largest File Size</option>
                            <option value="title_asc">Title A–Z</option>
                        </select>

                        <Link
                            href="/admin/products/create"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                        >
                            <PackagePlus className="w-4 h-4" /> Add Product
                        </Link>
                    </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[#F8F9FB] text-xs text-zinc-500 uppercase">
                            <tr>
                                <th className="px-4 py-3">Product</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Type / Category</th>
                                <th className="px-4 py-3">Access</th>
                                <th className="px-4 py-3">File Size / DL</th>
                                <th className="px-4 py-3">Updated</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {products.data.map((p) => (
                                <tr key={p.id} className="hover:bg-zinc-50">
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <div
                                                className={`${
                                                    p.asset_type === 'music' || p.asset_type === 'sound_effect'
                                                        ? 'w-10 h-10 rounded-xl'
                                                        : 'w-12 h-9 rounded-lg'
                                                } bg-zinc-100 overflow-hidden shrink-0 flex items-center justify-center`}
                                            >
                                                {p.thumbnail_url ? (
                                                    <img
                                                        src={p.thumbnail_url}
                                                        alt={p.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : p.asset_type === 'sound_effect' ? (
                                                    <Volume2 className="w-4 h-4 text-[#28A745]" />
                                                ) : p.asset_type === 'music' ? (
                                                    <Music className="w-4 h-4 text-[#28A745]" />
                                                ) : null}
                                            </div>
                                            <div>
                                                <div className="font-medium text-zinc-900 flex items-center gap-1.5">
                                                    <span>{p.title}</span>
                                                    {p.is_demo && (
                                                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[10px] text-zinc-500">
                                                            DEMO
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-xs text-zinc-500 font-mono">/{p.slug}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                                                p.status === 'published'
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : p.status === 'draft'
                                                      ? 'bg-zinc-100 text-zinc-700'
                                                      : p.status === 'scheduled'
                                                        ? 'bg-sky-100 text-sky-800'
                                                        : 'bg-amber-100 text-amber-800'
                                            }`}
                                        >
                                            {p.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-600">
                                        <div className="font-medium text-zinc-800">{p.asset_type_label}</div>
                                        <div className="text-zinc-500">{p.category || '—'}</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        {p.access_type === 'free' ? (
                                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                                                Free
                                            </span>
                                        ) : (
                                            <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 text-white font-semibold">
                                                Subscription
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-600">
                                        <div className="font-mono text-zinc-800">{p.file_size_formatted}</div>
                                        <div className="text-zinc-500">{p.download_count} downloads</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-500">
                                        {formatDate(p.updated_at)}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center justify-end gap-1.5">
                                            {!p.is_trashed && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={() => runStatusAction(p.id, 'toggle_featured')}
                                                        title={p.is_featured ? 'Unfeature' : 'Feature on homepage'}
                                                        className={`p-1.5 rounded-lg ${
                                                            p.is_featured
                                                                ? 'text-amber-500 bg-amber-100'
                                                                : 'text-zinc-400 hover:text-zinc-700'
                                                        }`}
                                                    >
                                                        <Star className={`w-4 h-4 ${p.is_featured ? 'fill-current' : ''}`} />
                                                    </button>
                                                    <Link
                                                        href={`/products/${p.slug}?preview=1`}
                                                        title="Preview as customer"
                                                        className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900"
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </Link>
                                                    <Link
                                                        href={`/admin/products/${p.id}/edit`}
                                                        title="Edit product"
                                                        className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900"
                                                    >
                                                        <Edit className="w-4 h-4" />
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => router.post(`/admin/products/${p.id}/duplicate`)}
                                                        title="Duplicate as draft"
                                                        className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900"
                                                    >
                                                        <Copy className="w-4 h-4" />
                                                    </button>
                                                    {p.status === 'published' ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => runStatusAction(p.id, 'unpublish')}
                                                            className="px-2 py-1 rounded bg-zinc-100 text-[11px] text-zinc-700 hover:bg-zinc-200"
                                                        >
                                                            Unpublish
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => runStatusAction(p.id, 'publish')}
                                                            className="px-2 py-1 rounded bg-emerald-100 text-[11px] text-emerald-800 hover:bg-emerald-200"
                                                        >
                                                            Publish
                                                        </button>
                                                    )}
                                                    {(p.status === 'draft' || p.has_sales) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDelete(p)}
                                                            title={p.has_sales ? 'Remove from storefront' : 'Delete draft'}
                                                            className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    )}
                                                </>
                                            )}
                                            {p.is_trashed && (
                                                <button
                                                    type="button"
                                                    onClick={() => runStatusAction(p.id, 'restore')}
                                                    className="px-2.5 py-1 rounded bg-zinc-100 text-xs text-zinc-800 hover:bg-zinc-200"
                                                >
                                                    Restore
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </AdminLayout>
    );
}
