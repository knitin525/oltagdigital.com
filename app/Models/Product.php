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
        'asset_type',
        'file_format',
        'downloadable_file_size_bytes',
        'compatible_software',
        'software_requirements',
        'tags',
        'metadata',
        'price_paise',
        'sale_price_paise',
        'is_free',
        'access_type',
        'license_type',
        'license_terms',
        'thumbnail_path',
        'thumbnail_source',
        'thumbnail_generated_at',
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
            'metadata' => 'array',
            'preview_media' => 'array',
            'price_paise' => 'integer',
            'sale_price_paise' => 'integer',
            'downloadable_file_size_bytes' => 'integer',
            'is_free' => 'boolean',
            'is_featured' => 'boolean',
            'is_demo' => 'boolean',
            'published_at' => 'datetime',
            'scheduled_for' => 'datetime',
            'thumbnail_generated_at' => 'datetime',
            'download_count' => 'integer',
            'sales_count' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Product $product): void {
            $attributes = $product->getAttributes();
            if (! array_key_exists('access_type', $attributes) || $attributes['access_type'] === null || $attributes['access_type'] === '') {
                $product->access_type = $product->is_free ? 'free' : 'subscription';
            } else {
                $product->is_free = $product->access_type === 'free';
            }
        });

        static::updating(function (Product $product): void {
            if ($product->isDirty('access_type') && ! $product->isDirty('is_free')) {
                $product->is_free = $product->access_type === 'free';
            } elseif ($product->isDirty('is_free') && ! $product->isDirty('access_type')) {
                $product->access_type = $product->is_free ? 'free' : 'subscription';
            }
        });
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

    public function isFreeAccess(): bool
    {
        return $this->access_type === 'free' || ($this->access_type === null && $this->is_free);
    }

    public function requiresSubscription(): bool
    {
        return ! $this->isFreeAccess();
    }

    public function effectivePricePaise(): int
    {
        return 0;
    }

    public function totalSizeBytes(): int
    {
        if ($this->relationLoaded('activeFiles')) {
            return (int) $this->activeFiles->sum('size_bytes');
        }

        if ($this->downloadable_file_size_bytes > 0) {
            return (int) $this->downloadable_file_size_bytes;
        }

        return (int) $this->activeFiles()->sum('size_bytes');
    }

    public function syncFileSizeCache(): int
    {
        $total = (int) $this->activeFiles()->sum('size_bytes');
        $this->forceFill(['downloadable_file_size_bytes' => $total])->saveQuietly();

        return $total;
    }

    public function hasSalesOrEntitlements(): bool
    {
        return $this->sales_count > 0 || $this->entitlements()->exists();
    }
}
