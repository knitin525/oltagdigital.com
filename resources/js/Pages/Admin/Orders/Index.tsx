import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { CheckCircle2, Download, Receipt, RotateCcw, Search } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatDate, formatInr } from '@/lib/format';

interface AdminOrderRow {
    id: number;
    user_id: number | null;
    order_number: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string | null;
    total_paise: number;
    status: string;
    payment_provider: string;
    razorpay_order_id: string | null;
    razorpay_payment_id: string | null;
    failure_reason: string | null;
    created_at: string;
    invoice_pdf_url: string;
    items: { id: number; title_snapshot: string; unit_price_paise: number }[];
    entitlements: {
        id: number;
        product_title: string | null;
        granted_at: string | null;
        revoked_at: string | null;
    }[];
}

const statusTabs = [
    { key: '', label: 'All Orders' },
    { key: 'paid', label: 'Paid' },
    { key: 'pending', label: 'Pending' },
    { key: 'failed', label: 'Failed' },
    { key: 'refunded', label: 'Refunded' },
];

export default function AdminOrdersIndex({
    orders,
    filters,
    paymentSummary,
}: {
    orders: { data: AdminOrderRow[] };
    filters: { q: string; status: string };
    paymentSummary: {
        paid_total_paise: number;
        paid_count: number;
        pending_total_paise: number;
        pending_count: number;
        failed_count: number;
        refunded_total_paise: number;
        refunded_count: number;
        total_units_sold: number;
    };
}) {
    const [q, setQ] = useState(filters.q || '');

    const applyFilter = (patch: Partial<typeof filters>) => {
        const next = { ...filters, q, ...patch };
        const clean: Record<string, string> = {};
        Object.entries(next).forEach(([k, v]) => {
            if (v) clean[k] = v;
        });
        router.get('/admin/orders', clean, { preserveState: true, replace: true });
    };

    const resetFilters = () => {
        setQ('');
        router.get('/admin/orders', {}, { preserveState: true, replace: true });
    };

    return (
        <AdminLayout title="Orders & Support Lookup">
            <Head title="Orders Lookup" />

            <div className="space-y-6">
                {/* Payment & Sales Summary */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs">
                        <div className="text-xs text-zinc-500">Total Paid Payments</div>
                        <div className="font-display font-extrabold text-xl text-[#28A745] mt-1">
                            {formatInr(paymentSummary.paid_total_paise)}
                        </div>
                        <div className="text-[11px] text-zinc-500">{paymentSummary.paid_count} transactions</div>
                    </div>
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs">
                        <div className="text-xs text-zinc-500">Total Products Sold</div>
                        <div className="font-display font-extrabold text-xl text-zinc-900 mt-1">
                            {paymentSummary.total_units_sold}
                        </div>
                        <div className="text-[11px] text-zinc-500">Paid line items</div>
                    </div>
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs">
                        <div className="text-xs text-zinc-500">Pending / Failed</div>
                        <div className="font-display font-extrabold text-xl text-zinc-900 mt-1">
                            {formatInr(paymentSummary.pending_total_paise)}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                            {paymentSummary.pending_count} pending • {paymentSummary.failed_count} failed
                        </div>
                    </div>
                    <div className="rounded-2xl bg-white border border-zinc-200 p-4 shadow-xs">
                        <div className="text-xs text-zinc-500">Refunded Total</div>
                        <div className="font-display font-extrabold text-xl text-amber-600 mt-1">
                            {formatInr(paymentSummary.refunded_total_paise)}
                        </div>
                        <div className="text-[11px] text-zinc-500">{paymentSummary.refunded_count} refunded</div>
                    </div>
                </div>

                <div className="rounded-2xl bg-white border border-zinc-200 p-5 sm:p-6 shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h2 className="font-display font-bold text-base text-zinc-900">
                                Customer Order &amp; Download Lookup
                            </h2>
                            <p className="text-xs text-zinc-500 mt-0.5">
                                Answer “I paid, where is my download?” from one screen — search by
                                order number, email, name, or Razorpay ID.
                            </p>
                        </div>
                        <span className="text-xs font-semibold text-zinc-500 shrink-0">
                            {orders.data.length} {orders.data.length === 1 ? 'order' : 'orders'} shown
                        </span>
                    </div>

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
                                placeholder="Search OLT-..., customer email, or pay_..."
                                className="w-full rounded-xl bg-[#F8F9FB] border border-zinc-200 pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:bg-white focus:border-[#28A745]"
                            />
                        </div>
                        <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white transition-colors shrink-0"
                        >
                            Search Orders
                        </button>
                    </form>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                        {statusTabs.map((tab) => {
                            const active = filters.status === tab.key;
                            return (
                                <button
                                    key={tab.key || 'all'}
                                    type="button"
                                    onClick={() => applyFilter({ status: tab.key })}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                                        active
                                            ? 'bg-[#28A745] text-white shadow-xs'
                                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {orders.data.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-zinc-200 p-12 text-center space-y-3 shadow-xs">
                        <div className="w-12 h-12 rounded-2xl bg-zinc-100 text-zinc-400 flex items-center justify-center mx-auto">
                            <Receipt className="w-6 h-6" />
                        </div>
                        <div className="font-display font-bold text-base text-zinc-900">
                            No {filters.status ? `${filters.status} ` : ''}orders found
                        </div>
                        <p className="text-xs text-zinc-500 max-w-md mx-auto">
                            {filters.q || filters.status
                                ? 'No orders match your current search or status filter.'
                                : 'Customer orders will appear here automatically once checkout is used.'}
                        </p>
                        {(filters.q || filters.status) && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="mt-2 px-4 py-2 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white transition-colors"
                            >
                                Show All Orders
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {orders.data.map((o) => (
                            <div
                                key={o.id}
                                className="rounded-2xl bg-white border border-zinc-200 p-5 sm:p-6 space-y-4 shadow-xs"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-4">
                                    <div>
                                        <div className="flex items-center gap-2.5">
                                            <span className="font-mono font-bold text-sm text-zinc-900">
                                                {o.order_number}
                                            </span>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                                                    o.status === 'paid'
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : o.status === 'refunded'
                                                          ? 'bg-amber-100 text-amber-800'
                                                          : o.status === 'failed'
                                                            ? 'bg-rose-100 text-rose-800'
                                                            : 'bg-zinc-100 text-zinc-700'
                                                }`}
                                            >
                                                {o.status}
                                            </span>
                                            <span className="text-xs text-zinc-500 capitalize">
                                                via {o.payment_provider}
                                            </span>
                                        </div>
                                        <div className="text-xs text-zinc-600 mt-1">
                                            {o.user_id ? (
                                                <Link href={`/admin/users/${o.user_id}`} className="font-semibold text-zinc-900 hover:text-[#28A745] underline">
                                                    {o.customer_name}
                                                </Link>
                                            ) : (
                                                o.customer_name
                                            )}{' '}
                                            ({o.customer_email}) • {formatDate(o.created_at)}
                                        </div>
                                        {(o.razorpay_order_id || o.razorpay_payment_id) && (
                                            <div className="text-[11px] font-mono text-zinc-500 mt-1">
                                                RZP Order: {o.razorpay_order_id || '—'} • Pay:{' '}
                                                {o.razorpay_payment_id || '—'}
                                            </div>
                                        )}
                                    </div>

                                    <div className="text-right">
                                        <div className="font-display font-extrabold text-lg text-zinc-900">
                                            {formatInr(o.total_paise)}
                                        </div>
                                        <div className="flex items-center gap-2 mt-2 justify-end">
                                            <a
                                                href={o.invoice_pdf_url}
                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold"
                                            >
                                                <Download className="w-3.5 h-3.5" /> PDF Invoice
                                            </a>
                                            {o.status !== 'paid' && o.status !== 'refunded' && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        router.post(`/admin/orders/${o.id}/status`, {
                                                            action: 'mark_paid',
                                                        })
                                                    }
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-semibold hover:bg-emerald-200"
                                                >
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Grant Access
                                                </button>
                                            )}
                                            {o.status === 'paid' && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        router.post(`/admin/orders/${o.id}/status`, {
                                                            action: 'mark_refunded',
                                                        })
                                                    }
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-semibold hover:bg-amber-200"
                                                >
                                                    <RotateCcw className="w-3.5 h-3.5" /> Mark Refunded
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-zinc-100 text-xs">
                                    <div>
                                        <div className="text-zinc-500 font-medium mb-1">Purchased Items</div>
                                        <ul className="space-y-1 text-zinc-800">
                                            {o.items.map((i) => (
                                                <li key={i.id}>
                                                    • {i.title_snapshot} ({formatInr(i.unit_price_paise)})
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                    <div>
                                        <div className="text-zinc-500 font-medium mb-1">
                                            Download Entitlements
                                        </div>
                                        {o.entitlements.length === 0 ? (
                                            <div className="text-zinc-400">No download access granted.</div>
                                        ) : (
                                            <ul className="space-y-1 text-zinc-800">
                                                {o.entitlements.map((e) => (
                                                    <li key={e.id}>
                                                        • {e.product_title}{' '}
                                                        {e.revoked_at ? (
                                                            <span className="text-rose-600">(Revoked)</span>
                                                        ) : (
                                                            <span className="text-[#28A745] font-semibold">
                                                                (Active)
                                                            </span>
                                                        )}
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
