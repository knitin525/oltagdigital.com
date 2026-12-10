import React, { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { ExternalLink, Heart, Music, Play, Sparkles } from 'lucide-react';
import ThumbnailVideoPreview from '@/Components/ThumbnailVideoPreview';
import { useCurrency } from '@/lib/currency';
import type { ProductCardData, SharedProps } from '@/types';

interface Props {
    product: ProductCardData;
}

export default function ProductCard({ product }: Props) {
    const { auth, wishlistProductIds } = usePage<SharedProps>().props;
    const { formatPrice } = useCurrency();
    const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
    const [isCardHovered, setIsCardHovered] = useState(false);
    const isWishlisted = wishlistProductIds.includes(product.id);
    const hasDiscount =
        !product.is_free &&
        product.sale_price_paise !== null &&
        product.sale_price_paise < product.price_paise;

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
                        <div className="w-full h-full flex items-center justify-center text-zinc-400">
                            <Sparkles className="w-10 h-10" />
                        </div>
                    }
                />

                {!isPreviewPlaying && (
                    <>
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                            {product.is_free ? (
                                <span className="px-2.5 py-1 rounded-full bg-[#28A745] text-white text-[11px] font-bold uppercase tracking-wide shadow-sm">
                                    Free Sample
                                </span>
                            ) : hasDiscount ? (
                                <span className="px-2.5 py-1 rounded-full bg-[#FACC15] text-zinc-950 text-[11px] font-bold uppercase tracking-wide shadow-sm">
                                    Sale
                                </span>
                            ) : null}
                            {product.preview_type === 'audio' && (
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
                        <span className="truncate font-medium">{product.category?.name || 'Digital Asset'}</span>
                        <span className="font-mono px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 shrink-0">
                            {product.file_format}
                        </span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-zinc-900 group-hover:text-[#28A745] transition-colors line-clamp-1">
                        {product.title}
                    </h3>
                    <p className="text-sm text-zinc-600 mt-1 line-clamp-2 leading-relaxed">
                        {product.short_description}
                    </p>
                </div>

                <div className="flex items-baseline justify-between pt-3 border-t border-zinc-100">
                    <div className="flex items-baseline gap-2">
                        <span className="font-display font-extrabold text-lg text-zinc-900">
                            {formatPrice(product.effective_price_paise)}
                        </span>
                        {hasDiscount && (
                            <span className="text-xs text-zinc-400 line-through">
                                {formatPrice(product.price_paise)}
                            </span>
                        )}
                    </div>
                    {product.live_preview_url ? (
                        <a
                            href={product.live_preview_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-300 hover:border-[#28A745] hover:text-[#28A745] text-xs font-semibold text-zinc-800 transition-colors"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Live Preview
                        </a>
                    ) : (
                        <span className="text-xs sm:text-sm font-semibold text-[#28A745] group-hover:translate-x-0.5 transition-transform">
                            Preview →
                        </span>
                    )}
                </div>
            </div>
        </Link>
    );
}
