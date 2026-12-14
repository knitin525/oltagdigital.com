import React, { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    Activity,
    CreditCard,
    ExternalLink,
    FolderTree,
    Layers,
    LayoutDashboard,
    LogOut,
    Menu,
    Package,
    PackagePlus,
    Settings,
    ShieldCheck,
    Sparkles,
    Tag,
    UserCheck,
    X,
} from 'lucide-react';
import type { SharedProps } from '@/types';

interface Props {
    children: React.ReactNode;
    title?: string;
}

const navItems = [
    { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
    { href: '/admin/products/create', label: 'Add Product', icon: PackagePlus, highlight: true },
    { href: '/admin/products', label: 'Manage Products', icon: Package },
    { href: '/admin/categories', label: 'Categories', icon: FolderTree },
    { href: '/admin/subscription-plans', label: 'Subscription Plans', icon: CreditCard },
    { href: '/admin/subscribers', label: 'Subscribers', icon: UserCheck },
    { href: '/admin/downloads', label: 'Downloads & Activity', icon: Activity },
    { href: '/admin/bundles', label: 'Bundles', icon: Layers },
    { href: '/admin/coupons', label: 'Coupons', icon: Tag },
    { href: '/admin/collections', label: 'Homepage Collections', icon: Sparkles },
    { href: '/admin/security', label: 'Security & Logs', icon: ShieldCheck },
    { href: '/admin/settings', label: 'Support & Settings', icon: Settings },
];

export default function AdminLayout({ children, title }: Props) {
    const { auth, flash } = usePage<SharedProps>().props;
    const currentUrl = typeof window !== 'undefined' ? window.location.pathname : '/admin';
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const isActive = (href: string, exact?: boolean) => {
        if (exact) return currentUrl === href;
        if (href === '/admin/products/create') return currentUrl === href;
        if (href === '/admin/products') {
            return (
                currentUrl === '/admin/products' ||
                (currentUrl.startsWith('/admin/products/') &&
                    currentUrl !== '/admin/products/create')
            );
        }
        return currentUrl.startsWith(href);
    };

    const SidebarContent = () => (
        <div className="flex flex-col h-full bg-white">
            <div className="p-5 border-b border-zinc-200 flex items-center justify-between">
                <Link href="/admin" className="flex items-center gap-3">
                    <img
                        src="/images/brand/oltag-logo-dark-green.png"
                        alt="Oltag Admin"
                        className="h-9 w-auto object-contain"
                    />
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-zinc-100 text-zinc-600">
                        Admin
                    </span>
                </Link>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href, item.exact);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setSidebarOpen(false)}
                            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                                item.highlight && !active
                                    ? 'bg-emerald-50 text-[#28A745] border border-emerald-200 hover:bg-emerald-100'
                                    : active
                                      ? 'bg-[#28A745] text-white shadow-sm'
                                      : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
                            }`}
                        >
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </nav>

            <div className="p-3 border-t border-zinc-200 space-y-2">
                <Link
                    href="/dashboard"
                    className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-[#28A745]"
                >
                    <span>User Panel</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <Link
                    href="/"
                    className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-semibold text-zinc-800"
                >
                    <span>View Storefront</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                </Link>
                <div className="px-3.5 py-2 flex items-center justify-between text-xs text-zinc-500">
                    <span className="truncate">{auth.user?.email}</span>
                    <button
                        type="button"
                        onClick={() => router.post('/logout')}
                        aria-label="Sign out"
                        className="text-zinc-500 hover:text-zinc-900 p-1"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-[#F8F9FB] text-zinc-900 flex">
            <aside className="hidden lg:block w-64 shrink-0 border-r border-zinc-200 bg-white">
                <div className="sticky top-0 h-screen">
                    <SidebarContent />
                </div>
            </aside>

            {sidebarOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div
                        className="fixed inset-0 bg-black/40"
                        onClick={() => setSidebarOpen(false)}
                    />
                    <aside className="relative w-72 max-w-full bg-white border-r border-zinc-200 z-10">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(false)}
                            aria-label="Close sidebar"
                            className="absolute top-4 right-4 p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <SidebarContent />
                    </aside>
                </div>
            )}

            <div className="flex-1 min-w-0 flex flex-col">
                <header className="sticky top-0 z-30 h-16 border-b border-zinc-200 bg-white/95 backdrop-blur px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            aria-label="Open menu"
                            className="lg:hidden p-2 rounded-lg text-zinc-700 hover:bg-zinc-100"
                        >
                            <Menu className="w-5 h-5" />
                        </button>
                        {title && <h1 className="font-display font-bold text-lg text-zinc-900">{title}</h1>}
                    </div>

                    <div className="flex items-center gap-2">
                        <Link
                            href="/admin/products"
                            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-semibold text-zinc-800"
                        >
                            <Package className="w-3.5 h-3.5" />
                            Manage Products
                        </Link>
                        <Link
                            href="/admin/products/create"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                        >
                            <PackagePlus className="w-3.5 h-3.5" />
                            Add Product
                        </Link>
                    </div>
                </header>

                {(flash?.success || flash?.error || flash?.info) && (
                    <div className="px-4 sm:px-6 lg:px-8 pt-4">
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

                <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
                    {children}
                </main>
            </div>
        </div>
    );
}
