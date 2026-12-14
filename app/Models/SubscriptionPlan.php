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
        'original_price_paise',
        'billing_interval',
        'duration_days',
        'download_limit',
        'daily_download_limit',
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
            'original_price_paise' => 'integer',
            'duration_days' => 'integer',
            'download_limit' => 'integer',
            'daily_download_limit' => 'integer',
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

    public function savingsPaise(): int
    {
        $original = (int) ($this->original_price_paise ?? 0);
        if ($original <= $this->billing_price_paise) {
            return 0;
        }

        return $original - $this->billing_price_paise;
    }

    public function discountPercent(): int
    {
        $original = (int) ($this->original_price_paise ?? 0);
        if ($original <= $this->billing_price_paise || $original <= 0) {
            return 0;
        }

        return (int) round((($original - $this->billing_price_paise) / $original) * 100);
    }

    public function resolvedDurationDays(): ?int
    {
        $explicit = $this->duration_days ?? null;
        if (is_int($explicit) && $explicit > 0) {
            return $explicit;
        }

        return match ($this->billing_interval) {
            'monthly' => 30,
            'yearly' => 365,
            default => null,
        };
    }

    public function resolvedDailyLimit(): int
    {
        return max(0, (int) ($this->daily_download_limit ?? 0));
    }

    public function toShowcasePayload(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'billing_price_paise' => $this->billing_price_paise,
            'original_price_paise' => $this->original_price_paise,
            'discount_percent' => $this->discountPercent(),
            'savings_paise' => $this->savingsPaise(),
            'billing_interval' => $this->billing_interval,
            'duration_days' => $this->resolvedDurationDays(),
            'download_limit' => $this->download_limit,
            'daily_download_limit' => $this->resolvedDailyLimit(),
            'quota_reset_interval' => $this->quota_reset_interval,
            'features' => $this->features ?? [],
            'is_featured' => $this->is_featured,
        ];
    }
}
