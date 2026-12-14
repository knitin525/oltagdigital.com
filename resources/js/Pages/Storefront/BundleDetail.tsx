import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Check, Layers, ShieldCheck, ShoppingBag, Zap } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { formatBytes } from '@/lib/format';
import { useCurrency } from '@/lib/currency';
import type { BundleCardData, ProductCardData, SharedProps } from '@/types';

interface BundleDetailProps {
    bundle: BundleCardData & {
        full_description: string;
        license_type: string;
        license_terms?: string | null;
        products: (ProductCardData & { files_count: number; total_size_bytes: number })[];
    };
}

export default function BundleDetail({ bundle }: BundleDetailProps) {
    const { auth } = usePage<SharedProps>().props;
    const { formatPrice } = useCurrency();
    const savings = Math.max(0, bundle.combined_value_paise - bundle.effective_price_paise);

    const handleBuyNow = () => {
        const target = `/checkout?buy_now=bundle:${bundle.id}`;
        if (!auth.user) {
            router.visit(`/login?redirect=${encodeURIComponent(target)}`);
            return;
        }
        router.visit(target);
    };

    const handleAddToCart = () => {
        router.post('/cart/add', { item_type: 'bundle', item_id: bundle.id }, { preserveScroll: true });
    };

    return (
        <StorefrontLayout>
            <Head title={bundle.title} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-7 space-y-6">
                        <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200">
                            {bundle.thumbnail_url ? (
                                <img
                                    src={bundle.thumbnail_url}
                                    alt={bundle.title}
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-zinc-400">
                                    <Layers className="w-16 h-16" />
                                </div>
                            )}
                        </div>

                        <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6">
                            <h2 className="font-display font-bold text-lg text-zinc-900 mb-4">
                                Exactly What’s Included ({bundle.products.length} Products)
                            </h2>
                            <div className="space-y-3">
                                {bundle.products.map((p) => (
                                    <Link
                                        key={p.id}
                                        href={`/products/${p.slug}`}
                                        className="flex items-center justify-between gap-4 p-3 rounded-xl bg-white border border-zinc-200 hover:border-[#28A745] transition-colors"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className="w-14 h-11 rounded-lg bg-zinc-100 overflow-hidden shrink-0">
                                                {p.thumbnail_url && (
                                                    <img
                                                        src={p.thumbnail_url}
                                                        alt={p.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <div className="font-semibold text-sm text-zinc-900 truncate">
                                                    {p.title}
                                                </div>
                                                <div className="text-xs text-zinc-500">
                                                    {p.file_format} • {p.files_count} files ({formatBytes(p.total_size_bytes)})
                                                </div>
                                            </div>
                                        </div>
                                        <span className="text-xs font-mono text-[#28A745] font-semibold shrink-0">
                                            {p.is_free ? 'Free' : 'Subscription'}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        </div>

                        <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6 space-y-3">
                            <h2 className="font-display font-bold text-lg text-zinc-900">About this Bundle</h2>
                            <div className="text-sm text-zinc-700 whitespace-pre-line leading-relaxed">
                                {bundle.full_description}
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <div className="sticky top-24 rounded-3xl bg-white border border-zinc-200 shadow-sm p-6 space-y-6">
                            <div>
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-[#28A745] text-xs font-semibold">
                                    <Layers className="w-3.5 h-3.5" /> Bundle Deal
                                </span>
                                <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 mt-3">
                                    {bundle.title}
                                </h1>
                                <p className="text-sm text-zinc-600 mt-2">{bundle.short_description}</p>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#FEFCE8] border border-yellow-200">
                                <div className="flex items-baseline gap-3">
                                    <span className="font-display font-extrabold text-3xl text-zinc-900">
                                        {formatPrice(bundle.effective_price_paise)}
                                    </span>
                                    {bundle.combined_value_paise > bundle.effective_price_paise && (
                                        <span className="text-sm text-zinc-500 line-through">
                                            {formatPrice(bundle.combined_value_paise)}
                                        </span>
                                    )}
                                </div>
                                {savings > 0 && (
                                    <p className="text-xs font-semibold text-[#28A745] mt-1">
                                        You save {formatPrice(savings)} compared to buying individually
                                    </p>
                                )}
                            </div>

                            <div className="space-y-3">
                                <button
                                    type="button"
                                    onClick={handleBuyNow}
                                    className="w-full py-3.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
                                >
                                    <Zap className="w-4 h-4" /> Buy Bundle Now
                                </button>
                                <button
                                    type="button"
                                    onClick={handleAddToCart}
                                    className="w-full py-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-sm font-semibold text-zinc-900 inline-flex items-center justify-center gap-2 transition-colors"
                                >
                                    <ShoppingBag className="w-4 h-4" /> Add to Cart
                                </button>
                            </div>

                            <div className="pt-4 border-t border-zinc-200 space-y-2.5 text-xs text-zinc-600">
                                <div className="flex items-start gap-2">
                                    <ShieldCheck className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                    <div>
                                        <strong className="text-zinc-900 capitalize">{bundle.license_type} Licence:</strong>{' '}
                                        {bundle.license_terms || 'Use in personal and commercial client projects.'}
                                    </div>
                                </div>
                                <div className="flex items-start gap-2">
                                    <Check className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                    <div>All {bundle.products.length} products unlock immediately in My Downloads.</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
