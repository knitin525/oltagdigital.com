import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';

interface CategoryRow {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    sort_order: number;
    is_active: boolean;
    products_count: number;
}

export default function AdminCategoriesIndex({ categories }: { categories: CategoryRow[] }) {
    const [editingId, setEditingId] = useState<number | null>(null);

    const form = useForm({
        name: '',
        slug: '',
        description: '',
        sort_order: 0,
        is_active: true,
    });

    const startEdit = (c: CategoryRow) => {
        setEditingId(c.id);
        form.setData({
            name: c.name,
            slug: c.slug,
            description: c.description || '',
            sort_order: c.sort_order,
            is_active: c.is_active,
        });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingId) {
            form.put(`/admin/categories/${editingId}`, {
                onSuccess: () => {
                    setEditingId(null);
                    form.reset();
                },
            });
        } else {
            form.post('/admin/categories', {
                onSuccess: () => form.reset(),
            });
        }
    };

    return (
        <AdminLayout title="Categories">
            <Head title="Categories" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form
                    onSubmit={submit}
                    className="lg:col-span-4 rounded-2xl bg-white border border-zinc-200 p-6 space-y-4 h-fit"
                >
                    <h2 className="font-display font-bold text-base text-zinc-900">
                        {editingId ? 'Edit Category' : 'Add Category'}
                    </h2>
                    <div>
                        <label className="block text-xs text-zinc-700 mb-1">Name *</label>
                        <input
                            type="text"
                            required
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                        />
                    </div>
                    <div>
                        <label className="block text-xs text-zinc-700 mb-1">Slug</label>
                        <input
                            type="text"
                            value={form.data.slug}
                            onChange={(e) => form.setData('slug', e.target.value)}
                            placeholder="auto-generated"
                            className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900 font-mono"
                        />
                    </div>
                    <div>
                        <label className="block text-xs text-zinc-700 mb-1">Description</label>
                        <textarea
                            rows={3}
                            value={form.data.description}
                            onChange={(e) => form.setData('description', e.target.value)}
                            className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                        />
                    </div>
                    <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-xs text-zinc-700">
                            <input
                                type="checkbox"
                                checked={form.data.is_active}
                                onChange={(e) => form.setData('is_active', e.target.checked)}
                            />
                            Active
                        </label>
                        <input
                            type="number"
                            value={form.data.sort_order}
                            onChange={(e) => form.setData('sort_order', Number(e.target.value))}
                            className="w-20 rounded-xl bg-white border border-zinc-300 px-2.5 py-1.5 text-xs text-zinc-900"
                            aria-label="Sort order"
                        />
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={form.processing}
                            className="flex-1 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                        >
                            {editingId ? 'Update' : 'Create Category'}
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

                <div className="lg:col-span-8 overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[#F8F9FB] text-xs text-zinc-500 uppercase">
                            <tr>
                                <th className="px-4 py-3">Category</th>
                                <th className="px-4 py-3">Products</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {categories.map((c) => (
                                <tr key={c.id}>
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-zinc-900">{c.name}</div>
                                        <div className="text-xs text-zinc-500 font-mono">/{c.slug}</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-600">{c.products_count}</td>
                                    <td className="px-4 py-3 text-xs">
                                        {c.is_active ? (
                                            <span className="text-[#28A745] font-semibold">Active</span>
                                        ) : (
                                            <span className="text-zinc-400">Hidden</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right space-x-2">
                                        <button
                                            type="button"
                                            onClick={() => startEdit(c)}
                                            className="text-xs font-semibold text-[#28A745] hover:underline"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => router.delete(`/admin/categories/${c.id}`)}
                                            className="text-zinc-400 hover:text-rose-600"
                                            aria-label={`Delete ${c.name}`}
                                        >
                                            <Trash2 className="w-3.5 h-3.5 inline" />
                                        </button>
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
