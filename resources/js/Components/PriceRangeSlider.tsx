import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IndianRupee } from 'lucide-react';

interface PriceRangeSliderProps {
    minLimit?: number;
    maxLimit: number;
    step: number;
    valueMin: number;
    valueMax: number;
    histogram?: number[];
    onApply: (min: number, max: number) => void;
    onClear: () => void;
}

export default function PriceRangeSlider({
    minLimit = 0,
    maxLimit,
    step,
    valueMin,
    valueMax,
    histogram = [],
    onApply,
    onClear,
}: PriceRangeSliderProps) {
    const [localMin, setLocalMin] = useState(valueMin);
    const [localMax, setLocalMax] = useState(valueMax);
    const debounceRef = useRef<number | null>(null);

    useEffect(() => {
        setLocalMin(valueMin);
        setLocalMax(valueMax);
    }, [valueMin, valueMax]);

    useEffect(() => {
        return () => {
            if (debounceRef.current !== null) {
                window.clearTimeout(debounceRef.current);
            }
        };
    }, []);

    const scheduleApply = (nextMin: number, nextMax: number) => {
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
        }
        debounceRef.current = window.setTimeout(() => {
            onApply(nextMin, nextMax);
        }, 160);
    };

    const commitNow = (nextMin: number, nextMax: number) => {
        if (debounceRef.current !== null) {
            window.clearTimeout(debounceRef.current);
            debounceRef.current = null;
        }
        onApply(nextMin, nextMax);
    };

    const safeSpan = Math.max(1, maxLimit - minLimit);
    const leftPct = ((localMin - minLimit) / safeSpan) * 100;
    const rightPct = ((localMax - minLimit) / safeSpan) * 100;
    const isFiltered = valueMin > minLimit || valueMax < maxLimit;

    const dropdownStops = useMemo(() => {
        const candidates = [0, 100, 250, 500, 750, 1000, 1500, 2000, 3000, 5000, 10000];
        const stops = candidates.filter((v) => v >= minLimit && v < maxLimit);
        if (!stops.includes(minLimit)) {
            stops.unshift(minLimit);
        }
        stops.push(maxLimit);
        return stops;
    }, [minLimit, maxLimit]);

    const maxBarCount = Math.max(1, ...histogram, 1);

    const handleMinRange = (val: number) => {
        const clamped = Math.min(val, localMax);
        setLocalMin(clamped);
        scheduleApply(clamped, localMax);
    };

    const handleMaxRange = (val: number) => {
        const clamped = Math.max(val, localMin);
        setLocalMax(clamped);
        scheduleApply(localMin, clamped);
    };

    const formatRupees = (val: number) => `₹${val.toLocaleString('en-IN')}`;

    return (
        <div className="p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                    <IndianRupee className="w-3.5 h-3.5 text-[#28A745]" />
                    <span>Price (INR)</span>
                </div>
                {isFiltered && (
                    <button
                        type="button"
                        onClick={() => {
                            if (debounceRef.current !== null) {
                                window.clearTimeout(debounceRef.current);
                            }
                            setLocalMin(minLimit);
                            setLocalMax(maxLimit);
                            onClear();
                        }}
                        className="text-[11px] font-bold uppercase tracking-wide text-[#28A745] hover:text-[#218838] cursor-pointer"
                    >
                        Clear
                    </button>
                )}
            </div>

            {histogram.length > 0 && (
                <div className="flex items-end gap-[2px] h-7 px-1 pt-1" aria-hidden="true">
                    {histogram.map((count, idx) => {
                        const bucketStart = minLimit + (idx / histogram.length) * safeSpan;
                        const bucketEnd = minLimit + ((idx + 1) / histogram.length) * safeSpan;
                        const inRange = bucketEnd >= localMin && bucketStart <= localMax;
                        const heightPct = count > 0 ? Math.max(22, Math.round((count / maxBarCount) * 100)) : 12;

                        return (
                            <div
                                key={idx}
                                className={`flex-1 rounded-t-xs transition-colors ${
                                    inRange ? 'bg-zinc-300' : 'bg-zinc-200/50'
                                }`}
                                style={{ height: `${heightPct}%` }}
                            />
                        );
                    })}
                </div>
            )}

            <div className="relative h-6 flex items-center select-none">
                <div className="w-full h-1 bg-zinc-200 rounded-full relative">
                    <div
                        className="h-full bg-[#28A745] rounded-full absolute top-0"
                        style={{
                            left: `${leftPct}%`,
                            width: `${Math.max(0, rightPct - leftPct)}%`,
                        }}
                    />
                </div>

                <input
                    type="range"
                    aria-label="Minimum price"
                    min={minLimit}
                    max={maxLimit}
                    step={step}
                    value={localMin}
                    onChange={(e) => handleMinRange(Number(e.target.value))}
                    onMouseUp={() => commitNow(localMin, localMax)}
                    onTouchEnd={() => commitNow(localMin, localMax)}
                    style={{ zIndex: localMin > maxLimit - step * 2 ? 25 : 20 }}
                    className="price-range-input absolute inset-0 w-full h-6 m-0"
                />

                <input
                    type="range"
                    aria-label="Maximum price"
                    min={minLimit}
                    max={maxLimit}
                    step={step}
                    value={localMax}
                    onChange={(e) => handleMaxRange(Number(e.target.value))}
                    onMouseUp={() => commitNow(localMin, localMax)}
                    onTouchEnd={() => commitNow(localMin, localMax)}
                    style={{ zIndex: 21 }}
                    className="price-range-input absolute inset-0 w-full h-6 m-0"
                />
            </div>

            <div className="flex items-center justify-between text-[11px] font-medium text-zinc-600 tabular-nums -mt-1">
                <span>{localMin === 0 ? '₹0 (Free)' : formatRupees(localMin)}</span>
                <span>{localMax >= maxLimit ? `${formatRupees(maxLimit)}+` : formatRupees(localMax)}</span>
            </div>

            <div className="flex items-center gap-2 pt-0.5">
                <select
                    aria-label="Minimum price select"
                    value={dropdownStops.includes(localMin) ? localMin : ''}
                    onChange={(e) => {
                        const val = Number(e.target.value);
                        const nextMin = Math.min(val, localMax);
                        setLocalMin(nextMin);
                        commitNow(nextMin, localMax);
                    }}
                    className="w-full min-w-0 rounded-lg bg-[#F8F9FB] border border-zinc-200 px-2 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none focus:bg-white focus:border-[#28A745]"
                >
                    {!dropdownStops.includes(localMin) && (
                        <option value="">{formatRupees(localMin)}</option>
                    )}
                    {dropdownStops
                        .filter((v) => v <= localMax)
                        .map((v) => (
                            <option key={`min-${v}`} value={v}>
                                {v === 0 ? 'Min' : formatRupees(v)}
                            </option>
                        ))}
                </select>

                <span className="text-xs text-zinc-400 shrink-0">to</span>

                <select
                    aria-label="Maximum price select"
                    value={dropdownStops.includes(localMax) ? localMax : ''}
                    onChange={(e) => {
                        const val = Number(e.target.value);
                        const nextMax = Math.max(val, localMin);
                        setLocalMax(nextMax);
                        commitNow(localMin, nextMax);
                    }}
                    className="w-full min-w-0 rounded-lg bg-[#F8F9FB] border border-zinc-200 px-2 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none focus:bg-white focus:border-[#28A745]"
                >
                    {!dropdownStops.includes(localMax) && (
                        <option value="">{formatRupees(localMax)}</option>
                    )}
                    {dropdownStops
                        .filter((v) => v >= localMin)
                        .map((v) => (
                            <option key={`max-${v}`} value={v}>
                                {v >= maxLimit ? `${formatRupees(maxLimit)}+` : formatRupees(v)}
                            </option>
                        ))}
                </select>
            </div>
        </div>
    );
}
