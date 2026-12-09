<?php

namespace App\Http\Controllers;

use App\Models\Bundle;
use App\Models\CartItem;
use App\Models\Coupon;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CartController extends Controller
{
    public function index(Request $request): Response
    {
        $items = $this->getHydratedCartItems($request);
        $subtotalPaise = collect($items)->sum('effective_price_paise');

        return Inertia::render('Storefront/Cart', [
            'items' => $items,
            'subtotalPaise' => $subtotalPaise,
        ]);
    }

    public function add(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'item_type' => ['required', 'in:product,bundle'],
            'item_id' => ['required', 'integer'],
        ]);

        if ($validated['item_type'] === 'product') {
            $exists = Product::query()->published()->whereKey($validated['item_id'])->exists();
        } else {
            $exists = Bundle::query()->published()->whereKey($validated['item_id'])->exists();
        }

        if (! $exists) {
            return back()->with('error', 'This item is currently unavailable.');
        }

        $user = $request->user();
        $sessionId = $request->session()->getId();

        $attributes = [
            'item_type' => $validated['item_type'],
            'item_id' => $validated['item_id'],
        ];

        if ($user) {
            CartItem::firstOrCreate(['user_id' => $user->id, ...$attributes]);
        } else {
            CartItem::firstOrCreate(['session_id' => $sessionId, ...$attributes]);
        }

        return back()->with('success', 'Added to your cart.');
    }

    public function remove(Request $request, CartItem $cartItem): RedirectResponse
    {
        $user = $request->user();
        $sessionId = $request->session()->getId();

        $owns = $user
            ? $cartItem->user_id === $user->id
            : $cartItem->session_id === $sessionId;

        if ($owns) {
            $cartItem->delete();
        }

        return back()->with('success', 'Removed from cart.');
    }

    public function applyCoupon(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'subtotal_paise' => ['required', 'integer', 'min:0'],
        ]);

        $coupon = Coupon::query()->where('code', strtoupper(trim($validated['code'])))->first();
        if (! $coupon) {
            return response()->json(['valid' => false, 'message' => 'Coupon code not found.'], 422);
        }

        [$valid, $message] = $coupon->isValidForSubtotal((int) $validated['subtotal_paise']);
        if (! $valid) {
            return response()->json(['valid' => false, 'message' => $message], 422);
        }

        $discountPaise = $coupon->calculateDiscountPaise((int) $validated['subtotal_paise']);

        return response()->json([
            'valid' => true,
            'code' => $coupon->code,
            'description' => $coupon->description,
            'discount_paise' => $discountPaise,
        ]);
    }

    public function getHydratedCartItems(Request $request): array
    {
        $user = $request->user();
        $query = CartItem::query();
        if ($user) {
            $query->where('user_id', $user->id);
        } else {
            $query->where('session_id', $request->session()->getId());
        }

        $cartItems = $query->get();
        $hydrated = [];

        foreach ($cartItems as $row) {
            if ($row->item_type === 'product') {
                $p = Product::query()->published()->find($row->item_id);
                if (! $p) {
                    continue;
                }
                $hydrated[] = [
                    'cart_item_id' => $row->id,
                    'item_type' => 'product',
                    'item_id' => $p->id,
                    'title' => $p->title,
                    'slug' => $p->slug,
                    'file_format' => $p->file_format,
                    'thumbnail_url' => $p->thumbnail_path ? '/storage/'.ltrim($p->thumbnail_path, '/') : null,
                    'price_paise' => $p->price_paise,
                    'effective_price_paise' => $p->effectivePricePaise(),
                ];
            } elseif ($row->item_type === 'bundle') {
                $b = Bundle::query()->published()->with('products:id,title')->find($row->item_id);
                if (! $b) {
                    continue;
                }
                $hydrated[] = [
                    'cart_item_id' => $row->id,
                    'item_type' => 'bundle',
                    'item_id' => $b->id,
                    'title' => $b->title,
                    'slug' => $b->slug,
                    'file_format' => $b->products->count().' products included',
                    'thumbnail_url' => $b->thumbnail_path ? '/storage/'.ltrim($b->thumbnail_path, '/') : null,
                    'price_paise' => $b->price_paise,
                    'effective_price_paise' => $b->effectivePricePaise(),
                ];
            }
        }

        return $hydrated;
    }
}
