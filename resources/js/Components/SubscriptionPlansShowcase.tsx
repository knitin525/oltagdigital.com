import React from 'react';
import { Link } from '@inertiajs/react';
import {
    CalendarDays,
    CheckCircle2,
    Crown,
    Globe,
    ShieldCheck,
    Sparkles,
    Zap,
} from 'lucide-react';
import { formatConvertedPrice, useCurrency } from '@/lib/currency';

export interface ShowcasePlanItem {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    billing_price_paise: number;
    original_price_paise?: number | null;
    discount_percent?: number | null;
    savings_paise?: number | null;
    billing_interval: 'monthly' | 'yearly' | 'lifetime' | 'free';
    duration_days?: number | null;
    download_limit: number;
    quota_reset_interval: string;
    features: string[];
    is_featured: boolean;
}

interface Props {
    plans: ShowcasePlanItem[];
    currentPlanId?: number | null;
    hasActiveSubscription?: boolean;
    loadingPlanId?: number | null;
    mode: 'home' | 'pricing';
    onSelectPlan?: (plan: ShowcasePlanItem) => void;
}

const DEFAULT_FALLBACK_PLANS: ShowcasePlanItem[] = [
    {
        id: -1,
        name: 'Free Starter',
        slug: 'free-starter',
        description: 'Try Oltag Digital quality with free samples, vectors, and audio previews.',
        billing_price_paise: 0,
        original_price_paise: null,
        discount_percent: 0,
        savings_paise: 0,
        billing_interval: 'free',
        duration_days: null,
        download_limit: 5,
        quota_reset_interval: 'monthly',
        features: [
            'Instant access to all Free Sample packs',
            '5 starter downloads per month',
            'Preview WAV waveforms & HD videos',
        ],
        is_featured: false,
    },
    {
        id: 0,
        name: 'Full Subscription',
        slug: 'full-subscription-monthly',
        description: 'Complete all-access creative library pass for 30 exact calendar days.',
        billing_price_paise: 54900,
        original_price_paise: 99900,
        discount_percent: 45,
        savings_paise: 45000,
        billing_interval: 'monthly',
        duration_days: 30,
        download_limit: 0,
        quota_reset_interval: 'monthly',
        features: [
            'Full 30 calendar days unlimited access',
            'All Video Templates, Footage, WAV Audio & SFX',
            'Vectors, Design Kits, Fonts, UI Kits & 3D Assets',
            'Commercial client licence & instant PDF invoices',
        ],
        is_featured: true,
    },
];

