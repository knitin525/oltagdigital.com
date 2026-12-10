import React, { useEffect, useRef, useState } from 'react';
import { Play, X } from 'lucide-react';
import type { VideoPreviewData } from '@/types';

interface Props {
    thumbnailUrl: string | null;
    title: string;
    videoPreview?: VideoPreviewData | null;
    imgClassName?: string;
    fallback?: React.ReactNode;
    onPlayingChange?: (playing: boolean) => void;
}

export default function ThumbnailVideoPreview({
    thumbnailUrl,
    title,
    videoPreview,
    imgClassName = 'w-full h-full object-cover',
    fallback,
    onPlayingChange,
}: Props) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [hasError, setHasError] = useState(false);
    const iframeRef = useRef<HTMLIFrameElement | null>(null);

    const handlePlaybackError = () => {
        setIsPlaying(false);
        setHasError(true);
        onPlayingChange?.(false);
    };

    const startPlaying = (e: React.MouseEvent | React.KeyboardEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setHasError(false);
        setIsPlaying(true);
        onPlayingChange?.(true);
    };

    const stopPlaying = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsPlaying(false);
        onPlayingChange?.(false);
    };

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

    if (isPlaying && videoPreview) {
        return (
            <div
                className="relative w-full h-full bg-black"
                onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                }}
            >
                {videoPreview.provider === 'youtube' && videoPreview.embed_url ? (
                    <iframe
                        ref={iframeRef}
                        src={videoPreview.embed_url}
                        title={`${title} video preview`}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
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
                        className="w-full h-full border-0 bg-black"
                    />
                ) : videoPreview.provider === 'mp4' && videoPreview.src ? (
                    <video
                        src={videoPreview.src}
                        poster={thumbnailUrl ?? undefined}
                        controls
                        autoPlay
                        playsInline
                        preload="metadata"
                        onError={handlePlaybackError}
                        className="w-full h-full object-cover bg-black"
                    />
                ) : null}

                <button
                    type="button"
                    onClick={stopPlaying}
                    aria-label="Close video preview"
                    className="absolute top-2.5 left-2.5 z-20 p-1.5 rounded-full bg-zinc-950/75 hover:bg-zinc-900 text-white shadow-md backdrop-blur-sm transition-colors"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        );
    }

    return (
        <>
            {thumbnailUrl ? (
                <img
                    src={thumbnailUrl}
                    alt={title}
                    loading="lazy"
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
        </>
    );
}
