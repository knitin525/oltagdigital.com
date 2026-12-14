import React from 'react';
import { Head, Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    Crown,
    Download,
    IndianRupee,
    Package,
    PackagePlus,
    RotateCcw,
    Users,
} from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatDate, formatInr } from '@/lib/format';

interface DashboardProps {
    metrics: {
        paid_sales_paise: number;
        pending_sales_paise: number;
        refunds_paise: number;
        net_receipts_paise: number;
        paid_orders_count: number;
        pending_orders_count: number;
        failed_orders_count: number;
        refunded_orders_count: number;
        total_units_sold: number;
        total_downloads_count: number;
        free_downloads_count: number;
        paid_subscription_downloads_count: number;
        active_subscribers_count: number;
        subscription_revenue_paise: number;
        total_products_count: number;
        published_products_count: number;
        total_users_count: number;
        customers_count: number;
        paying_customers_count: number;
    };
    topProducts: {
        id: number;
        title: string;
        slug: string;
        category: string | null;
        access_type: 'free' | 'subscription';
        file_size_formatted: string;
        sales_count: number;
        download_count: number;
        status: string;
    }[];
    recentOrders: {
        id: number;
        user_id: number | null;
        order_number: string;
        customer_name: string;
        customer_email: string;
        total_paise: number;
        status: string;
        payment_provider: string;
        razorpay_payment_id: string | null;
        paid_at: string | null;
        created_at: string;
        invoice_pdf_url: string;
        items_summary: string;
    }[];
}

