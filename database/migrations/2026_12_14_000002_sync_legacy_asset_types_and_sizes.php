<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $map = [
            'audio_pack' => 'music',
            'audio' => 'music',
            'psd' => 'graphic_template',
            'design_template' => 'graphic_template',
            'preset' => 'lightroom_preset',
        ];

        foreach ($map as $legacyType => $assetType) {
            DB::table('products')
                ->where('product_type', $legacyType)
                ->where('asset_type', 'other')
                ->update(['asset_type' => $assetType]);
        }

        DB::table('products')
            ->where('access_type', 'free')
            ->where('is_free', false)
            ->update(['is_free' => true]);

        DB::table('products')
            ->where('is_free', true)
            ->where('access_type', '!=', 'free')
            ->update(['access_type' => 'free']);

        $fileSizes = DB::table('product_files')
            ->where('is_active', true)
            ->selectRaw('product_id, SUM(size_bytes) as total_bytes')
            ->groupBy('product_id')
            ->get();

        foreach ($fileSizes as $row) {
            DB::table('products')
                ->where('id', $row->product_id)
                ->where('downloadable_file_size_bytes', 0)
                ->update(['downloadable_file_size_bytes' => (int) $row->total_bytes]);
        }
    }

    public function down(): void
    {
        // Data backfill migration; no destructive rollback required.
    }
};
