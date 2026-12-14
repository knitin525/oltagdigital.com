<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteSetting extends Model
{
    protected $fillable = [
        'key',
        'value',
    ];

    public static function getValue(string $key, ?string $default = null): ?string
    {
        return static::query()->where('key', $key)->value('value') ?? $default;
    }

    public static function setValue(string $key, ?string $value): void
    {
        static::query()->updateOrCreate(['key' => $key], ['value' => $value]);
    }

    public static function getSupportSettings(): array
    {
        $rows = static::query()->pluck('value', 'key')->all();

        return [
            'support_email' => $rows['support_email'] ?? 'support@oltagdigital.in',
            'support_phone' => $rows['support_phone'] ?? '+91 98765 43210',
            'support_whatsapp' => $rows['support_whatsapp'] ?? '+91 98765 43210',
            'support_hours' => $rows['support_hours'] ?? 'Mon–Sat, 10:00 AM – 7:00 PM IST',
            'announcement_text' => $rows['announcement_text'] ?? 'All-access digital creative plans — download templates, videos, vectors, audio & more!',
            'refund_policy_summary' => $rows['refund_policy_summary'] ?? 'Because digital assets are delivered immediately, refunds apply only if files are corrupt or materially different from the listing and unresolved by support within 48 hours.',
        ];
    }
}
