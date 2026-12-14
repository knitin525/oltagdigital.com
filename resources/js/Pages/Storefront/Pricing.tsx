import React, { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { CheckCircle2, Crown, Sparkles, Zap } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { formatInr } from '@/lib/format';
import type { SharedProps, SubscriptionQuotaSummary } from '@/types';

interface PlanCard {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    billing_price_paise: number;
    billing_interval: 'monthly' | 'yearly' | 'lifetime' | 'free';
    download_limit: number;
    quota_reset_interval: string;
    features: string[];
    is_featured: boolean;
}

interface Props {
    plans: PlanCard[];
    quota: SubscriptionQuotaSummary;
}

export default function Pricing({ plans, quota }: Props) {
    const { auth, razorpay } = usePage<SharedProps>().props;
    const [loadingPlanId, setLoadingPlanId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    const loadRazorpayScript = (): Promise<boolean> =>
        new Promise((resolve) => {
            if (window.Razorpay) return resolve(true);
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });

    const handleSubscribe = async (plan: PlanCard) => {
        if (!auth.user) {
            router.visit('/login');
            return;
        }

        setError(null);
        setLoadingPlanId(plan.id);

        try {
            const csrf =
                document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || '';
            const res = await fetch('/subscriptions/create-order', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({ plan_id: plan.id }),
            });

            const orderData = await res.json();
            if (!res.ok) {
                setError(orderData.message || 'Unable to start subscription checkout.');
                setLoadingPlanId(null);
                return;
            }

            if (orderData.free_activated) {
                router.visit(orderData.redirect || '/dashboard');
                return;
            }

            if (orderData.provider === 'simulator') {
                const verifyRes = await fetch('/subscriptions/verify', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-CSRF-TOKEN': csrf,
                    },
                    body: JSON.stringify({
                        razorpay_order_id: orderData.razorpay_order_id,
                        razorpay_payment_id: `sim_pay_${Date.now()}`,
                        razorpay_signature: 'simulator',
                    }),
                });
                const verifyJson = await verifyRes.json();
                if (verifyRes.ok && verifyJson.verified) {
                    router.visit(verifyJson.redirect || '/dashboard');
                } else {
                    setError(verifyJson.message || 'Subscription verification failed.');
                }
                setLoadingPlanId(null);
                return;
            }

            const loaded = await loadRazorpayScript();
            if (!loaded || !window.Razorpay) {
                setError('Unable to load Razorpay checkout script.');
                setLoadingPlanId(null);
                return;
            }

            const rzp = new window.Razorpay({
                key: orderData.key,
                amount: orderData.amount_paise,
                currency: orderData.currency,
                name: 'Oltag Digital',
                description: `${plan.name} Subscription`,
                order_id: orderData.razorpay_order_id,
                prefill: {
                    name: orderData.customer?.name,
                    email: orderData.customer?.email,
                    contact: orderData.customer?.phone,
                },
                theme: { color: '#28A745' },
                handler: async (response: Record<string, string>) => {
                    const vRes = await fetch('/subscriptions/verify', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Accept: 'application/json',
                            'X-CSRF-TOKEN': csrf,
                        },
                        body: JSON.stringify(response),
                    });
                    const vJson = await vRes.json();
                    if (vRes.ok && vJson.verified) {
                        router.visit(vJson.redirect || '/dashboard');
                    } else {
                        setError(vJson.message || 'Payment verification failed.');
                    }
                    setLoadingPlanId(null);
                },
                modal: {
                    ondismiss: () => setLoadingPlanId(null),
                },
            });

            rzp.open();
        } catch {
            setError('Something went wrong. Please try again.');
            setLoadingPlanId(null);
        }
    };

    return (
        <StorefrontLayout>
            <Head title="Subscription Plans" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
                <div className="text-center max-w-2xl mx-auto mb-12">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#28A745] text-xs font-bold uppercase tracking-wider mb-3">
                        <Sparkles className="w-3.5 h-3.5" /> Unlimited Creativity
                    </span>
                    <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-zinc-900">
                        Simple, Flexible Subscription Plans
                    </h1>
                    <p className="text-zinc-600 mt-3 text-base">
                        Subscribe once and download templates, video assets, audio tracks, vectors, fonts, and more with clear monthly credits.
                    </p>
                    {razorpay.simulatorEnabled && (
                        <p className="mt-2 text-xs text-amber-700 bg-amber-50 inline-block px-3 py-1 rounded-full border border-amber-200">
                            Test Simulator Mode Active (Razorpay keys not configured)
                        </p>
                    )}
                </div>

                {error && (
                    <div className="max-w-2xl mx-auto mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 text-center">
                        {error}
                    </div>
                )}

                {plans.length === 0 ? (
                    <div className="text-center py-14 rounded-2xl border border-zinc-200 bg-zinc-50 text-zinc-600">
                        Subscription plans are being configured by the administrator.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
                        {plans.map((plan) => {
                            const isCurrent =
                                quota?.has_active_subscription && quota.plan?.id === plan.id;

                            return (
                                <div
                                    key={plan.id}
                                    className={`rounded-3xl bg-white border p-7 flex flex-col justify-between transition-all ${
                                        plan.is_featured
                                            ? 'border-[#28A745] ring-2 ring-[#28A745]/20 shadow-xl shadow-emerald-950/5'
                                            : 'border-zinc-200 shadow-sm'
                                    }`}
                                >
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-3">
                                            <h2 className="font-display font-bold text-xl text-zinc-900">
                                                {plan.name}
                                            </h2>
                                            {plan.is_featured && (
                                                <span className="px-2.5 py-0.5 rounded-full bg-[#28A745] text-white text-[11px] font-bold uppercase">
                                                    Popular
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-baseline gap-1.5 mb-2">
                                            <span className="font-display font-extrabold text-4xl text-zinc-900">
                                                {formatInr(plan.billing_price_paise)}
                                            </span>
                                            <span className="text-sm text-zinc-500">
                                                / {plan.billing_interval}
                                            </span>
                                        </div>

                                        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#28A745] mb-4">
                                            <Zap className="w-4 h-4" />
                                            {plan.download_limit === 0
                                                ? 'Unlimited downloads'
                                                : `${plan.download_limit} downloads per ${plan.quota_reset_interval === 'yearly' ? 'year' : 'month'}`}
                                        </div>

                                        {plan.description && (
                                            <p className="text-sm text-zinc-600 mb-5">
                                                {plan.description}
                                            </p>
                                        )}

                                        <ul className="space-y-2.5 mb-7">
                                            {(plan.features || []).map((feat, idx) => (
                                                <li
                                                    key={idx}
                                                    className="flex items-start gap-2 text-sm text-zinc-700"
                                                >
                                                    <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                                    <span>{feat}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>

                                    <button
                                        type="button"
                                        disabled={isCurrent || loadingPlanId === plan.id}
                                        onClick={() => handleSubscribe(plan)}
                                        className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                                            isCurrent
                                                ? 'bg-emerald-50 text-[#28A745] border border-emerald-200 cursor-default'
                                                : plan.is_featured
                                                  ? 'bg-[#28A745] hover:bg-[#218838] text-white'
                                                  : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                                        }`}
                                    >
                                        <Crown className="w-4 h-4" />
                                        <span>
                                            {isCurrent
                                                ? 'Current Active Plan'
                                                : loadingPlanId === plan.id
                                                  ? 'Processing...'
                                                  : plan.billing_price_paise === 0
                                                    ? 'Activate Free Plan'
                                                    : `Subscribe to ${plan.name}`}
                                        </span>
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </StorefrontLayout>
    );
}
