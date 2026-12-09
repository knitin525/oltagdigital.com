<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class HomepageCollection extends Model
{
    protected $fillable = [
        'title',
        'slug',
        'subtitle',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'homepage_collection_product')
            ->withPivot('sort_order')
            ->orderBy('homepage_collection_product.sort_order');
    }
}
