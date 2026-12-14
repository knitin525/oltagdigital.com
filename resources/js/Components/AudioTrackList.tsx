import React, { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { AlertCircle, Bookmark, Download, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import AudioWaveform from '@/Components/AudioWaveform';
import type { ProductCardData, SharedProps } from '@/types';

interface Props {
    tracks: ProductCardData[];
}

function formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) {
        return '0:00';
    }
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function AudioTrackList({ tracks }: Props) {
    const { auth, wishlistProductIds } = usePage<SharedProps>().props;
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const [activeTrackId, setActiveTrackId] = useState<number | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [muted, setMuted] = useState(false);
    const [progressById, setProgressById] = useState<Record<number, number>>({});
    const [durationById, setDurationById] = useState<Record<number, number>>({});
    const [downloadingId, setDownloadingId] = useState<number | null>(null);
    const [directUrls, setDirectUrls] = useState<Record<number, string>>({});
    const [quotaWarning, setQuotaWarning] = useState<string | null>(null);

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

    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.muted = muted;
        }
    }, [muted]);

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

            <div className="rounded-2xl bg-[#141619] border border-zinc-800/90 text-white overflow-hidden shadow-lg shadow-zinc-950/10">
            <div className="px-4 sm:px-5 py-2.5 border-b border-zinc-800/80 flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-400">
                <span>Track / Audio Preview</span>
                <button
                    type="button"
                    onClick={() => setMuted((prev) => !prev)}
                    aria-label={muted ? 'Unmute audio preview' : 'Mute audio preview'}
                    className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{muted ? 'Muted' : 'Audio On'}</span>
                </button>
            </div>

            <div className="divide-y divide-zinc-800/70">
                {tracks.map((track) => {
                    const playingThis = activeTrackId === track.id && isPlaying;
                    const progress = progressById[track.id] ?? 0;
                    const duration = durationById[track.id];
                    const isWishlisted = wishlistProductIds.includes(track.id);
                    const directDownloadUrl = directUrls[track.id] || track.download_url;
                    const isFree = track.is_free || track.access_type === 'free';
                    const clipCount = track.files_count && track.files_count > 0 ? track.files_count : 1;

                    return (
                        <div
                            key={track.id}
                            className={`px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center gap-3 md:gap-5 transition-colors ${
                                playingThis ? 'bg-white/[0.04]' : 'hover:bg-white/[0.03]'
                            }`}
                        >
                            {/* Left: Circular Play Button + Title & Author/Category */}
                            <div className="flex items-center gap-3.5 min-w-0 md:w-[270px] shrink-0">
                                {track.audio_preview_url ? (
                                    <button
                                        type="button"
                                        onClick={() => togglePlay(track)}
                                        aria-label={
                                            playingThis ? `Pause ${track.title}` : `Play ${track.title}`
                                        }
                                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                                            playingThis
                                                ? 'bg-[#28A745] text-white shadow-md shadow-emerald-950/40'
                                                : 'bg-white text-zinc-900 hover:bg-[#28A745] hover:text-white'
                                        }`}
                                    >
                                        {playingThis ? (
                                            <Pause className="w-4 h-4 fill-current" />
                                        ) : (
                                            <Play className="w-4 h-4 fill-current ml-0.5" />
                                        )}
                                    </button>
                                ) : (
                                    <Link
                                        href={`/products/${track.slug}`}
                                        aria-label={`Open ${track.title}`}
                                        className="w-10 h-10 rounded-full bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center shrink-0 transition-colors"
                                    >
                                        <Play className="w-4 h-4 ml-0.5" />
                                    </Link>
                                )}

                                <div className="min-w-0">
                                    <Link
                                        href={`/products/${track.slug}`}
                                        className="font-display font-semibold text-sm text-white hover:text-[#4ADE80] truncate block transition-colors"
                                    >
                                        {track.title}
                                    </Link>
                                    <div className="text-xs text-zinc-400 truncate mt-0.5">
                                        {track.category?.name || track.asset_type_label || 'Audio'}
                                        {track.file_format ? ` · ${track.file_format}` : ''}
                                    </div>
                                </div>
                            </div>

                            {/* Center: Envato-Style Symmetric Waveform + Duration */}
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                                {track.audio_preview_url ? (
                                    <div className="flex-1 min-w-0">
                                        <AudioWaveform
                                            seedId={track.id}
                                            audioUrl={track.audio_preview_url}
                                            progress={progress}
                                            barCount={72}
                                            heightClass="h-10"
                                            label={`Audio waveform for ${track.title}`}
                                            onSeek={(ratio) => seekTrack(track, ratio)}
                                        />
                                    </div>
                                ) : (
                                    <div className="flex-1 text-xs text-zinc-500 italic">
                                        Preview available on asset page
                                    </div>
                                )}

                                <span className="text-xs font-mono text-zinc-400 tabular-nums w-11 text-right shrink-0">
                                    {duration
                                        ? formatDuration(duration)
                                        : track.duration || '--:--'}
                                </span>
                            </div>

                            {/* Right: Clip Count, Access Pill, Bookmark & 1-Click Download */}
                            <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
                                <span className="text-xs text-zinc-400 font-medium tabular-nums">
                                    {clipCount} {clipCount === 1 ? 'clip' : 'clips'}
                                </span>

                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                                        isFree
                                            ? 'bg-[#28A745]/20 text-[#4ADE80] border border-[#28A745]/40'
                                            : 'bg-zinc-800 text-zinc-200 border border-zinc-700'
                                    }`}
                                >
                                    {isFree ? 'Free' : 'Plan'}
                                </span>

                                <div className="flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => handleWishlistToggle(track.id)}
                                        aria-label={
                                            isWishlisted ? 'Remove from saved' : 'Save audio'
                                        }
                                        title={isWishlisted ? 'Saved' : 'Save'}
                                        className={`p-2 rounded-lg transition-colors cursor-pointer ${
                                            isWishlisted
                                                ? 'text-[#4ADE80] bg-white/10'
                                                : 'text-zinc-400 hover:text-white hover:bg-white/10'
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
                                            className="p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-[#28A745] transition-colors inline-flex items-center justify-center"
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
                                            className="p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-[#28A745] disabled:opacity-60 transition-colors cursor-pointer"
                                        >
                                            <Download className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
        </div>
    );
}
