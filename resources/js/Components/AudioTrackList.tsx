import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    Bookmark,
    Crown,
    Download,
    Loader2,
    Music,
    Pause,
    Play,
    ShieldCheck,
    Volume2,
    VolumeX,
    X,
} from 'lucide-react';
import AudioWaveform from '@/Components/AudioWaveform';
import type { ProductCardData, SharedProps } from '@/types';

interface Props {
    tracks: ProductCardData[];
    showHeaderBar?: boolean;
}

function formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) {
        return '0:00';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const FALLBACK_COVERS = [
    'from-indigo-900 via-violet-700 to-pink-500',
    'from-emerald-900 via-[#28A745] to-lime-400',
    'from-slate-900 via-sky-700 to-cyan-400',
    'from-purple-900 via-fuchsia-700 to-amber-400',
    'from-teal-900 via-emerald-700 to-teal-400',
];

export default function AudioTrackList({ tracks, showHeaderBar = true }: Props) {
    const { auth, wishlistProductIds } = usePage<SharedProps>().props;
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const activeIdRef = useRef<number | null>(null);

    const [activeTrackId, setActiveTrackId] = useState<number | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isBuffering, setIsBuffering] = useState(false);
    const [muted, setMuted] = useState(false);
    const [progressById, setProgressById] = useState<Record<number, number>>({});
    const [currentTimeById, setCurrentTimeById] = useState<Record<number, number>>({});
    const [durationById, setDurationById] = useState<Record<number, number>>({});
    const [downloadingId, setDownloadingId] = useState<number | null>(null);
    const [directUrls, setDirectUrls] = useState<Record<number, string>>({});
    const [quotaWarning, setQuotaWarning] = useState<string | null>(null);
    const [playbackError, setPlaybackError] = useState<string | null>(null);
    const [failedCoverIds, setFailedCoverIds] = useState<Record<number, boolean>>({});
    const retriedStreamIdsRef = useRef<Record<number, boolean>>({});

    useEffect(() => {
        activeIdRef.current = activeTrackId;
    }, [activeTrackId]);

    useEffect(() => {
        const audio = new Audio();
        audio.preload = 'metadata';
        audioRef.current = audio;

        const onTimeUpdate = () => {
            const id = activeIdRef.current;
            if (id === null) return;
            setCurrentTimeById((prev) => ({ ...prev, [id]: audio.currentTime || 0 }));
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
                setProgressById((prev) => ({
                    ...prev,
                    [id]: audio.currentTime / audio.duration,
                }));
            }
        };

        const onLoadedMetadata = () => {
            const id = activeIdRef.current;
            if (id !== null && Number.isFinite(audio.duration) && audio.duration > 0) {
                setDurationById((prev) => ({ ...prev, [id]: audio.duration }));
            }
        };

        const onPlaying = () => {
            setIsBuffering(false);
            setIsPlaying(true);
            setPlaybackError(null);
        };

        const onWaiting = () => {
            setIsBuffering(true);
        };

        const onEnded = () => {
            const id = activeIdRef.current;
            setIsPlaying(false);
            setIsBuffering(false);
            if (id !== null) {
                setProgressById((prev) => ({ ...prev, [id]: 0 }));
                setCurrentTimeById((prev) => ({ ...prev, [id]: 0 }));
            }
        };

        const onError = () => {
            const id = activeIdRef.current;
            if (id !== null && !retriedStreamIdsRef.current[id]) {
                const fallbackUrl = `/audio/${id}/preview`;
                if (audio.src && !audio.src.endsWith(fallbackUrl)) {
                    retriedStreamIdsRef.current[id] = true;
                    audio.src = fallbackUrl;
                    audio.load();
                    audio
                        .play()
                        .then(() => {
                            setIsPlaying(true);
                            setIsBuffering(false);
                            setPlaybackError(null);
                        })
                        .catch(() => {
                            setIsPlaying(false);
                            setIsBuffering(false);
                        });
                    return;
                }
            }
            setIsPlaying(false);
            setIsBuffering(false);
            setPlaybackError('Unable to stream this audio preview right now. Try downloading the track or refreshing.');
        };

        audio.addEventListener('timeupdate', onTimeUpdate);
        audio.addEventListener('loadedmetadata', onLoadedMetadata);
        audio.addEventListener('playing', onPlaying);
        audio.addEventListener('waiting', onWaiting);
        audio.addEventListener('ended', onEnded);
        audio.addEventListener('error', onError);

        return () => {
            audio.pause();
            audio.removeEventListener('timeupdate', onTimeUpdate);
            audio.removeEventListener('loadedmetadata', onLoadedMetadata);
            audio.removeEventListener('playing', onPlaying);
            audio.removeEventListener('waiting', onWaiting);
            audio.removeEventListener('ended', onEnded);
            audio.removeEventListener('error', onError);
            audioRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.muted = muted;
        }
    }, [muted]);

    const activeTrack = useMemo(
        () => tracks.find((t) => t.id === activeTrackId) ?? null,
        [tracks, activeTrackId]
    );

    const togglePlay = (track: ProductCardData) => {
        if (!track.audio_preview_url || !audioRef.current) {
            return;
        }
        const audio = audioRef.current;
        setPlaybackError(null);

        if (activeTrackId === track.id) {
            if (isPlaying) {
                audio.pause();
                setIsPlaying(false);
            } else {
                audio
                    .play()
                    .then(() => setIsPlaying(true))
                    .catch(() => setIsPlaying(false));
            }
            return;
        }

        audio.pause();
        activeIdRef.current = track.id;
        setActiveTrackId(track.id);
        setIsBuffering(true);
        audio.src = track.audio_preview_url;
        audio.currentTime = 0;
        audio.load();
        audio
            .play()
            .then(() => {
                setIsPlaying(true);
                setIsBuffering(false);
            })
            .catch(() => {
                setIsPlaying(false);
                setIsBuffering(false);
            });
    };

    const seekTrack = (track: ProductCardData, ratio: number) => {
        if (!track.audio_preview_url || !audioRef.current) {
            return;
        }
        const audio = audioRef.current;
        const clamped = Math.max(0, Math.min(1, ratio));
        setPlaybackError(null);

        if (activeTrackId !== track.id) {
            audio.pause();
            activeIdRef.current = track.id;
            setActiveTrackId(track.id);
            setIsBuffering(true);
            audio.src = track.audio_preview_url;
            audio.load();
            audio.addEventListener(
                'loadedmetadata',
                () => {
                    if (Number.isFinite(audio.duration) && audio.duration > 0) {
                        audio.currentTime = audio.duration * clamped;
                    }
                    audio
                        .play()
                        .then(() => {
                            setIsPlaying(true);
                            setIsBuffering(false);
                        })
                        .catch(() => {
                            setIsPlaying(false);
                            setIsBuffering(false);
                        });
                },
                { once: true }
            );
            return;
        }

        if (Number.isFinite(audio.duration) && audio.duration > 0) {
            audio.currentTime = audio.duration * clamped;
            setProgressById((prev) => ({ ...prev, [track.id]: clamped }));
            setCurrentTimeById((prev) => ({ ...prev, [track.id]: audio.duration * clamped }));
        }
    };

    const stopPlayer = () => {
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.currentTime = 0;
        }
        setIsPlaying(false);
        setIsBuffering(false);
        setActiveTrackId(null);
    };

    const handleWishlistToggle = (productId: number) => {
        if (!auth.user) {
            router.visit('/login');
            return;
        }
        router.post('/wishlist/toggle', { product_id: productId }, { preserveScroll: true });
    };

    const handleQuickDownload = async (track: ProductCardData) => {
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

        const isFreeTrack = track.is_free || track.access_type === 'free';
        if (!isFreeTrack && !auth.user) {
            router.visit(`/login?redirect=${encodeURIComponent(`/products/${track.slug}`)}`);
            return;
        }

        setDownloadingId(track.id);
        try {
            const csrfToken =
                (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch(`/products/${track.id}/download`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
                body: JSON.stringify({}),
            });

            if (res.status === 401) {
                router.visit(`/login?redirect=${encodeURIComponent(`/products/${track.slug}`)}`);
                return;
            }
            if (res.status === 403) {
                const body = await res.json().catch(() => ({}));
                if (body?.quota_reason === 'daily_limit' || body?.message) {
                    setQuotaWarning(
                        body.message ||
                            'Daily download limit reached. Please try again tomorrow or upgrade your plan.'
                    );
                    router.reload({ only: ['subscriptionQuota'] });
                } else {
                    router.visit('/pricing');
                }
                return;
            }

            const json = await res.json();
            const firstUrl = json?.download_url;
            if (res.ok && firstUrl) {
                setDirectUrls((prev) => ({ ...prev, [track.id]: firstUrl }));
                const a = document.createElement('a');
                a.href = firstUrl;
                a.download = '';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => router.reload({ only: ['subscriptionQuota'] }), 1200);
            } else {
                router.visit(`/products/${track.slug}`);
            }
        } catch {
            router.visit(`/products/${track.slug}`);
        } finally {
            setDownloadingId(null);
        }
    };

    const renderCoverArt = (track: ProductCardData, sizeClass = 'w-12 h-12 rounded-xl') => {
        const isSfx = track.asset_type === 'sound_effect';
        const fallbackGradient = FALLBACK_COVERS[track.id % FALLBACK_COVERS.length];

        if (track.thumbnail_url && !failedCoverIds[track.id]) {
            return (
                <img
                    src={track.thumbnail_url}
                    alt={track.title}
                    onError={() =>
                        setFailedCoverIds((prev) => ({ ...prev, [track.id]: true }))
                    }
                    className={`${sizeClass} object-cover`}
                />
            );
        }

        return (
            <div
                className={`${sizeClass} bg-gradient-to-br ${fallbackGradient} flex items-center justify-center text-white`}
            >
                {isSfx ? <Volume2 className="w-5 h-5 opacity-90" /> : <Music className="w-5 h-5 opacity-90" />}
            </div>
        );
    };

    return (
        <div className="space-y-3">
            {quotaWarning && (
                <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5 text-xs sm:text-sm">
                        <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>{quotaWarning}</span>
                    </div>
                    <Link
                        href="/pricing"
                        className="px-3.5 py-1.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white text-xs font-bold shrink-0 text-center"
                    >
                        Upgrade Plan
                    </Link>
                </div>
            )}

            {playbackError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-4 py-2.5 text-xs flex items-center justify-between gap-3">
                    <span>{playbackError}</span>
                    <button
                        type="button"
                        onClick={() => setPlaybackError(null)}
                        className="text-rose-500 hover:text-rose-800 cursor-pointer"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {/* Pixabay-Music-Inspired Studio Track List */}
            <div className="rounded-2xl bg-white border border-zinc-200/90 shadow-xs overflow-hidden">
                {showHeaderBar && (
                    <div className="px-4 sm:px-6 py-2.5 bg-zinc-50/80 border-b border-zinc-200/80 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                        <span>Audio Tracks &amp; Sound Effects</span>
                        <button
                            type="button"
                            onClick={() => setMuted((prev) => !prev)}
                            aria-label={muted ? 'Unmute audio preview' : 'Mute audio preview'}
                            className="inline-flex items-center gap-1.5 text-zinc-600 hover:text-zinc-900 transition-colors cursor-pointer"
                        >
                            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#28A745]" />}
                            <span>{muted ? 'Muted' : 'Audio On'}</span>
                        </button>
                    </div>
                )}

                <div className="divide-y divide-zinc-100">
                    {tracks.map((track) => {
                        const isActive = activeTrackId === track.id;
                        const playingThis = isActive && isPlaying;
                        const bufferingThis = isActive && isBuffering;
                        const progress = progressById[track.id] ?? 0;
                        const currentSec = currentTimeById[track.id] ?? 0;
                        const duration = durationById[track.id];
                        const isWishlisted = wishlistProductIds.includes(track.id);
                        const directDownloadUrl = directUrls[track.id] || track.download_url;
                        const isFree = track.is_free || track.access_type === 'free';
                        const isSfx = track.asset_type === 'sound_effect';
                        const primaryGenre =
                            track.genre_mood ||
                            track.category?.name ||
                            (isSfx ? 'Sound Effect' : 'Music');
                        const tagList = (track.tags ?? []).slice(0, 3);

                        return (
                            <div
                                key={track.id}
                                className={`group px-4 sm:px-6 py-3.5 flex flex-col md:flex-row md:items-center gap-3.5 md:gap-6 transition-colors ${
                                    isActive
                                        ? 'bg-emerald-50/50'
                                        : 'hover:bg-zinc-50/90'
                                }`}
                            >
                                {/* 1. Left: Square Cover Art ("Profile Icon") + Play Overlay + Title & Creator/Type */}
                                <div className="flex items-center gap-3.5 min-w-0 md:w-[235px] lg:w-[255px] shrink-0">
                                    <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 shadow-xs ring-1 ring-black/5">
                                        {renderCoverArt(track, 'w-12 h-12 rounded-xl')}

                                        {track.audio_preview_url ? (
                                            <button
                                                type="button"
                                                onClick={() => togglePlay(track)}
                                                aria-label={
                                                    playingThis
                                                        ? `Pause ${track.title}`
                                                        : `Play ${track.title}`
                                                }
                                                className={`absolute inset-0 flex items-center justify-center transition-all cursor-pointer ${
                                                    isActive
                                                        ? 'bg-black/45 opacity-100'
                                                        : 'bg-black/40 opacity-100 md:opacity-0 md:group-hover:opacity-100'
                                                }`}
                                            >
                                                <span
                                                    className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm transition-transform ${
                                                        playingThis
                                                            ? 'bg-[#28A745] text-white scale-105'
                                                            : 'bg-white text-zinc-900 hover:scale-105'
                                                    }`}
                                                >
                                                    {bufferingThis ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    ) : playingThis ? (
                                                        <Pause className="w-3.5 h-3.5 fill-current" />
                                                    ) : (
                                                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                                                    )}
                                                </span>
                                            </button>
                                        ) : (
                                            <Link
                                                href={`/products/${track.slug}`}
                                                aria-label={`Open ${track.title}`}
                                                className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                                            >
                                                <span className="w-7 h-7 rounded-full bg-white/90 text-zinc-800 flex items-center justify-center">
                                                    <Play className="w-3.5 h-3.5 ml-0.5" />
                                                </span>
                                            </Link>
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <Link
                                            href={`/products/${track.slug}`}
                                            className={`font-display font-semibold text-sm truncate block transition-colors ${
                                                isActive
                                                    ? 'text-[#28A745]'
                                                    : 'text-zinc-900 hover:text-[#28A745]'
                                            }`}
                                        >
                                            {track.title}
                                        </Link>
                                        <div className="flex items-center gap-1.5 text-xs text-zinc-500 truncate mt-0.5">
                                            <span className="inline-flex items-center gap-1 font-medium text-zinc-600">
                                                {isSfx ? 'SFX' : 'Music'}
                                            </span>
                                            {track.file_format && (
                                                <>
                                                    <span>·</span>
                                                    <span className="font-mono text-[11px] text-zinc-500">
                                                        {track.file_format}
                                                    </span>
                                                </>
                                            )}
                                            {track.bpm && (
                                                <>
                                                    <span>·</span>
                                                    <span className="text-[11px] text-zinc-500">
                                                        {track.bpm} BPM
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* 2. Center: Clean Pixabay-Style Interactive Waveform + Duration & License Icons */}
                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                    {track.audio_preview_url ? (
                                        <div className="flex-1 min-w-0">
                                            <AudioWaveform
                                                seedId={track.id}
                                                audioUrl={track.audio_preview_url}
                                                progress={progress}
                                                barCount={72}
                                                heightClass="h-10"
                                                variant="light"
                                                label={`Audio waveform for ${track.title}`}
                                                onSeek={(ratio) => seekTrack(track, ratio)}
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex-1 text-xs text-zinc-400 italic">
                                            Open asset page to preview pack
                                        </div>
                                    )}

                                    <div className="flex items-center gap-2.5 shrink-0">
                                        <span className="text-xs font-mono text-zinc-500 tabular-nums w-11 text-right">
                                            {playingThis && currentSec > 0
                                                ? formatDuration(currentSec)
                                                : duration
                                                  ? formatDuration(duration)
                                                  : track.duration || '--:--'}
                                        </span>

                                        <span
                                            title={
                                                isFree
                                                    ? 'Free commercial use'
                                                    : 'Included in Subscription Plan'
                                            }
                                            className={`inline-flex items-center justify-center w-6 h-6 rounded-full ${
                                                isFree
                                                    ? 'bg-emerald-50 text-[#28A745]'
                                                    : 'bg-zinc-100 text-zinc-600'
                                            }`}
                                        >
                                            {isFree ? (
                                                <ShieldCheck className="w-3.5 h-3.5" />
                                            ) : (
                                                <Crown className="w-3.5 h-3.5 text-amber-500" />
                                            )}
                                        </span>
                                    </div>
                                </div>

                                {/* 3. Right-Center: Category / Mood & Tags (Pixabay Reference Style) */}
                                <div className="hidden lg:block w-44 xl:w-48 shrink-0 min-w-0">
                                    <div className="text-xs font-semibold text-zinc-800 truncate">
                                        {primaryGenre}
                                    </div>
                                    {tagList.length > 0 ? (
                                        <div className="flex items-center flex-wrap text-[11px] text-zinc-500 truncate mt-0.5">
                                            {tagList.map((tag, idx) => (
                                                <Link
                                                    key={tag}
                                                    href={`/audio?tag=${encodeURIComponent(tag)}`}
                                                    className="hover:text-[#28A745] transition-colors mr-1"
                                                >
                                                    {tag}
                                                    {idx < tagList.length - 1 ? ',' : ''}
                                                </Link>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                                            {isFree ? 'Free download' : 'Plan access'}
                                        </div>
                                    )}
                                </div>

                                {/* 4. Far Right: Access Pill (on mobile) + Save & Download */}
                                <div className="flex items-center justify-between md:justify-end gap-2 shrink-0">
                                    <div className="flex items-center gap-1.5 lg:hidden">
                                        <span className="text-xs font-medium text-zinc-600">
                                            {primaryGenre}
                                        </span>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                                isFree
                                                    ? 'bg-emerald-50 text-[#28A745]'
                                                    : 'bg-zinc-100 text-zinc-700'
                                            }`}
                                        >
                                            {isFree ? 'Free' : 'Plan'}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => handleWishlistToggle(track.id)}
                                            aria-label={
                                                isWishlisted ? 'Remove from saved' : 'Save audio'
                                            }
                                            title={isWishlisted ? 'Saved' : 'Save'}
                                            className={`p-2 rounded-xl transition-colors cursor-pointer ${
                                                isWishlisted
                                                    ? 'text-[#28A745] bg-emerald-50'
                                                    : 'text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100'
                                            }`}
                                        >
                                            <Bookmark
                                                className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`}
                                            />
                                        </button>

                                        {directDownloadUrl ? (
                                            <a
                                                href={directDownloadUrl}
                                                download
                                                title="Download audio file"
                                                aria-label={`Download ${track.title}`}
                                                className="p-2 rounded-xl text-zinc-600 hover:text-white hover:bg-[#28A745] transition-colors inline-flex items-center justify-center"
                                            >
                                                <Download className="w-4 h-4" />
                                            </a>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => handleQuickDownload(track)}
                                                disabled={downloadingId === track.id}
                                                title="Download audio file"
                                                aria-label={`Download ${track.title}`}
                                                className="p-2 rounded-xl text-zinc-600 hover:text-white hover:bg-[#28A745] disabled:opacity-60 transition-colors cursor-pointer"
                                            >
                                                {downloadingId === track.id ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    <Download className="w-4 h-4" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Sticky Bottom Now-Playing Studio Mini-Bar */}
            {activeTrack && (
                <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-4xl rounded-2xl bg-white/95 backdrop-blur-md border border-zinc-200 shadow-2xl shadow-zinc-900/15 px-4 py-3 flex items-center gap-3 sm:gap-4">
                    <div className="relative w-10 h-10 rounded-xl overflow-hidden shrink-0 ring-1 ring-black/5">
                        {renderCoverArt(activeTrack, 'w-10 h-10 rounded-xl')}
                    </div>

                    <button
                        type="button"
                        onClick={() => togglePlay(activeTrack)}
                        aria-label={isPlaying ? 'Pause active track' : 'Play active track'}
                        className="w-9 h-9 rounded-full bg-[#28A745] hover:bg-[#218838] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                        {isPlaying ? (
                            <Pause className="w-4 h-4 fill-current" />
                        ) : (
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                    </button>

                    <div className="min-w-0 w-32 sm:w-44 shrink-0">
                        <Link
                            href={`/products/${activeTrack.slug}`}
                            className="font-display font-bold text-xs sm:text-sm text-zinc-900 hover:text-[#28A745] truncate block"
                        >
                            {activeTrack.title}
                        </Link>
                        <span className="text-[11px] text-zinc-500 truncate block">
                            {activeTrack.genre_mood || activeTrack.category?.name || activeTrack.asset_type_label}
                        </span>
                    </div>

                    <div className="hidden sm:flex items-center gap-2.5 flex-1 min-w-0">
                        <div className="flex-1 min-w-0">
                            <AudioWaveform
                                seedId={activeTrack.id}
                                audioUrl={activeTrack.audio_preview_url}
                                progress={progressById[activeTrack.id] ?? 0}
                                barCount={56}
                                heightClass="h-8"
                                variant="light"
                                label="Now playing waveform"
                                onSeek={(ratio) => seekTrack(activeTrack, ratio)}
                            />
                        </div>
                        <span className="text-[11px] font-mono text-zinc-500 tabular-nums shrink-0">
                            {formatDuration(currentTimeById[activeTrack.id] ?? 0)} /{' '}
                            {durationById[activeTrack.id]
                                ? formatDuration(durationById[activeTrack.id])
                                : activeTrack.duration || '--:--'}
                        </span>
                    </div>

                    <div className="flex items-center gap-1 ml-auto shrink-0">
                        <button
                            type="button"
                            onClick={() => setMuted((prev) => !prev)}
                            aria-label={muted ? 'Unmute' : 'Mute'}
                            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer"
                        >
                            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleQuickDownload(activeTrack)}
                            title="Download track"
                            aria-label={`Download ${activeTrack.title}`}
                            className="px-3 py-1.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <Download className="w-3.5 h-3.5" />
                            <span className="hidden md:inline">Download</span>
                        </button>
                        <button
                            type="button"
                            onClick={stopPlayer}
                            aria-label="Close mini player"
                            className="p-2 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
