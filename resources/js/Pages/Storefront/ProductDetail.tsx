import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowRight,
    CheckCircle2,
    Crown,
    Download,
    ExternalLink,
    FileArchive,
    Heart,
    Lock,
    Music,
    Pause,
    Play,
    ShieldCheck,
    Sparkles,
    Tag,
    Type,
    Volume2,
    VolumeX,
} from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import ProductCard from '@/Components/ProductCard';
import AudioTrackList from '@/Components/AudioTrackList';
import AudioWaveform from '@/Components/AudioWaveform';
import type { ProductCardData, SharedProps, VideoPreviewData } from '@/types';

interface ProductFileItem {
    id: number;
    display_name: string;
    mime_type?: string | null;
    size_bytes: number;
    size_formatted: string;
    version: string;
}

interface PreviewMediaItem {
    type: 'image' | 'audio' | 'video';
    url: string;
    label: string | null;
}

interface ProductDetailData {
    id: number;
    title: string;
    slug: string;
    short_description: string;
    full_description: string;
    product_type: string;
    asset_type: string;
    asset_type_label: string;
    file_format: string;
    compatible_software: string[];
    software_requirements: string | null;
    tags: string[];
    metadata: Record<string, string | number | boolean>;
    is_free: boolean;
    access_type: 'free' | 'subscription';
    license_type: string;
    license_terms: string | null;
    thumbnail_url: string | null;
    preview_type: string;
    video_preview: VideoPreviewData | null;
    live_preview_url?: string | null;
    preview_media: PreviewMediaItem[];
    status: string;
    version: string;
    download_count: number;
    is_demo: boolean;
    category: { id: number; name: string; slug: string } | null;
    files: ProductFileItem[];
    total_size_bytes: number;
    file_size_formatted: string;
}

interface RelatedAudioItem extends ProductCardData {
    is_explicit_match?: boolean;
}

interface Props {
    product: ProductDetailData;
    downloadState: 'free' | 'eligible' | 'subscribe_required' | 'quota_exhausted' | 'expired' | 'unavailable';
    alreadyOwned: boolean;
    isAdminPreview: boolean;
    relatedAudio?: RelatedAudioItem | null;
    relatedProducts: ProductCardData[];
}

