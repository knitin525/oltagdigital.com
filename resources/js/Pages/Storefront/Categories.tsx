import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { getAssetIcon } from '@/lib/assetIcons';
import type { Category } from '@/types';

export default function Categories({ categories }: { categories: Category[] }) {
    return (
        <StorefrontLayout>
            <Head title="Categories" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <h1 className="font-display font-extrabold text-3xl text-zinc-900">Browse by Category</h1>
                <p className="text-sm text-zinc-600 mt-1">
                    Explore curated digital asset categories crafted for designers, editors, and creators.
                </p>

                <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {categories.map((cat) => {
                        const CatIcon = getAssetIcon(cat.slug || cat.name);
                        const slugLower = (cat.slug || cat.name || '').toLowerCase();
                        const isSfxCat = slugLower.includes('sound-effect') || slugLower.includes('sfx');
                        const isAudioCat =
                            isSfxCat || slugLower.includes('audio') || slugLower.includes('music');
                        const targetHref = isSfxCat
                            ? '/audio?asset_type=sound_effect'
                            : isAudioCat
                              ? '/audio'
                              : `/explore?category=${cat.slug}`;
                        return (
                            <Link
                                key={cat.id}
                                href={targetHref}
                                className="group rounded-2xl bg-[#F8F9FB] hover:bg-white border border-zinc-200 hover:border-[#28A745] p-6 flex flex-col justify-between gap-4 transition-all hover:shadow-lg"
                            >
                                <div>
                                    <div className="w-11 h-11 rounded-xl bg-emerald-100 text-[#28A745] flex items-center justify-center mb-4">
                                        <CatIcon className="w-5 h-5" />
                                    </div>
                                    <h2 className="font-display font-bold text-xl text-zinc-900 group-hover:text-[#28A745]">
                                        {cat.name}
                                    </h2>
                                    {cat.description && (
                                        <p className="text-sm text-zinc-600 mt-2">{cat.description}</p>
                                    )}
                                </div>
                                <div className="flex items-center justify-between pt-4 border-t border-zinc-200 text-xs font-semibold">
                                    <span className="text-zinc-500">{cat.products_count ?? 0} products</span>
                                    <span className="text-[#28A745] inline-flex items-center gap-1">
                                        Browse <ArrowRight className="w-3.5 h-3.5" />
                                    </span>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </StorefrontLayout>
    );
}
