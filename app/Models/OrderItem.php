<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItem extends Model
{
    protected $fillable = [
        'order_id',
        'item_type',
        'item_id',
        'title_snapshot',
        'unit_price_paise',
        'license_type_snapshot',
        'bundle_product_ids',
    ];

    protected function casts(): array
    {
        return [
            'unit_price_paise' => 'integer',
            'bundle_product_ids' => 'array',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
