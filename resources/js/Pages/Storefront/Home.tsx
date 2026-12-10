import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowRight,
    BookOpen,
    Check,
    CheckCircle2,
    ChevronDown,
    Clapperboard,
    Code2,
    Download,
    FileCode2,
    Film,
    FolderOpen,
    Layers,
    LayoutTemplate,
    Mail,
    Music,
    Palette,
    PenTool,
    Quote,
    Search,
    ShieldCheck,
    Sparkles,
    Star,
    Zap,
} from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import ProductCard from '@/Components/ProductCard';
import AudioTrackList from '@/Components/AudioTrackList';
import { useCurrency } from '@/lib/currency';
import type { BundleCardData, Category, ProductCardData } from '@/types';

interface Props {
    categories: Category[];
    featuredProducts: ProductCardData[];
    newArrivals: ProductCardData[];
    audioTracks?: ProductCardData[];
    featuredBundles: BundleCardData[];
    collections: {
        id: number;
        title: string;
        slug: string;
        subtitle: string | null;
        products: ProductCardData[];
    }[];
}

const faqs = [
    {
        q: 'How do I receive my digital files after paying?',
        a: 'Immediately after Razorpay confirms your INR payment, your files unlock in My Downloads and a confirmation email with a direct link is sent to your inbox.',
    },
    {
        q: 'What if I close the payment tab before returning?',
        a: 'Our server verifies Razorpay webhooks automatically. Even if your browser closes early, your order is marked paid and your downloads appear in My Downloads.',
    },
    {
        q: 'Can I use these assets for client work?',
        a: 'Yes! Most templates, vector packs, and audio packs include a Commercial Licence. Every product page states its exact licence terms before you buy.',
    },
    {
        q: 'Can I try a product before purchasing?',
        a: 'Yes — we offer Free Samples so you can inspect layer quality, SVG structure, and download speed at ₹0 before buying paid packs or bundles.',
    },
    {
        q: 'What happens if my download link expires?',
        a: 'Download links are signed for 30 minutes for security. Simply refresh your My Downloads page anytime to generate a fresh link.',
    },
];

