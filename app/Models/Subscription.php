<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subscription extends Model
{
    protected $fillable = [
        'user_id',
        'subscription_plan_id',
        'status',
        'starts_at',
        'ends_at',
        'current_period_start',
        'current_period_end',
        'cancelled_at',
        'razorpay_subscription_id',
        'razorpay_order_id',
        'razorpay_payment_id',
        'amount_paid_paise',
        'currency',
        'auto_renew',
        'metadata',
    ];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'current_period_start' => 'datetime',
            'current_period_end' => 'datetime',
            'cancelled_at' => 'datetime',
            'amount_paid_paise' => 'integer',
            'auto_renew' => 'boolean',
            'metadata' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(SubscriptionPlan::class, 'subscription_plan_id');
    }

    public function usages(): HasMany
    {
        return $this->hasMany(SubscriptionUsage::class);
    }

    public function downloadLogs(): HasMany
    {
        return $this->hasMany(DownloadLog::class);
    }

    /**
     * A subscription is currently usable if:
     * - status is 'active' and (ends_at is null or ends_at > now), OR
     * - status is 'cancelled' and ends_at is in the future (retains access until effective expiry date).
     */
    public function scopeUsable(Builder $query): Builder
    {
        return $query->where(function (Builder $q) {
            $q->whereIn('status', ['active', 'cancelled'])
                ->where(function (Builder $dateQ) {
                    $dateQ->whereNull('ends_at')
                        ->orWhere('ends_at', '>', now());
                });
        });
    }

    public function isUsable(): bool
    {
        if (! in_array($this->status, ['active', 'cancelled'], true)) {
            return false;
        }

        if ($this->ends_at !== null && $this->ends_at->lte(now())) {
            return false;
        }

        return true;
    }

    public function isExpired(): bool
    {
        return $this->status === 'expired'
            || ($this->ends_at !== null && $this->ends_at->lte(now()));
    }
}
