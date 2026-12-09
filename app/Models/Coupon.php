<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Coupon extends Model
{
    protected $fillable = [
        'code',
        'description',
        'discount_type',
        'discount_value',
        'min_order_paise',
        'max_discount_paise',
        'usage_limit',
        'used_count',
        'starts_at',
        'expires_at',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'discount_value' => 'integer',
            'min_order_paise' => 'integer',
            'max_discount_paise' => 'integer',
            'usage_limit' => 'integer',
            'used_count' => 'integer',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'is_active' => 'boolean',
        ];
    }

    public function isValidForSubtotal(int $subtotalPaise): array
    {
        if (! $this->is_active) {
            return [false, 'This coupon is currently inactive.'];
        }

        if ($this->starts_at && $this->starts_at->isFuture()) {
            return [false, 'This coupon is not active yet.'];
        }

        if ($this->expires_at && $this->expires_at->isPast()) {
            return [false, 'This coupon has expired.'];
        }

        if ($this->usage_limit !== null && $this->used_count >= $this->usage_limit) {
            return [false, 'This coupon has reached its usage limit.'];
        }

        if ($subtotalPaise < $this->min_order_paise) {
            $minInr = number_format($this->min_order_paise / 100, 0);
            return [false, "Minimum order of ₹{$minInr} required for this coupon."];
        }

        return [true, null];
    }

    public function calculateDiscountPaise(int $subtotalPaise): int
    {
        [$valid] = $this->isValidForSubtotal($subtotalPaise);
        if (! $valid || $subtotalPaise <= 0) {
            return 0;
        }

        $discount = $this->discount_type === 'percent'
            ? (int) floor(($subtotalPaise * $this->discount_value) / 100)
            : $this->discount_value;

        if ($this->max_discount_paise !== null) {
            $discount = min($discount, $this->max_discount_paise);
        }

        return min($discount, $subtotalPaise);
    }
}
