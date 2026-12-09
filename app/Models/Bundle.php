<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Bundle extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'title',
        'slug',
        'short_description',
        'full_description',
        'thumbnail_path',
        'price_paise',
        'sale_price_paise',
        'license_type',
        'license_terms',
        'status',
        'is_featured',
        'is_demo',
        'sales_count',
    ];

    protected function casts(): array
    {
        return [
            'price_paise' => 'integer',
            'sale_price_paise' => 'integer',
            'is_featured' => 'boolean',
            'is_demo' => 'boolean',
            'sales_count' => 'integer',
        ];
    }

    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'bundle_product')
            ->withPivot('sort_order')
            ->orderBy('bundle_product.sort_order');
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', 'published');
    }

    public function effectivePricePaise(): int
    {
        if ($this->sale_price_paise !== null && $this->sale_price_paise < $this->price_paise) {
            return $this->sale_price_paise;
        }

        return $this->price_paise;
    }

    public function combinedProductsValuePaise(): int
    {
        return (int) $this->products->sum(fn (Product $product) => $product->effectivePricePaise());
    }
}
