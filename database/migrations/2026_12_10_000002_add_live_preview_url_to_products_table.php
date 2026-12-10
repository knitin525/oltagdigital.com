<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('products', 'live_preview_url')) {
            Schema::table('products', function (Blueprint $table): void {
                $table->string('live_preview_url', 2048)->nullable()->after('video_preview_url');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('products', 'live_preview_url')) {
            Schema::table('products', function (Blueprint $table): void {
                $table->dropColumn('live_preview_url');
            });
        }
    }
};
