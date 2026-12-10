<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\Wishlist;
use App\Services\VideoPreviewService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class WishlistController extends Controller
{
    public function index(Request $request): Response
    {
        $products = Wishlist::query()
            ->where('user_id', $request->user()->id)
            ->with(['product' => fn ($q) => $q->published()->with('category:id,name,slug')])
            ->latest()
            ->get()
            ->pluck('product')
            ->filter()
            ->map(fn (Product $p) => [
                'id' => $p->id,
                'title' => $p->title,
                'slug' => $p->slug,
                'short_description' => $p->short_description,
                'file_format' => $p->file_format,
                'price_paise' => $p->price_paise,
                'sale_price_paise' => $p->sale_price_paise,
                'effective_price_paise' => $p->effectivePricePaise(),
                'is_free' => $p->is_free,
                'thumbnail_url' => $p->thumbnail_path ? '/storage/'.ltrim($p->thumbnail_path, '/') : null,
                'video_preview' => VideoPreviewService::toFrontendPayload($p->video_preview_url),
                'category' => $p->category,
            ])
            ->values();

        return Inertia::render('Storefront/Wishlist', [
            'products' => $products,
        ]);
    }

    public function toggle(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
        ]);

        $userId = $request->user()->id;
        $existing = Wishlist::query()
            ->where('user_id', $userId)
            ->where('product_id', $validated['product_id'])
            ->first();

        if ($existing) {
            $existing->delete();

            return back()->with('info', 'Removed from wishlist.');
        }

        Wishlist::create([
            'user_id' => $userId,
            'product_id' => $validated['product_id'],
        ]);

        return back()->with('success', 'Saved to your wishlist.');
    }
}
