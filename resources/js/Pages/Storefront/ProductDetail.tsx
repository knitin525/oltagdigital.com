import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    Cpu,
    Download,
    ExternalLink,
    FileArchive,
    Heart,
    Monitor,
    Music,
    ShieldCheck,
    ShoppingBag,
    Zap,
} from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import ProductCard from '@/Components/ProductCard';
import ThumbnailVideoPreview from '@/Components/ThumbnailVideoPreview';
import { formatBytes } from '@/lib/format';
import { useCurrency } from '@/lib/currency';
import type { ProductCardData, SharedProps, VideoPreviewData } from '@/types';

interface ProductDetailData {
    id: number;
    title: string;
    slug: string;
    short_description: string;
    full_description: string;
    product_type: string;
    file_format: string;
    compatible_software: string[];
    software_requirements: string | null;
    tags: string[];
    price_paise: number;
    sale_price_paise: number | null;
    effective_price_paise: number;
    is_free: boolean;
    license_type: string;
    license_terms: string | null;
    thumbnail_url: string | null;
    preview_type: 'gallery' | 'audio' | 'video';
    video_preview?: VideoPreviewData | null;
    live_preview_url?: string | null;
    preview_media: { type: 'image' | 'audio' | 'video'; url: string; label?: string | null }[];
    status: string;
    version: string;
    is_demo: boolean;
    category: { id: number; name: string; slug: string } | null;
    files: { id: number; display_name: string; size_bytes: number; version: string; download_url?: string | null }[];
    total_size_bytes: number;
}

interface Props {
    product: ProductDetailData;
    alreadyOwned: boolean;
    isAdminPreview: boolean;
    relatedProducts: ProductCardData[];
}

export default function ProductDetail(props: Props) {
    return <ProductDetailInner key={props.product.id} {...props} />;
}

