import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    Clock,
    Crown,
    Download,
    FileText,
    IndianRupee,
    MessageSquare,
    Package,
    Receipt,
    ShoppingBag,
    Zap,
} from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { formatBytes, formatDate, formatInr } from '@/lib/format';
import type { SharedProps } from '@/types';

interface SummaryProps {
    total_spent_paise: number;
    paid_orders_count: number;
    total_orders_count: number;
    owned_products_count: number;
    total_downloads_count: number;
    queries_count: number;
    member_since?: string | null;
}

interface EntitlementRow {
    entitlement_id: number;
    granted_at: string | null;
    order_number: string | null;
    product: {
        id: number;
        title: string;
        slug: string;
        file_format: string;
        version: string;
        license_type: string;
        thumbnail_url: string | null;
        is_available_on_storefront: boolean;
        files: {
            id: number;
            display_name: string;
            size_bytes: number;
            version: string;
            download_url: string;
        }[];
    };
}

interface OrderRow {
    id: number;
    order_number: string;
    status: string;
    payment_provider: string;
    total_paise: number;
    razorpay_payment_id?: string | null;
    paid_at?: string | null;
    created_at?: string | null;
    receipt_url: string;
    invoice_pdf_url: string;
    items: {
        id: number;
        title_snapshot: string;
        unit_price_paise: number;
        license_type_snapshot: string;
    }[];
}

interface DownloadLogRow {
    id: number;
    product_title: string;
    product_slug?: string | null;
    file_name: string;
    order_number?: string | null;
    downloaded_at?: string | null;
}

interface SupportQueryRow {
    id: number;
    subject: string;
    order_number?: string | null;
    status: string;
    created_at?: string | null;
}

