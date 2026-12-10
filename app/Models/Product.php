<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'category_id',
        'title',
        'slug',
        'short_description',
        'full_description',
        'product_type',
        'file_format',
        'compatible_software',
        'software_requirements',
        'tags',
        'price_paise',
        'sale_price_paise',
        'is_free',
        'license_type',
        'license_terms',
        'thumbnail_path',
        'preview_type',
        'video_preview_url',
        'live_preview_url',
        'preview_media',
        'status',
        'published_at',
        'scheduled_for',
        'is_featured',
        'is_demo',
        'version',
        'download_count',
        'sales_count',
    ];

    protected function casts(): array
    {
        return [
            'compatible_software' => 'array',
            'tags' => 'array',
            'preview_media' => 'array',
            'price_paise' => 'integer',
            'sale_price_paise' => 'integer',
            'is_free' => 'boolean',
            'is_featured' => 'boolean',
            'is_demo' => 'boolean',
            'published_at' => 'datetime',
            'scheduled_for' => 'datetime',
            'download_count' => 'integer',
            'sales_count' => 'integer',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function files(): HasMany
    {
        return $this->hasMany(ProductFile::class)->orderBy('sort_order')->orderBy('id');
    }

    public function activeFiles(): HasMany
    {
        return $this->hasMany(ProductFile::class)->where('is_active', true)->orderBy('sort_order')->orderBy('id');
    }

    public function bundles(): BelongsToMany
    {
        return $this->belongsToMany(Bundle::class, 'bundle_product')->withPivot('sort_order');
    }

    public function entitlements(): HasMany
    {
        return $this->hasMany(Entitlement::class);
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where(function (Builder $q) {
            $q->where('status', 'published')
                ->orWhere(function (Builder $sq) {
                    $sq->where('status', 'scheduled')
                        ->whereNotNull('scheduled_for')
                        ->where('scheduled_for', '<=', now());
                });
        });
    }

    public function isLiveOnStorefront(): bool
    {
        if ($this->trashed()) {
            return false;
        }

        if ($this->status === 'published') {
            return true;
        }

        return $this->status === 'scheduled'
            && $this->scheduled_for !== null
            && $this->scheduled_for->lte(now());
    }

    public function effectivePricePaise(): int
    {
        if ($this->is_free) {
            return 0;
        }

        if ($this->sale_price_paise !== null && $this->sale_price_paise < $this->price_paise) {
            return $this->sale_price_paise;
        }

        return $this->price_paise;
    }

    public function totalSizeBytes(): int
    {
        return (int) $this->activeFiles()->sum('size_bytes');
    }

    public function hasSalesOrEntitlements(): bool
    {
        return $this->sales_count > 0 || $this->entitlements()->exists();
    }
}
