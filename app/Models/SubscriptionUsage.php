<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SubscriptionUsage extends Model
{
    protected $fillable = [
        'subscription_id',
        'user_id',
        'period_start',
        'period_end',
        'downloads_used',
        'download_limit',
    ];

    protected function casts(): array
    {
        return [
            'period_start' => 'datetime',
            'period_end' => 'datetime',
            'downloads_used' => 'integer',
            'download_limit' => 'integer',
        ];
    }

    public function subscription(): BelongsTo
    {
        return $this->belongsTo(Subscription::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function remainingDownloads(): ?int
    {
        if ($this->download_limit === 0) {
            return null; // Unlimited
        }

        return max(0, $this->download_limit - $this->downloads_used);
    }

    public function hasRemainingQuota(): bool
    {
        if ($this->download_limit === 0) {
            return true;
        }

        return $this->downloads_used < $this->download_limit;
    }
}
