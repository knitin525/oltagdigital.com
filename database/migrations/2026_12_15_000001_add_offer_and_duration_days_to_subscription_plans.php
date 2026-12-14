<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('subscription_plans')) {
            return;
        }

        Schema::table('subscription_plans', function (Blueprint $table) {
            if (! Schema::hasColumn('subscription_plans', 'original_price_paise')) {
                $table->unsignedBigInteger('original_price_paise')->nullable()->after('billing_price_paise');
            }
            if (! Schema::hasColumn('subscription_plans', 'duration_days')) {
                $table->unsignedInteger('duration_days')->nullable()->after('billing_interval');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('subscription_plans')) {
            return;
        }

        Schema::table('subscription_plans', function (Blueprint $table) {
            foreach (['original_price_paise', 'duration_days'] as $column) {
                if (Schema::hasColumn('subscription_plans', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
