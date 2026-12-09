import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowUpRight, IndianRupee, Search, ShieldCheck, UserCheck, Users } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatDate, formatInr } from '@/lib/format';

interface UserRow {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    role: string;
    two_factor_enabled: boolean;
    total_orders_count: number;
    paid_orders_count: number;
    total_spent_paise: number;
    entitlements_count: number;
    downloads_count: number;
    queries_count: number;
    last_order_at: string | null;
    created_at: string | null;
}

const filterTabs = [
    { key: '', label: 'All Users' },
    { key: 'buyers', label: 'Paying Customers' },
    { key: 'customer', label: 'Customers' },
    { key: 'admin', label: 'Admins' },
];

export default function AdminUsersIndex({
    users,
    filters,
    summary,
}: {
    users: { data: UserRow[] };
    filters: { q: string; filter: string };
    summary: {
        total_users: number;
        customers_count: number;
        paying_customers_count: number;
        total_customer_spend_paise: number;
    };
}) {
    const [q, setQ] = useState(filters.q || '');

    const applyFilter = (patch: Partial<typeof filters>) => {
        const next = { ...filters, q, ...patch };
        const clean: Record<string, string> = {};
        Object.entries(next).forEach(([k, v]) => {
            if (v) clean[k] = v;
        });
        router.get('/admin/users', clean, { preserveState: true, replace: true });
    };

    return (
        <AdminLayout title="Registered Users & Tracking">
            <Head title="Users & Activity" />

            <div className="space-y-6">
                {/* Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Total Registered Users</span>
                            <Users className="w-4 h-4 text-[#28A745]" />
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {summary.total_users}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">{summary.customers_count} customers</div>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Paying Customers</span>
                            <UserCheck className="w-4 h-4 text-[#28A745]" />
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {summary.paying_customers_count}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">At least 1 paid order</div>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs sm:col-span-2">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Total Verified Customer Payments</span>
                            <IndianRupee className="w-4 h-4 text-[#28A745]" />
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {formatInr(summary.total_customer_spend_paise)}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">Cumulative paid revenue across all users</div>
                    </div>
                </div>

                {/* Search & Filters */}
                <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-4 shadow-xs">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter({ q });
                        }}
                        className="flex flex-col sm:flex-row gap-2.5"
                    >
                        <div className="relative flex-1">
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="search"
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder="Search user by name, email, or phone..."
                                className="w-full rounded-xl bg-[#F8F9FB] border border-zinc-200 pl-10 pr-3.5 py-2.5 text-sm text-zinc-900"
                            />
                        </div>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white shrink-0"
                        >
                            Search Users
                        </button>
                    </form>

                    <div className="flex flex-wrap gap-2">
                        {filterTabs.map((tab) => (
                            <button
                                key={tab.key || 'all'}
                                type="button"
                                onClick={() => applyFilter({ filter: tab.key })}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                                    filters.filter === tab.key
                                        ? 'bg-[#28A745] text-white'
                                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Users Table */}
                <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-xs">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[#F8F9FB] text-xs text-zinc-500 uppercase">
                            <tr>
                                <th className="px-4 py-3">User</th>
                                <th className="px-4 py-3">Role</th>
                                <th className="px-4 py-3 text-right">Orders</th>
                                <th className="px-4 py-3 text-right">Total Spent</th>
                                <th className="px-4 py-3 text-right">Owned / Downloads</th>
                                <th className="px-4 py-3">Joined</th>
                                <th className="px-4 py-3 text-right">History</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {users.data.map((u) => (
                                <tr key={u.id} className="hover:bg-zinc-50">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-zinc-900">{u.name}</div>
                                        <div className="text-xs text-zinc-500">{u.email}</div>
                                        {u.phone && <div className="text-[11px] text-zinc-400">{u.phone}</div>}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="inline-flex items-center gap-1.5">
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                                                    u.role === 'admin'
                                                        ? 'bg-amber-100 text-amber-900'
                                                        : 'bg-zinc-100 text-zinc-700'
                                                }`}
                                            >
                                                {u.role}
                                            </span>
                                            {u.two_factor_enabled && (
                                                <span title="2FA Active" className="text-[#28A745]">
                                                    <ShieldCheck className="w-3.5 h-3.5" />
                                                </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="font-semibold text-zinc-900">{u.paid_orders_count} paid</div>
                                        <div className="text-zinc-500">{u.total_orders_count} total</div>
                                    </td>
                                    <td className="px-4 py-3 text-right font-semibold text-zinc-900">
                                        {formatInr(u.total_spent_paise)}
                                    </td>
                                    <td className="px-4 py-3 text-right text-xs">
                                        <div className="font-medium text-zinc-900">{u.entitlements_count} products</div>
                                        <div className="text-zinc-500">{u.downloads_count} downloads</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-500">
                                        <div>{formatDate(u.created_at)}</div>
                                        {u.last_order_at && (
                                            <div className="text-[11px] text-zinc-400">
                                                Last order: {formatDate(u.last_order_at)}
                                            </div>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="inline-flex items-center gap-2">
                                            {u.role !== 'admin' && (
                                                <button
                                                    type="button"
                                                    onClick={() => router.post(`/admin/users/${u.id}/impersonate`)}
                                                    className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold cursor-pointer"
                                                >
                                                    User Panel
                                                </button>
                                            )}
                                            <Link
                                                href={`/admin/users/${u.id}`}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#28A745] text-xs font-semibold"
                                            >
                                                Track <ArrowUpRight className="w-3.5 h-3.5" />
                                            </Link>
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
