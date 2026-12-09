import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { CheckCircle2, Download, FileText, Package, Receipt } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { formatBytes, formatDate, formatInr } from '@/lib/format';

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
        license_terms?: string | null;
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
    invoice_pdf_url?: string;
    items: {
        id: number;
        item_type: string;
        title_snapshot: string;
        unit_price_paise: number;
        license_type_snapshot: string;
    }[];
}

export default function MyDownloads({
    entitlements,
    orders,
    highlightedOrder,
}: {
    entitlements: EntitlementRow[];
    orders: OrderRow[];
    highlightedOrder?: string | null;
}) {
    return (
        <StorefrontLayout>
            <Head title="My Downloads" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
                {highlightedOrder && (
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 flex items-center gap-3 text-emerald-900">
                        <CheckCircle2 className="w-5 h-5 text-[#28A745] shrink-0" />
                        <div className="text-sm">
                            Order <strong>{highlightedOrder}</strong> is confirmed! Your private,
                            expiring download links are ready below.
                        </div>
                    </div>
                )}

                <div>
                    <h1 className="font-display font-extrabold text-3xl text-zinc-900">My Downloads</h1>
                    <p className="text-sm text-zinc-600 mt-1">
                        Download links are generated exclusively for your account and expire after 30
                        minutes. Refresh this page anytime for fresh links.
                    </p>
                </div>

                <section className="space-y-4">
                    <h2 className="font-display font-bold text-xl text-zinc-900 flex items-center gap-2">
                        <Package className="w-5 h-5 text-[#28A745]" /> Your Digital Library ({entitlements.length})
                    </h2>

                    {entitlements.length === 0 ? (
                        <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-10 text-center space-y-3">
                            <p className="text-sm text-zinc-700">You don’t have any downloads yet.</p>
                            <Link
                                href="/explore"
                                className="inline-block px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                            >
                                Browse Digital Products
                            </Link>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {entitlements.map((entry) => (
                                <div
                                    key={entry.entitlement_id}
                                    className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-4 shadow-sm"
                                >
                                    <div className="flex items-start gap-4">
                                        <div className="w-20 h-16 rounded-xl bg-zinc-100 overflow-hidden shrink-0">
                                            {entry.product.thumbnail_url && (
                                                <img
                                                    src={entry.product.thumbnail_url}
                                                    alt={entry.product.title}
                                                    className="w-full h-full object-cover"
                                                />
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <h3 className="font-display font-bold text-base text-zinc-900 truncate">
                                                    {entry.product.title}
                                                </h3>
                                                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 shrink-0">
                                                    v{entry.product.version}
                                                </span>
                                            </div>
                                            <div className="text-xs text-zinc-500 mt-1">
                                                <span className="capitalize">{entry.product.license_type}</span> Licence •{' '}
                                                {entry.order_number && `Order ${entry.order_number}`}
                                            </div>
                                            {!entry.product.is_available_on_storefront && (
                                                <span className="inline-block mt-1.5 text-[11px] text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                                                    Archived from store — your download access is preserved
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="space-y-2 pt-2 border-t border-zinc-100">
                                        {entry.product.files.map((file) => (
                                            <a
                                                key={file.id}
                                                href={file.download_url}
                                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#F8F9FB] hover:bg-emerald-50 border border-zinc-200 hover:border-[#28A745] transition-colors text-xs"
                                            >
                                                <span className="font-medium text-zinc-800 truncate">
                                                    {file.display_name}
                                                </span>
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

                <section className="space-y-4">
                    <h2 className="font-display font-bold text-xl text-zinc-900 flex items-center gap-2">
                        <Receipt className="w-5 h-5 text-[#28A745]" /> Order History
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
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-right">Receipt</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                    {orders.map((order) => (
                                        <tr key={order.id} className="hover:bg-zinc-50">
                                            <td className="px-4 py-3 font-mono text-xs text-zinc-900">
                                                {order.order_number}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-zinc-500">
                                                {formatDate(order.created_at)}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-zinc-700">
                                                {order.items.map((i) => i.title_snapshot).join(', ')}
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
                                                        href={order.invoice_pdf_url || `/orders/${order.order_number}/invoice.pdf`}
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
            </div>
        </StorefrontLayout>
    );
}
