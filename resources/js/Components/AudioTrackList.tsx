import React, { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { Download, Heart, Music, Pause, Play, ShoppingBag } from 'lucide-react';
import { useCurrency } from '@/lib/currency';
import type { ProductCardData, SharedProps } from '@/types';

interface Props {
    tracks: ProductCardData[];
}

function formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) {
        return '--:--';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function buildWaveformBars(seedId: number, count = 48): number[] {
    const bars: number[] = [];
    for (let i = 0; i < count; i++) {
        const wave1 = Math.abs(Math.sin((i + 1) * 0.42 + seedId * 0.7));
        const wave2 = Math.abs(Math.cos((i + 3) * 0.23 + seedId * 1.3));
        const envelope = Math.sin(((i + 0.5) / count) * Math.PI);
        const height = Math.round(18 + (wave1 * 0.55 + wave2 * 0.45) * envelope * 78);
        bars.push(Math.max(14, Math.min(96, height)));
    }
    return bars;
}

export default function AudioTrackList({ tracks }: Props) {
    const { auth, wishlistProductIds } = usePage<SharedProps>().props;
    const { formatPrice } = useCurrency();
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const [activeTrackId, setActiveTrackId] = useState<number | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progressById, setProgressById] = useState<Record<number, number>>({});
    const [durationById, setDurationById] = useState<Record<number, number>>({});
    const [downloadingId, setDownloadingId] = useState<number | null>(null);
    const [directUrls, setDirectUrls] = useState<Record<number, string>>({});

    useEffect(() => {
        const audio = new Audio();
        audio.preload = 'metadata';
        audioRef.current = audio;

        const onTimeUpdate = () => {
            setActiveTrackId((currentId) => {
                if (currentId !== null && audio.duration > 0) {
                    setProgressById((prev) => ({
                        ...prev,
                        [currentId]: audio.currentTime / audio.duration,
                    }));
                }
                return currentId;
            });
        };

        const onLoadedMetadata = () => {
            setActiveTrackId((currentId) => {
                if (currentId !== null && Number.isFinite(audio.duration) && audio.duration > 0) {
                    setDurationById((prev) => ({
                        ...prev,
                        [currentId]: audio.duration,
                    }));
                }
                return currentId;
            });
        };

        const onEnded = () => {
            setIsPlaying(false);
            setActiveTrackId((currentId) => {
                if (currentId !== null) {
                    setProgressById((prev) => ({ ...prev, [currentId]: 0 }));
                }
                return currentId;
            });
        };

        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('loadedmetadata', onLoadedMetadata);
        audio.addEventListener('ended', onEnded);

        return () => {
            audio.pause();
            audio.removeEventListener('timeupdate', onTimeUpdate);
            audio.removeEventListener('loadedmetadata', onLoadedMetadata);
            audio.removeEventListener('ended', onEnded);
        };
    }, []);

    const togglePlay = (track: ProductCardData) => {
        if (!track.audio_preview_url || !audioRef.current) {
            return;
        }
        const audio = audioRef.current;

        if (activeTrackId === track.id) {
            if (isPlaying) {
                audio.pause();
                setIsPlaying(false);
            } else {
                audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
            }
            return;
        }

        audio.pause();
        audio.src = track.audio_preview_url;
        audio.currentTime = 0;
        setActiveTrackId(track.id);
        audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    };

    const seekTrack = (track: ProductCardData, ratio: number) => {
        if (!track.audio_preview_url || !audioRef.current) {
            return;
        }
        const audio = audioRef.current;
        const clamped = Math.max(0, Math.min(1, ratio));

        if (activeTrackId !== track.id) {
            audio.pause();
            audio.src = track.audio_preview_url;
            setActiveTrackId(track.id);
            audio.addEventListener(
                'loadedmetadata',
                () => {
                    if (audio.duration > 0) {
                        audio.currentTime = audio.duration * clamped;
                    }
                    audio.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
                },
                { once: true }
            );
            return;
        }

        if (audio.duration > 0) {
            audio.currentTime = audio.duration * clamped;
            setProgressById((prev) => ({ ...prev, [track.id]: clamped }));
        }
    };

    const handleWishlistToggle = (productId: number) => {
        if (!auth.user) {
            router.visit('/login');
            return;
        }
        router.post('/wishlist/toggle', { product_id: productId }, { preserveScroll: true });
    };

    const handleQuickDownload = async (track: ProductCardData) => {
        if (!auth.user) {
            router.visit(`/login?redirect=${encodeURIComponent(`/products/${track.slug}`)}`);
            return;
        }

        const existingUrl = directUrls[track.id] || track.download_url;
        if (existingUrl) {
            const a = document.createElement('a');
            a.href = existingUrl;
            a.download = '';
            document.body.appendChild(a);
            a.click();
            a.remove();
            return;
        }

        if (!track.is_free && track.effective_price_paise > 0) {
            router.visit(`/products/${track.slug}`);
            return;
        }

        setDownloadingId(track.id);
        try {
            const csrfToken =
                (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch(`/products/${track.id}/claim-free`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
            });

            if (res.status === 401) {
                router.visit(`/login?redirect=${encodeURIComponent(`/products/${track.slug}`)}`);
                return;
            }

            const json = await res.json();
            const firstUrl = json?.files?.[0]?.download_url;
            if (res.ok && firstUrl) {
                setDirectUrls((prev) => ({ ...prev, [track.id]: firstUrl }));
                const a = document.createElement('a');
                a.href = firstUrl;
                a.download = json?.files?.[0]?.display_name || '';
                document.body.appendChild(a);
                a.click();
                a.remove();
            } else {
                router.visit(`/products/${track.slug}`);
            }
        } catch {
            router.visit(`/products/${track.slug}`);
        } finally {
            setDownloadingId(null);
        }
    };

    return (
        <div className="rounded-2xl bg-white border border-zinc-200 divide-y divide-zinc-100 overflow-hidden shadow-xs">
            {tracks.map((track) => {
                const playingThis = activeTrackId === track.id && isPlaying;
                const progress = progressById[track.id] ?? 0;
                const duration = durationById[track.id];
                const bars = buildWaveformBars(track.id);
                const isWishlisted = wishlistProductIds.includes(track.id);
                const canInstantDownload =
                    track.is_free ||
                    track.effective_price_paise === 0 ||
                    Boolean(track.is_owned || track.download_url || directUrls[track.id]);

                return (
                    <div
                        key={track.id}
                        className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 hover:bg-[#F8F9FB]/80 transition-colors"
                    >
                        {/* Left: Thumbnail + Play + Title */}
                        <div className="flex items-center gap-3.5 min-w-0 sm:w-[270px] shrink-0">
                            <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-zinc-900 shrink-0 border border-zinc-200">
                                {track.thumbnail_url ? (
                                    <img
                                        src={track.thumbnail_url}
                                        alt={track.title}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-emerald-400">
                                        <Music className="w-5 h-5" />
                                    </div>
                                )}

                                {track.audio_preview_url && (
                                    <button
                                        type="button"
                                        onClick={() => togglePlay(track)}
                                        aria-label={playingThis ? `Pause ${track.title}` : `Play ${track.title}`}
                                        className={`absolute inset-0 flex items-center justify-center transition-colors cursor-pointer ${
                                            playingThis
                                                ? 'bg-[#28A745]/80 text-white'
                                                : 'bg-zinc-950/45 hover:bg-zinc-950/70 text-white'
                                        }`}
                                    >
                                        {playingThis ? (
                                            <Pause className="w-4 h-4 fill-current" />
                                        ) : (
                                            <Play className="w-4 h-4 fill-current ml-0.5" />
                                        )}
                                    </button>
                                )}
                            </div>

                            <div className="min-w-0">
                                <Link
                                    href={`/products/${track.slug}`}
                                    className="font-display font-bold text-sm text-zinc-900 hover:text-[#28A745] truncate block transition-colors"
                                >
                                    {track.title}
                                </Link>
                                <div className="text-xs text-zinc-500 truncate mt-0.5">
                                    {track.category?.name || 'Audio'} • {track.file_format}
                                </div>
                            </div>
                        </div>

                        {/* Center: Pixabay-style Interactive Waveform */}
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                            {track.audio_preview_url ? (
                                <div
                                    role="slider"
                                    aria-label={`Audio waveform for ${track.title}`}
                                    aria-valuemin={0}
                                    aria-valuemax={100}
                                    aria-valuenow={Math.round(progress * 100)}
                                    tabIndex={0}
                                    onClick={(e) => {
                                        const rect = e.currentTarget.getBoundingClientRect();
                                        const ratio = (e.clientX - rect.left) / Math.max(1, rect.width);
                                        seekTrack(track, ratio);
                                    }}
                                    className="flex items-center gap-[2px] h-9 flex-1 cursor-pointer group py-1"
                                >
                                    {bars.map((height, idx) => {
                                        const barPct = (idx + 1) / bars.length;
                                        const played = progress > 0 && barPct <= progress;
                                        return (
                                            <span
                                                key={idx}
                                                className={`flex-1 rounded-full transition-colors ${
                                                    played
                                                        ? 'bg-[#28A745]'
                                                        : 'bg-zinc-300 group-hover:bg-zinc-400'
                                                }`}
                                                style={{ height: `${height}%` }}
                                            />
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="flex-1 text-xs text-zinc-400 italic">
                                    No audio sample uploaded
                                </div>
                            )}

                            <span className="text-xs font-mono text-zinc-500 tabular-nums w-11 text-right shrink-0">
                                {duration ? formatDuration(duration) : '0:30'}
                            </span>
                        </div>

                        {/* Right: Tags, Price, Wishlist & Download */}
                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                            <div className="hidden xl:flex flex-col items-end min-w-[130px] max-w-[160px]">
                                <span className="text-xs font-medium text-zinc-700 truncate">
                                    {track.category?.name || 'Audio'}
                                </span>
                                {track.tags && track.tags.length > 0 && (
                                    <span className="text-[11px] text-zinc-400 truncate max-w-full">
                                        {track.tags.join(', ')}
                                    </span>
                                )}
                            </div>

                            <span
                                className={`px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                                    track.is_free || track.effective_price_paise === 0
                                        ? 'bg-emerald-50 text-[#28A745]'
                                        : 'bg-zinc-100 text-zinc-900'
                                }`}
                            >
                                {track.is_free || track.effective_price_paise === 0
                                    ? 'Free'
                                    : formatPrice(track.effective_price_paise)}
                            </span>

                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => handleWishlistToggle(track.id)}
                                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                                    className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                                        isWishlisted
                                            ? 'bg-rose-500 border-rose-500 text-white'
                                            : 'bg-white border-zinc-200 text-zinc-500 hover:text-zinc-900 hover:border-zinc-300'
                                    }`}
                                >
                                    <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                                </button>

                                {canInstantDownload ? (
                                    <button
                                        type="button"
                                        onClick={() => handleQuickDownload(track)}
                                        disabled={downloadingId === track.id}
                                        title="Download audio file"
                                        aria-label={`Download ${track.title}`}
                                        className="p-2 rounded-lg bg-[#28A745] hover:bg-[#218838] disabled:opacity-60 text-white transition-colors cursor-pointer"
                                    >
                                        <Download className="w-4 h-4" />
                                    </button>
                                ) : (
                                    <Link
                                        href={`/products/${track.slug}`}
                                        title="View & purchase audio"
                                        aria-label={`View ${track.title}`}
                                        className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white transition-colors"
                                    >
                                        <ShoppingBag className="w-4 h-4" />
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
