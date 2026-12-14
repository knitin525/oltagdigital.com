import React, { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { Sparkles } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import SubscriptionPlansShowcase, { type ShowcasePlanItem } from '@/Components/SubscriptionPlansShowcase';
import type { SharedProps, SubscriptionQuotaSummary } from '@/types';

interface Props {
    plans: ShowcasePlanItem[];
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

    const handleSubscribe = async (plan: ShowcasePlanItem) => {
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

            <div className="bg-[#FAF6F0]/60 min-h-[75vh] py-12 sm:py-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-2xl mx-auto mb-8">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-[#28A745] text-xs font-extrabold uppercase tracking-wider mb-3">
                            <Sparkles className="w-3.5 h-3.5" /> 45% Off Launch Offer · 30 Calendar Days
                        </span>
                        <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-zinc-900">
                            Full Creative Subscription Plans
                        </h1>
                        <p className="text-zinc-600 mt-3 text-base">
                            Unlock templates, video assets, audio waveforms, vectors, fonts, and more for 30 exact calendar days — compare prices in INR or USD.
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

                    <SubscriptionPlansShowcase
                        plans={plans}
                        currentPlanId={quota?.plan?.id ?? null}
                        hasActiveSubscription={Boolean(quota?.has_active_subscription)}
                        loadingPlanId={loadingPlanId}
                        mode="pricing"
                        onSelectPlan={handleSubscribe}
                    />
                </div>
            </div>
        </StorefrontLayout>
    );
}
