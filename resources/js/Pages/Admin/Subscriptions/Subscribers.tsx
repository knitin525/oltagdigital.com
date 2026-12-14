import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatDate, formatInr } from '@/lib/format';

interface SubscriberRow {
    id: number;
    user: { id: number; name: string; email: string } | null;
    plan_name: string;
    billing_interval: string;
    status: string;
    downloads_used: number;
    download_limit: number;
    amount_paid_paise: number;
    starts_at: string | null;
    ends_at: string | null;
}

interface Props {
    subscriptions: { data: SubscriberRow[] };
    analytics: {
        active_subscribers: number;
        expired_subscribers: number;
        subscription_revenue_paise: number;
        total_downloads: number;
        free_downloads: number;
        paid_subscription_downloads: number;
        top_assets: {
            id: number;
            title: string;
            slug: string;
            access_type: string;
            download_count: number;
            file_size_formatted: string;
        }[];
    };
    filters: { status: string; q: string };
}

export default function Subscribers({ subscriptions, analytics, filters }: Props) {
    const [q, setQ] = useState(filters.q || '');

    const applyFilter = (patch: Partial<typeof filters>) => {
        const next = { ...filters, q, ...patch };
        router.get('/admin/subscribers', next, { preserveState: true, replace: true });
    };

    return (
        <AdminLayout title="Subscribers & Analytics">
            <Head title="Subscribers & Analytics" />

            <div className="space-y-6">
                <div>
                    <h1 className="font-display font-bold text-2xl text-zinc-900">
                        Subscribers & Usage Analytics
                    </h1>
                    <p className="text-sm text-zinc-500">
                        Track active memberships, subscription revenue, and asset download usage.
                    </p>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4">
                        <div className="text-xs text-zinc-500">Active Subscribers</div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-1">
                            {analytics.active_subscribers}
                        </div>
                    </div>
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4">
                        <div className="text-xs text-zinc-500">Subscription Revenue</div>
                        <div className="font-display font-extrabold text-2xl text-[#28A745] mt-1">
                            {formatInr(analytics.subscription_revenue_paise)}
                        </div>
                    </div>
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4">
                        <div className="text-xs text-zinc-500">Expired Subscriptions</div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-1">
                            {analytics.expired_subscribers}
                        </div>
                    </div>
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4">
                        <div className="text-xs text-zinc-500">Paid Plan Downloads</div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-1">
                            {analytics.paid_subscription_downloads}
                        </div>
                    </div>
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4">
                        <div className="text-xs text-zinc-500">Free Asset Downloads</div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-1">
                            {analytics.free_downloads}
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter({ q });
                        }}
                        className="relative flex-1 max-w-sm"
                    >
                        <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="search"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Search subscriber name or email..."
                            className="w-full rounded-xl bg-white border border-zinc-300 pl-9 pr-3 py-2 text-sm"
                        />
                    </form>

                    <select
                        value={filters.status}
                        onChange={(e) => applyFilter({ status: e.target.value })}
                        className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs"
                    >
                        <option value="">All statuses</option>
                        <option value="active">Active</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="expired">Expired</option>
                    </select>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[#F8F9FB] text-xs text-zinc-500 uppercase">
                            <tr>
                                <th className="px-4 py-3">Subscriber</th>
                                <th className="px-4 py-3">Plan</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Quota Used</th>
                                <th className="px-4 py-3">Paid</th>
                                <th className="px-4 py-3">Expiry / Renewal</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {subscriptions.data.map((s) => (
                                <tr key={s.id} className="hover:bg-zinc-50">
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-zinc-900">
                                            {s.user?.name ?? 'User'}
                                        </div>
                                        <div className="text-xs text-zinc-500">{s.user?.email}</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs font-semibold text-zinc-800">
                                        {s.plan_name} ({s.billing_interval})
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        <span
                                            className={`px-2 py-0.5 rounded-full font-semibold capitalize ${
                                                s.status === 'active'
                                                    ? 'bg-emerald-100 text-emerald-800'
                                                    : s.status === 'cancelled'
                                                      ? 'bg-amber-100 text-amber-800'
                                                      : 'bg-zinc-100 text-zinc-600'
                                            }`}
                                        >
                                            {s.status}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs font-mono text-zinc-700">
                                        {s.downloads_used} /{' '}
                                        {s.download_limit === 0 ? '∞' : s.download_limit}
                                    </td>
                                    <td className="px-4 py-3 text-xs font-semibold text-zinc-800">
                                        {formatInr(s.amount_paid_paise)}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-500">
                                        {formatDate(s.ends_at)}
                                    </td>
                                </tr>
                            ))}
                            {subscriptions.data.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-zinc-500">
                                        No subscriptions found yet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AdminLayout>
    );
}
