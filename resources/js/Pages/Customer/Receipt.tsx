import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { formatDate, formatInr } from '@/lib/format';

interface ReceiptProps {
    order: {
        order_number: string;
        customer_name: string;
        customer_email: string;
        customer_phone?: string | null;
        status: string;
        payment_provider: string;
        razorpay_payment_id?: string | null;
        subtotal_paise: number;
        discount_paise: number;
        total_paise: number;
        coupon_code?: string | null;
        paid_at?: string | null;
        created_at?: string | null;
        invoice_pdf_url?: string;
        items: {
            id: number;
            title_snapshot: string;
            unit_price_paise: number;
            license_type_snapshot: string;
        }[];
    };
}

export default function Receipt({ order }: ReceiptProps) {
    return (
        <StorefrontLayout>
            <Head title={`Receipt ${order.order_number}`} />
            <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
                <div className="flex items-center justify-between print:hidden">
                    <Link
                        href="/my-downloads"
                        className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900"
                    >
                        <ArrowLeft className="w-4 h-4" /> Back to My Downloads
                    </Link>
                    <div className="flex items-center gap-2">
                        <a
                            href={order.invoice_pdf_url || `/orders/${order.order_number}/invoice.pdf`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                        >
                            <Download className="w-3.5 h-3.5" /> Download PDF Invoice
                        </a>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-white"
                        >
                            <Printer className="w-3.5 h-3.5" /> Print Receipt
                        </button>
                    </div>
                </div>

                <div className="rounded-2xl bg-white border border-zinc-200 shadow-sm p-6 sm:p-8 space-y-6">
                    <div className="flex items-start justify-between gap-4 pb-6 border-b border-zinc-200">
                        <div>
                            <div className="font-display font-extrabold text-xl text-zinc-900">Oltag Digital</div>
                            <div className="text-xs text-zinc-500 mt-0.5">https://oltagdigital.in</div>
                        </div>
                        <div className="text-right">
                            <div className="text-xs text-zinc-500">Receipt</div>
                            <div className="font-mono font-bold text-sm text-zinc-900">{order.order_number}</div>
                            <div className="text-xs text-zinc-500 mt-0.5">
                                {formatDate(order.paid_at || order.created_at)}
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div>
                            <div className="text-zinc-500">Billed To</div>
                            <div className="font-semibold text-zinc-900 mt-1">{order.customer_name}</div>
                            <div className="text-zinc-700">{order.customer_email}</div>
                            {order.customer_phone && <div className="text-zinc-500">{order.customer_phone}</div>}
                        </div>
                        <div className="sm:text-right">
                            <div className="text-zinc-500">Payment Details</div>
                            <div className="font-semibold text-zinc-900 capitalize mt-1">
                                Status: {order.status}
                            </div>
                            <div className="text-zinc-700 capitalize">Provider: {order.payment_provider}</div>
                            {order.razorpay_payment_id && (
                                <div className="font-mono text-zinc-500">{order.razorpay_payment_id}</div>
                            )}
                        </div>
                    </div>

                    <div className="border-t border-b border-zinc-200 py-4 space-y-3">
                        {order.items.map((item) => (
                            <div key={item.id} className="flex items-center justify-between text-sm">
                                <div>
                                    <div className="font-medium text-zinc-900">{item.title_snapshot}</div>
                                    <div className="text-xs text-zinc-500 capitalize">
                                        {item.license_type_snapshot} Licence
                                    </div>
                                </div>
                                <span className="font-mono text-zinc-900">
                                    {formatInr(item.unit_price_paise)}
                                </span>
                            </div>
                        ))}
                    </div>

                    <div className="space-y-1.5 text-sm">
                        <div className="flex justify-between text-zinc-600">
                            <span>Subtotal</span>
                            <span>{formatInr(order.subtotal_paise)}</span>
                        </div>
                        {order.discount_paise > 0 && (
                            <div className="flex justify-between text-[#28A745] font-medium">
                                <span>Coupon ({order.coupon_code})</span>
                                <span>−{formatInr(order.discount_paise)}</span>
                            </div>
                        )}
                        <div className="flex justify-between font-display font-extrabold text-lg text-zinc-900 pt-2 border-t border-zinc-200">
                            <span>Total Paid (INR)</span>
                            <span>{formatInr(order.total_paise)}</span>
                        </div>
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