function ProductDetailInner({
    product,
    alreadyOwned,
    isAdminPreview,
    relatedProducts,
}: Props) {
    const { auth, wishlistProductIds } = usePage<SharedProps>().props;
    const { formatPrice } = useCurrency();
    const isWishlisted = wishlistProductIds.includes(product.id);

    const imageSlides = [
        ...(product.thumbnail_url ? [{ type: 'image' as const, url: product.thumbnail_url, label: 'Cover' }] : []),
        ...product.preview_media.filter((m) => m.type === 'image'),
    ];
    const audioSamples = product.preview_media.filter((m) => m.type === 'audio');
    const videoSamples = product.preview_media.filter((m) => m.type === 'video');

    const [activeImage, setActiveImage] = useState(0);
    const [owned, setOwned] = useState(alreadyOwned);
    const [claiming, setClaiming] = useState(false);
    const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
    const [fileUrls, setFileUrls] = useState<Record<number, string>>(() => {
        const initial: Record<number, string> = {};
        for (const f of product.files) {
            if (f.download_url) {
                initial[f.id] = f.download_url;
            }
        }
        return initial;
    });

    const triggerInstantDownloads = (
        filesToDownload: { id: number; display_name: string; download_url?: string | null }[]
    ) => {
        const valid = filesToDownload.filter((f): f is { id: number; display_name: string; download_url: string } =>
            Boolean(f.download_url)
        );
        if (valid.length === 0) {
            setDownloadNotice('No downloadable files attached yet.');
            return;
        }

        const first = valid[0];
        const link = document.createElement('a');
        link.href = first.download_url;
        link.download = first.display_name || '';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        link.remove();

        valid.slice(1).forEach((file, idx) => {
            window.setTimeout(() => {
                const iframe = document.createElement('iframe');
                iframe.style.display = 'none';
                iframe.src = file.download_url;
                document.body.appendChild(iframe);
                window.setTimeout(() => iframe.remove(), 60000);
            }, (idx + 1) * 350);
        });

        setDownloadNotice(
            valid.length > 1
                ? `Downloading ${valid.length} files now...`
                : `Downloading ${first.display_name} now...`
        );
    };

    const hasDiscount =
        !product.is_free &&
        product.sale_price_paise !== null &&
        product.sale_price_paise < product.price_paise;

    const handleBuyNow = () => {
        const target = `/checkout?buy_now=product:${product.id}`;
        if (!auth.user) {
            router.visit(`/login?redirect=${encodeURIComponent(target)}`);
            return;
        }
        router.visit(target);
    };

    const handleAddToCart = () => {
        router.post('/cart/add', { item_type: 'product', item_id: product.id }, { preserveScroll: true });
    };

    const handleDownloadNow = async () => {
        const existingFiles = product.files
            .map((f) => ({ id: f.id, display_name: f.display_name, download_url: fileUrls[f.id] ?? f.download_url }))
            .filter((f) => Boolean(f.download_url));

        if (existingFiles.length > 0) {
            triggerInstantDownloads(existingFiles);
            return;
        }

        if (!auth.user) {
            router.visit(`/login?redirect=${encodeURIComponent(`/products/${product.slug}`)}`);
            return;
        }

        if (claiming) {
            return;
        }

        setClaiming(true);
        setDownloadNotice(null);

        try {
            const csrfToken =
                (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch(`/products/${product.id}/claim-free`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
            });

            if (res.status === 401) {
                router.visit(`/login?redirect=${encodeURIComponent(`/products/${product.slug}`)}`);
                return;
            }

            if (res.status === 419) {
                window.location.reload();
                return;
            }

            const json = await res.json();
            if (!res.ok) {
                setDownloadNotice(json.message || 'Unable to start download.');
                return;
            }

            const returnedFiles: { id: number; display_name: string; download_url?: string | null }[] =
                Array.isArray(json.files) ? json.files : [];

            const nextMap: Record<number, string> = { ...fileUrls };
            for (const f of returnedFiles) {
                if (f.download_url) {
                    nextMap[f.id] = f.download_url;
                }
            }
            setFileUrls(nextMap);
            setOwned(true);
            triggerInstantDownloads(returnedFiles);
        } catch {
            setDownloadNotice('Network error while starting download. Please try again.');
        } finally {
            setClaiming(false);
        }
    };

    const handleWishlistToggle = () => {
        if (!auth.user) {
            router.visit('/login');
            return;
        }
        router.post('/wishlist/toggle', { product_id: product.id }, { preserveScroll: true });
    };

    return (
        <StorefrontLayout>
            <Head title={product.title} />

            {isAdminPreview && (
                <div className="bg-amber-100 border-b border-amber-300 text-amber-900 px-4 py-2.5 text-center text-xs font-medium">
                    Admin Customer Preview Mode — Status: <strong>{product.status}</strong>.{' '}
                    <Link href={`/admin/products/${product.id}/edit`} className="underline font-semibold">
                        Return to Editor
                    </Link>
                </div>
            )}

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-28 lg:pb-12">
                <nav className="text-xs text-zinc-500 mb-6 flex items-center gap-2">
                    <Link href="/" className="hover:text-[#28A745]">Home</Link>
                    <span>/</span>
                    <Link href="/explore" className="hover:text-[#28A745]">Explore</Link>
                    {product.category && (
                        <>
                            <span>/</span>
                            <Link href={`/explore?category=${product.category.slug}`} className="hover:text-[#28A745]">
                                {product.category.name}
                            </Link>
                        </>
                    )}
                </nav>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                    <div className="lg:col-span-7 space-y-8">
                        <div className="space-y-3">
                            <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-zinc-100 border border-zinc-200">
                                {activeImage === 0 && product.video_preview ? (
                                    <ThumbnailVideoPreview
                                        thumbnailUrl={product.thumbnail_url}
                                        title={product.title}
                                        videoPreview={product.video_preview}
                                        imgClassName="w-full h-full object-cover"
                                        fallback={
                                            <div className="w-full h-full flex items-center justify-center text-zinc-500 text-sm">
                                                No preview image uploaded
                                            </div>
                                        }
                                    />
                                ) : imageSlides[activeImage] ? (
                                    <img
                                        src={imageSlides[activeImage].url}
                                        alt={product.title}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-zinc-500 text-sm">
                                        No preview image uploaded
                                    </div>
                                )}
                            </div>

                            {imageSlides.length > 1 && (
                                <div className="flex gap-2.5 overflow-x-auto pb-1">
                                    {imageSlides.map((slide, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => setActiveImage(idx)}
                                            className={`w-20 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                                                activeImage === idx
                                                    ? 'border-[#28A745]'
                                                    : 'border-zinc-200 opacity-70 hover:opacity-100'
                                            }`}
                                        >
                                            <img
                                                src={slide.url}
                                                alt={slide.label || `Preview ${idx + 1}`}
                                                className="w-full h-full object-cover"
                                            />
                                        </button>
                                    ))}
                                </div>
                            )}

                            {product.live_preview_url && (
                                <div className="flex justify-center pt-1">
                                    <a
                                        href={product.live_preview_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-zinc-900 hover:bg-[#28A745] text-sm font-semibold text-white shadow-sm transition-colors"
                                    >
                                        <Monitor className="w-4 h-4" />
                                        Live Preview
                                        <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                                    </a>
                                </div>
                            )}
                        </div>

                        {audioSamples.length > 0 && (
                            <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-5 space-y-3">
                                <h2 className="font-display font-bold text-base text-zinc-900 flex items-center gap-2">
                                    <Music className="w-4 h-4 text-[#28A745]" /> Audio Preview Samples
                                </h2>
                                <div className="space-y-3">
                                    {audioSamples.map((audio, idx) => (
                                        <div
                                            key={idx}
                                            className="p-3 rounded-xl bg-white border border-zinc-200 space-y-2"
                                        >
                                            <div className="text-xs font-medium text-zinc-700">
                                                {audio.label || `Sample Track ${idx + 1}`}
                                            </div>
                                            <audio controls preload="none" className="w-full h-9">
                                                <source src={audio.url} />
                                            </audio>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {videoSamples.length > 0 && (
                            <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-5 space-y-3">
                                <h2 className="font-display font-bold text-base text-zinc-900">
                                    Video Preview
                                </h2>
                                {videoSamples.map((video, idx) => (
                                    <video
                                        key={idx}
                                        controls
                                        preload="metadata"
                                        className="w-full rounded-xl bg-black border border-zinc-200"
                                    >
                                        <source src={video.url} />
                                    </video>
                                ))}
                            </div>
                        )}

                        <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6 space-y-3">
                            <h2 className="font-display font-bold text-lg text-zinc-900">Overview</h2>
                            <div className="text-sm text-zinc-700 whitespace-pre-line leading-relaxed">
                                {product.full_description}
                            </div>
                        </div>

                        <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <h2 className="font-display font-bold text-lg text-zinc-900 flex items-center gap-2">
                                    <FileArchive className="w-5 h-5 text-[#28A745]" />
                                    Included Files ({product.files.length})
                                </h2>
                                <span className="text-xs font-mono text-zinc-500">
                                    Total: {formatBytes(product.total_size_bytes)}
                                </span>
                            </div>

                            {product.files.length === 0 ? (
                                <p className="text-xs text-zinc-500">No downloadable files attached yet.</p>
                            ) : (
                                <div className="divide-y divide-zinc-200 rounded-xl bg-white border border-zinc-200">
                                    {product.files.map((file) => {
                                        const directUrl = fileUrls[file.id] ?? file.download_url;
                                        return (
                                            <div
                                                key={file.id}
                                                className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                                            >
                                                <span className="font-medium text-zinc-800 truncate">
                                                    {file.display_name}
                                                </span>
                                                <div className="flex items-center gap-3 shrink-0">
                                                    <span className="font-mono text-zinc-500">
                                                        v{file.version} • {formatBytes(file.size_bytes)}
                                                    </span>
                                                    {directUrl && (
                                                        <a
                                                            href={directUrl}
                                                            download={file.display_name}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#28A745] hover:bg-[#218838] text-white font-semibold transition-colors"
                                                        >
                                                            <Download className="w-3 h-3" /> Download
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-5 space-y-2.5">
                                <h3 className="font-display font-bold text-sm text-zinc-900 flex items-center gap-2">
                                    <Cpu className="w-4 h-4 text-[#28A745]" /> Software Requirements
                                </h3>
                                <p className="text-xs text-zinc-600">
                                    {product.software_requirements || 'Works with standard creative tools.'}
                                </p>
                                {product.compatible_software.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {product.compatible_software.map((sw) => (
                                            <span
                                                key={sw}
                                                className="px-2 py-0.5 rounded bg-white border border-zinc-200 text-zinc-700 text-[11px]"
                                            >
                                                {sw}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="rounded-2xl bg-[#FEFCE8] border border-yellow-200 p-5 space-y-2.5">
                                <h3 className="font-display font-bold text-sm text-zinc-900 flex items-center gap-2">
                                    <ShieldCheck className="w-4 h-4 text-[#28A745]" />{' '}
                                    <span className="capitalize">{product.license_type}</span> Licence
                                </h3>
                                <p className="text-xs text-zinc-700">
                                    {product.license_terms ||
                                        'Includes commercial usage rights for client and personal projects. Redistribution or resale of raw source files is prohibited.'}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <div className="sticky top-24 rounded-3xl bg-white border border-zinc-200 shadow-sm p-6 space-y-6">
                            <div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[#28A745]">
                                        {product.category?.name || 'Digital Asset'}
                                    </span>
                                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-zinc-100 text-zinc-700">
                                        {product.file_format}
                                    </span>
                                </div>
                                <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 mt-2">
                                    {product.title}
                                </h1>
                                <p className="text-sm text-zinc-600 mt-2">{product.short_description}</p>
                            </div>

                            <div className="p-4 rounded-2xl bg-[#F8F9FB] border border-zinc-200 flex items-center justify-between">
                                <div>
                                    <div className="text-xs text-zinc-500">Final Price</div>
                                    <div className="flex items-baseline gap-2.5 mt-0.5">
                                        <span className="font-display font-extrabold text-3xl text-zinc-900">
                                            {formatPrice(product.effective_price_paise)}
                                        </span>
                                        {hasDiscount && (
                                            <span className="text-sm text-zinc-400 line-through">
                                                {formatPrice(product.price_paise)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleWishlistToggle}
                                    aria-label="Save to wishlist"
                                    className={`p-2.5 rounded-xl border transition-colors ${
                                        isWishlisted
                                            ? 'bg-rose-500 border-rose-500 text-white'
                                            : 'bg-white border-zinc-200 text-zinc-600 hover:text-zinc-900'
                                    }`}
                                >
                                    <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
                                </button>
                            </div>

                            {owned ? (
                                <div className="space-y-2.5">
                                    <button
                                        type="button"
                                        onClick={handleDownloadNow}
                                        disabled={claiming}
                                        className="w-full py-3.5 rounded-xl bg-[#28A745] hover:bg-[#218838] disabled:opacity-60 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
                                    >
                                        <Download className="w-4 h-4" />
                                        {claiming ? 'Starting Download...' : 'Download Now'}
                                    </button>
                                    <div className="flex items-center justify-between text-xs text-zinc-600 px-1">
                                        <span className="inline-flex items-center gap-1 text-[#28A745] font-medium">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Ready in your library
                                        </span>
                                        <Link href="/my-downloads" className="font-medium text-zinc-700 hover:text-[#28A745] underline">
                                            My Downloads
                                        </Link>
                                    </div>
                                </div>
                            ) : product.is_free || product.effective_price_paise === 0 ? (
                                <button
                                    type="button"
                                    onClick={handleDownloadNow}
                                    disabled={claiming}
                                    className="w-full py-3.5 rounded-xl bg-[#28A745] hover:bg-[#218838] disabled:opacity-60 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
                                >
                                    <Download className="w-4 h-4" />
                                    {claiming ? 'Starting Download...' : 'Download Free'}
                                </button>
                            ) : (
                                <div className="space-y-3">
                                    <button
                                        type="button"
                                        onClick={handleBuyNow}
                                        className="w-full py-3.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
                                    >
                                        <Zap className="w-4 h-4" /> Buy Now
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleAddToCart}
                                        className="w-full py-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-sm font-semibold text-zinc-900 inline-flex items-center justify-center gap-2 transition-colors"
                                    >
                                        <ShoppingBag className="w-4 h-4" /> Add to Cart
                                    </button>
                                </div>
                            )}

                            {downloadNotice && (
                                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-medium text-emerald-800">
                                    {downloadNotice}
                                </div>
                            )}

                            <div className="pt-4 border-t border-zinc-200 text-xs text-zinc-600 space-y-2">
                                <div>• Instant delivery to your My Downloads dashboard & email.</div>
                                <div>• Version {product.version} • {formatBytes(product.total_size_bytes)} total</div>
                                <div>• Secure INR checkout via Razorpay (UPI, Cards, NetBanking).</div>
                            </div>
                        </div>
                    </div>
                </div>

                {relatedProducts.length > 0 && (
                    <section className="mt-16 pt-12 border-t border-zinc-200">
                        <h2 className="font-display font-extrabold text-2xl text-zinc-900 mb-6">
                            Related Assets
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            {relatedProducts.map((p) => (
                                <ProductCard key={p.id} product={p} />
                            ))}
                        </div>
                    </section>
                )}
            </div>

            <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur px-4 py-3 flex items-center justify-between gap-3">
                <div>
                    <div className="text-[11px] text-zinc-500">Final Price</div>
                    <div className="font-display font-extrabold text-lg text-zinc-900">
                        {formatPrice(product.effective_price_paise)}
                    </div>
                </div>
                {owned ? (
                    <button
                        type="button"
                        onClick={handleDownloadNow}
                        disabled={claiming}
                        className="px-5 py-2.5 rounded-xl bg-[#28A745] disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                    >
                        <Download className="w-3.5 h-3.5" />
                        {claiming ? 'Starting...' : 'Download Now'}
                    </button>
                ) : product.is_free || product.effective_price_paise === 0 ? (
                    <button
                        type="button"
                        onClick={handleDownloadNow}
                        disabled={claiming}
                        className="px-5 py-2.5 rounded-xl bg-[#28A745] disabled:opacity-60 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                    >
                        <Download className="w-3.5 h-3.5" />
                        {claiming ? 'Starting...' : 'Download Free'}
                    </button>
                ) : (
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handleAddToCart}
                            className="px-3.5 py-2.5 rounded-xl bg-zinc-100 text-xs font-semibold text-zinc-900"
                        >
                            Add to Cart
                        </button>
                        <button
                            type="button"
                            onClick={handleBuyNow}
                            className="px-5 py-2.5 rounded-xl bg-[#28A745] text-xs font-semibold text-white"
                        >
                            Buy Now
                        </button>
                    </div>
                )}
            </div>
        </StorefrontLayout>
    );
}
