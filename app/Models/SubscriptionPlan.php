<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Schema;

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

    public function resolvedOriginalPricePaise(): ?int
    {
        $original = (int) ($this->original_price_paise ?? 0);
        if ($original > $this->billing_price_paise) {
            return $original;
        }

        if ($this->slug === 'full-subscription-monthly' && $this->billing_price_paise === 54900) {
            return 99900;
        }

        return null;
    }

    public function savingsPaise(): int
    {
        $original = $this->resolvedOriginalPricePaise() ?? 0;
        if ($original <= $this->billing_price_paise) {
            return 0;
        }

        return $original - $this->billing_price_paise;
    }

    public function discountPercent(): int
    {
        $original = $this->resolvedOriginalPricePaise() ?? 0;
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
        $explicit = max(0, (int) ($this->daily_download_limit ?? 0));
        if ($explicit > 0) {
            return $explicit;
        }

        if ($this->slug === 'starter-monthly' || ($this->billing_price_paise === 19900 && $this->download_limit === 0)) {
            return 5;
        }

        return 0;
    }

    public function toShowcasePayload(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'billing_price_paise' => $this->billing_price_paise,
            'original_price_paise' => $this->resolvedOriginalPricePaise(),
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

    public static function ensureDefaultStarterPlanExists(): void
    {
        if (app()->runningUnitTests()) {
            return;
        }

        if (self::query()->where('slug', 'starter-monthly')->exists()
            || self::query()->where('billing_price_paise', 19900)->exists()) {
            return;
        }

        self::createStarterMonthlyPlan();

        self::query()
            ->where('slug', 'full-subscription-monthly')
            ->where('sort_order', '<', 2)
            ->update(['sort_order' => 2]);
    }

    public static function createStarterMonthlyPlan(): self
    {
        $attrs = [
            'name' => 'Starter Plan',
            'slug' => 'starter-monthly',
            'description' => '5 assets per day across 30 full calendar days.',
            'billing_price_paise' => 19900,
            'billing_interval' => 'monthly',
            'download_limit' => 0,
            'quota_reset_interval' => 'monthly',
            'features' => [
                '5 assets per day (resets daily)',
                'Full 30 calendar days subscription period',
                'Templates, vectors, audio, photos & fonts included',
                'Commercial licence on all downloads',
            ],
            'status' => 'active',
            'is_featured' => false,
            'sort_order' => 1,
        ];
        if (Schema::hasColumn('subscription_plans', 'duration_days')) {
            $attrs['duration_days'] = 30;
        }
        if (Schema::hasColumn('subscription_plans', 'daily_download_limit')) {
            $attrs['daily_download_limit'] = 5;
        }

        return self::create($attrs);
    }

    public static function createFullMonthlyPlan(): self
    {
        $attrs = [
            'name' => 'Full Subscription',
            'slug' => 'full-subscription-monthly',
            'description' => 'Complete all-access creative library pass for 30 exact calendar days.',
            'billing_price_paise' => 54900,
            'billing_interval' => 'monthly',
            'download_limit' => 0,
            'quota_reset_interval' => 'monthly',
            'features' => [
                'Full 30 calendar days unlimited access',
                'All Video Templates, Footage, WAV Audio & SFX',
                'Vectors, Design Kits, Fonts, UI Kits & 3D Assets',
                'Commercial client licence & instant PDF invoices',
            ],
            'status' => 'active',
            'is_featured' => true,
            'sort_order' => 2,
        ];
        if (Schema::hasColumn('subscription_plans', 'original_price_paise')) {
            $attrs['original_price_paise'] = 99900;
        }
        if (Schema::hasColumn('subscription_plans', 'duration_days')) {
            $attrs['duration_days'] = 30;
        }
        if (Schema::hasColumn('subscription_plans', 'daily_download_limit')) {
            $attrs['daily_download_limit'] = 0;
        }

        return self::create($attrs);
    }
}
