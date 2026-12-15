import React, { useEffect, useMemo, useRef, useState } from 'react';

interface Props {
    seedId: number;
    audioUrl?: string | null;
    progress?: number; // 0..1
    barCount?: number;
    heightClass?: string;
    label?: string;
    interactive?: boolean;
    variant?: 'light' | 'dark';
    onSeek?: (ratio: number) => void;
}

const peaksCache = new Map<string, number[]>();

function buildFallbackPeaks(seedId: number, count: number): number[] {
    const bars: number[] = [];
    for (let i = 0; i < count; i++) {
        const pos = i / Math.max(1, count - 1);
        const burst =
            Math.exp(-Math.pow((pos - 0.34) * 4.8, 2)) * 0.68 +
            Math.exp(-Math.pow((pos - 0.68) * 6.8, 2)) * 0.48;
        const w1 = Math.abs(Math.sin((i + 1) * 0.58 + seedId * 0.9));
        const w2 = Math.abs(Math.cos((i + 2) * 0.31 + seedId * 1.7));
        const val = 0.1 + (w1 * 0.55 + w2 * 0.45) * (0.28 + burst);
        bars.push(Math.max(10, Math.min(96, Math.round(val * 100))));
    }
    return bars;
}

export default function AudioWaveform({
    seedId,
    audioUrl,
    progress = 0,
    barCount = 84,
    heightClass = 'h-11',
    label = 'Audio waveform',
    interactive = true,
    variant = 'light',
    onSeek,
}: Props) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [hoverRatio, setHoverRatio] = useState<number | null>(null);

    const fallback = useMemo(() => buildFallbackPeaks(seedId, barCount), [seedId, barCount]);
    const cacheKey = audioUrl ? `${audioUrl}::${barCount}` : '';
    const [peaks, setPeaks] = useState<number[]>(() =>
        cacheKey && peaksCache.has(cacheKey) ? peaksCache.get(cacheKey)! : fallback
    );

    useEffect(() => {
        if (!audioUrl) {
            setPeaks(fallback);
            return;
        }

        const key = `${audioUrl}::${barCount}`;
        if (peaksCache.has(key)) {
            setPeaks(peaksCache.get(key)!);
            return;
        }

        let cancelled = false;
        const controller = new AbortController();

        const extractPeaks = async () => {
            try {
                const AudioCtx =
                    window.AudioContext ||
                    (window as unknown as { webkitAudioContext?: typeof AudioContext })
                        .webkitAudioContext;
                if (!AudioCtx) return;

                const response = await fetch(audioUrl, { signal: controller.signal });
                if (!response.ok) return;
                const arrayBuffer = await response.arrayBuffer();
                if (cancelled) return;

                const ctx = new AudioCtx();
                try {
                    const decoded = await ctx.decodeAudioData(arrayBuffer);
                    const channel = decoded.getChannelData(0);
                    const step = Math.max(1, Math.floor(channel.length / barCount));
                    const raw: number[] = [];

                    for (let i = 0; i < barCount; i++) {
                        const start = i * step;
                        const end = Math.min(channel.length, start + step);
                        let max = 0;
                        for (let j = start; j < end; j++) {
                            const abs = Math.abs(channel[j]);
                            if (abs > max) max = abs;
                        }
                        raw.push(max);
                    }

                    const globalMax = Math.max(0.05, ...raw);
                    const normalized = raw.map((v) =>
                        Math.max(10, Math.min(98, Math.round((v / globalMax) * 96)))
                    );

                    peaksCache.set(key, normalized);
                    if (!cancelled) {
                        setPeaks(normalized);
                    }
                } finally {
                    await ctx.close().catch(() => {});
                }
            } catch {
                // Keep deterministic studio fallback peaks
            }
        };

        extractPeaks();

        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [audioUrl, barCount, fallback]);

    const ratioFromEvent = (clientX: number): number => {
        const el = containerRef.current;
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        return Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    };

    const isDark = variant === 'dark';

    return (
        <div
            ref={containerRef}
            role={interactive ? 'slider' : undefined}
            aria-label={label}
            aria-valuemin={interactive ? 0 : undefined}
            aria-valuemax={interactive ? 100 : undefined}
            aria-valuenow={interactive ? Math.round(progress * 100) : undefined}
            tabIndex={interactive ? 0 : undefined}
            onClick={(e) => {
                if (!interactive || !onSeek) return;
                onSeek(ratioFromEvent(e.clientX));
            }}
            onMouseMove={(e) => {
                if (!interactive) return;
                setHoverRatio(ratioFromEvent(e.clientX));
            }}
            onMouseLeave={() => setHoverRatio(null)}
            onKeyDown={(e) => {
                if (!interactive || !onSeek) return;
                if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    onSeek(Math.min(1, progress + 0.05));
                } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    onSeek(Math.max(0, progress - 0.05));
                }
            }}
            className={`relative flex items-center gap-[2px] w-full select-none ${heightClass} ${
                interactive ? 'cursor-pointer' : ''
            }`}
        >
            <div
                className={`pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px ${
                    isDark ? 'bg-zinc-700/60' : 'bg-zinc-200/80'
                }`}
            />

            {peaks.map((height, idx) => {
                const barPct = (idx + 1) / peaks.length;
                const isPlayed = progress > 0 && barPct <= progress;
                const isHovered = hoverRatio !== null && barPct <= hoverRatio && !isPlayed;

                return (
                    <span
                        key={idx}
                        className={`relative z-10 flex-1 rounded-full transition-colors duration-100 ${
                            isPlayed
                                ? 'bg-[#28A745]'
                                : isHovered
                                  ? isDark
                                      ? 'bg-zinc-400'
                                      : 'bg-zinc-400'
                                  : isDark
                                    ? 'bg-zinc-600/80'
                                    : 'bg-zinc-300/85'
                        }`}
                        style={{ height: `${height}%` }}
                    />
                );
            })}
        </div>
    );
}
