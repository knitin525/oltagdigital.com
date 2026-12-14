<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    protected $fillable = [
        'order_number',
        'order_type',
        'subscription_plan_id',
        'user_id',
        'customer_name',
        'customer_email',
        'customer_phone',
        'subtotal_paise',
        'discount_paise',
        'total_paise',
        'currency',
        'coupon_id',
        'coupon_code',
        'status',
        'payment_provider',
        'razorpay_order_id',
        'razorpay_payment_id',
        'razorpay_signature',
        'paid_at',
        'refunded_at',
        'failure_reason',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'subtotal_paise' => 'integer',
            'discount_paise' => 'integer',
            'total_paise' => 'integer',
            'paid_at' => 'datetime',
            'refunded_at' => 'datetime',
            'metadata' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function coupon(): BelongsTo
    {
        return $this->belongsTo(Coupon::class);
    }

    public function subscriptionPlan(): BelongsTo
    {
        return $this->belongsTo(SubscriptionPlan::class, 'subscription_plan_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function entitlements(): HasMany
    {
        return $this->hasMany(Entitlement::class);
    }

    public function isPaid(): bool
    {
        return $this->status === 'paid';
    }
}