export default function Dashboard({ metrics, topProducts, recentOrders }: DashboardProps) {
    return (
        <AdminLayout title="Dashboard">
            <Head title="Admin Dashboard" />

            <div className="space-y-8">
                {/* Executive Welcome Header */}
                <div className="rounded-2xl bg-white border border-zinc-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                    <div>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#28A745] text-[11px] font-bold uppercase tracking-wider">
                            Owner Console
                        </span>
                        <h2 className="font-display font-extrabold text-2xl text-zinc-900 mt-1.5">
                            Store Performance &amp; Operations
                        </h2>
                        <p className="text-xs sm:text-sm text-zinc-500 mt-0.5">
                            Manage digital assets, track subscription revenue, and monitor member downloads.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Link
                            href="/admin/users"
                            className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-semibold text-zinc-800 transition-colors"
                        >
                            Users ({metrics.total_users_count})
                        </Link>
                        <Link
                            href="/admin/orders"
                            className="px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-semibold text-zinc-800 transition-colors"
                        >
                            Payment History
                        </Link>
                        <Link
                            href="/admin/products/create"
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white transition-colors shadow-xs"
                        >
                            <PackagePlus className="w-4 h-4" /> Add New Product
                        </Link>
                    </div>
                </div>

                {/* Primary Owner Actions */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Link
                        href="/admin/products/create"
                        className="group rounded-2xl bg-gradient-to-br from-emerald-50 to-white border border-emerald-200 hover:border-[#28A745] p-6 flex items-center justify-between transition-all shadow-xs hover:shadow-md"
                    >
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-[#28A745] text-white flex items-center justify-center shadow-sm">
                                <PackagePlus className="w-6 h-6" />
                            </div>
                            <div>
                                <div className="font-display font-bold text-lg text-zinc-900">Add Product</div>
                                <div className="text-xs text-zinc-600 mt-0.5">
                                    Upload assets, auto-detect sizes &amp; thumbnails, and publish
                                </div>
                            </div>
                        </div>
                        <ArrowUpRight className="w-5 h-5 text-[#28A745] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </Link>

                    <Link
                        href="/admin/products"
                        className="group rounded-2xl bg-white border border-zinc-200 hover:border-[#28A745] p-6 flex items-center justify-between transition-all shadow-xs hover:shadow-md"
                    >
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-[#FFD600] text-zinc-900 flex items-center justify-center shadow-sm">
                                <Package className="w-6 h-6" />
                            </div>
                            <div>
                                <div className="font-display font-bold text-lg text-zinc-900">Manage Products</div>
                                <div className="text-xs text-zinc-500 mt-0.5">
                                    {metrics.published_products_count} published • {metrics.total_products_count} total
                                </div>
                            </div>
                        </div>
                        <ArrowUpRight className="w-5 h-5 text-zinc-400 group-hover:text-[#28A745] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </Link>
                </div>

                {/* Real Revenue, Sales, Users & Activity Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Total Paid Payments</span>
                            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-[#28A745] flex items-center justify-center">
                                <IndianRupee className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {formatInr(metrics.paid_sales_paise)}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">
                            {metrics.paid_orders_count} paid • {metrics.pending_orders_count} pending • {metrics.failed_orders_count} failed
                        </div>
                    </div>

                    <Link
                        href="/admin/subscribers"
                        className="rounded-2xl bg-white border border-zinc-200 hover:border-[#28A745] p-5 shadow-xs transition-colors"
                    >
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Active Subscribers</span>
                            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-[#28A745] flex items-center justify-center">
                                <Crown className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {metrics.active_subscribers_count}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">
                            {formatInr(metrics.subscription_revenue_paise)} plan revenue
                        </div>
                    </Link>

                    <Link
                        href="/admin/users"
                        className="rounded-2xl bg-white border border-zinc-200 hover:border-[#28A745] p-5 shadow-xs transition-colors"
                    >
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Registered Users</span>
                            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-[#28A745] flex items-center justify-center">
                                <Users className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {metrics.total_users_count}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">
                            {metrics.paying_customers_count} paying • {metrics.customers_count} customers
                        </div>
                    </Link>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Refunds</span>
                            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                                <RotateCcw className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {formatInr(metrics.refunds_paise)}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">
                            {metrics.refunded_orders_count} refunded orders
                        </div>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                            <span>Total Downloads</span>
                            <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                                <Download className="w-4 h-4" />
                            </span>
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {metrics.total_downloads_count}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">
                            {metrics.paid_subscription_downloads_count} plan • {metrics.free_downloads_count} free
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="rounded-2xl bg-white border border-zinc-200 p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="font-display font-bold text-base text-zinc-900">Top Products</h2>
                            <Link href="/admin/products" className="text-xs font-semibold text-[#28A745] hover:underline">
                                View all
                            </Link>
                        </div>
                        {topProducts.length === 0 ? (
                            <p className="text-xs text-zinc-500">No products yet.</p>
                        ) : (
                            <div className="divide-y divide-zinc-100">
                                {topProducts.map((p) => (
                                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <Link
                                                href={`/admin/products/${p.id}/edit`}
                                                className="text-sm font-medium text-zinc-900 hover:text-[#28A745] truncate block"
                                            >
                                                {p.title}
                                            </Link>
                                            <div className="text-xs text-zinc-500">
                                                {p.category || 'Uncategorized'} •{' '}
                                                {p.access_type === 'free' ? 'Free' : 'Subscription'} •{' '}
                                                {p.file_size_formatted}
                                            </div>
                                        </div>
                                        <div className="text-right text-xs shrink-0">
                                            <div className="font-semibold text-zinc-900">{p.download_count} downloads</div>
                                            <div className="text-zinc-500 capitalize">{p.status}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="font-display font-bold text-base text-zinc-900">
                                Recent Payment History
                            </h2>
                            <Link href="/admin/orders" className="text-xs font-semibold text-[#28A745] hover:underline">
                                View all payments
                            </Link>
                        </div>
                        {recentOrders.length === 0 ? (
                            <p className="text-xs text-zinc-500">No orders placed yet.</p>
                        ) : (
                            <div className="divide-y divide-zinc-100">
                                {recentOrders.map((o) => (
                                    <div key={o.id} className="py-3 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="text-sm font-medium text-zinc-900 truncate">
                                                {o.order_number} —{' '}
                                                {o.user_id ? (
                                                    <Link href={`/admin/users/${o.user_id}`} className="hover:text-[#28A745] underline">
                                                        {o.customer_name}
                                                    </Link>
                                                ) : (
                                                    o.customer_name
                                                )}
                                            </div>
                                            <div className="text-xs text-zinc-500 truncate">
                                                {o.customer_email} • {o.razorpay_payment_id || o.payment_provider} • {formatDate(o.paid_at || o.created_at)}
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <div className="text-sm font-semibold text-zinc-900">
                                                {formatInr(o.total_paise)}
                                            </div>
                                            <div className="flex items-center justify-end gap-2 text-[11px]">
                                                <span className="capitalize text-zinc-500">{o.status}</span>
                                                <a href={o.invoice_pdf_url} className="text-[#28A745] font-semibold hover:underline">
                                                    PDF
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
