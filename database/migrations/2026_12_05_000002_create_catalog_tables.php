<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->string('icon', 50)->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('short_description', 500);
            $table->longText('full_description');
            $table->string('product_type', 40)->default('design_template');
            $table->string('file_format', 120);
            $table->json('compatible_software')->nullable();
            $table->text('software_requirements')->nullable();
            $table->json('tags')->nullable();
            $table->unsignedBigInteger('price_paise')->default(0);
            $table->unsignedBigInteger('sale_price_paise')->nullable();
            $table->boolean('is_free')->default(false);
            $table->string('license_type', 40)->default('commercial');
            $table->text('license_terms')->nullable();
            $table->string('thumbnail_path')->nullable();
            $table->string('preview_type', 20)->default('gallery');
            $table->json('preview_media')->nullable();
            $table->string('status', 20)->default('draft');
            $table->timestamp('published_at')->nullable();
            $table->timestamp('scheduled_for')->nullable();
            $table->boolean('is_featured')->default(false);
            $table->boolean('is_demo')->default(false);
            $table->string('version', 40)->default('1.0.0');
            $table->unsignedBigInteger('download_count')->default(0);
            $table->unsignedBigInteger('sales_count')->default(0);
            $table->softDeletes();
            $table->timestamps();

            $table->index(['status', 'published_at']);
            $table->index(['is_featured', 'status']);
            $table->index('product_type');
        });

        Schema::create('product_files', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->string('original_name');
            $table->string('display_name');
            $table->string('storage_path');
            $table->string('mime_type', 120)->nullable();
            $table->unsignedBigInteger('size_bytes')->default(0);
            $table->string('version', 40)->default('1.0.0');
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['product_id', 'is_active']);
        });

        Schema::create('bundles', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('short_description', 500);
            $table->longText('full_description');
            $table->string('thumbnail_path')->nullable();
            $table->unsignedBigInteger('price_paise')->default(0);
            $table->unsignedBigInteger('sale_price_paise')->nullable();
            $table->string('license_type', 40)->default('commercial');
            $table->text('license_terms')->nullable();
            $table->string('status', 20)->default('draft');
            $table->boolean('is_featured')->default(false);
            $table->boolean('is_demo')->default(false);
            $table->unsignedBigInteger('sales_count')->default(0);
            $table->softDeletes();
            $table->timestamps();

            $table->index(['status', 'is_featured']);
        });

        Schema::create('bundle_product', function (Blueprint $table) {
            $table->id();
            $table->foreignId('bundle_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('sort_order')->default(0);
            $table->unique(['bundle_id', 'product_id']);
        });

        Schema::create('coupons', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();
            $table->string('description')->nullable();
            $table->string('discount_type', 20)->default('percent');
            $table->unsignedBigInteger('discount_value');
            $table->unsignedBigInteger('min_order_paise')->default(0);
            $table->unsignedBigInteger('max_discount_paise')->nullable();
            $table->unsignedInteger('usage_limit')->nullable();
            $table->unsignedInteger('used_count')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('homepage_collections', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('subtitle')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('homepage_collection_product', function (Blueprint $table) {
            $table->id();
            $table->foreignId('homepage_collection_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('sort_order')->default(0);
            $table->unique(['homepage_collection_id', 'product_id'], 'hc_product_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('homepage_collection_product');
        Schema::dropIfExists('homepage_collections');
        Schema::dropIfExists('coupons');
        Schema::dropIfExists('bundle_product');
        Schema::dropIfExists('bundles');
        Schema::dropIfExists('product_files');
        Schema::dropIfExists('products');
        Schema::dropIfExists('categories');
    }
};