export default function Home({
    categories,
    featuredProducts,
    newArrivals,
    audioTracks = [],
    featuredBundles,
    collections,
}: Props) {
    const { formatPrice } = useCurrency();
    const [heroSearch, setHeroSearch] = useState('');
    const [newsletterEmail, setNewsletterEmail] = useState('');
    const [newsletterSaved, setNewsletterSaved] = useState(false);
    const [openFaq, setOpenFaq] = useState<number | null>(0);

    const submitHeroSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/explore', heroSearch.trim() ? { q: heroSearch.trim() } : {});
    };

    const getCategoryIcon = (slug: string) => {
        if (slug.includes('vector')) return PenTool;
        if (slug.includes('design') || slug.includes('template')) return LayoutTemplate;
        if (slug.includes('audio') || slug.includes('music')) return Music;
        if (slug.includes('ebook') || slug.includes('book') || slug.includes('guide')) return BookOpen;
        if (slug.includes('video') || slug.includes('preset')) return Film;
        return FolderOpen;
    };

    const submitNewsletter = (e: React.FormEvent) => {
        e.preventDefault();
        if (newsletterEmail.trim()) {
            setNewsletterSaved(true);
            setNewsletterEmail('');
        }
    };

    return (
        <StorefrontLayout>
            <Head title="Digital Assets, Templates, Audio & E-Books" />

            {/* 1. Reference-Matched Rounded Hero Container */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
                <div className="relative overflow-hidden rounded-3xl bg-[#F3F4F6] border border-zinc-200/70 p-6 sm:p-10 lg:p-14">
                    {/* Top-right white quarter-circle flush to hero card corner */}
                    <div className="hidden lg:block absolute top-0 right-0 w-[275px] h-[230px] bg-white rounded-bl-[170px] z-0 pointer-events-none" />
                    {/* PNG vector illustration in front of hero elements (z-30) with smooth float animation */}
                    <img
                        src="/images/brand/hero-creator-illustration.png"
                        alt="Creators producing digital assets"
                        className="hidden lg:block absolute top-4 right-2 w-[235px] xl:w-[255px] h-auto object-contain z-30 pointer-events-none drop-shadow-md animate-float-slow"
                    />

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                        <div className="lg:col-span-7 relative z-10">
                            <h1 className="font-display font-extrabold tracking-tight text-zinc-900 leading-tight">
                                <span className="block text-2xl sm:text-3xl xl:text-[34px] sm:whitespace-nowrap">
                                    Studio-Grade Digital Assets
                                </span>
                                <span className="block text-3xl sm:text-4xl xl:text-[44px] text-[#28A745] mt-1.5 sm:whitespace-nowrap">
                                    Ready For Your Next Project!
                                </span>
                            </h1>
                            <p className="mt-4 text-sm sm:text-base text-zinc-600 max-w-xl leading-relaxed">
                                Discover editable vector packs, PSD mockups, video templates, audio
                                sample packs, presets, and creator e-books — priced in INR with
                                instant digital delivery.
                            </p>

                            <form
                                onSubmit={submitHeroSearch}
                                className="mt-6 flex flex-col sm:flex-row gap-2.5 max-w-xl"
                            >
                                <div className="relative flex-1">
                                    <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="search"
                                        value={heroSearch}
                                        onChange={(e) => setHeroSearch(e.target.value)}
                                        placeholder="Search vector, social bundle, WAV, e-book..."
                                        aria-label="Search store"
                                        className="w-full rounded-xl bg-white border border-zinc-200 pl-10 pr-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:border-[#28A745] focus:ring-2 focus:ring-[#28A745]/20"
                                    />
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="submit"
                                        className="px-5 py-3 rounded-xl bg-[#28A745] hover:bg-[#218838] text-sm font-semibold text-white transition-colors shrink-0"
                                    >
                                        Explore Assets
                                    </button>
                                    <Link
                                        href="/explore?price=free"
                                        title="Try Free Samples"
                                        className="p-3 rounded-xl bg-[#FFD600] hover:bg-yellow-400 text-zinc-900 font-bold transition-colors shrink-0"
                                    >
                                        <Sparkles className="w-5 h-5" />
                                    </Link>
                                </div>
                            </form>

                            <div className="mt-6 flex items-center gap-2">
                                <span className="h-1 w-8 rounded-full bg-zinc-900" />
                                <span className="h-1 w-3 rounded-full bg-zinc-300" />
                                <span className="h-1 w-3 rounded-full bg-zinc-300" />
                            </div>
                        </div>

                        {/* Right Visual Composition (Matches Reference Mockup) */}
                        <div className="lg:col-span-5 relative min-h-[260px] sm:min-h-[300px] flex items-center justify-center">
                            <div className="relative w-full max-w-[390px] h-[280px]">
                                {/* Mobile/tablet fallback white shape */}
                                <div className="lg:hidden absolute top-0 right-0 w-48 h-40 bg-white rounded-bl-[120px] z-0" />
                                <img
                                    src="/images/brand/hero-creator-illustration.png"
                                    alt="Creators producing digital assets"
                                    className="lg:hidden absolute top-2 right-2 w-40 h-auto object-contain z-30 pointer-events-none animate-float-slow"
                                />

                                {/* Green circle with white Music + Audio Waveform icon */}
                                <div className="absolute bottom-2 left-0 sm:left-2 w-32 h-32 bg-[#28A745] rounded-full flex flex-col items-center justify-center text-white shadow-md z-10">
                                    <Music className="w-7 h-7 mb-1.5" />
                                    <div className="flex items-center gap-1 h-5">
                                        <span className="w-1 h-2 bg-white rounded-full" />
                                        <span className="w-1 h-4 bg-white rounded-full" />
                                        <span className="w-1 h-3 bg-white rounded-full" />
                                        <span className="w-1 h-5 bg-white rounded-full" />
                                        <span className="w-1 h-2.5 bg-white rounded-full" />
                                        <span className="w-1 h-4 bg-white rounded-full" />
                                        <span className="w-1 h-2 bg-white rounded-full" />
                                    </div>
                                </div>

                                {/* Floating White Card 1 */}
                                <div className="absolute top-3 -left-4 sm:-left-10 bg-white rounded-2xl shadow-lg shadow-zinc-200/80 border border-zinc-100 px-4 py-2.5 flex items-center gap-3 z-20">
                                    <span className="w-8 h-8 rounded-full bg-[#FFD600] text-zinc-900 flex items-center justify-center shrink-0">
                                        <Layers className="w-4 h-4" />
                                    </span>
                                    <div>
                                        <div className="font-display font-bold text-sm text-zinc-900">100% Editable</div>
                                        <div className="text-[11px] text-zinc-500">PSD, SVG, WAV &amp; PDF</div>
                                    </div>
                                </div>

                                {/* Floating White Card 2 */}
                                <div className="absolute top-[86px] -left-1 sm:-left-4 bg-white rounded-2xl border border-zinc-200/80 px-4 py-2.5 flex items-center gap-3 z-20">
                                    <span className="w-8 h-8 rounded-full bg-rose-500 text-white flex items-center justify-center shrink-0">
                                        <Zap className="w-4 h-4" />
                                    </span>
                                    <div>
                                        <div className="font-display font-bold text-sm text-zinc-900">Instant Access</div>
                                        <div className="text-[11px] text-zinc-500">INR Razorpay Checkout</div>
                                    </div>
                                </div>

                                {/* Floating White Card 3 */}
                                <div className="absolute bottom-3 right-0 sm:right-2 bg-white rounded-2xl shadow-lg shadow-zinc-200/80 border border-zinc-100 px-4 py-3 flex items-center gap-3 z-20">
                                    <span className="w-8 h-8 rounded-full bg-[#FFD600] text-zinc-900 flex items-center justify-center shrink-0">
                                        <ShieldCheck className="w-4 h-4" />
                                    </span>
                                    <div>
                                        <div className="font-display font-bold text-sm text-zinc-900">Commercial</div>
                                        <div className="text-[11px] text-zinc-500">Client-Ready Licences</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. "What do you get at Oltag Digital?" (3 + 2 Bento Grid) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end mb-8">
                    <div className="lg:col-span-5">
                        <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-zinc-900 leading-tight">
                            What do you get at{' '}
                            <span className="text-[#28A745] block">Oltag Digital?</span>
                        </h2>
                    </div>
                    <div className="lg:col-span-7">
                        <p className="text-base text-zinc-600 max-w-2xl leading-relaxed">
                            Every listing includes real visual or audio previews, exact file manifests,
                            software compatibility, and secure INR checkout with lifetime access to your
                            purchases.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="rounded-2xl bg-[#EEF2FF] p-7 space-y-3">
                        <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-[#28A745]">
                            <Download className="w-6 h-6" />
                        </div>
                        <h3 className="font-display font-bold text-lg text-zinc-900">
                            Instant Digital Delivery
                        </h3>
                        <p className="text-sm text-zinc-600 leading-relaxed">
                            Download your ZIP, PDF, PSD, or WAV packs immediately from My Downloads
                            with private expiring links.
                        </p>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-7 space-y-3">
                        <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-[#28A745]">
                            <Palette className="w-6 h-6" />
                        </div>
                        <h3 className="font-display font-bold text-lg text-zinc-900">
                            Rich Previews Before Buying
                        </h3>
                        <p className="text-sm text-zinc-600 leading-relaxed">
                            Inspect image galleries, listen to WAV audio samples, or try free starter
                            packs before spending a rupee.
                        </p>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-7 space-y-3">
                        <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        <h3 className="font-display font-bold text-lg text-zinc-900">
                            Verified INR Checkout
                        </h3>
                        <p className="text-sm text-zinc-600 leading-relaxed">
                            Pay cleanly in Indian Rupees via UPI, cards, or netbanking with instant
                            downloadable receipts.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
                    <div className="rounded-2xl bg-white border border-zinc-200 p-7 space-y-3">
                        <div className="w-12 h-12 rounded-xl bg-sky-50 flex items-center justify-center text-sky-600">
                            <FileCode2 className="w-6 h-6" />
                        </div>
                        <h3 className="font-display font-bold text-lg text-zinc-900">
                            Clean Source Files & Version Updates
                        </h3>
                        <p className="text-sm text-zinc-600 leading-relaxed">
                            Every asset lists exact file formats, download sizes, and compatible
                            software versions so there are zero surprises.
                        </p>
                    </div>

                    <div className="rounded-2xl bg-[#FEFCE8] border border-yellow-200/80 p-7 space-y-3">
                        <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-[#28A745]">
                            <Layers className="w-6 h-6" />
                        </div>
                        <h3 className="font-display font-bold text-lg text-zinc-900">
                            Curated Multi-Pack Bundles
                        </h3>
                        <p className="text-sm text-zinc-600 leading-relaxed">
                            Save big on creator launch bundles that transparently show every single
                            product included inside.
                        </p>
                    </div>
                </div>
            </section>

            {/* 3. "Who is Oltag Digital Good for?" (Matches Reference 4-Quadrant Yellow Icon Grid) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                    {/* Left 4-Quadrant Yellow Graphic with Centered Icons & Labels */}
                    <div className="lg:col-span-5 flex justify-center">
                        <div className="w-full max-w-[360px] aspect-square grid grid-cols-2 gap-3.5">
                            <Link
                                href="/explore?q=video"
                                className="group bg-[#28A745] hover:bg-[#218838] rounded-tl-[84px] rounded-tr-2xl rounded-bl-2xl rounded-br-2xl p-5 flex flex-col items-center justify-center gap-3 text-white transition-transform hover:-translate-y-0.5 shadow-sm"
                            >
                                <Clapperboard className="w-12 h-12 stroke-[1.75]" />
                                <span className="font-display font-bold text-sm sm:text-base text-center">
                                    Video editing
                                </span>
                            </Link>

                            <Link
                                href="/audio"
                                className="group bg-[#FFD600] hover:bg-[#FACC15] rounded-tl-2xl rounded-tr-[84px] rounded-bl-2xl rounded-br-2xl p-5 flex flex-col items-center justify-center gap-3 text-zinc-900 transition-transform hover:-translate-y-0.5 shadow-sm"
                            >
                                <Music className="w-12 h-12 stroke-[1.75]" />
                                <span className="font-display font-bold text-sm sm:text-base text-center">
                                    Music
                                </span>
                            </Link>

                            <Link
                                href="/explore?category=vector-graphics"
                                className="group bg-[#FFD600] hover:bg-[#FACC15] rounded-tl-2xl rounded-tr-2xl rounded-bl-[84px] rounded-br-2xl p-5 flex flex-col items-center justify-center gap-3 text-zinc-900 transition-transform hover:-translate-y-0.5 shadow-sm"
                            >
                                <PenTool className="w-12 h-12 stroke-[1.75]" />
                                <span className="font-display font-bold text-sm sm:text-base text-center">
                                    Vector &amp; PSD
                                </span>
                            </Link>

                            <Link
                                href="/explore?category=website-templates-themes"
                                className="group bg-[#FFD600] hover:bg-[#FACC15] rounded-tl-2xl rounded-tr-2xl rounded-bl-2xl rounded-br-[84px] p-5 flex flex-col items-center justify-center gap-3 text-zinc-900 transition-transform hover:-translate-y-0.5 shadow-sm"
                            >
                                <Code2 className="w-12 h-12 stroke-[1.75]" />
                                <span className="font-display font-bold text-sm sm:text-base text-center">
                                    Web development
                                </span>
                            </Link>
                        </div>
                    </div>

                    {/* Right Checklist */}
                    <div className="lg:col-span-7 space-y-4">
                        <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-zinc-900 leading-tight">
                            Who is <span className="text-[#28A745]">Oltag Digital</span> Good for?
                        </h2>
                        <p className="text-base text-zinc-600 leading-relaxed">
                            Built for creative teams, solo freelancers, and content creators who want
                            production-ready assets without subscription lock-in.
                        </p>

                        <div className="space-y-3 pt-2">
                            {[
                                'Brand designers & agencies needing editable SVG, AI, and PSD mockups',
                                'YouTubers & editors looking for crisp thumbnails, carousels, and WAV SFX',
                                'Social media managers launching campaigns faster with reusable kits',
                                'Indie creators & educators reading practical playbooks and guides',
                                'Anyone wanting transparent INR pricing with no recurring subscriptions',
                            ].map((item, idx) => (
                                <div
                                    key={idx}
                                    className="flex items-center gap-3.5 rounded-xl bg-[#F4F5F7] px-4 py-3.5 text-sm sm:text-base text-zinc-800 font-medium"
                                >
                                    <span className="w-6 h-6 rounded-full bg-[#FACC15] text-zinc-900 flex items-center justify-center shrink-0">
                                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                                    </span>
                                    <span>{item}</span>
                                </div>
                            ))}
                        </div>

                        <div className="pt-3">
                            <Link
                                href="/explore"
                                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-base font-semibold text-white transition-colors"
                            >
                                Browse Full Catalogue <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* 4. Categories Showcase (Matched Category Icons) */}
            {categories.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                    <div className="text-center max-w-2xl mx-auto mb-9">
                        <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-zinc-900">
                            Digital Assets We Craft
                        </h2>
                        <p className="text-base text-zinc-600 mt-2">
                            Jump straight into the category you need — every pack is tested and ready
                            for immediate download.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {categories.map((cat, idx) => {
                            const CatIcon = getCategoryIcon(cat.slug);
                            return (
                                <Link
                                    key={cat.id}
                                    href={`/explore?category=${cat.slug}`}
                                    className="group flex items-center gap-4 rounded-2xl bg-[#F8F9FB] hover:bg-white border border-zinc-200 hover:border-[#28A745] p-5 transition-all hover:shadow-md"
                                >
                                    <div
                                        className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                                            idx % 3 === 0
                                                ? 'bg-emerald-100 text-[#28A745]'
                                                : idx % 3 === 1
                                                  ? 'bg-amber-100 text-amber-700'
                                                  : 'bg-indigo-100 text-indigo-700'
                                        }`}
                                    >
                                        <CatIcon className="w-6 h-6" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="font-display font-bold text-base text-zinc-900 group-hover:text-[#28A745] truncate">
                                            {cat.name}
                                        </div>
                                        <div className="text-xs sm:text-sm text-zinc-500 truncate">
                                            {cat.description || `${cat.products_count ?? 0} downloadable packs`}
                                        </div>
                                    </div>
                                    <span className="text-sm font-semibold text-zinc-400 group-hover:text-[#28A745]">
                                        {cat.products_count ?? 0} →
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* 5. Featured Products & New Arrivals */}
            {featuredProducts.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    <div className="flex items-end justify-between gap-4 mb-6">
                        <div>
                            <h2 className="font-display font-extrabold text-2xl text-zinc-900">
                                Featured Releases
                            </h2>
                            <p className="text-sm text-zinc-600 mt-1">
                                Hand-picked templates, audio packs, and guides from the Oltag Digital studio.
                            </p>
                        </div>
                        <Link
                            href="/explore"
                            className="inline-flex items-center gap-1 text-sm font-semibold text-[#28A745] hover:underline shrink-0"
                        >
                            View all <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {featuredProducts.map((p) => (
                            <ProductCard key={p.id} product={p} />
                        ))}
                    </div>
                </section>
            )}

            {newArrivals.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    <div className="flex items-end justify-between gap-4 mb-6">
                        <div>
                            <h2 className="font-display font-extrabold text-2xl text-zinc-900">
                                New Arrivals
                            </h2>
                            <p className="text-sm text-zinc-600 mt-1">
                                Freshly published assets ready for instant download.
                            </p>
                        </div>
                        <Link
                            href="/explore?sort=newest"
                            className="inline-flex items-center gap-1 text-sm font-semibold text-[#28A745] hover:underline shrink-0"
                        >
                            Explore more <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {newArrivals.map((p) => (
                            <ProductCard key={p.id} product={p} />
                        ))}
                    </div>
                </section>
            )}

            {audioTracks.length > 0 && (
                <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    <div className="flex items-end justify-between gap-4 mb-6">
                        <div>
                            <h2 className="font-display font-extrabold text-2xl text-zinc-900 flex items-center gap-2">
                                <Music className="w-6 h-6 text-[#28A745]" />
                                Royalty-Free Audio &amp; Sound Effects
                            </h2>
                            <p className="text-sm text-zinc-600 mt-1">
                                Preview waveform tracks instantly and download WAV/MP3 packs in one click.
                            </p>
                        </div>
                        <Link
                            href="/audio"
                            className="inline-flex items-center gap-1 text-sm font-semibold text-[#28A745] hover:underline shrink-0"
                        >
                            View all audio <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                    <AudioTrackList tracks={audioTracks} />
                </section>
            )}

            {/* 6. Packages & Bundles (Envato-Style Clean INR Pricing Section, No AI/Credit Clutter) */}
            <section className="bg-[#FAF6F0] border-y border-zinc-200/70 py-16 my-6">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-2xl mx-auto mb-12">
                        <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-zinc-900 leading-tight">
                            Choose your creative asset package
                        </h2>
                        <p className="text-base text-zinc-600 mt-2.5">
                            Transparent one-time INR pricing with instant downloads — no subscriptions or
                            hidden fees.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
                        {/* Card 1: Free Starter */}
                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 flex flex-col justify-between">
                            <div>
                                <h3 className="font-display font-bold text-xl text-zinc-900">Starter</h3>
                                <p className="text-xs text-zinc-600 mt-1.5 min-h-[32px]">
                                    Try Oltag Digital quality before buying any paid pack.
                                </p>

                                <div className="mt-5">
                                    <div className="text-[11px] text-zinc-500">One-time</div>
                                    <div className="font-display font-extrabold text-3xl text-zinc-900 mt-0.5">
                                        {formatPrice(0)} <span className="text-xs font-normal text-zinc-500">/ starter</span>
                                    </div>
                                </div>

                                <Link
                                    href="/explore?price=free"
                                    className="mt-5 block w-full py-2.5 rounded-lg bg-[#28A745] hover:bg-[#218838] text-center text-sm font-semibold text-white transition-colors"
                                >
                                    Download Free
                                </Link>

                                <ul className="mt-6 space-y-3 text-xs text-zinc-700">
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Free SVG &amp; UI badge starter files</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Instant access in My Downloads</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Commercial usage included</span>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        {/* Card 2: MOST POPULAR — Featured Bundle */}
                        {featuredBundles[0] ? (
                            <div className="relative rounded-2xl bg-white border-2 border-[#28A745] p-6 flex flex-col justify-between shadow-lg shadow-emerald-900/5">
                                <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-[#28A745] text-white text-[10px] font-bold uppercase tracking-wider whitespace-nowrap">
                                    Most Popular
                                </span>
                                <div>
                                    <h3 className="font-display font-bold text-xl text-zinc-900">
                                        {featuredBundles[0].title}
                                    </h3>
                                    <p className="text-xs text-zinc-600 mt-1.5 min-h-[32px] line-clamp-2">
                                        {featuredBundles[0].short_description}
                                    </p>

                                    <div className="mt-5">
                                        <div className="text-[11px] text-zinc-500">Bundle price</div>
                                        <div className="flex items-baseline gap-2 mt-0.5">
                                            <span className="font-display font-extrabold text-3xl text-zinc-900">
                                                {formatPrice(featuredBundles[0].effective_price_paise)}
                                            </span>
                                            {featuredBundles[0].combined_value_paise >
                                                featuredBundles[0].effective_price_paise && (
                                                <span className="text-xs text-zinc-400 line-through">
                                                    {formatPrice(featuredBundles[0].combined_value_paise)}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <Link
                                        href={`/bundles/${featuredBundles[0].slug}`}
                                        className="mt-5 block w-full py-2.5 rounded-lg bg-[#28A745] hover:bg-[#218838] text-center text-sm font-semibold text-white transition-colors"
                                    >
                                        Get Bundle
                                    </Link>

                                    <ul className="mt-6 space-y-3 text-xs text-zinc-700">
                                        {featuredBundles[0].included_products.map((item) => (
                                            <li key={item.id} className="flex items-start gap-2">
                                                <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                                <span>
                                                    {item.title}{' '}
                                                    <span className="text-zinc-500">({item.file_format})</span>
                                                </span>
                                            </li>
                                        ))}
                                        <li className="flex items-start gap-2">
                                            <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                            <span>Commercial licence for client projects</span>
                                        </li>
                                        <li className="flex items-start gap-2">
                                            <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                            <span>Lifetime re-downloads &amp; updates</span>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        ) : null}

                        {/* Card 3: Individual Pro Packs */}
                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 flex flex-col justify-between">
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="font-display font-bold text-xl text-zinc-900">
                                        Single Packs
                                    </h3>
                                    <span className="px-2 py-0.5 rounded bg-zinc-900 text-white text-[10px] font-bold uppercase">
                                        Flexible
                                    </span>
                                </div>
                                <p className="text-xs text-zinc-600 mt-1.5 min-h-[32px]">
                                    Buy only the exact vector, audio, PSD, or e-book pack you need.
                                </p>

                                <div className="mt-5">
                                    <div className="text-[11px] text-zinc-500">Starting from</div>
                                    <div className="font-display font-extrabold text-3xl text-zinc-900 mt-0.5">
                                        {formatPrice(29900)} <span className="text-xs font-normal text-zinc-500">/ pack</span>
                                    </div>
                                </div>

                                <Link
                                    href="/explore"
                                    className="mt-5 block w-full py-2.5 rounded-lg bg-[#28A745] hover:bg-[#218838] text-center text-sm font-semibold text-white transition-colors"
                                >
                                    Browse Packs
                                </Link>

                                <ul className="mt-6 space-y-3 text-xs text-zinc-700">
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Editable SVG, PSD, WAV &amp; PDF files</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Use coupon OLTAG20 for 20% off</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Verified Razorpay UPI &amp; Card checkout</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Instant INR receipt &amp; download link</span>
                                    </li>
                                </ul>
                            </div>
                        </div>

                        {/* Card 4: Agency / Custom Licensing */}
                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 flex flex-col justify-between">
                            <div>
                                <h3 className="font-display font-bold text-xl text-zinc-900">
                                    Agency &amp; Teams
                                </h3>
                                <p className="text-xs text-zinc-600 mt-1.5 min-h-[32px]">
                                    For studios, agencies, and teams needing extended commercial rights.
                                </p>

                                <div className="mt-5">
                                    <div className="text-[11px] text-zinc-500">Custom quote</div>
                                    <div className="font-display font-extrabold text-3xl text-zinc-900 mt-0.5">
                                        Let’s Talk
                                    </div>
                                </div>

                                <Link
                                    href="/support"
                                    className="mt-5 block w-full py-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-center text-sm font-semibold text-white transition-colors"
                                >
                                    Contact Support
                                </Link>

                                <ul className="mt-6 space-y-3 text-xs text-zinc-700">
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Extended multi-client commercial licence</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Bulk bundle discounts in INR</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Custom team invoicing &amp; receipts</span>
                                    </li>
                                    <li className="flex items-start gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0 mt-0.5" />
                                        <span>Priority email &amp; WhatsApp support</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Curated Collections */}
            {collections.map((collection) =>
                collection.products.length > 0 ? (
                    <section key={collection.id} className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                        <div className="mb-6">
                            <h2 className="font-display font-extrabold text-2xl text-zinc-900">
                                {collection.title}
                            </h2>
                            {collection.subtitle && (
                                <p className="text-sm text-zinc-600 mt-1">{collection.subtitle}</p>
                            )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                            {collection.products.map((p) => (
                                <ProductCard key={p.id} product={p} />
                            ))}
                        </div>
                    </section>
                ) : null
            )}

            {/* 7. Light Studio Testimonials Band (High-Contrast Light Design) */}
            <section className="relative overflow-hidden bg-[#F4F6F8] border-y border-zinc-200/80 text-zinc-900 py-20 mt-10">
                <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#28A745]/10 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 right-0 w-96 h-96 rounded-full bg-[#FFD600]/15 blur-3xl" />

                <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                    <div className="lg:col-span-5 space-y-5">
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-100 border border-amber-200 text-amber-900 text-xs font-semibold">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-current" /> 4.9 / 5 Rated by Indian Creators
                        </span>

                        <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-zinc-900 leading-tight">
                            What creators say about{' '}
                            <span className="text-[#28A745] block mt-1">Oltag Digital</span>
                        </h2>

                        <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
                            Trusted by Indian designers, agencies, and content creators for clean
                            source files, transparent licensing, and instant INR delivery.
                        </p>

                        <div className="grid grid-cols-3 gap-4 pt-3 border-t border-zinc-200">
                            <div>
                                <div className="font-display font-extrabold text-xl text-zinc-900">100%</div>
                                <div className="text-xs text-zinc-500">Editable Files</div>
                            </div>
                            <div>
                                <div className="font-display font-extrabold text-xl text-amber-600">INR</div>
                                <div className="text-xs text-zinc-500">UPI &amp; Cards</div>
                            </div>
                            <div>
                                <div className="font-display font-extrabold text-xl text-[#28A745]">Instant</div>
                                <div className="text-xs text-zinc-500">ZIP Downloads</div>
                            </div>
                        </div>

                        <div className="pt-2">
                            <Link
                                href="/explore"
                                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#28A745] hover:bg-[#218838] text-sm sm:text-base font-semibold text-white transition-colors shadow-sm"
                            >
                                Explore Assets <ArrowRight className="w-4 h-4" />
                            </Link>
                        </div>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5">
                        {[
                            {
                                initials: 'RK',
                                avatarBg: 'bg-emerald-100 text-[#28A745]',
                                name: 'Rohan Kulkarni',
                                role: 'Brand Designer, Pune',
                                quote: 'The vector pack layers are super clean. Paid via UPI in 10 seconds and imported straight into Figma.',
                            },
                            {
                                initials: 'AV',
                                avatarBg: 'bg-amber-100 text-amber-700',
                                name: 'Ananya Verma',
                                role: 'YouTube Creator',
                                quote: 'Listening to the WAV audio samples right on the product page made choosing the right pack effortless.',
                            },
                            {
                                initials: 'KM',
                                avatarBg: 'bg-sky-100 text-sky-700',
                                name: 'Karan Mehta',
                                role: 'Social Media Agency',
                                quote: 'The Creator Launch Bundle saved our team hours on client carousels and YouTube thumbnails.',
                            },
                            {
                                initials: 'SI',
                                avatarBg: 'bg-violet-100 text-violet-700',
                                name: 'Sneha Iyer',
                                role: 'Freelance Illustrator',
                                quote: 'Clear commercial licensing and INR pricing without international card fees is a huge win.',
                            },
                        ].map((t, i) => (
                            <div
                                key={i}
                                className="relative rounded-2xl bg-white border border-zinc-200 text-zinc-900 p-6 space-y-3.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
                            >
                                <Quote className="w-6 h-6 text-zinc-200 absolute top-5 right-5" />

                                <div className="flex items-center gap-0.5 text-[#F59E0B]">
                                    {[0, 1, 2, 3, 4].map((s) => (
                                        <Star key={s} className="w-3.5 h-3.5 fill-current" />
                                    ))}
                                </div>

                                <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
                                    “{t.quote}”
                                </p>

                                <div className="flex items-center gap-3 pt-2 border-t border-zinc-100">
                                    <div
                                        className={`w-9 h-9 rounded-full font-display font-bold text-xs flex items-center justify-center shrink-0 ${t.avatarBg}`}
                                    >
                                        {t.initials}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="font-display font-bold text-sm text-zinc-900 truncate">
                                            {t.name}
                                        </div>
                                        <div className="text-[11px] font-medium text-[#28A745] truncate">
                                            {t.role}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* 8. Newsletter + FAQ Accordion (Polished Cards & Structured Layout) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
                    <div className="lg:col-span-5 rounded-3xl bg-[#F8F9FB] border border-zinc-200 p-7 sm:p-8 space-y-5">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-[#28A745] text-xs font-semibold">
                            <Mail className="w-3.5 h-3.5" /> Release Updates
                        </span>

                        <div>
                            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900 leading-tight">
                                Don’t miss any new asset drops!
                            </h2>
                            <p className="text-sm text-zinc-600 mt-2 leading-relaxed">
                                Get notified when we release fresh templates, free samples, and
                                bundle discounts.
                            </p>
                        </div>

                        <form onSubmit={submitNewsletter} className="space-y-2.5">
                            <div className="flex flex-col sm:flex-row gap-2.5">
                                <div className="relative flex-1">
                                    <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        type="email"
                                        required
                                        value={newsletterEmail}
                                        onChange={(e) => setNewsletterEmail(e.target.value)}
                                        placeholder="you@example.com"
                                        className="w-full rounded-xl bg-white border border-zinc-300 pl-10 pr-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745] focus:ring-2 focus:ring-[#28A745]/20"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-sm font-semibold text-white shrink-0 transition-colors"
                                >
                                    Subscribe
                                </button>
                            </div>
                            <p className="text-[11px] text-zinc-500">
                                Zero spam — only new freebies, packs &amp; INR bundle offers.
                            </p>
                        </form>

                        {newsletterSaved && (
                            <p className="text-xs text-[#28A745] font-semibold flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                                <CheckCircle2 className="w-4 h-4 shrink-0" /> Thanks! You’re on the release list.
                            </p>
                        )}
                    </div>

                    <div className="lg:col-span-7 space-y-5">
                        <div>
                            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-zinc-900">
                                About Buying from Oltag Digital
                            </h2>
                            <p className="text-sm text-zinc-600 mt-1">
                                Quick answers on instant delivery, Razorpay INR payments, and commercial licences.
                            </p>
                        </div>

                        <div className="space-y-3">
                            {faqs.map((item, idx) => {
                                const isOpen = openFaq === idx;
                                return (
                                    <div
                                        key={idx}
                                        className={`rounded-2xl border transition-colors ${
                                            isOpen
                                                ? 'bg-[#F8F9FB] border-[#28A745]/40'
                                                : 'bg-white border-zinc-200 hover:border-zinc-300'
                                        }`}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setOpenFaq(isOpen ? null : idx)}
                                            className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left text-sm sm:text-base font-semibold text-zinc-900 hover:text-[#28A745]"
                                        >
                                            <span>{item.q}</span>
                                            <span
                                                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                                    isOpen
                                                        ? 'bg-[#28A745] text-white'
                                                        : 'bg-zinc-100 text-zinc-600'
                                                }`}
                                            >
                                                <ChevronDown
                                                    className={`w-4 h-4 transition-transform ${
                                                        isOpen ? 'rotate-180' : ''
                                                    }`}
                                                />
                                            </span>
                                        </button>
                                        {isOpen && (
                                            <p className="px-5 pb-4 text-xs sm:text-sm text-zinc-600 leading-relaxed">
                                                {item.a}
                                            </p>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>
        </StorefrontLayout>
    );
}
