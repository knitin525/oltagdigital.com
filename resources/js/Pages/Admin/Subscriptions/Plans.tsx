import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { CheckCircle2, Edit3, Plus, Power, Trash2 } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatInr } from '@/lib/format';

interface PlanItem {
    id: number;
    name: string;
    slug: string;
    description: string;
    billing_price_paise: number;
    billing_price_inr: string;
    original_price_paise?: number | null;
    original_price_inr?: string;
    discount_percent?: number;
    billing_interval: 'monthly' | 'yearly' | 'lifetime' | 'free';
    duration_days?: number | null;
    download_limit: number;
    daily_download_limit?: number | null;
    quota_reset_interval: 'monthly' | 'yearly' | 'never';
    features: string[];
    status: 'active' | 'inactive';
    is_featured: boolean;
    sort_order: number;
    subscriptions_count: number;
    active_subscriptions_count: number;
}

interface Props {
    plans: PlanItem[];
}

export default function SubscriptionPlans({ plans }: Props) {
    const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
    const [showForm, setShowForm] = useState(false);

    const { data, setData, post, put, processing, reset } = useForm({
        name: '',
        slug: '',
        description: '',
        billing_price_inr: '549',
        original_price_inr: '999',
        billing_interval: 'monthly' as PlanItem['billing_interval'],
        duration_days: '30',
        download_limit: 0,
        daily_download_limit: 0,
        quota_reset_interval: 'monthly' as PlanItem['quota_reset_interval'],
        features: '',
        status: 'active' as 'active' | 'inactive',
        is_featured: false,
        sort_order: 0,
    });

    const openCreate = () => {
        setEditingPlan(null);
        reset();
        setShowForm(true);
    };

    const openEdit = (plan: PlanItem) => {
        setEditingPlan(plan);
        setData({
            name: plan.name,
            slug: plan.slug,
            description: plan.description || '',
            billing_price_inr: plan.billing_price_inr,
            original_price_inr: plan.original_price_inr || '',
            billing_interval: plan.billing_interval,
            duration_days: plan.duration_days ? String(plan.duration_days) : '',
            download_limit: plan.download_limit,
            daily_download_limit: plan.daily_download_limit ?? 0,
            quota_reset_interval: plan.quota_reset_interval,
            features: (plan.features || []).join('\n'),
            status: plan.status,
            is_featured: plan.is_featured,
            sort_order: plan.sort_order,
        });
        setShowForm(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingPlan) {
            put(`/admin/subscription-plans/${editingPlan.id}`, {
                onSuccess: () => setShowForm(false),
            });
        } else {
            post('/admin/subscription-plans', {
                onSuccess: () => {
                    reset();
                    setShowForm(false);
                },
            });
        }
    };

    return (
        <AdminLayout title="Subscription Plans">
            <Head title="Subscription Plans" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="font-display font-bold text-2xl text-zinc-900">
                            Subscription Plans
                        </h1>
                        <p className="text-sm text-zinc-500">
                            Configure membership pricing, download limits, and quota reset intervals.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={openCreate}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white text-sm font-semibold"
                    >
                        <Plus className="w-4 h-4" /> Create Plan
                    </button>
                </div>

                {showForm && (
                    <form
                        onSubmit={handleSubmit}
                        className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4"
                    >
                        <h2 className="font-display font-bold text-lg text-zinc-900">
                            {editingPlan ? `Edit Plan: ${editingPlan.name}` : 'Create Subscription Plan'}
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Plan Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="e.g. Pro"
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Offer Price (INR) *
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    required
                                    value={data.billing_price_inr}
                                    onChange={(e) => setData('billing_price_inr', e.target.value)}
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Regular MRP Price (INR, optional)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={data.original_price_inr}
                                    onChange={(e) => setData('original_price_inr', e.target.value)}
                                    placeholder="e.g. 999"
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Duration (Calendar Days)
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    max="3650"
                                    value={data.duration_days}
                                    onChange={(e) => setData('duration_days', e.target.value)}
                                    placeholder="30"
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Billing Cycle
                                </label>
                                <select
                                    value={data.billing_interval}
                                    onChange={(e) =>
                                        setData('billing_interval', e.target.value as PlanItem['billing_interval'])
                                    }
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm bg-white"
                                >
                                    <option value="monthly">Monthly</option>
                                    <option value="yearly">Yearly</option>
                                    <option value="lifetime">Lifetime</option>
                                    <option value="free">Free</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Period Limit (0 = Unlimited)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    required
                                    value={data.download_limit}
                                    onChange={(e) =>
                                        setData('download_limit', Number(e.target.value))
                                    }
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Daily File Limit (0 = No Daily Cap)
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={data.daily_download_limit}
                                    onChange={(e) =>
                                        setData('daily_download_limit', Number(e.target.value))
                                    }
                                    placeholder="e.g. 5 for Starter"
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Quota Reset Period
                                </label>
                                <select
                                    value={data.quota_reset_interval}
                                    onChange={(e) =>
                                        setData(
                                            'quota_reset_interval',
                                            e.target.value as PlanItem['quota_reset_interval']
                                        )
                                    }
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm bg-white"
                                >
                                    <option value="monthly">Monthly</option>
                                    <option value="yearly">Yearly</option>
                                    <option value="never">Never</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Sort Order
                                </label>
                                <input
                                    type="number"
                                    min="0"
                                    value={data.sort_order}
                                    onChange={(e) => setData('sort_order', Number(e.target.value))}
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Description
                                </label>
                                <textarea
                                    rows={3}
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Features (one per line)
                                </label>
                                <textarea
                                    rows={3}
                                    value={data.features}
                                    onChange={(e) => setData('features', e.target.value)}
                                    placeholder={'Commercial license included\nPriority downloads'}
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
                                <input
                                    type="checkbox"
                                    checked={data.is_featured}
                                    onChange={(e) => setData('is_featured', e.target.checked)}
                                />
                                Highlight as Recommended Plan
                            </label>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    className="px-4 py-2 rounded-xl border border-zinc-300 text-sm text-zinc-700"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="px-5 py-2 rounded-xl bg-[#28A745] text-white text-sm font-semibold"
                                >
                                    {editingPlan ? 'Update Plan' : 'Save Plan'}
                                </button>
                            </div>
                        </div>
                    </form>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    {plans.map((plan) => (
                        <div
                            key={plan.id}
                            className={`rounded-2xl bg-white border p-6 flex flex-col justify-between ${
                                plan.is_featured ? 'border-[#28A745] ring-1 ring-[#28A745]/20' : 'border-zinc-200'
                            }`}
                        >
                            <div>
                                <div className="flex items-center justify-between gap-2 mb-2">
                                    <span className="font-display font-bold text-lg text-zinc-900">
                                        {plan.name}
                                    </span>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                                            plan.status === 'active'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : 'bg-zinc-100 text-zinc-600'
                                        }`}
                                    >
                                        {plan.status}
                                    </span>
                                </div>

                                <div className="flex items-baseline gap-2 mb-2">
                                    <span className="font-display font-extrabold text-3xl text-zinc-900">
                                        {formatInr(plan.billing_price_paise)}
                                    </span>
                                    {plan.original_price_paise &&
                                        plan.original_price_paise > plan.billing_price_paise && (
                                            <>
                                                <span className="text-sm text-zinc-400 line-through">
                                                    {formatInr(plan.original_price_paise)}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                                    {plan.discount_percent}% OFF
                                                </span>
                                            </>
                                        )}
                                    <span className="text-xs text-zinc-500">
                                        / {plan.duration_days ? `${plan.duration_days} days` : plan.billing_interval}
                                    </span>
                                </div>

                                <div className="text-xs font-semibold text-[#28A745] mb-3">
                                    {plan.daily_download_limit && plan.daily_download_limit > 0
                                        ? `${plan.daily_download_limit} files / day`
                                        : plan.download_limit === 0
                                          ? 'Unlimited downloads'
                                          : `${plan.download_limit} downloads / ${plan.quota_reset_interval}`}
                                </div>

                                {plan.description && (
                                    <p className="text-xs text-zinc-600 mb-3">{plan.description}</p>
                                )}

                                <ul className="space-y-1.5 mb-4">
                                    {(plan.features || []).map((f, i) => (
                                        <li key={i} className="flex items-center gap-1.5 text-xs text-zinc-700">
                                            <CheckCircle2 className="w-3.5 h-3.5 text-[#28A745] shrink-0" />
                                            <span>{f}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="pt-4 border-t border-zinc-100 flex items-center justify-between text-xs">
                                <span className="text-zinc-500">
                                    {plan.active_subscriptions_count} active
                                </span>
                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => openEdit(plan)}
                                        className="p-1.5 rounded-lg text-zinc-600 hover:bg-zinc-100"
                                        title="Edit plan"
                                    >
                                        <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.post(`/admin/subscription-plans/${plan.id}/toggle`)
                                        }
                                        className="p-1.5 rounded-lg text-zinc-600 hover:bg-zinc-100"
                                        title="Enable / Disable"
                                    >
                                        <Power className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (window.confirm(`Delete plan "${plan.name}"?`)) {
                                                router.delete(`/admin/subscription-plans/${plan.id}`);
                                            }
                                        }}
                                        className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50"
                                        title="Delete plan"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </AdminLayout>
    );
}