export default function ProductDetail({
    product,
    downloadState,
    alreadyOwned,
    isAdminPreview,
    relatedAudio = null,
    relatedProducts,
}: Props) {
    const { auth, wishlistProductIds, subscriptionQuota } = usePage<SharedProps>().props;
    const isWishlisted = wishlistProductIds.includes(product.id);
    const [activeSlide, setActiveSlide] = useState(0);
    const [downloading, setDownloading] = useState(false);
    const [downloadError, setDownloadError] = useState<string | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [audioPlaying, setAudioPlaying] = useState(false);
    const [audioMuted, setAudioMuted] = useState(false);
    const [audioProgress, setAudioProgress] = useState(0);
    const [audioCurrentTime, setAudioCurrentTime] = useState(0);
    const [audioDuration, setAudioDuration] = useState(0);
    const [audioCoverError, setAudioCoverError] = useState(false);
    const relatedAudioRef = useRef<HTMLAudioElement | null>(null);
    const [relatedAudioPlaying, setRelatedAudioPlaying] = useState(false);
    const [relatedAudioDownloading, setRelatedAudioDownloading] = useState(false);
    const [relatedAudioProgress, setRelatedAudioProgress] = useState(0);
    const [relatedAudioCurrentTime, setRelatedAudioCurrentTime] = useState(0);
    const [relatedAudioDuration, setRelatedAudioDuration] = useState(0);

    const isFree = product.is_free || product.access_type === 'free';
    const isAudio =
        product.preview_type === 'audio' ||
        product.asset_type === 'music' ||
        product.asset_type === 'sound_effect' ||
        product.product_type === 'audio_pack' ||
        product.product_type === 'audio' ||
        product.product_type === 'sound_effect';
    const isVideo =
        product.preview_type === 'video' ||
        product.asset_type === 'video_footage' ||
        product.asset_type === 'video_template' ||
        product.asset_type === 'motion_graphics';
    const isWebsite = product.asset_type === 'website_template' || product.asset_type === 'ui_kit';
    const isFont = product.asset_type === 'font';

    const galleryImages = [
        ...(product.thumbnail_url ? [{ type: 'image' as const, url: product.thumbnail_url, label: product.title }] : []),
        ...product.preview_media.filter((m) => m.type === 'image'),
    ];
    const audioPreviews = product.preview_media.filter((m) => m.type === 'audio');
    const primaryAudioUrl = audioPreviews[0]?.url ?? null;

    useEffect(() => {
        if (!isAudio || !primaryAudioUrl) return;
        const audio = new Audio(primaryAudioUrl);
        audio.preload = 'metadata';
        audioRef.current = audio;

        const onTimeUpdate = () => {
            setAudioCurrentTime(audio.currentTime || 0);
            if (audio.duration > 0) {
                setAudioProgress(audio.currentTime / audio.duration);
            }
        };
        const onLoadedMetadata = () => {
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
                setAudioDuration(audio.duration);
            }
        };
        const onEnded = () => {
            setAudioPlaying(false);
            setAudioProgress(0);
            setAudioCurrentTime(0);
        };

        let retriedFallback = false;
        const onError = () => {
            const fallbackUrl = `/audio/${product.id}/preview`;
            if (!retriedFallback && !audio.src.endsWith(fallbackUrl)) {
                retriedFallback = true;
                audio.src = fallbackUrl;
                audio.load();
                return;
            }
            setAudioPlaying(false);
        };

        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('loadedmetadata', onLoadedMetadata);
        audio.addEventListener('ended', onEnded);
        audio.addEventListener('error', onError);

        return () => {
            audio.pause();
            audio.removeEventListener('timeupdate', onTimeUpdate);
            audio.removeEventListener('loadedmetadata', onLoadedMetadata);
            audio.removeEventListener('ended', onEnded);
            audio.removeEventListener('error', onError);
            audioRef.current = null;
        };
    }, [isAudio, primaryAudioUrl]);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.muted = audioMuted;
        }
    }, [audioMuted]);

    const toggleMainAudio = () => {
        const audio = audioRef.current;
        if (!audio) return;
        if (audioPlaying) {
            audio.pause();
            setAudioPlaying(false);
        } else {
            audio.play().then(() => setAudioPlaying(true)).catch(() => setAudioPlaying(false));
        }
    };

    const seekMainAudio = (ratio: number) => {
        const audio = audioRef.current;
        if (!audio || !audio.duration) return;
        const clamped = Math.max(0, Math.min(1, ratio));
        audio.currentTime = audio.duration * clamped;
        setAudioProgress(clamped);
        setAudioCurrentTime(audio.currentTime);
        if (!audioPlaying) {
            audio.play().then(() => setAudioPlaying(true)).catch(() => setAudioPlaying(false));
        }
    };

    const formatAudioClock = (sec: number) => {
        if (!Number.isFinite(sec) || sec <= 0) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    useEffect(() => {
        setRelatedAudioPlaying(false);
        setRelatedAudioProgress(0);
        setRelatedAudioCurrentTime(0);
        setRelatedAudioDuration(0);

        if (!relatedAudio?.audio_preview_url) return;
        const relAudio = new Audio(relatedAudio.audio_preview_url);
        relAudio.preload = 'metadata';
        relatedAudioRef.current = relAudio;

        const onTimeUpdate = () => {
            setRelatedAudioCurrentTime(relAudio.currentTime || 0);
            if (relAudio.duration > 0) {
                setRelatedAudioProgress(relAudio.currentTime / relAudio.duration);
            }
        };
        const onLoadedMetadata = () => {
            if (Number.isFinite(relAudio.duration) && relAudio.duration > 0) {
                setRelatedAudioDuration(relAudio.duration);
            }
        };
        const onEnded = () => {
            setRelatedAudioPlaying(false);
            setRelatedAudioProgress(0);
            setRelatedAudioCurrentTime(0);
        };

        relAudio.addEventListener('timeupdate', onTimeUpdate);
        relAudio.addEventListener('loadedmetadata', onLoadedMetadata);
        relAudio.addEventListener('ended', onEnded);

        return () => {
            relAudio.pause();
            relAudio.removeEventListener('timeupdate', onTimeUpdate);
            relAudio.removeEventListener('loadedmetadata', onLoadedMetadata);
            relAudio.removeEventListener('ended', onEnded);
            relatedAudioRef.current = null;
        };
    }, [relatedAudio?.audio_preview_url]);

    const toggleRelatedAudio = () => {
        const relAudio = relatedAudioRef.current;
        if (!relAudio) return;
        if (relatedAudioPlaying) {
            relAudio.pause();
            setRelatedAudioPlaying(false);
        } else {
            relAudio
                .play()
                .then(() => setRelatedAudioPlaying(true))
                .catch(() => setRelatedAudioPlaying(false));
        }
    };

    const seekRelatedAudio = (ratio: number) => {
        const relAudio = relatedAudioRef.current;
        if (!relAudio || !relAudio.duration) return;
        const clamped = Math.max(0, Math.min(1, ratio));
        relAudio.currentTime = relAudio.duration * clamped;
        setRelatedAudioProgress(clamped);
        setRelatedAudioCurrentTime(relAudio.currentTime);
        if (!relatedAudioPlaying) {
            relAudio
                .play()
                .then(() => setRelatedAudioPlaying(true))
                .catch(() => setRelatedAudioPlaying(false));
        }
    };

    const handleRelatedAudioDownload = async () => {
        if (!relatedAudio) return;
        if (relatedAudio.download_url) {
            window.location.href = relatedAudio.download_url;
            return;
        }
        setRelatedAudioDownloading(true);
        try {
            const csrf =
                document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || '';
            const res = await fetch(`/products/${relatedAudio.id}/download`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({}),
            });
            if (res.status === 401) {
                router.visit(`/login?redirect=${encodeURIComponent(`/products/${relatedAudio.slug}`)}`);
                return;
            }
            if (res.status === 403) {
                const body = await res.json().catch(() => ({}));
                if (body?.quota_reason === 'daily_limit' || body?.message) {
                    setDownloadError(
                        body.message ||
                            'Daily download limit reached. Please try again tomorrow or upgrade your plan.'
                    );
                    router.reload({ only: ['subscriptionQuota', 'downloadState'] });
                } else {
                    router.visit('/pricing');
                }
                return;
            }
            const json = await res.json();
            if (res.ok && json?.download_url) {
                window.location.href = json.download_url;
                setTimeout(
                    () => router.reload({ only: ['subscriptionQuota', 'downloadState'] }),
                    1200
                );
            } else {
                router.visit(`/products/${relatedAudio.slug}`);
            }
        } catch {
            router.visit(`/products/${relatedAudio.slug}`);
        } finally {
            setRelatedAudioDownloading(false);
        }
    };
    const livePreviewUrl =
        product.live_preview_url ||
        (typeof product.metadata?.live_preview_url === 'string' && product.metadata.live_preview_url
            ? product.metadata.live_preview_url
            : null);

    const handleDownload = async (fileId?: number) => {
        setDownloadError(null);
        setDownloading(true);
        try {
            const csrf =
                document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || '';
            const res = await fetch(`/products/${product.id}/download`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify(fileId ? { file_id: fileId } : {}),
            });

            if (res.status === 401) {
                router.visit('/login');
                return;
            }
            if (res.status === 403) {
                const body = await res.json().catch(() => ({}));
                setDownloadError(body.message || 'Active subscription required.');
                router.reload({ only: ['subscriptionQuota', 'downloadState'] });
                return;
            }
            const data = await res.json();
            if (data.download_url) {
                window.location.href = data.download_url;
                setTimeout(
                    () => router.reload({ only: ['subscriptionQuota', 'downloadState'] }),
                    1200
                );
            } else {
                setDownloadError('Unable to generate download link.');
            }
        } catch {
            setDownloadError('Network error while preparing your download.');
        } finally {
            setDownloading(false);
        }
    };

    const renderPrimaryDownloadButton = () => {
        const sizeLabel =
            product.total_size_bytes > 0 ? product.file_size_formatted : 'File size unavailable';

        if (downloadState === 'unavailable') {
            return (
                <button
                    type="button"
                    disabled
                    className="w-full py-3.5 px-5 rounded-xl bg-zinc-200 text-zinc-500 font-semibold text-sm flex items-center justify-center gap-2 cursor-not-allowed"
                >
                    <AlertCircle className="w-4 h-4" />
                    <span>Download Unavailable</span>
                </button>
            );
        }

        if (downloadState === 'free') {
            return (
                <button
                    type="button"
                    disabled={downloading}
                    onClick={() => handleDownload()}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>{downloading ? 'Preparing...' : `Free Download — ${sizeLabel}`}</span>
                </button>
            );
        }

        if (downloadState === 'eligible') {
            return (
                <button
                    type="button"
                    disabled={downloading}
                    onClick={() => handleDownload()}
                    className="w-full py-3.5 px-5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>{downloading ? 'Preparing...' : `Download — ${sizeLabel}`}</span>
                </button>
            );
        }

        if (downloadState === 'quota_exhausted') {
            if (subscriptionQuota?.is_daily_exhausted) {
                const limit = subscriptionQuota.daily_download_limit ?? 5;
                const used = subscriptionQuota.daily_downloads_used ?? limit;
                return (
                    <div className="space-y-3">
                        <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 space-y-1.5">
                            <div className="flex items-center gap-2 font-display font-bold text-sm text-amber-900">
                                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                                <span>
                                    Today’s Download Limit Reached ({used}/{limit} Assets Used)
                                </span>
                            </div>
                            <p className="text-xs text-amber-900/90 leading-relaxed">
                                You’ve already downloaded <strong>{limit} assets today</strong> on
                                your <strong>{subscriptionQuota.plan?.name || 'Starter Plan'}</strong>
                                . Please try again <strong>tomorrow</strong> when your daily quota
                                resets, or upgrade to Full Subscription for unlimited downloads.
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                            <button
                                type="button"
                                disabled
                                className="flex-1 py-3 px-4 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-not-allowed"
                            >
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>Daily Limit Reached — Try Tomorrow</span>
                            </button>
                            <Link
                                href="/pricing"
                                className="py-3 px-4 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors shrink-0"
                            >
                                <Crown className="w-4 h-4 shrink-0" />
                                <span>Upgrade Plan</span>
                            </Link>
                        </div>
                    </div>
                );
            }

            return (
                <Link
                    href="/pricing"
                    className="w-full py-3.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                    <Crown className="w-4 h-4 shrink-0" />
                    <span>Download Limit Reached — Upgrade Plan</span>
                </Link>
            );
        }

        if (downloadState === 'expired') {
            return (
                <Link
                    href="/pricing"
                    className="w-full py-3.5 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                    <Crown className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Renew Subscription</span>
                </Link>
            );
        }

        return (
            <Link
                href="/pricing"
                className="w-full py-3.5 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
                <Lock className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Subscribe to Download</span>
            </Link>
        );
    };

    const metaEntries = Object.entries(product.metadata || {}).filter(
        ([k, v]) =>
            k !== 'live_preview_url' &&
            k !== 'related_audio_id' &&
            v !== '' &&
            v !== null &&
            v !== undefined
    );

    return (
        <StorefrontLayout>
            <Head title={product.title} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
                {isAdminPreview && (
                    <div className="mb-6 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center justify-between">
                        <span>Admin Preview Mode — Viewing as customer.</span>
                        <Link
                            href={`/admin/products/${product.id}/edit`}
                            className="font-semibold underline"
                        >
                            Back to Edit
                        </Link>
                    </div>
                )}

                <div className="flex items-center gap-2 text-xs text-zinc-500 mb-6">
                    <Link href="/" className="hover:text-[#28A745]">Home</Link>
                    <span>/</span>
                    <Link href="/explore" className="hover:text-[#28A745]">Explore</Link>
                    {product.category && (
                        <>
                            <span>/</span>
                            <Link
                                href={`/explore?category=${product.category.slug}`}
                                className="hover:text-[#28A745]"
                            >
                                {product.category.name}
                            </Link>
                        </>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* LEFT: MEDIA PREVIEW AREA */}
                    <div className="lg:col-span-7 space-y-4">
                        <div className="rounded-2xl bg-zinc-100 border border-zinc-200 overflow-hidden">
                            {isVideo && product.video_preview ? (
                                product.video_preview.provider === 'youtube' ? (
                                    <div className="aspect-video w-full">
                                        <iframe
                                            src={product.video_preview.embed_url}
                                            title={product.title}
                                            className="w-full h-full"
                                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                            allowFullScreen
                                        />
                                    </div>
                                ) : (
                                    <video
                                        controls
                                        preload="metadata"
                                        poster={product.thumbnail_url ?? undefined}
                                        src={product.video_preview.src}
                                        className="w-full aspect-video bg-black"
                                    />
                                )
                            ) : isAudio ? (
                                <div className="p-6 sm:p-8 bg-white text-zinc-900 space-y-6">
                                    <div className="flex flex-wrap items-center justify-between gap-4">
                                        <div className="flex items-center gap-4 min-w-0">
                                            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shrink-0 ring-1 ring-black/10 shadow-sm bg-gradient-to-br from-emerald-800 via-[#28A745] to-lime-400 flex items-center justify-center text-white">
                                                {product.thumbnail_url && !audioCoverError ? (
                                                    <img
                                                        src={product.thumbnail_url}
                                                        alt={product.title}
                                                        onError={() => setAudioCoverError(true)}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <Music className="w-8 h-8" />
                                                )}
                                            </div>

                                            <div className="min-w-0 space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#28A745] text-[11px] font-bold uppercase tracking-wider">
                                                        {product.asset_type_label}
                                                    </span>
                                                    {product.file_format && (
                                                        <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 font-mono text-[11px]">
                                                            {product.file_format}
                                                        </span>
                                                    )}
                                                    {product.metadata?.bpm && (
                                                        <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-medium">
                                                            {String(product.metadata.bpm)} BPM
                                                        </span>
                                                    )}
                                                </div>
                                                {product.metadata?.genre_mood && (
                                                    <div className="text-xs font-medium text-zinc-500">
                                                        Mood / Genre:{' '}
                                                        <span className="text-zinc-800 font-semibold">
                                                            {String(product.metadata.genre_mood)}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => setAudioMuted((prev) => !prev)}
                                            aria-label={audioMuted ? 'Unmute audio' : 'Mute audio'}
                                            className="p-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 hover:text-zinc-900 transition-colors cursor-pointer"
                                        >
                                            {audioMuted ? (
                                                <VolumeX className="w-4 h-4" />
                                            ) : (
                                                <Volume2 className="w-4 h-4 text-[#28A745]" />
                                            )}
                                        </button>
                                    </div>

                                    {/* Pixabay-Inspired Studio Waveform Player */}
                                    <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-4 sm:p-5 flex items-center gap-4">
                                        <button
                                            type="button"
                                            onClick={toggleMainAudio}
                                            disabled={!primaryAudioUrl}
                                            aria-label={audioPlaying ? 'Pause audio' : 'Play audio'}
                                            className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm ${
                                                audioPlaying
                                                    ? 'bg-[#28A745] text-white shadow-emerald-900/20'
                                                    : 'bg-zinc-900 text-white hover:bg-[#28A745]'
                                            }`}
                                        >
                                            {audioPlaying ? (
                                                <Pause className="w-6 h-6 fill-current" />
                                            ) : (
                                                <Play className="w-6 h-6 fill-current ml-0.5" />
                                            )}
                                        </button>

                                        <div className="flex-1 min-w-0">
                                            <AudioWaveform
                                                seedId={product.id}
                                                audioUrl={primaryAudioUrl}
                                                progress={audioProgress}
                                                barCount={88}
                                                heightClass="h-20"
                                                variant="light"
                                                label={`Waveform for ${product.title}`}
                                                interactive={Boolean(primaryAudioUrl)}
                                                onSeek={seekMainAudio}
                                            />
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
                                        <div className="flex items-center gap-2 font-mono tabular-nums">
                                            <span className="text-zinc-900 font-semibold">
                                                {formatAudioClock(audioCurrentTime)}
                                            </span>
                                            <span>/</span>
                                            <span>
                                                {audioDuration > 0
                                                    ? formatAudioClock(audioDuration)
                                                    : product.metadata?.duration
                                                      ? String(product.metadata.duration)
                                                      : '--:--'}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5 text-zinc-500">
                                            <Music className="w-3.5 h-3.5 text-[#28A745]" />
                                            <span>
                                                {primaryAudioUrl
                                                    ? 'Click waveform anywhere to seek'
                                                    : 'Audio preview included in download'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ) : galleryImages.length > 0 ? (
                                <div className="aspect-[16/11] bg-zinc-100">
                                    <img
                                        src={galleryImages[activeSlide]?.url ?? galleryImages[0].url}
                                        alt={product.title}
                                        className="w-full h-full object-contain bg-zinc-50"
                                    />
                                </div>
                            ) : (
                                <div className="aspect-[16/10] flex flex-col items-center justify-center text-zinc-400">
                                    {isFont ? (
                                        <Type className="w-14 h-14 text-[#28A745]" />
                                    ) : (
                                        <Sparkles className="w-14 h-14 text-zinc-300" />
                                    )}
                                    <span className="text-xs mt-2 text-zinc-500">
                                        {product.asset_type_label}
                                    </span>
                                </div>
                            )}
                        </div>

                        {!isAudio && galleryImages.length > 1 && (
                            <div className="flex gap-2.5 overflow-x-auto pb-1">
                                {galleryImages.map((img, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        onClick={() => setActiveSlide(idx)}
                                        className={`w-20 h-14 rounded-xl overflow-hidden border-2 shrink-0 ${
                                            activeSlide === idx
                                                ? 'border-[#28A745]'
                                                : 'border-zinc-200 opacity-70 hover:opacity-100'
                                        }`}
                                    >
                                        <img
                                            src={img.url}
                                            alt=""
                                            className="w-full h-full object-cover"
                                        />
                                    </button>
                                ))}
                            </div>
                        )}

                        {product.full_description && (
                            <div className="rounded-2xl bg-white border border-zinc-200 p-6">
                                <h2 className="font-display font-bold text-lg text-zinc-900 mb-3">
                                    About This Asset
                                </h2>
                                <div className="prose prose-sm max-w-none text-zinc-600 whitespace-pre-line">
                                    {product.full_description}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* RIGHT: ACCESS, DOWNLOAD WITH FILE SIZE & ASSET DETAILS */}
                    <div className="lg:col-span-5 space-y-5">
                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-5">
                            <div className="flex items-start justify-between gap-3">
                                <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {isFree ? (
                                            <span className="px-2.5 py-1 rounded-full bg-[#28A745] text-white text-xs font-bold uppercase tracking-wide">
                                                Free
                                            </span>
                                        ) : (
                                            <span className="px-2.5 py-1 rounded-full bg-zinc-900 text-white text-xs font-semibold inline-flex items-center gap-1">
                                                <Crown className="w-3.5 h-3.5 text-amber-400" />
                                                Subscription Required
                                            </span>
                                        )}
                                        <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-xs font-medium">
                                            {product.asset_type_label}
                                        </span>
                                    </div>
                                    <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900">
                                        {product.title}
                                    </h1>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!auth.user) {
                                            router.visit('/login');
                                            return;
                                        }
                                        router.post('/wishlist/toggle', { product_id: product.id }, { preserveScroll: true });
                                    }}
                                    aria-label="Save asset"
                                    className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                                        isWishlisted
                                            ? 'bg-rose-50 border-rose-200 text-rose-600'
                                            : 'border-zinc-200 text-zinc-500 hover:text-zinc-900'
                                    }`}
                                >
                                    <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
                                </button>
                            </div>

                            {product.short_description && (
                                <p className="text-sm text-zinc-600 leading-relaxed">
                                    {product.short_description}
                                </p>
                            )}

                            {downloadError && (
                                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                                    {downloadError}
                                </div>
                            )}

                            <div className="space-y-2.5">
                                {renderPrimaryDownloadButton()}

                                {isWebsite && livePreviewUrl && (
                                    <a
                                        href={livePreviewUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-full py-3 px-4 rounded-xl border border-zinc-300 hover:border-[#28A745] text-zinc-800 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                                    >
                                        <ExternalLink className="w-4 h-4 text-[#28A745]" />
                                        <span>Live Preview</span>
                                    </a>
                                )}
                            </div>

                            {!isFree && subscriptionQuota?.has_active_subscription && (
                                <div
                                    className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                                        subscriptionQuota.is_daily_exhausted
                                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                                            : 'bg-emerald-50/70 border-emerald-200 text-zinc-700'
                                    }`}
                                >
                                    <span>
                                        Plan:{' '}
                                        <strong className="text-zinc-900">
                                            {subscriptionQuota.plan?.name}
                                        </strong>
                                    </span>
                                    <span
                                        className={`font-semibold ${
                                            subscriptionQuota.is_daily_exhausted
                                                ? 'text-amber-700'
                                                : 'text-[#28A745]'
                                        }`}
                                    >
                                        {(subscriptionQuota.daily_download_limit ?? 0) > 0
                                            ? (subscriptionQuota.daily_downloads_remaining ?? 0) > 0
                                                ? `${subscriptionQuota.daily_downloads_remaining} of ${subscriptionQuota.daily_download_limit} left today`
                                                : `0 of ${subscriptionQuota.daily_download_limit} left today (Try tomorrow)`
                                            : subscriptionQuota.downloads_remaining === null
                                              ? 'Unlimited downloads'
                                              : `${subscriptionQuota.downloads_remaining} downloads remaining`}
                                    </span>
                                </div>
                            )}

                            {alreadyOwned && !isFree && (
                                <div className="text-xs text-[#28A745] font-medium flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4" />
                                    You have a legacy license for this asset (no credits deducted).
                                </div>
                            )}

                            {product.tags && product.tags.length > 0 && (
                                <div className="flex flex-wrap gap-1.5">
                                    {product.tags.map((tag) => (
                                        <Link
                                            key={tag}
                                            href={
                                                isAudio
                                                    ? `/audio?tag=${encodeURIComponent(tag)}`
                                                    : `/explore?q=${encodeURIComponent(tag)}`
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-emerald-50 text-zinc-700 hover:text-[#28A745] text-xs font-medium transition-colors"
                                        >
                                            <Tag className="w-3 h-3" />
                                            {tag}
                                        </Link>
                                    ))}
                                </div>
                            )}

                            {/* Asset Information Section (with File Size visible on mobile) */}
                            <div className="pt-4 border-t border-zinc-100 space-y-2.5 text-sm">
                                <div className="flex items-center justify-between py-1">
                                    <span className="text-zinc-500">File Size</span>
                                    <span className="font-mono font-semibold text-zinc-900 inline-flex items-center gap-1.5">
                                        <FileArchive className="w-4 h-4 text-[#28A745]" />
                                        {product.total_size_bytes > 0
                                            ? product.file_size_formatted
                                            : 'File size unavailable'}
                                    </span>
                                </div>
                                {product.file_format && (
                                    <div className="flex items-center justify-between py-1">
                                        <span className="text-zinc-500">Format</span>
                                        <span className="font-mono font-medium text-zinc-900">
                                            {product.file_format}
                                        </span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between py-1">
                                    <span className="text-zinc-500">License</span>
                                    <span className="capitalize font-medium text-zinc-900 inline-flex items-center gap-1">
                                        <ShieldCheck className="w-4 h-4 text-[#28A745]" />
                                        {product.license_type}
                                    </span>
                                </div>
                                {metaEntries.map(([key, val]) => (
                                    <div key={key} className="flex items-center justify-between py-1 gap-4">
                                        <span className="text-zinc-500 capitalize">
                                            {key.replace(/_/g, ' ')}
                                        </span>
                                        <span className="font-medium text-zinc-900 text-right">
                                            {typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val)}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            {/* Individual Package Files */}
                            {product.files.length > 1 && (
                                <div className="pt-4 border-t border-zinc-100 space-y-2">
                                    <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                                        Included Files ({product.files.length})
                                    </div>
                                    {product.files.map((f) => (
                                        <div
                                            key={f.id}
                                            className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                                        >
                                            <span className="font-medium text-zinc-800 truncate pr-2">
                                                {f.display_name}
                                            </span>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="font-mono text-zinc-600">
                                                    {f.size_formatted}
                                                </span>
                                                {(downloadState === 'free' || downloadState === 'eligible') && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDownload(f.id)}
                                                        className="px-2 py-1 rounded-lg bg-[#28A745] text-white font-semibold hover:bg-[#218838]"
                                                    >
                                                        Get
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Envato-Style Right-Bottom Related Audio Card on Video Pages */}
                            {isVideo && (
                                <div className="pt-4 border-t border-zinc-100 space-y-2.5">
                                    <div className="flex items-center justify-between">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                                            {relatedAudio?.is_explicit_match
                                                ? 'Featured Audio in This Video'
                                                : 'Related Audio Track'}
                                        </span>
                                        <Link
                                            href="/audio"
                                            className="text-[11px] font-semibold text-[#28A745] hover:underline"
                                        >
                                            All Audio →
                                        </Link>
                                    </div>

                                    {relatedAudio ? (
                                        <div className="rounded-2xl bg-[#141619] border border-zinc-800 p-3.5 text-white space-y-2.5">
                                            <div className="flex items-center gap-3">
                                                {relatedAudio.audio_preview_url ? (
                                                    <button
                                                        type="button"
                                                        onClick={toggleRelatedAudio}
                                                        aria-label={
                                                            relatedAudioPlaying
                                                                ? `Pause ${relatedAudio.title}`
                                                                : `Play ${relatedAudio.title}`
                                                        }
                                                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                                            relatedAudioPlaying
                                                                ? 'bg-[#28A745] text-white'
                                                                : 'bg-sky-500/20 text-sky-400 hover:bg-[#28A745] hover:text-white border border-sky-500/30'
                                                        }`}
                                                    >
                                                        {relatedAudioPlaying ? (
                                                            <Pause className="w-4 h-4 fill-current" />
                                                        ) : (
                                                            <Play className="w-4 h-4 fill-current ml-0.5" />
                                                        )}
                                                    </button>
                                                ) : (
                                                    <Link
                                                        href={`/products/${relatedAudio.slug}`}
                                                        className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/30 flex items-center justify-center shrink-0"
                                                    >
                                                        <Music className="w-4 h-4" />
                                                    </Link>
                                                )}

                                                <div className="min-w-0 flex-1">
                                                    <Link
                                                        href={`/products/${relatedAudio.slug}`}
                                                        className="font-display font-semibold text-sm text-white hover:text-[#4ADE80] truncate block transition-colors"
                                                    >
                                                        {relatedAudio.title}
                                                    </Link>
                                                    <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                                                        {relatedAudio.is_explicit_match
                                                            ? 'Featured song in this template'
                                                            : 'Matching audio for this video'}
                                                        {relatedAudio.file_format
                                                            ? ` · ${relatedAudio.file_format}`
                                                            : ''}
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={handleRelatedAudioDownload}
                                                    disabled={relatedAudioDownloading}
                                                    title={`Download ${relatedAudio.title}`}
                                                    aria-label={`Download ${relatedAudio.title}`}
                                                    className="p-2 rounded-xl bg-zinc-800 hover:bg-[#28A745] text-zinc-200 hover:text-white transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                                                >
                                                    <Download className="w-4 h-4" />
                                                </button>
                                            </div>

                                            <div className="rounded-xl bg-[#0D0F12] border border-zinc-800/80 px-2.5 py-2 flex items-center gap-2.5">
                                                <div className="flex-1 min-w-0">
                                                    <AudioWaveform
                                                        seedId={relatedAudio.id}
                                                        audioUrl={relatedAudio.audio_preview_url}
                                                        progress={relatedAudioProgress}
                                                        barCount={44}
                                                        heightClass="h-8"
                                                        variant="dark"
                                                        label={`Audio waveform for ${relatedAudio.title}`}
                                                        interactive={Boolean(relatedAudio.audio_preview_url)}
                                                        onSeek={seekRelatedAudio}
                                                    />
                                                </div>
                                                <span className="text-[10px] font-mono text-zinc-400 shrink-0 tabular-nums">
                                                    {formatAudioClock(relatedAudioCurrentTime)}
                                                    {relatedAudioDuration > 0
                                                        ? ` / ${formatAudioClock(relatedAudioDuration)}`
                                                        : ''}
                                                </span>
                                            </div>
                                        </div>
                                    ) : (
                                        <Link
                                            href="/audio"
                                            className="rounded-2xl bg-[#141619] border border-zinc-800 hover:border-[#28A745] p-3.5 text-white flex items-center justify-between gap-3 transition-colors"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <span className="w-10 h-10 rounded-xl bg-[#28A745]/20 text-[#4ADE80] flex items-center justify-center shrink-0">
                                                    <Music className="w-4 h-4" />
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="font-display font-semibold text-sm truncate">
                                                        Find Royalty-Free Audio
                                                    </div>
                                                    <div className="text-[11px] text-zinc-400 truncate">
                                                        Preview music &amp; SFX for this video
                                                    </div>
                                                </div>
                                            </div>
                                            <ArrowRight className="w-4 h-4 text-[#4ADE80] shrink-0" />
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {relatedProducts.length > 0 && (
                    <section className="mt-14 pt-10 border-t border-zinc-200">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="font-display font-bold text-2xl text-zinc-900">
                                {isAudio
                                    ? 'Similar Audio & Sound Effects'
                                    : isVideo
                                      ? 'Similar Videos'
                                      : 'Related Assets'}
                            </h2>
                            <Link
                                href={
                                    isAudio
                                        ? '/audio'
                                        : isVideo
                                          ? `/explore?asset_type=${encodeURIComponent(product.asset_type || 'video_template')}`
                                          : '/explore'
                                }
                                className="inline-flex items-center gap-1 text-sm font-semibold text-[#28A745]"
                            >
                                {isAudio
                                    ? 'Browse All Audio'
                                    : isVideo
                                      ? 'Browse All Videos'
                                      : 'Explore All'}{' '}
                                <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>
                        {isAudio ? (
                            <AudioTrackList tracks={relatedProducts} />
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {relatedProducts.map((item) => (
                                    <ProductCard key={item.id} product={item} />
                                ))}
                            </div>
                        )}
                    </section>
                )}
            </div>
        </StorefrontLayout>
    );
}
