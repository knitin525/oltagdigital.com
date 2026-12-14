import React, { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { Crown, ExternalLink, FileArchive, Heart, Music, Play, Sparkles } from 'lucide-react';
import ThumbnailVideoPreview from '@/Components/ThumbnailVideoPreview';
import type { ProductCardData, SharedProps } from '@/types';

interface Props {
    product: ProductCardData;
}

export default function ProductCard({ product }: Props) {
    const { auth, wishlistProductIds } = usePage<SharedProps>().props;
    const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
    const [isCardHovered, setIsCardHovered] = useState(false);
    const isWishlisted = wishlistProductIds.includes(product.id);
    const isFree = product.is_free || product.access_type === 'free';
    const isAudio =
        product.preview_type === 'audio' ||
        product.asset_type === 'music' ||
        product.asset_type === 'sound_effect';

    const shortAssetName = (() => {
        const map: Record<string, string> = {
            photo: 'Image',
            vector: 'Vector',
            illustration: 'Illustration',
            graphic_template: 'Template',
            video_footage: 'Video',
            video_template: 'Video Template',
            motion_graphics: 'Motion',
            music: 'Music',
            sound_effect: 'Sound Effect',
            presentation: 'Presentation',
            website_template: 'Website',
            ui_kit: 'UI Kit',
            font: 'Font',
            '3d_model': '3D Model',
            mockup: 'Mockup',
            photoshop_action: 'PS Action',
            lightroom_preset: 'Preset',
            other: 'Digital Asset',
        };
        return map[product.asset_type] || product.asset_type_label || 'Digital Asset';
    })();

    const handleWishlistToggle = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!auth.user) {
            router.visit('/login');
            return;
        }
        router.post('/wishlist/toggle', { product_id: product.id }, { preserveScroll: true });
    };

    return (
        <Link
            href={`/products/${product.slug}`}
            onMouseEnter={() => setIsCardHovered(true)}
            onMouseLeave={() => setIsCardHovered(false)}
            className="group flex flex-col rounded-2xl bg-white border border-zinc-200 hover:border-[#28A745] overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-zinc-200/70"
        >
            <div className="relative aspect-[4/3] bg-zinc-100 overflow-hidden">
                <ThumbnailVideoPreview
                    thumbnailUrl={product.thumbnail_url}
                    title={product.title}
                    videoPreview={product.video_preview}
                    hoverToPlay
                    isCardHovered={isCardHovered}
                    imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onPlayingChange={setIsPreviewPlaying}
                    fallback={
                        <div className="w-full h-full flex flex-col items-center justify-center text-zinc-400 bg-gradient-to-br from-zinc-50 to-zinc-100">
                            {isAudio ? (
                                <Music className="w-10 h-10 text-[#28A745]" />
                            ) : (
                                <Sparkles className="w-10 h-10" />
                            )}
                        </div>
                    }
                />

                {!isPreviewPlaying && (
                    <>
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                            {isFree ? (
                                <span className="px-2.5 py-1 rounded-full bg-[#28A745] text-white text-[11px] font-bold uppercase tracking-wide shadow-sm">
                                    Free
                                </span>
                            ) : (
                                <span className="px-2.5 py-1 rounded-full bg-zinc-900/85 text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow-sm">
                                    <Crown className="w-3 h-3 text-amber-400" /> Subscription
                                </span>
                            )}
                            {isAudio && (
                                <span className="px-2 py-1 rounded-full bg-white/95 text-zinc-800 text-[11px] font-medium inline-flex items-center gap-1 shadow-sm">
                                    <Music className="w-3 h-3 text-[#28A745]" /> Audio
                                </span>
                            )}
                            {(product.preview_type === 'video' || Boolean(product.video_preview)) && (
                                <span className="px-2 py-1 rounded-full bg-white/95 text-zinc-800 text-[11px] font-medium inline-flex items-center gap-1 shadow-sm">
                                    <Play className="w-3 h-3 text-[#28A745]" /> Video
                                </span>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={handleWishlistToggle}
                            aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                            className={`absolute top-3 right-3 p-2 rounded-full shadow-sm transition-colors ${
                                isWishlisted
                                    ? 'bg-rose-500 text-white'
                                    : 'bg-white/90 text-zinc-600 hover:bg-white hover:text-zinc-900'
                            }`}
                        >
                            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                        </button>
                    </>
                )}
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between gap-3.5">
                <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500 mb-1.5">
                        <span className="truncate font-medium">
                            {product.asset_type_label || product.category?.name || 'Digital Asset'}
                        </span>
                        {product.file_format && (
                            <span className="font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 shrink-0">
                                {product.file_format}
                            </span>
                        )}
                    </div>
                    <h3 className="font-display font-bold text-lg text-zinc-900 group-hover:text-[#28A745] transition-colors line-clamp-1">
                        {product.title}
                    </h3>
                    {product.short_description && (
                        <p className="text-sm text-zinc-600 mt-1 line-clamp-2 leading-relaxed">
                            {product.short_description}
                        </p>
                    )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-zinc-100 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-700">
                        <FileArchive className="w-3.5 h-3.5 text-[#28A745]" />
                        <span>{shortAssetName}</span>
                        {product.file_size_bytes > 0 && (
                            <span className="font-mono font-normal text-zinc-500">
                                · {product.file_size_formatted}
                            </span>
                        )}
                    </span>
                    {product.live_preview_url ? (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                window.open(product.live_preview_url!, '_blank', 'noopener,noreferrer');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200 hover:border-[#28A745] text-zinc-700 hover:text-[#28A745] font-semibold transition-colors cursor-pointer"
                        >
                            <ExternalLink className="w-3 h-3" />
                            Live Preview
                        </button>
                    ) : (
                        <span className="font-semibold text-[#28A745] group-hover:translate-x-0.5 transition-transform">
                            View Asset →
                        </span>
                    )}
                </div>
            </div>
        </Link>
    );
}
