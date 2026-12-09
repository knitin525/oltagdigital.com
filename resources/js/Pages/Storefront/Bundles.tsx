import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { Layers } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { useCurrency } from '@/lib/currency';
import type { BundleCardData } from '@/types';

export default function Bundles({ bundles }: { bundles: BundleCardData[] }) {
    const { formatPrice } = useCurrency();
    return (
        <StorefrontLayout>
            <Head title="Bundles" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <h1 className="font-display font-extrabold text-3xl text-zinc-900">Value Bundles</h1>
                <p className="text-sm text-zinc-600 mt-1">
                    Get multiple premium packs together at a discounted INR bundle price. Every bundle
                    lists the exact products inside.
                </p>

                {bundles.length === 0 ? (
                    <div className="mt-10 rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-12 text-center text-zinc-600">
                        No bundles are published yet. Check back soon!
                    </div>
                ) : (
                    <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                        {bundles.map((bundle) => (
                            <Link
                                key={bundle.id}
                                href={`/bundles/${bundle.slug}`}
                                className="group rounded-2xl bg-white border border-zinc-200 hover:border-[#28A745] overflow-hidden flex flex-col transition-all hover:shadow-xl"
                            >
                                <div className="aspect-[16/9] bg-zinc-100 overflow-hidden relative">
                                    {bundle.thumbnail_url ? (
                                        <img
                                            src={bundle.thumbnail_url}
                                            alt={bundle.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-zinc-400">
                                            <Layers className="w-12 h-12" />
                                        </div>
                                    )}
                                    <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#28A745] text-white text-xs font-semibold shadow-sm">
                                        {bundle.products_count} Products Included
                                    </span>
                                </div>

                                <div className="p-6 flex-1 flex flex-col justify-between gap-4">
                                    <div>
                                        <h2 className="font-display font-bold text-xl text-zinc-900 group-hover:text-[#28A745]">
                                            {bundle.title}
                                        </h2>
                                        <p className="text-sm text-zinc-600 mt-1.5">
                                            {bundle.short_description}
                                        </p>
                                        <div className="mt-4 flex flex-wrap gap-2">
                                            {bundle.included_products.map((p) => (
                                                <span
                                                    key={p.id}
                                                    className="px-2.5 py-1 rounded-lg bg-[#F8F9FB] border border-zinc-200 text-xs text-zinc-700"
                                                >
                                                    {p.title}
                                                </span>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="flex items-baseline justify-between pt-4 border-t border-zinc-100">
                                        <div className="flex items-baseline gap-2">
                                            <span className="font-display font-extrabold text-2xl text-zinc-900">
                                                {formatPrice(bundle.effective_price_paise)}
                                            </span>
                                            {bundle.combined_value_paise > bundle.effective_price_paise && (
                                                <span className="text-xs text-zinc-400 line-through">
                                                    {formatPrice(bundle.combined_value_paise)} value
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-sm font-semibold text-[#28A745]">
                                            View Contents →
                                        </span>
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </StorefrontLayout>
    );
}
