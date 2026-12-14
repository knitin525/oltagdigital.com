<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            if (! Schema::hasColumn('products', 'asset_type')) {
                $table->string('asset_type', 50)->default('other')->after('product_type');
                $table->index('asset_type');
            }
            if (! Schema::hasColumn('products', 'access_type')) {
                $table->string('access_type', 20)->default('subscription')->after('is_free');
                $table->index('access_type');
            }
            if (! Schema::hasColumn('products', 'metadata')) {
                $table->json('metadata')->nullable()->after('tags');
            }
            if (! Schema::hasColumn('products', 'downloadable_file_size_bytes')) {
                $table->unsignedBigInteger('downloadable_file_size_bytes')->default(0)->after('file_format');
            }
            if (! Schema::hasColumn('products', 'thumbnail_source')) {
                $table->string('thumbnail_source', 30)->nullable()->after('thumbnail_path');
            }
            if (! Schema::hasColumn('products', 'thumbnail_generated_at')) {
                $table->timestamp('thumbnail_generated_at')->nullable()->after('thumbnail_source');
            }
        });

        // Make descriptions optional for minimal product creation form
        Schema::table('products', function (Blueprint $table) {
            $table->string('short_description', 500)->nullable()->change();
            $table->longText('full_description')->nullable()->change();
            $table->string('file_format', 120)->nullable()->change();
        });

        // Backfill existing products safely without converting paid products to free
        DB::table('products')->where('is_free', true)->update(['access_type' => 'free']);
        DB::table('products')->where('is_free', false)->update(['access_type' => 'subscription']);

        $typeMap = [
            'design_template' => 'graphic_template',
            'video_template' => 'video_template',
            'audio' => 'music',
            'ebook' => 'other',
            'ui_kit' => 'ui_kit',
            'font' => 'font',
            'photo' => 'photo',
            'vector' => 'vector',
            'illustration' => 'illustration',
            'video_footage' => 'video_footage',
            'motion_graphics' => 'motion_graphics',
            'sound_effect' => 'sound_effect',
            'presentation' => 'presentation',
            'website_template' => 'website_template',
            '3d_model' => '3d_model',
            'mockup' => 'mockup',
            'photoshop_action' => 'photoshop_action',
            'lightroom_preset' => 'lightroom_preset',
        ];

        foreach ($typeMap as $old => $new) {
            DB::table('products')
                ->where('product_type', $old)
                ->update(['asset_type' => $new]);
        }

        // Backfill downloadable_file_size_bytes from active product_files
        $fileSizes = DB::table('product_files')
            ->where('is_active', true)
            ->selectRaw('product_id, SUM(size_bytes) as total_bytes')
            ->groupBy('product_id')
            ->get();

        foreach ($fileSizes as $row) {
            DB::table('products')
                ->where('id', $row->product_id)
                ->update(['downloadable_file_size_bytes' => (int) $row->total_bytes]);
        }

        if (! Schema::hasTable('subscription_plans')) {
            Schema::create('subscription_plans', function (Blueprint $table) {
                $table->id();
                $table->string('name', 100);
                $table->string('slug', 120)->unique();
                $table->text('description')->nullable();
                $table->unsignedBigInteger('billing_price_paise')->default(0);
                $table->string('billing_interval', 20)->default('monthly'); // monthly, yearly, lifetime, free
                $table->unsignedInteger('download_limit')->default(10); // 0 = unlimited
                $table->string('quota_reset_interval', 20)->default('monthly'); // monthly, yearly, never
                $table->json('features')->nullable();
                $table->string('status', 20)->default('active'); // active, inactive
                $table->boolean('is_featured')->default(false);
                $table->unsignedInteger('sort_order')->default(0);
                $table->timestamps();

                $table->index(['status', 'sort_order']);
            });
        }

        if (! Schema::hasTable('subscriptions')) {
            Schema::create('subscriptions', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->foreignId('subscription_plan_id')->constrained()->restrictOnDelete();
                $table->string('status', 20)->default('active'); // active, cancelled, expired, pending
                $table->timestamp('starts_at');
                $table->timestamp('ends_at')->nullable();
                $table->timestamp('current_period_start');
                $table->timestamp('current_period_end')->nullable();
                $table->timestamp('cancelled_at')->nullable();
                $table->string('razorpay_subscription_id', 100)->nullable()->index();
                $table->string('razorpay_order_id', 100)->nullable()->index();
                $table->string('razorpay_payment_id', 100)->nullable()->index();
                $table->unsignedBigInteger('amount_paid_paise')->default(0);
                $table->string('currency', 10)->default('INR');
                $table->boolean('auto_renew')->default(true);
                $table->json('metadata')->nullable();
                $table->timestamps();

                $table->index(['user_id', 'status']);
                $table->index(['status', 'ends_at']);
            });
        }

        if (! Schema::hasTable('subscription_usages')) {
            Schema::create('subscription_usages', function (Blueprint $table) {
                $table->id();
                $table->foreignId('subscription_id')->constrained()->cascadeOnDelete();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->timestamp('period_start');
                $table->timestamp('period_end')->nullable();
                $table->unsignedInteger('downloads_used')->default(0);
                $table->unsignedInteger('download_limit')->default(0);
                $table->timestamps();

                $table->unique(['subscription_id', 'period_start'], 'sub_usage_period_unique');
                $table->index(['user_id', 'period_start']);
            });
        }

        Schema::table('download_logs', function (Blueprint $table) {
            if (! Schema::hasColumn('download_logs', 'subscription_id')) {
                $table->foreignId('subscription_id')->nullable()->after('order_id')->constrained()->nullOnDelete();
            }
            if (! Schema::hasColumn('download_logs', 'access_type')) {
                $table->string('access_type', 20)->default('subscription')->after('subscription_id');
            }
            if (! Schema::hasColumn('download_logs', 'credits_deducted')) {
                $table->unsignedTinyInteger('credits_deducted')->default(0)->after('access_type');
            }
            if (! Schema::hasColumn('download_logs', 'file_size_bytes')) {
                $table->unsignedBigInteger('file_size_bytes')->default(0)->after('credits_deducted');
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'order_type')) {
                $table->string('order_type', 20)->default('product')->after('order_number');
            }
            if (! Schema::hasColumn('orders', 'subscription_plan_id')) {
                $table->foreignId('subscription_plan_id')->nullable()->after('order_type')->constrained()->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'subscription_plan_id')) {
                $table->dropConstrainedForeignId('subscription_plan_id');
            }
            if (Schema::hasColumn('orders', 'order_type')) {
                $table->dropColumn('order_type');
            }
        });

        Schema::table('download_logs', function (Blueprint $table) {
            if (Schema::hasColumn('download_logs', 'subscription_id')) {
                $table->dropConstrainedForeignId('subscription_id');
            }
            foreach (['access_type', 'credits_deducted', 'file_size_bytes'] as $col) {
                if (Schema::hasColumn('download_logs', $col)) {
                    $table->dropColumn($col);
                }
            }
        });

        Schema::dropIfExists('subscription_usages');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('subscription_plans');

        Schema::table('products', function (Blueprint $table) {
            foreach (['asset_type', 'access_type', 'metadata', 'downloadable_file_size_bytes', 'thumbnail_source', 'thumbnail_generated_at'] as $col) {
                if (Schema::hasColumn('products', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
