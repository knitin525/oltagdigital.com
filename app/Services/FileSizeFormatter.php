<?php

namespace App\Services;

class FileSizeFormatter
{
    /**
     * Format byte size into human-readable decimal units (KB, MB, GB, TB).
     * Returns "File size unavailable" when bytes are missing or zero.
     */
    public static function format(?int $bytes): string
    {
        if ($bytes === null || $bytes <= 0) {
            return 'File size unavailable';
        }

        if ($bytes < 1024) {
            return $bytes.' B';
        }

        $units = ['KB', 'MB', 'GB', 'TB'];
        $value = $bytes / 1024;
        $unitIndex = 0;

        while ($value >= 1024 && $unitIndex < count($units) - 1) {
            $value /= 1024;
            $unitIndex++;
        }

        $decimals = $value >= 100 ? 0 : 1;

        return number_format($value, $decimals).' '.$units[$unitIndex];
    }
}
