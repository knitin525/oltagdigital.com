<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_files', function (Blueprint $table) {
            $table->string('storage_driver', 30)->default('local')->after('storage_path');
            $table->string('external_file_id', 255)->nullable()->after('storage_driver');
            $table->text('external_url')->nullable()->after('external_file_id');
        });
    }

    public function down(): void
    {
        Schema::table('product_files', function (Blueprint $table) {
            $table->dropColumn(['storage_driver', 'external_file_id', 'external_url']);
        });
    }
};
