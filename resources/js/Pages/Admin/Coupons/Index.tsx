import React from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';

interface CouponRow {
    id: number;
    code: string;
    description: string | null;
    discount_type: 'percent' | 'fixed_paise';
    discount_value: number;
    min_order_inr: number;
    usage_limit: number | null;
    used_count: number;
    is_active: boolean;
}

export default function AdminCouponsIndex({ coupons }: { coupons: CouponRow[] }) {
    const form = useForm({
        code: '',
        description: '',
        discount_type: 'percent' as 'percent' | 'fixed_paise',
        discount_value: 20,
        min_order_inr: 0,
        usage_limit: '',
        is_active: true,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/coupons', { onSuccess: () => form.reset() });
    };

    return (
        <AdminLayout title="Coupons">
            <Head title="Coupons" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form
                    onSubmit={submit}
                    className="lg:col-span-4 rounded-2xl bg-white border border-zinc-200 p-6 space-y-4 h-fit"
                >
                    <h2 className="font-display font-bold text-base text-zinc-900">Create Coupon</h2>
                    <input
                        type="text"
                        required
                        placeholder="CODE (e.g. OLTAG20)"
                        value={form.data.code}
                        onChange={(e) => form.setData('code', e.target.value.toUpperCase())}
                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900 uppercase font-mono"
                    />
                    <input
                        type="text"
                        placeholder="Description"
                        value={form.data.description}
                        onChange={(e) => form.setData('description', e.target.value)}
                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                    />
                    <div className="grid grid-cols-2 gap-3">
                        <select
                            value={form.data.discount_type}
                            onChange={(e) =>
                                form.setData('discount_type', e.target.value as 'percent' | 'fixed_paise')
                            }
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                        >
                            <option value="percent">Percent (%)</option>
                            <option value="fixed_paise">Flat ₹ INR</option>
                        </select>
                        <input
                            type="number"
                            required
                            min={1}
                            value={form.data.discount_value}
                            onChange={(e) => form.setData('discount_value', Number(e.target.value))}
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                        />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <input
                            type="number"
                            min={0}
                            placeholder="Min Order ₹"
                            value={form.data.min_order_inr}
                            onChange={(e) => form.setData('min_order_inr', Number(e.target.value))}
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                        />
                        <input
                            type="number"
                            min={1}
                            placeholder="Usage limit"
                            value={form.data.usage_limit}
                            onChange={(e) => form.setData('usage_limit', e.target.value)}
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="w-full py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                    >
                        Create Coupon
                    </button>
                </form>

                <div className="lg:col-span-8 overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[#F8F9FB] text-xs text-zinc-500 uppercase">
                            <tr>
                                <th className="px-4 py-3">Code</th>
                                <th className="px-4 py-3">Discount</th>
                                <th className="px-4 py-3">Min Order</th>
                                <th className="px-4 py-3">Uses</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {coupons.map((c) => (
                                <tr key={c.id}>
                                    <td className="px-4 py-3">
                                        <div className="font-mono font-bold text-zinc-900">{c.code}</div>
                                        {c.description && (
                                            <div className="text-xs text-zinc-500">{c.description}</div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-800">
                                        {c.discount_type === 'percent'
                                            ? `${c.discount_value}%`
                                            : `₹${c.discount_value}`}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-500">
                                        ₹{c.min_order_inr}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-700">
                                        {c.used_count} {c.usage_limit ? `/ ${c.usage_limit}` : ''}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <button
                                            type="button"
                                            onClick={() => router.delete(`/admin/coupons/${c.id}`)}
                                            className="text-zinc-400 hover:text-rose-600"
                                        >
                                            <Trash2 className="w-4 h-4 inline" />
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
