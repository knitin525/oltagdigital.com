<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminCouponController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Coupons/Index', [
            'coupons' => Coupon::query()->latest()->get()->map(fn (Coupon $c) => [
                'id' => $c->id,
                'code' => $c->code,
                'description' => $c->description,
                'discount_type' => $c->discount_type,
                'discount_value' => $c->discount_type === 'fixed_paise'
                    ? (int) round($c->discount_value / 100)
                    : $c->discount_value,
                'min_order_inr' => (int) round($c->min_order_paise / 100),
                'max_discount_inr' => $c->max_discount_paise !== null ? (int) round($c->max_discount_paise / 100) : null,
                'usage_limit' => $c->usage_limit,
                'used_count' => $c->used_count,
                'expires_at' => $c->expires_at?->format('Y-m-d\TH:i'),
                'is_active' => $c->is_active,
            ]),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', 'unique:coupons,code'],
            'description' => ['nullable', 'string', 'max:255'],
            'discount_type' => ['required', 'in:percent,fixed_paise'],
            'discount_value' => ['required', 'integer', 'min:1'],
            'min_order_inr' => ['nullable', 'integer', 'min:0'],
            'max_discount_inr' => ['nullable', 'integer', 'min:1'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'expires_at' => ['nullable', 'date'],
            'is_active' => ['boolean'],
        ]);

        Coupon::create([
            'code' => strtoupper(trim($validated['code'])),
            'description' => $validated['description'] ?? null,
            'discount_type' => $validated['discount_type'],
            'discount_value' => $validated['discount_type'] === 'fixed_paise'
                ? ((int) $validated['discount_value']) * 100
                : min(100, (int) $validated['discount_value']),
            'min_order_paise' => ((int) ($validated['min_order_inr'] ?? 0)) * 100,
            'max_discount_paise' => ! empty($validated['max_discount_inr'])
                ? ((int) $validated['max_discount_inr']) * 100
                : null,
            'usage_limit' => $validated['usage_limit'] ?? null,
            'expires_at' => $validated['expires_at'] ?? null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return back()->with('success', 'Coupon created.');
    }

    public function update(Request $request, Coupon $coupon): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50', Rule::unique('coupons', 'code')->ignore($coupon->id)],
            'description' => ['nullable', 'string', 'max:255'],
            'discount_type' => ['required', 'in:percent,fixed_paise'],
            'discount_value' => ['required', 'integer', 'min:1'],
            'min_order_inr' => ['nullable', 'integer', 'min:0'],
            'max_discount_inr' => ['nullable', 'integer', 'min:1'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'expires_at' => ['nullable', 'date'],
            'is_active' => ['boolean'],
        ]);

        $coupon->update([
            'code' => strtoupper(trim($validated['code'])),
            'description' => $validated['description'] ?? null,
            'discount_type' => $validated['discount_type'],
            'discount_value' => $validated['discount_type'] === 'fixed_paise'
                ? ((int) $validated['discount_value']) * 100
                : min(100, (int) $validated['discount_value']),
            'min_order_paise' => ((int) ($validated['min_order_inr'] ?? 0)) * 100,
            'max_discount_paise' => ! empty($validated['max_discount_inr'])
                ? ((int) $validated['max_discount_inr']) * 100
                : null,
            'usage_limit' => $validated['usage_limit'] ?? null,
            'expires_at' => $validated['expires_at'] ?? null,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return back()->with('success', 'Coupon updated.');
    }

    public function destroy(Coupon $coupon): RedirectResponse
    {
        $coupon->delete();

        return back()->with('success', 'Coupon deleted.');
    }
}
