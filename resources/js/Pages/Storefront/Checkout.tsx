import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck, Tag } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { formatInr } from '@/lib/format';
import { useCurrency } from '@/lib/currency';
import type { SharedProps } from '@/types';

interface CheckoutItem {
    item_type: 'product' | 'bundle';
    item_id: number;
    title: string;
    slug: string;
    file_format: string;
    thumbnail_url: string | null;
    price_paise: number;
    effective_price_paise: number;
}

interface SimulatorOrder {
    order_id: number;
    order_number: string;
    razorpay_order_id: string;
    amount_paise: number;
}

declare global {
    interface Window {
        Razorpay?: new (options: Record<string, unknown>) => {
            open: () => void;
            on: (event: string, cb: (resp: Record<string, unknown>) => void) => void;
        };
    }
}

export default function Checkout({
    items,
    subtotalPaise,
}: {
    items: CheckoutItem[];
    subtotalPaise: number;
}) {
    const { auth, razorpay } = usePage<SharedProps>().props;
    const { currency, formatPrice } = useCurrency();
    const [customerName, setCustomerName] = useState(auth.user?.name || '');
    const [customerEmail, setCustomerEmail] = useState(auth.user?.email || '');
    const [customerPhone, setCustomerPhone] = useState(auth.user?.phone || '');
    const [couponCode, setCouponCode] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState<{
        code: string;
        discount_paise: number;
        description?: string;
    } | null>(null);
    const [couponError, setCouponError] = useState<string | null>(null);

    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [simulatorOrder, setSimulatorOrder] = useState<SimulatorOrder | null>(null);

    const csrfToken =
        (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';

    const discountPaise = appliedCoupon?.discount_paise ?? 0;
    const totalPaise = Math.max(0, subtotalPaise - discountPaise);

    const handleApplyCoupon = async (e: React.FormEvent) => {
        e.preventDefault();
        setCouponError(null);
        if (!couponCode.trim()) return;

        const res = await fetch('/cart/apply-coupon', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
                Accept: 'application/json',
            },
            body: JSON.stringify({
                code: couponCode.trim(),
                subtotal_paise: subtotalPaise,
            }),
        });
        const data = await res.json();
        if (!res.ok || !data.valid) {
            setAppliedCoupon(null);
            setCouponError(data.message || 'Invalid coupon.');
            return;
        }
        setAppliedCoupon({
            code: data.code,
            discount_paise: data.discount_paise,
            description: data.description,
        });
    };

    const loadRazorpayScript = (): Promise<boolean> => {
        if (window.Razorpay) return Promise.resolve(true);
        return new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const handleCheckout = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMessage(null);
        setLoading(true);

        try {
            const res = await fetch('/checkout/create-order', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    items: items.map((i) => ({ item_type: i.item_type, item_id: i.item_id })),
                    coupon_code: appliedCoupon?.code || null,
                    customer_name: customerName,
                    customer_email: customerEmail,
                    customer_phone: customerPhone,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setErrorMessage(data.message || 'Unable to start checkout.');
                setLoading(false);
                return;
            }

            if (data.free) {
                router.visit(data.redirect);
                return;
            }

            if (data.provider === 'simulator') {
                setSimulatorOrder({
                    order_id: data.order_id,
                    order_number: data.order_number,
                    razorpay_order_id: data.razorpay_order_id,
                    amount_paise: data.amount_paise,
                });
                setLoading(false);
                return;
            }

            const loaded = await loadRazorpayScript();
            if (!loaded || !window.Razorpay) {
                setErrorMessage('Could not load Razorpay Checkout. Please check your connection.');
                setLoading(false);
                return;
            }

            const rzp = new window.Razorpay({
                key: data.razorpay_key,
                amount: data.amount_paise,
                currency: data.currency,
                name: 'Oltag Digital',
                description: `Order ${data.order_number}`,
                order_id: data.razorpay_order_id,
                prefill: {
                    name: customerName,
                    email: customerEmail,
                    contact: customerPhone,
                },
                theme: { color: '#28A745' },
                handler: async (response: Record<string, string>) => {
                    const verifyRes = await fetch('/checkout/verify', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': csrfToken,
                            Accept: 'application/json',
                        },
                        body: JSON.stringify({
                            order_id: data.order_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                        }),
                    });
                    const verifyData = await verifyRes.json();
                    if (verifyRes.ok && verifyData.redirect) {
                        router.visit(verifyData.redirect);
                    } else {
                        setErrorMessage(verifyData.message || 'Payment verification failed.');
                        setLoading(false);
                    }
                },
                modal: {
                    ondismiss: async () => {
                        await fetch('/checkout/failed', {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                'X-CSRF-TOKEN': csrfToken,
                            },
                            body: JSON.stringify({
                                order_id: data.order_id,
                                reason: 'Payment window closed before completion.',
                            }),
                        });
                        setLoading(false);
                    },
                },
            });

            rzp.on('payment.failed', async (resp: Record<string, unknown>) => {
                const err = resp.error as Record<string, string> | undefined;
                await fetch('/checkout/failed', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken,
                    },
                    body: JSON.stringify({
                        order_id: data.order_id,
                        reason: err?.description || 'Razorpay payment failed.',
                    }),
                });
                setErrorMessage(err?.description || 'Payment failed. No files were unlocked.');
                setLoading(false);
            });

            rzp.open();
        } catch {
            setErrorMessage('Unexpected checkout error. Please try again.');
            setLoading(false);
        }
    };

    const handleSimulatorOutcome = async (outcome: 'success' | 'failed') => {
        if (!simulatorOrder) return;
        setLoading(true);
        setErrorMessage(null);

        const res = await fetch('/checkout/verify', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
                Accept: 'application/json',
            },
            body: JSON.stringify({
                order_id: simulatorOrder.order_id,
                razorpay_order_id: simulatorOrder.razorpay_order_id,
                simulator_outcome: outcome,
            }),
        });
        const data = await res.json();
        if (res.ok && data.redirect) {
            router.visit(data.redirect);
            return;
        }
        setSimulatorOrder(null);
        setErrorMessage(data.message || 'Simulated payment failed.');
        setLoading(false);
    };

    if (items.length === 0) {
        return (
            <StorefrontLayout>
                <Head title="Checkout" />
                <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
                    <h1 className="font-display font-bold text-2xl text-zinc-900">Nothing to check out</h1>
                    <p className="text-sm text-zinc-600">Add a digital product or bundle to your cart first.</p>
                    <Link
                        href="/explore"
                        className="inline-block px-5 py-2.5 rounded-xl bg-[#28A745] text-xs font-semibold text-white"
                    >
                        Explore Products
                    </Link>
                </div>
            </StorefrontLayout>
        );
    }

    return (
        <StorefrontLayout>
            <Head title="Secure INR Checkout" />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <div className="flex items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="font-display font-extrabold text-3xl text-zinc-900">Checkout</h1>
                        <p className="text-sm text-zinc-600 mt-1">
                            Instant digital delivery after INR payment verification.
                        </p>
                    </div>
                    {razorpay.testMode && (
                        <span className="px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-semibold">
                            Test Mode
                        </span>
                    )}
                </div>

                {errorMessage && (
                    <div className="mb-6 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 text-sm flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{errorMessage}</span>
                    </div>
                )}

                {simulatorOrder && (
                    <div className="mb-8 rounded-2xl bg-[#FEFCE8] border border-yellow-300 p-6 space-y-4">
                        <div className="flex items-center gap-2 text-amber-900 font-display font-bold text-lg">
                            <AlertTriangle className="w-5 h-5" />
                            Local Payment Simulator (Razorpay Keys Not Configured)
                        </div>
                        <p className="text-sm text-zinc-700">
                            Order <strong>{simulatorOrder.order_number}</strong> is pending for{' '}
                            <strong>{formatInr(simulatorOrder.amount_paise)}</strong>. Choose an outcome
                            to test end-to-end fulfillment:
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <button
                                type="button"
                                disabled={loading}
                                onClick={() => handleSimulatorOutcome('success')}
                                className="px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-sm font-semibold text-white inline-flex items-center gap-2"
                            >
                                <CheckCircle2 className="w-4 h-4" /> Simulate Successful INR Payment
                            </button>
                            <button
                                type="button"
                                disabled={loading}
                                onClick={() => handleSimulatorOutcome('failed')}
                                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-sm font-semibold text-white"
                            >
                                Simulate Failed Payment
                            </button>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <form onSubmit={handleCheckout} className="lg:col-span-7 space-y-6">
                        <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6 space-y-4">
                            <h2 className="font-display font-bold text-lg text-zinc-900">Billing & Delivery</h2>
                            <div>
                                <label htmlFor="billing-name" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                    Full name
                                </label>
                                <input
                                    id="billing-name"
                                    type="text"
                                    required
                                    value={customerName}
                                    onChange={(e) => setCustomerName(e.target.value)}
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                            </div>
                            <div>
                                <label htmlFor="billing-email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                    Delivery email (receipt & download link sent here)
                                </label>
                                <input
                                    id="billing-email"
                                    type="email"
                                    required
                                    value={customerEmail}
                                    onChange={(e) => setCustomerEmail(e.target.value)}
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                            </div>
                            <div>
                                <label htmlFor="billing-phone" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                    Phone (optional)
                                </label>
                                <input
                                    id="billing-phone"
                                    type="tel"
                                    value={customerPhone}
                                    onChange={(e) => setCustomerPhone(e.target.value)}
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-4 rounded-xl bg-[#28A745] hover:bg-[#218838] disabled:opacity-50 text-sm font-bold text-white inline-flex items-center justify-center gap-2 transition-colors"
                        >
                            <Lock className="w-4 h-4" />
                            {loading
                                ? 'Initializing Payment...'
                                : totalPaise === 0
                                  ? 'Complete Free Order'
                                  : `Pay ${formatInr(totalPaise)} with ${razorpay.configured ? 'Razorpay' : 'Test Simulator'}`}
                        </button>

                        <div className="flex items-center justify-center gap-2 text-xs text-zinc-500">
                            <ShieldCheck className="w-4 h-4 text-[#28A745]" />
                            <span>Server-verified INR pricing & HMAC-signed Razorpay webhooks.</span>
                        </div>
                    </form>

                    <div className="lg:col-span-5 space-y-6">
                        <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6 space-y-4">
                            <h2 className="font-display font-bold text-lg text-zinc-900">Items</h2>
                            <div className="space-y-3">
                                {items.map((item, idx) => (
                                    <div key={idx} className="flex items-center justify-between gap-3 text-sm">
                                        <div className="min-w-0">
                                            <div className="font-medium text-zinc-900 truncate">{item.title}</div>
                                            <div className="text-xs text-zinc-500 capitalize">
                                                {item.item_type} • {item.file_format}
                                            </div>
                                        </div>
                                        <span className="font-mono text-zinc-800 shrink-0">
                                            {formatPrice(item.effective_price_paise)}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            <form onSubmit={handleApplyCoupon} className="pt-4 border-t border-zinc-200 space-y-2">
                                <label className="block text-xs font-medium text-zinc-600">
                                    Have a coupon?
                                </label>
                                <div className="flex gap-2">
                                    <div className="relative flex-1">
                                        <Tag className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="text"
                                            value={couponCode}
                                            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                                            placeholder="OLTAG20"
                                            className="w-full rounded-xl bg-white border border-zinc-300 pl-8 pr-3 py-2 text-xs text-zinc-900 uppercase"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-white"
                                    >
                                        Apply
                                    </button>
                                </div>
                                {couponError && <p className="text-xs text-rose-600">{couponError}</p>}
                                {appliedCoupon && (
                                    <p className="text-xs text-[#28A745] font-medium">
                                        Applied {appliedCoupon.code}: −{formatInr(appliedCoupon.discount_paise)}
                                    </p>
                                )}
                            </form>

                            <div className="pt-4 border-t border-zinc-200 space-y-2 text-sm">
                                <div className="flex justify-between text-zinc-600">
                                    <span>Subtotal</span>
                                    <span>{formatPrice(subtotalPaise)}</span>
                                </div>
                                {discountPaise > 0 && (
                                    <div className="flex justify-between text-[#28A745] font-medium">
                                        <span>Discount</span>
                                        <span>−{formatPrice(discountPaise)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between font-display font-extrabold text-lg text-zinc-900 pt-2 border-t border-zinc-200">
                                    <span>Total ({currency})</span>
                                    <span>{formatPrice(totalPaise)}</span>
                                </div>
                                {currency !== 'INR' && (
                                    <p className="text-[11px] text-zinc-500 pt-1">
                                        Approx. display in {currency}. Razorpay processes the final
                                        charge in INR ({formatInr(totalPaise)}).
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
