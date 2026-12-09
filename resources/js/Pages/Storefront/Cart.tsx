import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import { useCurrency } from '@/lib/currency';

interface CartItemRow {
    cart_item_id: number;
    item_type: 'product' | 'bundle';
    item_id: number;
    title: string;
    slug: string;
    file_format: string;
    thumbnail_url: string | null;
    price_paise: number;
    effective_price_paise: number;
}

export default function Cart({
    items,
    subtotalPaise,
}: {
    items: CartItemRow[];
    subtotalPaise: number;
}) {
    const { formatPrice } = useCurrency();
    const removeItem = (cartItemId: number) => {
        router.delete(`/cart/${cartItemId}`, { preserveScroll: true });
    };

    return (
        <StorefrontLayout>
            <Head title="Shopping Cart" />
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <h1 className="font-display font-extrabold text-3xl text-zinc-900">Your Cart</h1>

                {items.length === 0 ? (
                    <div className="mt-8 rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-12 text-center space-y-3">
                        <ShoppingBag className="w-10 h-10 text-zinc-400 mx-auto" />
                        <p className="font-display font-bold text-lg text-zinc-900">
                            Your cart is empty
                        </p>
                        <p className="text-sm text-zinc-600">
                            Browse our templates, audio packs, e-books, and value bundles.
                        </p>
                        <Link
                            href="/explore"
                            className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                        >
                            Explore Products
                        </Link>
                    </div>
                ) : (
                    <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
                        <div className="lg:col-span-8 space-y-3">
                            {items.map((item) => (
                                <div
                                    key={item.cart_item_id}
                                    className="rounded-2xl bg-white border border-zinc-200 p-4 flex items-center justify-between gap-4"
                                >
                                    <div className="flex items-center gap-4 min-w-0">
                                        <div className="w-20 h-16 rounded-xl bg-zinc-100 overflow-hidden shrink-0">
                                            {item.thumbnail_url && (
                                                <img
                                                    src={item.thumbnail_url}
                                                    alt={item.title}
                                                    className="w-full h-full object-cover"
                                                />
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <Link
                                                href={
                                                    item.item_type === 'bundle'
                                                        ? `/bundles/${item.slug}`
                                                        : `/products/${item.slug}`
                                                }
                                                className="font-display font-bold text-base text-zinc-900 hover:text-[#28A745] truncate block"
                                            >
                                                {item.title}
                                            </Link>
                                            <div className="text-xs text-zinc-500 mt-0.5">
                                                <span className="capitalize">{item.item_type}</span> • {item.file_format}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 shrink-0">
                                        <span className="font-display font-bold text-base text-zinc-900">
                                            {formatPrice(item.effective_price_paise)}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => removeItem(item.cart_item_id)}
                                            aria-label={`Remove ${item.title}`}
                                            className="p-2 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-zinc-100"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="lg:col-span-4">
                            <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6 space-y-5">
                                <h2 className="font-display font-bold text-lg text-zinc-900">
                                    Order Summary
                                </h2>
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-zinc-600">Subtotal</span>
                                    <span className="font-display font-extrabold text-lg text-zinc-900">
                                        {formatPrice(subtotalPaise)}
                                    </span>
                                </div>
                                <p className="text-xs text-zinc-500">
                                    You can apply a coupon code on the next step before paying.
                                </p>
                                <Link
                                    href="/checkout"
                                    className="w-full py-3.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-sm font-semibold text-white inline-flex items-center justify-center gap-2"
                                >
                                    Proceed to Checkout <ArrowRight className="w-4 h-4" />
                                </Link>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </StorefrontLayout>
    );
}
