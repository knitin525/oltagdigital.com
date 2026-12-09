import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { Heart } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import ProductCard from '@/Components/ProductCard';
import type { ProductCardData } from '@/types';

export default function Wishlist({ products }: { products: ProductCardData[] }) {
    return (
        <StorefrontLayout>
            <Head title="Saved Wishlist" />
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
                <h1 className="font-display font-extrabold text-3xl text-zinc-900">Your Wishlist</h1>
                <p className="text-sm text-zinc-600 mt-1">
                    Digital assets you’ve saved for later.
                </p>

                {products.length === 0 ? (
                    <div className="mt-10 rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-12 text-center space-y-3">
                        <Heart className="w-10 h-10 text-zinc-400 mx-auto" />
                        <p className="font-display font-bold text-lg text-zinc-900">
                            Your wishlist is empty
                        </p>
                        <p className="text-sm text-zinc-600">
                            Tap the heart icon on any asset to save it here.
                        </p>
                        <Link
                            href="/explore"
                            className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                        >
                            Explore Products
                        </Link>
                    </div>
                ) : (
                    <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {products.map((p) => (
                            <ProductCard key={p.id} product={p} />
                        ))}
                    </div>
                )}
            </div>
        </StorefrontLayout>
    );
}
