import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Headphones, Music, Search, SlidersHorizontal, Volume2 } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import AudioTrackList from '@/Components/AudioTrackList';
import type { ProductCardData } from '@/types';

interface Props {
    tracks: {
        data: ProductCardData[];
        links: { url: string | null; label: string; active: boolean }[];
        total: number;
    };
    availableTags: string[];
    filters: {
        q: string;
        tag: string;
        price: string;
        asset_type?: string;
        sort?: string;
    };
}

export default function Audio({ tracks, availableTags, filters }: Props) {
    const [q, setQ] = useState(filters.q || '');

    const applyFilter = (patch: Partial<typeof filters>) => {
        const next = { ...filters, q, ...patch };
        const clean: Record<string, string> = {};
        Object.entries(next).forEach(([k, v]) => {
            if (v) clean[k] = v;
        });
        router.get('/audio', clean, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    return (
        <StorefrontLayout initialSearch={filters.q}>
            <Head title="Royalty-Free Music & Sound Effects" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
                {/* Clean Conceptual Audio Library Header (Pixabay-Music-Inspired) */}
                <div className="rounded-3xl bg-[#F8F9FB] border border-zinc-200/90 p-6 sm:p-8 space-y-5">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                        <div className="space-y-2">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 border border-emerald-200 text-[#28A745] text-xs font-bold">
                                <Headphones className="w-3.5 h-3.5" /> Royalty-Free Music &amp; Sound Effects
                            </div>
                            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900">
                                Music Tracks, Loops &amp; Sound Effects
                            </h1>
                            <p className="text-sm text-zinc-600">
                                {tracks.total} studio-ready audio {tracks.total === 1 ? 'track' : 'tracks'} — preview waveforms directly and download in 1 click.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyFilter({ q });
                                }}
                                className="relative w-full sm:w-80"
                            >
                                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="search"
                                    value={q}
                                    onChange={(e) => setQ(e.target.value)}
                                    placeholder="Search whoosh, lofi, ambient..."
                                    className="w-full rounded-full bg-white border border-zinc-300 pl-10 pr-4 py-2.5 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#28A745] focus:ring-2 focus:ring-[#28A745]/15"
                                />
                            </form>

                            <select
                                aria-label="Sort audio tracks"
                                value={filters.sort || 'newest'}
                                onChange={(e) => applyFilter({ sort: e.target.value })}
                                className="rounded-full bg-white border border-zinc-300 px-4 py-2.5 text-xs font-semibold text-zinc-800 focus:outline-none focus:border-[#28A745]"
                            >
                                <option value="newest">Sort: Newest</option>
                                <option value="popular">Sort: Most Popular</option>
                            </select>
                        </div>
                    </div>

                    {/* Conceptual Filter Bar: All Audio / Music / Sound Effects / Free + Mood Tags */}
                    <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-zinc-200/80">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 mr-1">
                            <SlidersHorizontal className="w-3.5 h-3.5" /> Browse:
                        </span>
                        <button
                            type="button"
                            onClick={() => applyFilter({ tag: '', price: '', asset_type: '' })}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                                !filters.tag && !filters.price && !filters.asset_type
                                    ? 'bg-zinc-900 text-white border-zinc-900'
                                    : 'bg-white border-zinc-300 text-zinc-700 hover:border-zinc-400'
                            }`}
                        >
                            All Audio
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                applyFilter({
                                    asset_type: filters.asset_type === 'music' ? '' : 'music',
                                })
                            }
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                                filters.asset_type === 'music'
                                    ? 'bg-[#28A745] border-[#28A745] text-white'
                                    : 'bg-white border-zinc-300 text-zinc-700 hover:border-[#28A745]'
                            }`}
                        >
                            <Music className="w-3.5 h-3.5" />
                            Music
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                applyFilter({
                                    asset_type:
                                        filters.asset_type === 'sound_effect' ? '' : 'sound_effect',
                                })
                            }
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                                filters.asset_type === 'sound_effect'
                                    ? 'bg-[#28A745] border-[#28A745] text-white'
                                    : 'bg-white border-zinc-300 text-zinc-700 hover:border-[#28A745]'
                            }`}
                        >
                            <Volume2 className="w-3.5 h-3.5" />
                            Sound Effects
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                applyFilter({ price: filters.price === 'free' ? '' : 'free' })
                            }
                            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                                filters.price === 'free'
                                    ? 'bg-[#28A745] border-[#28A745] text-white'
                                    : 'bg-white border-zinc-300 text-zinc-700 hover:border-[#28A745]'
                            }`}
                        >
                            Free Only
                        </button>
                        {availableTags.map((tag) => (
                            <button
                                key={tag}
                                type="button"
                                onClick={() => applyFilter({ tag: filters.tag === tag ? '' : tag })}
                                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                                    filters.tag === tag
                                        ? 'bg-emerald-50 border-[#28A745] text-[#28A745]'
                                        : 'bg-white/80 border-zinc-200 text-zinc-600 hover:text-zinc-900 hover:border-zinc-300'
                                }`}
                            >
                                #{tag}
                            </button>
                        ))}
                    </div>
                </div>

                {tracks.data.length === 0 ? (
                    <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-12 text-center">
                        <p className="font-display font-bold text-lg text-zinc-900">
                            No audio tracks found
                        </p>
                        <p className="text-sm text-zinc-600 mt-1">
                            Try clearing filters or browse the full marketplace.
                        </p>
                        <div className="mt-5 flex justify-center gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setQ('');
                                    router.get('/audio');
                                }}
                                className="px-4 py-2 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white cursor-pointer"
                            >
                                Reset filters
                            </button>
                            <Link
                                href="/explore"
                                className="px-4 py-2 rounded-xl bg-white border border-zinc-300 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                            >
                                Explore all assets
                            </Link>
                        </div>
                    </div>
                ) : (
                    <>
                        <AudioTrackList tracks={tracks.data} />

                        {tracks.links.length > 3 && (
                            <div className="pt-4 flex flex-wrap justify-center gap-2">
                                {tracks.links.map((link, idx) => {
                                    const label = link.label
                                        .replace(/&laquo;/g, '«')
                                        .replace(/&raquo;/g, '»')
                                        .replace(/&amp;/g, '&');
                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            disabled={!link.url}
                                            onClick={() =>
                                                link.url &&
                                                router.visit(link.url, { preserveScroll: true })
                                            }
                                            className={`px-3.5 py-2 rounded-lg text-xs font-medium ${
                                                link.active
                                                    ? 'bg-[#28A745] text-white'
                                                    : link.url
                                                      ? 'bg-white text-zinc-700 hover:bg-zinc-100 border border-zinc-300'
                                                      : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </div>
        </StorefrontLayout>
    );
}
