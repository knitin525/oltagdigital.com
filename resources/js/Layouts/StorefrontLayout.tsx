import React, { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    Download,
    Heart,
    LayoutDashboard,
    LogOut,
    Mail,
    Menu,
    Search,
    ShieldCheck,
    ShoppingBag,
    X,
    Zap,
} from 'lucide-react';
import CountryFlag from '@/Components/CountryFlag';
import { CURRENCIES, type CurrencyCode, useCurrency } from '@/lib/currency';
import type { SharedProps } from '@/types';

interface Props {
    children: React.ReactNode;
    initialSearch?: string;
}

export default function StorefrontLayout({ children, initialSearch = '' }: Props) {
    const { auth, impersonating, wishlistProductIds, subscriptionQuota, support, flash } =
        usePage<SharedProps>().props;
    const { currency, changeCurrency } = useCurrency();
    const [search, setSearch] = useState(initialSearch);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [currencyOpen, setCurrencyOpen] = useState(false);
    const currencyRef = useRef<HTMLDivElement>(null);

    const activeCurrency = CURRENCIES.find((c) => c.code === currency) || CURRENCIES[0];

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (currencyRef.current && !currencyRef.current.contains(e.target as Node)) {
                setCurrencyOpen(false);
            }
        };
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setCurrencyOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKey);
        };
    }, []);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/explore', search.trim() ? { q: search.trim() } : {});
    };

    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <div className="min-h-screen flex flex-col bg-white text-zinc-900">
            {impersonating && auth.user && (
                <div className="bg-amber-950 text-amber-50 text-xs py-2 px-4 border-b border-amber-800">
                    <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
                        <span>
                            Admin Mode: Viewing User Panel as <strong>{auth.user.name}</strong> ({auth.user.email})
                        </span>
                        <button
                            type="button"
                            onClick={() => router.post('/impersonation/stop')}
                            className="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold cursor-pointer"
                        >
                            Return to Admin Panel
                        </button>
                    </div>
                </div>
            )}
            {/* Top Small Utility & Announcement Bar with Custom Country/Currency Popover */}
            <div className="bg-[#28A745] text-white text-xs sm:text-sm py-1.5 px-4 relative z-[60]">
                <div className="max-w-7xl mx-auto relative flex items-center justify-between sm:justify-center gap-3">
                    <div className="truncate font-medium text-left sm:text-center sm:px-24">
                        {support?.announcement_text ||
                            'All-access digital creative plans — download templates, videos, vectors, audio & more!'}
                    </div>

                    <div ref={currencyRef} className="relative sm:absolute sm:right-0 shrink-0">
                        <button
                            type="button"
                            onClick={() => setCurrencyOpen((prev) => !prev)}
                            aria-haspopup="listbox"
                            aria-expanded={currencyOpen}
                            aria-label={`Currency: ${activeCurrency.symbol.trim()}`}
                            className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-zinc-50 text-zinc-900 shadow-sm px-3 py-1 text-xs font-bold transition-all cursor-pointer"
                        >
                            <CountryFlag
                                code={activeCurrency.code}
                                className="w-4 h-4 ring-1 ring-black/10"
                            />
                            <span className="text-xs font-extrabold tracking-tight leading-none">
                                {activeCurrency.symbol.trim()}
                            </span>
                            <ChevronDown
                                className={`w-3.5 h-3.5 text-zinc-500 transition-transform duration-150 ${
                                    currencyOpen ? 'rotate-180' : ''
                                }`}
                            />
                        </button>

                        {currencyOpen && (
                            <div
                                role="listbox"
                                aria-label="Select display currency"
                                className="absolute right-0 mt-2 w-44 rounded-2xl bg-white text-zinc-900 border border-zinc-200/90 shadow-xl shadow-zinc-900/10 p-2 z-50"
                            >
                                <div className="grid grid-cols-2 gap-1.5">
                                    {CURRENCIES.map((c) => {
                                        const selected = c.code === currency;
                                        return (
                                            <button
                                                key={c.code}
                                                type="button"
                                                role="option"
                                                aria-selected={selected}
                                                aria-label={c.code}
                                                onClick={() => {
                                                    changeCurrency(c.code as CurrencyCode);
                                                    setCurrencyOpen(false);
                                                }}
                                                className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                                    selected
                                                        ? 'bg-emerald-50 text-[#28A745] border border-[#28A745]/50 shadow-xs'
                                                        : 'bg-zinc-50/70 border border-transparent text-zinc-800 hover:bg-zinc-100 hover:border-zinc-200'
                                                }`}
                                            >
                                                <CountryFlag
                                                    code={c.code}
                                                    className="w-4 h-4 ring-1 ring-black/10"
                                                />
                                                <span>{c.symbol.trim()}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <header className="sticky top-0 z-50 border-b border-zinc-200/80 bg-white/95 backdrop-blur-md">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 sm:h-22 flex items-center justify-between gap-4 xl:gap-6">
                    <div className="flex items-center gap-5 xl:gap-8 shrink-0">
                        <Link
                            href="/"
                            className="flex items-center shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg"
                        >
                            <img
                                src="/images/brand/oltag-logo-dark-green.png"
                                alt="Oltag Digital Marketplace"
                                className="h-11 sm:h-13 w-auto object-contain"
                            />
                        </Link>

                        <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-sm xl:text-base font-semibold text-zinc-700 whitespace-nowrap">
                            <Link href="/explore" className="hover:text-[#28A745] transition-colors">
                                Explore
                            </Link>
                            <Link href="/categories" className="hover:text-[#28A745] transition-colors">
                                Categories
                            </Link>
                            <Link href="/pricing" className="hover:text-[#28A745] transition-colors">
                                Pricing
                            </Link>
                            <Link href="/support" className="hover:text-[#28A745] transition-colors">
                                Support
                            </Link>
                        </nav>
                    </div>

                    <div className="flex items-center justify-end gap-2 sm:gap-2.5 xl:gap-3 min-w-0 flex-1">
                        <form
                            onSubmit={handleSearch}
                            className="hidden md:flex w-44 lg:w-48 xl:w-64 min-w-[150px] shrink relative"
                            role="search"
                        >
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search templates, vectors..."
                                aria-label="Search digital products"
                                className="w-full bg-zinc-100 border border-zinc-200 rounded-full pl-9 pr-3.5 py-2 text-sm text-zinc-900 placeholder-zinc-500 focus:outline-none focus:bg-white focus:border-[#28A745] focus:ring-1 focus:ring-[#28A745]"
                            />
                        </form>

                        {auth.user?.role === 'admin' && (
                            <Link
                                href="/admin"
                                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-100 border border-amber-300 text-amber-900 hover:bg-amber-200 text-xs font-semibold transition-colors"
                            >
                                <LayoutDashboard className="w-3.5 h-3.5" />
                                Admin
                            </Link>
                        )}

                        {auth.user && (
                            <Link
                                href="/wishlist"
                                aria-label="Wishlist"
                                className="relative p-2 rounded-lg text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
                            >
                                <Heart className="w-5 h-5" />
                                {wishlistProductIds.length > 0 && (
                                    <span className="absolute -top-0.5 -right-0.5 bg-amber-400 text-zinc-900 text-[10px] font-bold rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center">
                                        {wishlistProductIds.length}
                                    </span>
                                )}
                            </Link>
                        )}

                        {subscriptionQuota?.has_active_subscription ? (
                            <Link
                                href="/dashboard"
                                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#28A745] hover:bg-emerald-100 transition-colors shrink-0"
                            >
                                <Zap className="w-3.5 h-3.5" />
                                <span>
                                    {subscriptionQuota.plan?.name}:{' '}
                                    {subscriptionQuota.downloads_remaining === null
                                        ? 'Unlimited'
                                        : `${subscriptionQuota.downloads_remaining} left`}
                                </span>
                            </Link>
                        ) : (
                            <Link
                                href="/pricing"
                                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#28A745] hover:bg-emerald-100 transition-colors shrink-0"
                            >
                                <Zap className="w-3.5 h-3.5" />
                                <span>Plans</span>
                            </Link>
                        )}

                        {auth.user ? (
                            <div className="hidden sm:flex items-center gap-2 shrink-0">
                                <Link
                                    href="/dashboard"
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs xl:text-sm font-semibold text-zinc-900 whitespace-nowrap transition-colors"
                                >
                                    <LayoutDashboard className="w-4 h-4 shrink-0 text-[#28A745]" />
                                    <span>Dashboard</span>
                                </Link>
                                <Link
                                    href="/my-downloads"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs xl:text-sm font-semibold text-white whitespace-nowrap transition-colors shadow-xs"
                                >
                                    <Download className="w-4 h-4 shrink-0" />
                                    <span>My Downloads</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    aria-label="Sign out"
                                    className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 transition-colors"
                                >
                                    <LogOut className="w-4 h-4" />
                                </button>
                            </div>
                        ) : (
                            <div className="hidden sm:flex items-center gap-3">
                                <Link
                                    href="/login"
                                    className="px-4 py-3 text-base font-semibold text-zinc-700 hover:text-[#28A745] transition-colors"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    href="/register"
                                    className="px-6 py-3 rounded-xl bg-[#28A745] hover:bg-[#218838] text-base font-semibold text-white transition-colors"
                                >
                                    Get Started
                                </Link>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            aria-label="Toggle navigation menu"
                            className="lg:hidden p-2 rounded-lg text-zinc-700 hover:bg-zinc-100"
                        >
                            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                        </button>
                    </div>
                </div>

                {mobileMenuOpen && (
                    <div className="lg:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-3">
                        <form onSubmit={handleSearch} className="relative">
                            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search digital assets..."
                                className="w-full bg-zinc-100 border border-zinc-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-zinc-900"
                            />
                        </form>
                        <div className="grid grid-cols-2 gap-2 text-sm font-medium">
                            <Link href="/explore" className="px-3 py-2 rounded-lg bg-zinc-100 text-zinc-800">
                                Explore
                            </Link>
                            <Link href="/categories" className="px-3 py-2 rounded-lg bg-zinc-100 text-zinc-800">
                                Categories
                            </Link>
                            <Link href="/pricing" className="px-3 py-2 rounded-lg bg-zinc-100 text-zinc-800">
                                Pricing
                            </Link>
                            <Link href="/support" className="px-3 py-2 rounded-lg bg-zinc-100 text-zinc-800">
                                Support
                            </Link>
                        </div>
                        <div className="pt-2 border-t border-zinc-200 flex flex-wrap gap-2">
                            {auth.user ? (
                                <>
                                    <Link
                                        href="/dashboard"
                                        className="flex-1 text-center px-3 py-2 rounded-lg bg-zinc-100 text-zinc-900 text-sm font-semibold"
                                    >
                                        Dashboard
                                    </Link>
                                    <Link
                                        href="/my-downloads"
                                        className="flex-1 text-center px-3 py-2 rounded-lg bg-[#28A745] text-white text-sm font-semibold"
                                    >
                                        My Downloads
                                    </Link>
                                    {auth.user.role === 'admin' && (
                                        <Link
                                            href="/admin"
                                            className="px-3 py-2 rounded-lg bg-amber-100 text-amber-900 text-sm font-semibold"
                                        >
                                            Admin
                                        </Link>
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        className="px-3 py-2 rounded-lg bg-zinc-100 text-zinc-700 text-sm"
                                    >
                                        Sign out
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Link
                                        href="/login"
                                        className="flex-1 text-center px-3 py-2 rounded-lg bg-zinc-100 text-zinc-900 text-sm font-medium"
                                    >
                                        Sign in
                                    </Link>
                                    <Link
                                        href="/register"
                                        className="flex-1 text-center px-3 py-2 rounded-lg bg-[#28A745] text-white text-sm font-semibold"
                                    >
                                        Get Started
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                )}
            </header>

            {(flash?.success || flash?.error || flash?.info) && (
                <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
                    {flash.success && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 text-sm font-medium">
                            {flash.success}
                        </div>
                    )}
                    {flash.error && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 text-sm font-medium">
                            {flash.error}
                        </div>
                    )}
                    {flash.info && (
                        <div className="rounded-xl bg-sky-50 border border-sky-200 text-sky-800 px-4 py-3 text-sm font-medium">
                            {flash.info}
                        </div>
                    )}
                </div>
            )}

            <main className="flex-1">{children}</main>

            <footer className="bg-[#181B20] text-zinc-300 mt-16 border-t border-zinc-800">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-10">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-12">
                        <div className="md:col-span-5 space-y-5">
                            <Link href="/" className="inline-flex items-center">
                                <img
                                    src="/images/brand/Oltag_logo_White-01.png"
                                    alt="Oltag Digital"
                                    className="h-12 w-auto object-contain"
                                />
                            </Link>
                            <p className="text-sm sm:text-base text-zinc-400 max-w-md leading-relaxed">
                                Premium downloadable design templates, PSD mockups, editable vectors,
                                video templates, audio packs, fonts, and website themes — unlocked with
                                flexible subscription plans and instant delivery.
                            </p>
                            <div className="flex flex-wrap items-center gap-2.5 pt-1">
                                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-zinc-200">
                                    <ShieldCheck className="w-4 h-4 text-[#4ADE80]" /> Razorpay Verified
                                </span>
                                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-zinc-200">
                                    <Zap className="w-4 h-4 text-[#FFD600]" /> Instant Delivery
                                </span>
                            </div>
                        </div>

                        <div className="md:col-span-2 space-y-4">
                            <div className="font-display font-bold text-base text-white">Marketplace</div>
                            <ul className="space-y-3 text-sm sm:text-base text-zinc-400">
                                <li>
                                    <Link href="/explore" className="hover:text-[#4ADE80] transition-colors">
                                        Explore Products
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/categories" className="hover:text-[#4ADE80] transition-colors">
                                        Categories
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/pricing" className="hover:text-[#4ADE80] transition-colors">
                                        Subscription Plans
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/explore?access=free" className="hover:text-[#4ADE80] transition-colors">
                                        Free Assets
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/my-downloads" className="hover:text-[#4ADE80] transition-colors">
                                        My Downloads
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        <div className="md:col-span-2 space-y-4">
                            <div className="font-display font-bold text-base text-white">Asset Types</div>
                            <ul className="space-y-3 text-sm sm:text-base text-zinc-400">
                                <li>
                                    <Link href="/explore?format=SVG" className="hover:text-[#4ADE80] transition-colors">
                                        Vector Packs
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/explore?format=PSD" className="hover:text-[#4ADE80] transition-colors">
                                        PSD &amp; Figma Kits
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/explore?format=WAV" className="hover:text-[#4ADE80] transition-colors">
                                        Audio Samples
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/explore?format=PDF" className="hover:text-[#4ADE80] transition-colors">
                                        Creator E-Books
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        <div className="md:col-span-3 space-y-4">
                            <div className="font-display font-bold text-base text-white">Support &amp; Contact</div>
                            <ul className="space-y-3 text-sm sm:text-base text-zinc-400">
                                <li>
                                    <Link href="/support" className="hover:text-[#4ADE80] transition-colors">
                                        Help, Licences &amp; Refunds
                                    </Link>
                                </li>
                                <li className="flex items-center gap-2 text-zinc-300">
                                    <Mail className="w-4 h-4 text-[#4ADE80] shrink-0" />
                                    <span className="truncate">{support?.support_email || 'support@oltagdigital.in'}</span>
                                </li>
                                <li className="text-zinc-300">{support?.support_phone || '+91 98765 43210'}</li>
                                <li className="text-xs sm:text-sm text-zinc-500">
                                    {support?.support_hours || 'Mon–Sat, 10:00 AM – 7:00 PM IST'}
                                </li>
                            </ul>
                        </div>
                    </div>

                    <div className="mt-12 pt-7 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-zinc-400">
                        <div>
                            © {new Date().getFullYear()} Oltag Digital (oltagdigital.in). All digital
                            products are delivered electronically.
                        </div>
                        <div className="flex items-center gap-4 font-medium text-zinc-300">
                            <span>Display Currency: {currency} (Billed in INR ₹)</span>
                            <span className="text-zinc-600">•</span>
                            <Link href="/support" className="hover:text-[#4ADE80] transition-colors">
                                Terms &amp; Licences
                            </Link>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
}
