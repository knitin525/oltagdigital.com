import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Download, IndianRupee, MessageSquare, Package, Receipt } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatDate, formatInr } from '@/lib/format';

export default function AdminUserShow({
    profile,
    orders,
    entitlements,
    downloadLogs,
    supportQueries,
}: {
    profile: {
        id: number;
        name: string;
        email: string;
        phone: string | null;
        role: string;
        two_factor_enabled: boolean;
        created_at: string | null;
        total_spent_paise: number;
        paid_orders_count: number;
        total_orders_count: number;
        owned_products_count: number;
        total_downloads_count: number;
    };
    orders: {
        id: number;
        order_number: string;
        status: string;
        payment_provider: string;
        razorpay_order_id: string | null;
        razorpay_payment_id: string | null;
        total_paise: number;
        paid_at: string | null;
        created_at: string | null;
        invoice_pdf_url: string;
        items: { id: number; title_snapshot: string; unit_price_paise: number; license_type_snapshot: string }[];
    }[];
    entitlements: {
        id: number;
        product_title: string;
        product_format?: string | null;
        order_number?: string | null;
        granted_at?: string | null;
        revoked_at?: string | null;
    }[];
    downloadLogs: {
        id: number;
        product_title: string;
        file_name: string;
        order_number?: string | null;
        ip_address?: string | null;
        downloaded_at?: string | null;
    }[];
    supportQueries: {
        id: number;
        subject: string;
        order_number?: string | null;
        message: string;
        status: string;
        created_at?: string | null;
    }[];
}) {
    return (
        <AdminLayout title={`User Activity: ${profile.name}`}>
            <Head title={`User: ${profile.name}`} />

            <div className="space-y-6">
                <div className="flex items-center justify-between gap-3">
                    <Link
                        href="/admin/users"
                        className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900"
                    >
                        <ArrowLeft className="w-4 h-4" /> Back to All Users
                    </Link>
                    {profile.role !== 'admin' && (
                        <button
                            type="button"
                            onClick={() => router.post(`/admin/users/${profile.id}/impersonate`)}
                            className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-white cursor-pointer"
                        >
                            Open {profile.name}’s User Panel
                        </button>
                    )}
                </div>

                <div className="rounded-2xl bg-white border border-zinc-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="font-display font-extrabold text-2xl text-zinc-900">
                                {profile.name}
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-xs font-semibold capitalize">
                                {profile.role}
                            </span>
                        </div>
                        <div className="text-sm text-zinc-600 mt-1">
                            {profile.email}
                            {profile.phone ? ` • ${profile.phone}` : ''}
                            {profile.created_at ? ` • Joined ${formatDate(profile.created_at)}` : ''}
                        </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 text-center sm:text-right">
                        <div>
                            <div className="text-xs text-zinc-500">Total Paid</div>
                            <div className="font-display font-extrabold text-lg text-[#28A745]">
                                {formatInr(profile.total_spent_paise)}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-zinc-500">Orders</div>
                            <div className="font-display font-extrabold text-lg text-zinc-900">
                                {profile.paid_orders_count}/{profile.total_orders_count}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-zinc-500">Downloads</div>
                            <div className="font-display font-extrabold text-lg text-zinc-900">
                                {profile.total_downloads_count}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Payment & Order History */}
                <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4 shadow-xs">
                    <h3 className="font-display font-bold text-base text-zinc-900 flex items-center gap-2">
                        <IndianRupee className="w-4 h-4 text-[#28A745]" /> Payment &amp; Order History ({orders.length})
                    </h3>
                    {orders.length === 0 ? (
                        <p className="text-xs text-zinc-500">No orders placed by this user yet.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#F8F9FB] text-zinc-500 uppercase">
                                    <tr>
                                        <th className="px-3 py-2.5">Order</th>
                                        <th className="px-3 py-2.5">Date</th>
                                        <th className="px-3 py-2.5">Items</th>
                                        <th className="px-3 py-2.5">Payment ID</th>
                                        <th className="px-3 py-2.5">Status</th>
                                        <th className="px-3 py-2.5 text-right">Amount</th>
                                        <th className="px-3 py-2.5 text-right">Invoice</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                    {orders.map((o) => (
                                        <tr key={o.id}>
                                            <td className="px-3 py-2.5 font-mono font-semibold text-zinc-900">
                                                {o.order_number}
                                            </td>
                                            <td className="px-3 py-2.5 text-zinc-500">
                                                {formatDate(o.paid_at || o.created_at)}
                                            </td>
                                            <td className="px-3 py-2.5 text-zinc-800">
                                                {o.items.map((i) => i.title_snapshot).join(', ')}
                                            </td>
                                            <td className="px-3 py-2.5 font-mono text-zinc-500">
                                                {o.razorpay_payment_id || o.payment_provider}
                                            </td>
                                            <td className="px-3 py-2.5 capitalize font-semibold">{o.status}</td>
                                            <td className="px-3 py-2.5 text-right font-semibold text-zinc-900">
                                                {formatInr(o.total_paise)}
                                            </td>
                                            <td className="px-3 py-2.5 text-right">
                                                <a
                                                    href={o.invoice_pdf_url}
                                                    className="inline-flex items-center gap-1 text-[#28A745] hover:underline font-semibold"
                                                >
                                                    <Receipt className="w-3.5 h-3.5" /> PDF
                                                </a>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Owned Products */}
                    <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-3 shadow-xs">
                        <h3 className="font-display font-bold text-base text-zinc-900 flex items-center gap-2">
                            <Package className="w-4 h-4 text-[#28A745]" /> Product Entitlements ({entitlements.length})
                        </h3>
                        {entitlements.length === 0 ? (
                            <p className="text-xs text-zinc-500">No product entitlements.</p>
                        ) : (
                            <div className="divide-y divide-zinc-100 text-xs">
                                {entitlements.map((e) => (
                                    <div key={e.id} className="py-2.5 flex items-center justify-between gap-2">
                                        <div>
                                            <div className="font-semibold text-zinc-900">{e.product_title}</div>
                                            <div className="text-zinc-500">
                                                {e.order_number || 'Direct'} • {formatDate(e.granted_at)}
                                            </div>
                                        </div>
                                        <span className={e.revoked_at ? 'text-rose-600 font-semibold' : 'text-[#28A745] font-semibold'}>
                                            {e.revoked_at ? 'Revoked' : 'Active'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Download Logs */}
                    <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-3 shadow-xs">
                        <h3 className="font-display font-bold text-base text-zinc-900 flex items-center gap-2">
                            <Download className="w-4 h-4 text-[#28A745]" /> Download Logs ({downloadLogs.length})
                        </h3>
                        {downloadLogs.length === 0 ? (
                            <p className="text-xs text-zinc-500">No downloads recorded.</p>
                        ) : (
                            <div className="divide-y divide-zinc-100 text-xs max-h-80 overflow-y-auto">
                                {downloadLogs.map((log) => (
                                    <div key={log.id} className="py-2.5 flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                            <div className="font-medium text-zinc-900 truncate">{log.file_name}</div>
                                            <div className="text-zinc-500 truncate">
                                                {log.product_title}
                                                {log.ip_address ? ` • IP ${log.ip_address}` : ''}
                                            </div>
                                        </div>
                                        <span className="text-zinc-500 shrink-0">{formatDate(log.downloaded_at)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Support Queries */}
                <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-3 shadow-xs">
                    <h3 className="font-display font-bold text-base text-zinc-900 flex items-center gap-2">
                        <MessageSquare className="w-4 h-4 text-[#28A745]" /> Support Queries ({supportQueries.length})
                    </h3>
                    {supportQueries.length === 0 ? (
                        <p className="text-xs text-zinc-500">No support queries submitted by this user.</p>
                    ) : (
                        <div className="divide-y divide-zinc-100 text-xs">
                            {supportQueries.map((q) => (
                                <div key={q.id} className="py-3 space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-semibold text-zinc-900">{q.subject}</span>
                                        <span className="text-zinc-500">{formatDate(q.created_at)}</span>
                                    </div>
                                    <p className="text-zinc-600">{q.message}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
