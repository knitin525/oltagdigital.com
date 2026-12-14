import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, VolumeX, X } from 'lucide-react';
import type { VideoPreviewData } from '@/types';

interface Props {
    thumbnailUrl: string | null;
    title: string;
    videoPreview?: VideoPreviewData | null;
    imgClassName?: string;
    fallback?: React.ReactNode;
    onPlayingChange?: (playing: boolean) => void;
    hoverToPlay?: boolean;
    isCardHovered?: boolean;
}

export default function ThumbnailVideoPreview({
    thumbnailUrl,
    title,
    videoPreview,
    imgClassName = 'w-full h-full object-cover',
    fallback,
    onPlayingChange,
    hoverToPlay = false,
    isCardHovered,
}: Props) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [isMutedPreview, setIsMutedPreview] = useState(false);
    const [hasError, setHasError] = useState(false);
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const hoverTimerRef = useRef<number | null>(null);

    const effectiveThumbnailUrl = useMemo(() => {
        if (thumbnailUrl) {
            return thumbnailUrl;
        }
        if (videoPreview?.provider === 'youtube' && videoPreview.video_id) {
            return `https://img.youtube.com/vi/${videoPreview.video_id}/hqdefault.jpg`;
        }
        return null;
    }, [thumbnailUrl, videoPreview]);

    const clearHoverTimer = () => {
        if (hoverTimerRef.current !== null) {
            window.clearTimeout(hoverTimerRef.current);
            hoverTimerRef.current = null;
        }
    };

    const handlePlaybackError = () => {
        clearHoverTimer();
        setIsPlaying(false);
        setIsMutedPreview(false);
        setHasError(true);
        onPlayingChange?.(false);
    };

    const startPlaying = (e: React.MouseEvent | React.KeyboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        clearHoverTimer();
        setHasError(false);
        setIsMutedPreview(false);
        setIsPlaying(true);
        onPlayingChange?.(true);
    };

    const stopPlaying = (e?: React.MouseEvent) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        clearHoverTimer();
        setIsPlaying(false);
        setIsMutedPreview(false);
        onPlayingChange?.(false);
    };

    useEffect(() => {
        if (!hoverToPlay || !videoPreview || isCardHovered === undefined) {
            return;
        }

        clearHoverTimer();

        if (isCardHovered) {
            hoverTimerRef.current = window.setTimeout(() => {
                setHasError(false);
                setIsMutedPreview(true);
                setIsPlaying(true);
                onPlayingChange?.(true);
            }, 90);
        } else {
            setIsPlaying(false);
            setIsMutedPreview(false);
            onPlayingChange?.(false);
        }

        return clearHoverTimer;
    }, [hoverToPlay, isCardHovered, videoPreview]);

    useEffect(() => {
        return clearHoverTimer;
    }, []);

    useEffect(() => {
        if (!isPlaying || videoPreview?.provider !== 'youtube') {
            return;
        }

        const handleMessage = (event: MessageEvent) => {
            if (
                event.origin !== 'https://www.youtube.com' &&
                event.origin !== 'https://www.youtube-nocookie.com'
            ) {
                return;
            }
            if (iframeRef.current?.contentWindow && event.source !== iframeRef.current.contentWindow) {
                return;
            }

            try {
                const payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
                if (payload && payload.event === 'onError') {
                    handlePlaybackError();
                }
            } catch {
                // Ignore non-JSON postMessage payloads
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [isPlaying, videoPreview?.provider]);

    const effectiveYoutubeUrl = useMemo(() => {
        if (videoPreview?.provider !== 'youtube' || !videoPreview.embed_url) {
            return undefined;
        }

        if (!isMutedPreview) {
            return videoPreview.embed_url;
        }

        try {
            const url = new URL(videoPreview.embed_url);
            url.searchParams.set('autoplay', '1');
            url.searchParams.set('mute', '1');
            url.searchParams.set('controls', '0');
            url.searchParams.set('modestbranding', '1');
            url.searchParams.set('playsinline', '1');
            if (videoPreview.video_id) {
                url.searchParams.set('loop', '1');
                url.searchParams.set('playlist', videoPreview.video_id);
            }
            return url.toString();
        } catch {
            return `${videoPreview.embed_url}&mute=1&controls=0`;
        }
    }, [videoPreview, isMutedPreview]);

    const handleContainerMouseEnter = () => {
        if (!hoverToPlay || !videoPreview || isCardHovered !== undefined) {
            return;
        }
        clearHoverTimer();
        hoverTimerRef.current = window.setTimeout(() => {
            setHasError(false);
            setIsMutedPreview(true);
            setIsPlaying(true);
            onPlayingChange?.(true);
        }, 90);
    };

    const handleContainerMouseLeave = () => {
        if (!hoverToPlay || isCardHovered !== undefined) {
            return;
        }
        stopPlaying();
    };

    if (isPlaying && videoPreview) {
        return (
            <div
                onMouseEnter={handleContainerMouseEnter}
                onMouseLeave={handleContainerMouseLeave}
                className="relative w-full h-full bg-black"
                onClick={
                    isMutedPreview
                        ? undefined
                        : (e) => {
                              e.preventDefault();
                              e.stopPropagation();
                          }
                }
            >
                {videoPreview.provider === 'youtube' && effectiveYoutubeUrl ? (
                    <iframe
                        ref={iframeRef}
                        src={effectiveYoutubeUrl}
                        title={`${title} video preview`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen={!isMutedPreview}
                        onLoad={() => {
                            try {
                                iframeRef.current?.contentWindow?.postMessage(
                                    JSON.stringify({ event: 'listening' }),
                                    'https://www.youtube.com'
                                );
                            } catch {
                                // Ignore cross-origin postMessage errors
                            }
                        }}
                        onError={handlePlaybackError}
                        className={`w-full h-full border-0 bg-black ${
                            isMutedPreview ? 'pointer-events-none' : ''
                        }`}
                    />
                ) : videoPreview.provider === 'mp4' && videoPreview.src ? (
                    <video
                        src={videoPreview.src}
                        poster={effectiveThumbnailUrl ?? undefined}
                        controls={!isMutedPreview}
                        muted={isMutedPreview}
                        loop={isMutedPreview}
                        autoPlay
                        playsInline
                        preload="metadata"
                        onError={handlePlaybackError}
                        className={`w-full h-full object-cover bg-black ${
                            isMutedPreview ? 'pointer-events-none' : ''
                        }`}
                    />
                ) : null}

                {isMutedPreview ? (
                    <span className="absolute bottom-2.5 right-2.5 z-20 px-2 py-1 rounded-full bg-zinc-950/75 text-white text-[10px] font-medium inline-flex items-center gap-1 backdrop-blur-sm pointer-events-none">
                        <VolumeX className="w-3 h-3" /> Muted
                    </span>
                ) : (
                    <button
                        type="button"
                        onClick={stopPlaying}
                        aria-label="Close video preview"
                        className="absolute top-2.5 left-2.5 z-20 p-1.5 rounded-full bg-zinc-950/75 hover:bg-zinc-900 text-white shadow-md backdrop-blur-sm transition-colors"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>
        );
    }

    return (
        <div
            onMouseEnter={handleContainerMouseEnter}
            onMouseLeave={handleContainerMouseLeave}
            className="relative w-full h-full"
        >
            {effectiveThumbnailUrl ? (
                <img
                    src={effectiveThumbnailUrl}
                    alt={title}
                    loading="lazy"
                    className={imgClassName}
                />
            ) : videoPreview?.provider === 'mp4' && videoPreview.src ? (
                <video
                    src={videoPreview.src}
                    muted
                    playsInline
                    preload="auto"
                    onLoadedData={(e) => {
                        const v = e.currentTarget;
                        if (v.currentTime < 0.1 && Number.isFinite(v.duration) && v.duration > 0.25) {
                            try {
                                v.currentTime = 0.15;
                            } catch {
                                // Ignore seek errors on streaming sources
                            }
                        }
                    }}
                    className={imgClassName}
                />
            ) : (
                fallback ?? null
            )}

            {videoPreview && (
                <button
                    type="button"
                    onClick={startPlaying}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            startPlaying(e);
                        }
                    }}
                    aria-label={`Play video preview for ${title}`}
                    className="absolute inset-0 m-auto w-11 h-11 rounded-full bg-zinc-950/75 hover:bg-[#28A745] text-white shadow-lg backdrop-blur-sm flex items-center justify-center transition-all duration-200 hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#28A745] focus-visible:ring-offset-2 z-10"
                >
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                </button>
            )}

            {hasError && (
                <div className="absolute bottom-2.5 inset-x-2.5 flex justify-center pointer-events-none z-10">
                    <span className="px-2.5 py-1 rounded-full bg-zinc-950/85 text-white text-[11px] font-medium shadow-sm">
                        Preview unavailable
                    </span>
                </div>
            )}
        </div>
    );
}