export default function SubscriptionPlansShowcase({
    plans,
    currentPlanId = null,
    hasActiveSubscription = false,
    loadingPlanId = null,
    mode,
    onSelectPlan,
}: Props) {
    const { currency, changeCurrency, formatPrice } = useCurrency();

    const activePlans = plans.length > 0 ? plans : DEFAULT_FALLBACK_PLANS;
    const showAgencyCard = plans.length === 0 || activePlans.length < 3;

    const resolveOfferStats = (plan: ShowcasePlanItem) => {
        const originalPaise =
            plan.original_price_paise && plan.original_price_paise > plan.billing_price_paise
                ? plan.original_price_paise
                : null;
        const discountPct =
            originalPaise && originalPaise > 0
                ? plan.discount_percent && plan.discount_percent > 0
                    ? plan.discount_percent
                    : Math.round(((originalPaise - plan.billing_price_paise) / originalPaise) * 100)
                : 0;
        const savingsPaise = originalPaise ? originalPaise - plan.billing_price_paise : 0;
        const durationDays =
            plan.duration_days ??
            (plan.billing_interval === 'monthly'
                ? 30
                : plan.billing_interval === 'yearly'
                  ? 365
                  : null);

        return { originalPaise, discountPct, savingsPaise, durationDays };
    };

    const renderAlternateCurrencyLine = (
        billingPaise: number,
        originalPaise: number | null
    ) => {
        if (billingPaise <= 0) return null;
        if (currency === 'INR') {
            return (
                <div className="text-[11px] font-medium text-zinc-400 mt-1.5">
                    ≈ {formatConvertedPrice(billingPaise, 'USD')} USD
                    {originalPaise
                        ? ` (Regular ${formatConvertedPrice(originalPaise, 'USD')} USD)`
                        : ''}
                </div>
            );
        }
        return (
            <div className="text-[11px] font-medium text-zinc-400 mt-1.5">
                Billed {formatConvertedPrice(billingPaise, 'INR')} INR at checkout
                {originalPaise
                    ? ` (MRP ${formatConvertedPrice(originalPaise, 'INR')})`
                    : ''}
            </div>
        );
    };

    return (
        <div>
            {/* Inline INR / USD Conversion Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-9">
                <div
                    role="group"
                    aria-label="Subscription currency switcher"
                    className="inline-flex items-center rounded-full bg-white border border-zinc-200 p-1 shadow-sm"
                >
                    <button
                        type="button"
                        onClick={() => changeCurrency('INR')}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                            currency === 'INR'
                                ? 'bg-[#28A745] text-white shadow-sm'
                                : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                    >
                        ₹ INR (India)
                    </button>
                    <button
                        type="button"
                        onClick={() => changeCurrency('USD')}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                            currency === 'USD'
                                ? 'bg-[#28A745] text-white shadow-sm'
                                : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                    >
                        $ USD (International)
                    </button>
                </div>

                <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                    <Globe className="w-3.5 h-3.5 text-[#28A745]" />
                    <span>
                        {currency === 'INR'
                            ? 'Showing Indian Rupee prices with live USD equivalent'
                            : `Converted to ${currency} · Instant activation via Razorpay`}
                    </span>
                </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto items-stretch">
                {activePlans.map((plan) => {
                    const isFeatured = plan.is_featured;
                    const isFree = plan.billing_interval === 'free' || plan.billing_price_paise === 0;
                    const isCurrent = hasActiveSubscription && currentPlanId === plan.id && plan.id > 0;
                    const { originalPaise, discountPct, savingsPaise, durationDays } =
                        resolveOfferStats(plan);
                    const intervalLabel =
                        durationDays === 30
                            ? '30 Calendar Days'
                            : durationDays
                              ? `${durationDays} Calendar Days`
                              : plan.billing_interval === 'free'
                                ? 'Forever'
                                : plan.billing_interval;

                    return (
                        <div
                            key={plan.id}
                            className={`relative rounded-3xl p-7 flex flex-col justify-between transition-all ${
                                isFeatured
                                    ? 'bg-[#141619] text-white border-2 border-[#28A745] shadow-2xl shadow-emerald-950/20 md:-translate-y-1.5'
                                    : 'bg-white text-zinc-900 border border-zinc-200 shadow-sm hover:border-zinc-300'
                            }`}
                        >
                            {isFeatured && (
                                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#28A745] to-emerald-500 text-white text-[11px] font-extrabold uppercase tracking-wider whitespace-nowrap shadow-md">
                                    <Sparkles className="w-3 h-3" />
                                    {discountPct > 0
                                        ? `Launch Offer · ${discountPct}% OFF`
                                        : 'Most Popular'}
                                </span>
                            )}

                            <div>
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <h3
                                            className={`font-display font-bold text-xl ${
                                                isFeatured ? 'text-white' : 'text-zinc-900'
                                            }`}
                                        >
                                            {plan.name}
                                        </h3>
                                        {plan.description && (
                                            <p
                                                className={`text-xs mt-1.5 leading-relaxed min-h-[34px] ${
                                                    isFeatured ? 'text-zinc-300' : 'text-zinc-600'
                                                }`}
                                            >
                                                {plan.description}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Calendar validity badge */}
                                <div className="mt-4">
                                    <span
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                            isFeatured
                                                ? 'bg-emerald-500/15 text-[#4ADE80] border border-emerald-500/30'
                                                : 'bg-emerald-50 text-[#28A745] border border-emerald-100'
                                        }`}
                                    >
                                        <CalendarDays className="w-3.5 h-3.5" />
                                        {durationDays
                                            ? `1 Month · ${durationDays} Calendar Days`
                                            : isFree
                                              ? 'Free Starter Access'
                                              : plan.billing_interval}
                                    </span>
                                </div>

                                {/* Pricing & Discount Box */}
                                <div
                                    className={`mt-4 rounded-2xl p-4 ${
                                        isFeatured
                                            ? 'bg-white/5 border border-white/10'
                                            : 'bg-[#F8F9FB] border border-zinc-200/80'
                                    }`}
                                >
                                    {originalPaise && discountPct > 0 && (
                                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                            <span
                                                className={`text-sm font-semibold line-through ${
                                                    isFeatured ? 'text-zinc-400' : 'text-zinc-400'
                                                }`}
                                            >
                                                {formatPrice(originalPaise)}
                                            </span>
                                            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-zinc-950 text-[11px] font-extrabold uppercase tracking-wide">
                                                {discountPct}% OFF
                                            </span>
                                            <span
                                                className={`text-xs font-semibold ${
                                                    isFeatured ? 'text-[#4ADE80]' : 'text-[#28A745]'
                                                }`}
                                            >
                                                Save {formatPrice(savingsPaise)}
                                            </span>
                                        </div>
                                    )}

                                    <div className="flex items-baseline gap-2">
                                        <span
                                            className={`font-display font-extrabold text-4xl tracking-tight ${
                                                isFeatured ? 'text-white' : 'text-zinc-900'
                                            }`}
                                        >
                                            {isFree
                                                ? currency === 'USD'
                                                    ? '$0'
                                                    : '₹0'
                                                : formatPrice(plan.billing_price_paise)}
                                        </span>
                                        <span
                                            className={`text-xs font-medium ${
                                                isFeatured ? 'text-zinc-400' : 'text-zinc-500'
                                            }`}
                                        >
                                            / {intervalLabel}
                                        </span>
                                    </div>

                                    {renderAlternateCurrencyLine(
                                        plan.billing_price_paise,
                                        originalPaise
                                    )}
                                </div>

                                <div
                                    className={`inline-flex items-center gap-1.5 text-xs font-bold mt-4 ${
                                        isFeatured ? 'text-[#4ADE80]' : 'text-[#28A745]'
                                    }`}
                                >
                                    <Zap className="w-3.5 h-3.5" />
                                    {plan.download_limit === 0
                                        ? 'Unlimited full-library downloads'
                                        : `${plan.download_limit} downloads per ${
                                              durationDays === 30
                                                  ? '30 calendar days'
                                                  : plan.quota_reset_interval === 'yearly'
                                                    ? 'year'
                                                    : 'month'
                                          }`}
                                </div>

                                <ul
                                    className={`mt-5 space-y-2.5 text-xs ${
                                        isFeatured ? 'text-zinc-200' : 'text-zinc-700'
                                    }`}
                                >
                                    {(plan.features || []).map((feat, fIdx) => (
                                        <li key={fIdx} className="flex items-start gap-2">
                                            <CheckCircle2
                                                className={`w-4 h-4 shrink-0 mt-0.5 ${
                                                    isFeatured ? 'text-[#4ADE80]' : 'text-[#28A745]'
                                                }`}
                                            />
                                            <span>{feat}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="mt-7">
                                {mode === 'home' ? (
                                    <Link
                                        href={isFree ? '/explore?access=free' : '/pricing'}
                                        className={`w-full py-3 px-4 rounded-xl text-center text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                                            isFeatured
                                                ? 'bg-[#28A745] hover:bg-[#218838] text-white shadow-lg shadow-emerald-600/25'
                                                : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                                        }`}
                                    >
                                        {isFeatured && <Crown className="w-4 h-4" />}
                                        <span>
                                            {isFree
                                                ? 'Browse Free Assets'
                                                : `Unlock ${plan.name} — ${formatPrice(plan.billing_price_paise)}`}
                                        </span>
                                    </Link>
                                ) : isFree && plans.length === 0 ? (
                                    <Link
                                        href="/explore?access=free"
                                        className="w-full py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-center text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                                    >
                                        <span>Browse Free Assets</span>
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        disabled={isCurrent || loadingPlanId === plan.id}
                                        onClick={() => onSelectPlan?.(plan)}
                                        className={`w-full py-3 px-4 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
                                            isCurrent
                                                ? 'bg-emerald-50 text-[#28A745] border border-emerald-200 cursor-default'
                                                : isFeatured
                                                  ? 'bg-[#28A745] hover:bg-[#218838] text-white shadow-lg shadow-emerald-600/25'
                                                  : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                                        }`}
                                    >
                                        <Crown className="w-4 h-4" />
                                        <span>
                                            {isCurrent
                                                ? 'Current Active Plan'
                                                : loadingPlanId === plan.id
                                                  ? 'Activating...'
                                                  : isFree
                                                    ? 'Activate Free Plan'
                                                    : `Subscribe Now — ${formatPrice(plan.billing_price_paise)}`}
                                        </span>
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}

                {showAgencyCard && (
                    <div className="rounded-3xl bg-white border border-zinc-200 p-7 flex flex-col justify-between shadow-sm hover:border-zinc-300 transition-all">
                        <div>
                            <h3 className="font-display font-bold text-xl text-zinc-900">
                                Studio &amp; Teams
                            </h3>
                            <p className="text-xs text-zinc-600 mt-1.5 leading-relaxed min-h-[34px]">
                                For creative agencies, production houses, and multi-seat teams needing
                                extended rights &amp; custom invoices.
                            </p>

                            <div className="mt-4">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-semibold">
                                    <ShieldCheck className="w-3.5 h-3.5 text-[#28A745]" />
                                    Multi-Seat &amp; Extended Licence
                                </span>
                            </div>

                            <div className="mt-4 rounded-2xl bg-[#F8F9FB] border border-zinc-200/80 p-4">
                                <div className="font-display font-extrabold text-3xl text-zinc-900">
                                    Custom Quote
                                </div>
                                <div className="text-[11px] font-medium text-zinc-500 mt-1.5">
                                    Flexible INR or USD team billing
                                </div>
                            </div>

                            <ul className="mt-5 space-y-2.5 text-xs text-zinc-700">
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                    <span>Dedicated multi-editor downloads</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                    <span>GST &amp; international billing support</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                    <span>Priority asset &amp; custom template requests</span>
                                </li>
                            </ul>
                        </div>

                        <div className="mt-7">
                            <Link
                                href="/support"
                                className="w-full py-3 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-center text-sm font-bold text-white block transition-colors"
                            >
                                Contact Studio Team
                            </Link>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