export default function CustomerDashboard({
    summary,
    entitlements,
    orders,
    downloadLogs,
    supportQueries,
    highlightedOrder,
}: {
    summary: SummaryProps;
    entitlements: EntitlementRow[];
    orders: OrderRow[];
    downloadLogs: DownloadLogRow[];
    supportQueries: SupportQueryRow[];
    highlightedOrder?: string | null;
}) {
    const { auth, subscriptionQuota } = usePage<SharedProps>().props;
    const quotaPercent =
        subscriptionQuota && subscriptionQuota.download_limit > 0
            ? Math.min(
                  100,
                  Math.round(
                      (subscriptionQuota.downloads_used / subscriptionQuota.download_limit) * 100
                  )
              )
            : 0;

    return (
        <StorefrontLayout>
            <Head title="My Account Dashboard" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
                {highlightedOrder && (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex items-center gap-3 text-emerald-900">
                        <CheckCircle2 className="w-5 h-5 text-[#28A745] shrink-0" />
                        <div className="text-sm">
                            Order <strong>{highlightedOrder}</strong> is confirmed! Your files and PDF
                            invoice are ready below.
                        </div>
                    </div>
                )}

                <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#28A745] text-[11px] font-bold uppercase tracking-wider">
                            Customer Account
                        </span>
                        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 mt-1.5">
                            Welcome, {auth.user?.name}
                        </h1>
                        <p className="text-xs sm:text-sm text-zinc-600 mt-0.5">
                            {auth.user?.email}
                            {summary.member_since ? ` • Member since ${formatDate(summary.member_since)}` : ''}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5 shrink-0">
                        <Link
                            href="/my-downloads"
                            className="px-4 py-2.5 rounded-xl bg-white border border-zinc-300 hover:border-[#28A745] text-xs font-semibold text-zinc-800"
                        >
                            My Downloads
                        </Link>
                        <Link
                            href="/support"
                            className="px-4 py-2.5 rounded-xl bg-white border border-zinc-300 hover:border-[#28A745] text-xs font-semibold text-zinc-800"
                        >
                            Need Help?
                        </Link>
                        <Link
                            href="/explore"
                            className="px-4 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                        >
                            Browse Store
                        </Link>
                    </div>
                </div>

                {/* Subscription & Download Quota Card */}
                <div className="rounded-2xl bg-white border border-zinc-200 p-6 shadow-xs">
                    {subscriptionQuota?.has_active_subscription && subscriptionQuota.plan ? (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#28A745] flex items-center justify-center">
                                        <Crown className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h2 className="font-display font-bold text-lg text-zinc-900">
                                                Your Plan: {subscriptionQuota.plan.name}
                                            </h2>
                                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold capitalize">
                                                {subscriptionQuota.status}
                                            </span>
                                        </div>
                                        <p className="text-xs text-zinc-500 mt-0.5">
                                            {subscriptionQuota.reset_date
                                                ? `Reset Date: ${formatDate(subscriptionQuota.reset_date)}`
                                                : 'No periodic reset'}
                                            {subscriptionQuota.ends_at
                                                ? ` • Renewal / Expiry: ${formatDate(subscriptionQuota.ends_at)}`
                                                : ''}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2.5">
                                    <Link
                                        href="/pricing"
                                        className="px-4 py-2 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white text-xs font-semibold"
                                    >
                                        Upgrade Plan
                                    </Link>
                                    {subscriptionQuota.status === 'active' && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (
                                                    window.confirm(
                                                        'Cancel auto-renewal? You will keep access until the end of your current period.'
                                                    )
                                                ) {
                                                    router.post('/subscriptions/cancel');
                                                }
                                            }}
                                            className="px-3.5 py-2 rounded-xl border border-zinc-300 hover:bg-zinc-50 text-xs font-semibold text-zinc-700"
                                        >
                                            Cancel Subscription
                                        </button>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                                {(subscriptionQuota.daily_download_limit ?? 0) > 0 ? (
                                    <>
                                        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                                            <div className="text-xs text-zinc-500">Downloaded Today</div>
                                            <div className="font-display font-bold text-xl text-zinc-900 mt-0.5">
                                                {subscriptionQuota.daily_downloads_used ?? 0} /{' '}
                                                {subscriptionQuota.daily_download_limit} files
                                            </div>
                                        </div>
                                        <div
                                            className={`p-3.5 rounded-xl border ${
                                                subscriptionQuota.is_daily_exhausted
                                                    ? 'bg-amber-50 border-amber-300'
                                                    : 'bg-emerald-50/60 border-emerald-200'
                                            }`}
                                        >
                                            <div className="text-xs text-zinc-600">
                                                Remaining Today
                                            </div>
                                            <div
                                                className={`font-display font-bold text-xl mt-0.5 ${
                                                    subscriptionQuota.is_daily_exhausted
                                                        ? 'text-amber-700'
                                                        : 'text-[#28A745]'
                                                }`}
                                            >
                                                {subscriptionQuota.daily_downloads_remaining ?? 0}{' '}
                                                {subscriptionQuota.is_daily_exhausted
                                                    ? '· Try Tomorrow'
                                                    : 'left today'}
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                                            <div className="text-xs text-zinc-500">Downloads Used</div>
                                            <div className="font-display font-bold text-xl text-zinc-900 mt-0.5">
                                                {subscriptionQuota.downloads_used} /{' '}
                                                {subscriptionQuota.download_limit === 0
                                                    ? '∞'
                                                    : subscriptionQuota.download_limit}
                                            </div>
                                        </div>
                                        <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                                            <div className="text-xs text-zinc-600">
                                                Downloads Remaining
                                            </div>
                                            <div className="font-display font-bold text-xl text-[#28A745] mt-0.5">
                                                {subscriptionQuota.downloads_remaining === null
                                                    ? 'Unlimited'
                                                    : subscriptionQuota.downloads_remaining}
                                            </div>
                                        </div>
                                    </>
                                )}
                                <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                                    <div className="text-xs text-zinc-500">Plan Validity End</div>
                                    <div className="font-display font-bold text-base text-zinc-900 mt-1">
                                        {formatDate(subscriptionQuota.ends_at || subscriptionQuota.reset_date)}
                                    </div>
                                </div>
                            </div>

                            {subscriptionQuota.is_daily_exhausted && (
                                <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-start gap-2.5">
                                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                        <span>
                                            <strong>Daily download limit reached ({subscriptionQuota.daily_downloads_used}/{subscriptionQuota.daily_download_limit} files today).</strong>{' '}
                                            Please try again tomorrow when your daily counter resets, or upgrade to Full Subscription for unlimited downloads.
                                        </span>
                                    </div>
                                    <Link
                                        href="/pricing"
                                        className="px-4 py-2 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white text-xs font-bold shrink-0 text-center"
                                    >
                                        Upgrade to Unlimited
                                    </Link>
                                </div>
                            )}

                            {subscriptionQuota.download_limit > 0 && (
                                <div className="space-y-1.5">
                                    <div className="w-full h-2.5 rounded-full bg-zinc-100 overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all ${
                                                subscriptionQuota.is_exhausted
                                                    ? 'bg-amber-500'
                                                    : 'bg-[#28A745]'
                                            }`}
                                            style={{ width: `${quotaPercent}%` }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center">
                                    <Zap className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="font-display font-bold text-lg text-zinc-900">
                                        {subscriptionQuota?.status === 'expired'
                                            ? 'Your Subscription Has Expired'
                                            : 'No Active Subscription'}
                                    </h2>
                                    <p className="text-xs text-zinc-500 mt-0.5">
                                        Subscribe to a plan to unlock all premium digital assets and monthly download credits.
                                    </p>
                                </div>
                            </div>
                            <Link
                                href="/pricing"
                                className="px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white text-xs font-bold shrink-0"
                            >
                                {subscriptionQuota?.status === 'expired'
                                    ? 'Renew Subscription'
                                    : 'View Subscription Plans'}
                            </Link>
                        </div>
                    )}
                </div>

                {/* Account Summary Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Total Spent</span>
                            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-[#28A745] flex items-center justify-center">
                                <IndianRupee className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {formatInr(summary.total_spent_paise)}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">
                            Across {summary.paid_orders_count} paid orders
                        </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Orders Placed</span>
                            <span className="w-8 h-8 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center">
                                <ShoppingBag className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {summary.total_orders_count}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">
                            {summary.paid_orders_count} completed
                        </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Owned Products</span>
                            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-[#28A745] flex items-center justify-center">
                                <Package className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {summary.owned_products_count}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">Active licences</div>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>File Downloads</span>
                            <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                                <Download className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {summary.total_downloads_count}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">
                            {summary.queries_count} support queries
                        </div>
                    </div>
                </div>

                {/* Purchased Digital Library */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="font-display font-bold text-xl text-zinc-900 flex items-center gap-2">
                            <Package className="w-5 h-5 text-[#28A745]" /> Your Digital Library ({entitlements.length})
                        </h2>
                        <Link href="/my-downloads" className="text-xs font-semibold text-[#28A745] hover:underline">
                            Open Downloads View
                        </Link>
                    </div>

                    {entitlements.length === 0 ? (
                        <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-8 text-center space-y-3">
                            <p className="text-sm text-zinc-700">You haven’t purchased any digital products yet.</p>
                            <Link
                                href="/explore"
                                className="inline-block px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                            >
                                Explore Products
                            </Link>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {entitlements.map((entry) => (
                                <div
                                    key={entry.entitlement_id}
                                    className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-3 shadow-xs"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <h3 className="font-display font-bold text-base text-zinc-900">
                                                {entry.product.title}
                                            </h3>
                                            <div className="text-xs text-zinc-500 mt-0.5">
                                                <span className="capitalize">{entry.product.license_type}</span> Licence • v{entry.product.version}
                                                {entry.order_number ? ` • ${entry.order_number}` : ''}
                                            </div>
                                        </div>
                                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">
                                            {entry.product.file_format}
                                        </span>
                                    </div>
                                    <div className="space-y-2 pt-2 border-t border-zinc-100">
                                        {entry.product.files.map((file) => (
                                            <a
                                                key={file.id}
                                                href={file.download_url}
                                                className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-[#F8F9FB] hover:bg-emerald-50 border border-zinc-200 hover:border-[#28A745] text-xs"
                                            >
                                                <span className="font-medium text-zinc-800 truncate">{file.display_name}</span>
                                                <span className="inline-flex items-center gap-1.5 text-[#28A745] font-semibold shrink-0">
                                                    <span>{formatBytes(file.size_bytes)}</span>
                                                    <Download className="w-3.5 h-3.5" />
                                                </span>
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Order & Payment History */}
                <section className="space-y-4">
                    <h2 className="font-display font-bold text-xl text-zinc-900 flex items-center gap-2">
                        <Receipt className="w-5 h-5 text-[#28A745]" /> Payment &amp; Order History
                    </h2>

                    {orders.length === 0 ? (
                        <p className="text-sm text-zinc-600">No orders placed yet.</p>
                    ) : (
                        <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-[#F8F9FB] text-xs text-zinc-500 uppercase">
                                    <tr>
                                        <th className="px-4 py-3">Order</th>
                                        <th className="px-4 py-3">Date</th>
                                        <th className="px-4 py-3">Items</th>
                                        <th className="px-4 py-3">Payment ID</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Amount</th>
                                        <th className="px-4 py-3 text-right">Invoice</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                    {orders.map((order) => (
                                        <tr key={order.id} className="hover:bg-zinc-50">
                                            <td className="px-4 py-3 font-mono text-xs text-zinc-900">
                                                {order.order_number}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-zinc-500">
                                                {formatDate(order.paid_at || order.created_at)}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-zinc-700">
                                                {order.items.map((i) => i.title_snapshot).join(', ')}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-[11px] text-zinc-500">
                                                {order.razorpay_payment_id || order.payment_provider}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                                                        order.status === 'paid'
                                                            ? 'bg-emerald-100 text-emerald-800'
                                                            : order.status === 'refunded'
                                                              ? 'bg-amber-100 text-amber-800'
                                                              : order.status === 'failed'
                                                                ? 'bg-rose-100 text-rose-800'
                                                                : 'bg-zinc-100 text-zinc-700'
                                                    }`}
                                                >
                                                    {order.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold text-zinc-900">
                                                {formatInr(order.total_paise)}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-3">
                                                    <a
                                                        href={order.invoice_pdf_url}
                                                        className="inline-flex items-center gap-1 text-xs text-zinc-700 hover:text-zinc-900 hover:underline font-semibold"
                                                    >
                                                        <Download className="w-3.5 h-3.5" /> PDF
                                                    </a>
                                                    <Link
                                                        href={order.receipt_url}
                                                        className="inline-flex items-center gap-1 text-xs text-[#28A745] hover:underline font-semibold"
                                                    >
                                                        <FileText className="w-3.5 h-3.5" /> Receipt
                                                    </Link>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                {/* Download Activity & Support Queries */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <section className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                        <h2 className="font-display font-bold text-base text-zinc-900 flex items-center gap-2">
                            <Clock className="w-4 h-4 text-[#28A745]" /> Download Activity History
                        </h2>
                        {downloadLogs.length === 0 ? (
                            <p className="text-xs text-zinc-500">No files downloaded yet.</p>
                        ) : (
                            <div className="divide-y divide-zinc-100">
                                {downloadLogs.map((log) => (
                                    <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                        <div className="min-w-0">
                                            <div className="font-medium text-zinc-900 truncate">{log.file_name}</div>
                                            <div className="text-zinc-500 truncate">
                                                {log.product_title}
                                                {log.order_number ? ` • ${log.order_number}` : ''}
                                            </div>
                                        </div>
                                        <span className="text-zinc-500 shrink-0">
                                            {formatDate(log.downloaded_at)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="font-display font-bold text-base text-zinc-900 flex items-center gap-2">
                                <MessageSquare className="w-4 h-4 text-[#28A745]" /> My Support Queries
                            </h2>
                            <Link href="/support" className="text-xs font-semibold text-[#28A745] hover:underline">
                                New Query
                            </Link>
                        </div>
                        {supportQueries.length === 0 ? (
                            <p className="text-xs text-zinc-500">No support queries submitted yet.</p>
                        ) : (
                            <div className="divide-y divide-zinc-100">
                                {supportQueries.map((q) => (
                                    <div key={q.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                        <div className="min-w-0">
                                            <div className="font-medium text-zinc-900 truncate">{q.subject}</div>
                                            <div className="text-zinc-500">
                                                {formatDate(q.created_at)}
                                                {q.order_number ? ` • ${q.order_number}` : ''}
                                            </div>
                                        </div>
                                        <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 font-semibold capitalize shrink-0">
                                            {q.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </StorefrontLayout>
    );
}
