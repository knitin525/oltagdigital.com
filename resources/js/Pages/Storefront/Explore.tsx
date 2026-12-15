import React, { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, Cpu, FileType, Filter, Folder, Layers, Lock, Music, Search, SlidersHorizontal, X } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import ProductCard from '@/Components/ProductCard';
import AudioTrackList from '@/Components/AudioTrackList';
import type { Category, ProductCardData } from '@/types';

function isAudioProduct(p: ProductCardData): boolean {
    return (
        p.asset_type === 'music' ||
        p.asset_type === 'sound_effect' ||
        p.preview_type === 'audio' ||
        p.product_type === 'audio_pack' ||
        p.product_type === 'audio' ||
        p.product_type === 'sound_effect'
    );
}

interface Props {
    products: {
        data: ProductCardData[];
        links: { url: string | null; label: string; active: boolean }[];
        total: number;
    };
    categories: Category[];
    assetTypes: { key: string; label: string }[];
    formats: string[];
    softwares: string[];
    filters: {
        q: string;
        category: string;
        access: string;
        asset_type: string;
        format: string;
        software: string;
        sort: string;
    };
}

export default function Explore({ products, categories, assetTypes, formats, softwares, filters }: Props) {
    const [q, setQ] = useState(filters.q || '');
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    const applyFilter = (patch: Partial<typeof filters>) => {
        const next = { ...filters, q, ...patch };
        const clean: Record<string, string> = {};
        Object.entries(next).forEach(([k, v]) => {
            if (v) clean[k] = v;
        });
        router.get('/explore', clean, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const clearFilters = () => {
        setQ('');
        router.get('/explore', {}, { preserveState: true, replace: true });
    };

    const hasActiveFilters =
        Boolean(filters.q || filters.category || filters.access || filters.asset_type || filters.format || filters.software);

    const { audioProducts, standardProducts } = useMemo(() => {
        const audio: ProductCardData[] = [];
        const standard: ProductCardData[] = [];
        for (const p of products.data) {
            if (isAudioProduct(p)) {
                audio.push(p);
            } else {
                standard.push(p);
            }
        }
        return { audioProducts: audio, standardProducts: standard };
    }, [products.data]);

    return (
        <StorefrontLayout initialSearch={filters.q}>
            <Head title="Explore Digital Products" />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
                    <div>
                        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900">
                            Explore Products
                        </h1>
                        <p className="text-sm text-zinc-600 mt-1">
                            {products.total} downloadable {products.total === 1 ? 'asset' : 'assets'} found
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter({ q });
                            }}
                            className="relative flex-1 sm:w-64"
                        >
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="search"
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                placeholder="Filter by keyword..."
                                className="w-full rounded-xl bg-white border border-zinc-300 pl-9 pr-3 py-2 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745]"
                            />
                        </form>

                        <select
                            aria-label="Sort products"
                            value={filters.sort}
                            onChange={(e) => applyFilter({ sort: e.target.value })}
                            className="rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-800 focus:outline-none focus:border-[#28A745]"
                        >
                            <option value="newest">Newest</option>
                            <option value="popular">Most Popular</option>
                        </select>

                        <button
                            type="button"
                            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
                            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 border border-zinc-200 text-sm font-medium text-zinc-800"
                        >
                            <SlidersHorizontal className="w-4 h-4" />
                            Filters
                        </button>
                    </div>
                </div>

                <div className="mt-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
                    <aside
                        className={`${
                            mobileFiltersOpen ? 'block' : 'hidden'
                        } lg:block lg:col-span-1`}
                    >
                        <div className="lg:sticky lg:top-28 rounded-2xl bg-white border border-zinc-200/90 shadow-sm divide-y divide-zinc-100 overflow-hidden">
                            <div className="px-5 py-4 bg-[#F8F9FB]/80 flex items-center justify-between gap-2">
                                <span className="font-display font-bold text-base text-zinc-900 inline-flex items-center gap-2.5">
                                    <span className="w-8 h-8 rounded-xl bg-emerald-100 text-[#28A745] flex items-center justify-center">
                                        <Filter className="w-4 h-4" />
                                    </span>
                                    <span>Filters</span>
                                </span>
                                {hasActiveFilters && (
                                    <button
                                        type="button"
                                        onClick={clearFilters}
                                        className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-xs text-[#28A745] inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" /> Reset
                                    </button>
                                )}
                            </div>

                            <div className="p-5 space-y-2.5">
                                <div className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                                    <Folder className="w-3.5 h-3.5 text-[#28A745]" />
                                    <span>Category</span>
                                </div>
                                <div className="space-y-1.5">
                                    <button
                                        type="button"
                                        onClick={() => applyFilter({ category: '' })}
                                        className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                                            !filters.category
                                                ? 'bg-[#28A745] text-white shadow-xs font-semibold'
                                                : 'text-zinc-700 hover:bg-zinc-100'
                                        }`}
                                    >
                                        All Categories
                                    </button>
                                    {categories.map((cat) => {
                                        const active = filters.category === cat.slug;
                                        return (
                                            <button
                                                key={cat.id}
                                                type="button"
                                                onClick={() => applyFilter({ category: cat.slug })}
                                                className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center justify-between gap-2 transition-all cursor-pointer ${
                                                    active
                                                        ? 'bg-[#28A745] text-white shadow-xs font-semibold'
                                                        : 'text-zinc-700 hover:bg-zinc-100'
                                                }`}
                                            >
                                                <span className="truncate">{cat.name}</span>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                                                        active
                                                            ? 'bg-white/20 text-white'
                                                            : 'bg-zinc-100 text-zinc-600'
                                                    }`}
                                                >
                                                    {cat.products_count}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="p-5 space-y-2.5">
                                <div className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
                                    <Lock className="w-3.5 h-3.5 text-[#28A745]" />
                                    <span>Access Type</span>
                                </div>
                                <div className="space-y-1.5">
                                    {[
                                        { key: '', label: 'All Assets' },
                                        { key: 'free', label: 'Free Assets' },
                                        { key: 'subscription', label: 'Subscription Assets' },
                                    ].map((opt) => (
                                        <button
                                            key={opt.key}
                                            type="button"
                                            onClick={() => applyFilter({ access: opt.key })}
                                            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                                                filters.access === opt.key
                                                    ? 'bg-[#28A745] text-white shadow-xs font-semibold'
                                                    : 'text-zinc-700 hover:bg-zinc-100'
                                            }`}
                                        >
                                            {opt.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="p-5 space-y-2.5">
                                <label
                                    htmlFor="filter-asset-type"
                                    className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5"
                                >
                                    <Layers className="w-3.5 h-3.5 text-[#28A745]" />
                                    <span>Asset Type</span>
                                </label>
                                <select
                                    id="filter-asset-type"
                                    value={filters.asset_type}
                                    onChange={(e) => applyFilter({ asset_type: e.target.value })}
                                    className="w-full rounded-xl bg-[#F8F9FB] border border-zinc-200 hover:border-zinc-300 px-3.5 py-2.5 text-sm font-medium text-zinc-800 focus:outline-none focus:bg-white focus:border-[#28A745] transition-colors"
                                >
                                    <option value="">All asset types</option>
                                    {assetTypes.map((t) => (
                                        <option key={t.key} value={t.key}>
                                            {t.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="p-5 space-y-2.5">
                                <label
                                    htmlFor="filter-format"
                                    className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5"
                                >
                                    <FileType className="w-3.5 h-3.5 text-[#28A745]" />
                                    <span>File Format</span>
                                </label>
                                <select
                                    id="filter-format"
                                    value={filters.format}
                                    onChange={(e) => applyFilter({ format: e.target.value })}
                                    className="w-full rounded-xl bg-[#F8F9FB] border border-zinc-200 hover:border-zinc-300 px-3.5 py-2.5 text-sm font-medium text-zinc-800 focus:outline-none focus:bg-white focus:border-[#28A745] transition-colors"
                                >
                                    <option value="">All formats</option>
                                    {formats.map((f) => (
                                        <option key={f} value={f}>
                                            {f}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="p-5 space-y-2.5">
                                <label
                                    htmlFor="filter-software"
                                    className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5"
                                >
                                    <Cpu className="w-3.5 h-3.5 text-[#28A745]" />
                                    <span>Compatible Software</span>
                                </label>
                                <select
                                    id="filter-software"
                                    value={filters.software}
                                    onChange={(e) => applyFilter({ software: e.target.value })}
                                    className="w-full rounded-xl bg-[#F8F9FB] border border-zinc-200 hover:border-zinc-300 px-3.5 py-2.5 text-sm font-medium text-zinc-800 focus:outline-none focus:bg-white focus:border-[#28A745] transition-colors"
                                >
                                    <option value="">Any software</option>
                                    {softwares.map((sw) => (
                                        <option key={sw} value={sw}>
                                            {sw}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </aside>

                    <div className="lg:col-span-3">
                        {products.data.length === 0 ? (
                            <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-12 text-center">
                                <p className="font-display font-bold text-lg text-zinc-900">
                                    No matching assets found
                                </p>
                                <p className="text-sm text-zinc-600 mt-1">
                                    Try clearing a filter or searching with a broader keyword.
                                </p>
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                    className="mt-5 px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                                >
                                    Clear all filters
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-8">
                                {audioProducts.length > 0 && (
                                    <div className="space-y-3">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <span className="w-8 h-8 rounded-xl bg-emerald-100 text-[#28A745] flex items-center justify-center">
                                                    <Music className="w-4 h-4" />
                                                </span>
                                                <div>
                                                    <h2 className="font-display font-bold text-base text-zinc-900">
                                                        Music &amp; Sound Effects ({audioProducts.length})
                                                    </h2>
                                                    <p className="text-xs text-zinc-500">
                                                        Interactive waveform preview &amp; 1-click download
                                                    </p>
                                                </div>
                                            </div>
                                            <Link
                                                href="/audio"
                                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#28A745] hover:underline"
                                            >
                                                Open Audio Studio <ArrowRight className="w-3.5 h-3.5" />
                                            </Link>
                                        </div>
                                        <AudioTrackList tracks={audioProducts} showHeaderBar={false} />
                                    </div>
                                )}

                                {standardProducts.length > 0 && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                                        {standardProducts.map((p) => (
                                            <ProductCard key={p.id} product={p} />
                                        ))}
                                    </div>
                                )}

                                {products.links.length > 3 && (
                                    <div className="mt-8 flex flex-wrap justify-center gap-2">
                                        {products.links.map((link, idx) => {
                                            const label = link.label
                                                .replace(/&laquo;/g, '«')
                                                .replace(/&raquo;/g, '»')
                                                .replace(/&amp;/g, '&');

                                            return (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    disabled={!link.url}
                                                    onClick={() => link.url && router.visit(link.url, { preserveScroll: true })}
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
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
