<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SubscriptionPlan extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'description',
        'billing_price_paise',
        'billing_interval',
        'download_limit',
        'quota_reset_interval',
        'features',
        'status',
        'is_featured',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'billing_price_paise' => 'integer',
            'download_limit' => 'integer',
            'features' => 'array',
            'is_featured' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', 'active')->orderBy('sort_order')->orderBy('billing_price_paise');
    }

    public function isUnlimited(): bool
    {
        return $this->download_limit === 0;
    }

    public function isFreePlan(): bool
    {
        return $this->billing_interval === 'free' || $this->billing_price_paise === 0;
    }
}
