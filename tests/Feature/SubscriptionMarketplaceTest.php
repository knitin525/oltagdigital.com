<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductFile;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Services\FileSizeFormatter;
use App\Services\SubscriptionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class SubscriptionMarketplaceTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $customer;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->customer = User::factory()->create(['role' => 'customer']);
        $this->category = Category::create([
            'name' => 'Video Transitions',
            'slug' => 'video-transitions',
            'is_active' => true,
        ]);
    }

    public function test_free_product_downloads_without_subscription_and_does_not_deduct_paid_quota(): void
    {
        $product = Product::create([
            'category_id' => $this->category->id,
            'title' => 'Free LUT Pack',
            'slug' => 'free-lut-pack',
            'product_type' => 'photo',
            'asset_type' => 'photo',
            'file_format' => 'PNG',
            'access_type' => 'free',
            'is_free' => true,
            'status' => 'published',
            'published_at' => now(),
        ]);

        Storage::disk('local')->put('downloads/free.png', str_repeat('A', 2048));
        $file = ProductFile::create([
            'product_id' => $product->id,
            'original_name' => 'free.png',
            'display_name' => 'free.png',
            'storage_path' => 'downloads/free.png',
            'storage_driver' => 'local',
            'mime_type' => 'image/png',
            'size_bytes' => 2048,
            'is_active' => true,
        ]);
        $product->syncFileSizeCache();

        // Guest can request free download
        $res = $this->postJson("/products/{$product->id}/download");
        $res->assertOk()->assertJsonStructure(['download_url']);

        // Logged-in subscriber with quota=1 downloads free asset -> quota remains 1!
        $plan = SubscriptionPlan::create([
            'name' => 'Basic',
            'slug' => 'basic',
            'billing_price_paise' => 49900,
            'billing_interval' => 'monthly',
            'download_limit' => 1,
            'quota_reset_interval' => 'monthly',
            'status' => 'active',
        ]);
        app(SubscriptionService::class)->activatePlanForUser($this->customer, $plan);

        $signedUrl = URL::temporarySignedRoute('downloads.free-file', now()->addMinutes(5), [
            'product' => $product->id,
            'file' => $file->id,
        ]);

        $this->actingAs($this->customer)->get($signedUrl)->assertOk();

        $quota = app(SubscriptionService::class)->getUserQuotaSummary($this->customer);
        $this->assertEquals(0, $quota['downloads_used']);
        $this->assertEquals(1, $quota['downloads_remaining']);
        $this->assertDatabaseHas('download_logs', [
            'user_id' => $this->customer->id,
            'product_id' => $product->id,
            'access_type' => 'free',
            'credits_deducted' => 0,
        ]);
    }

    public function test_subscription_product_is_blocked_for_non_subscribers_and_enforces_quota(): void
    {
        $product = Product::create([
            'category_id' => $this->category->id,
            'title' => 'Plastic Transitions',
            'slug' => 'plastic-transitions',
            'product_type' => 'video_template',
            'asset_type' => 'video_template',
            'file_format' => 'AEP, MP4',
            'access_type' => 'subscription',
            'is_free' => false,
            'status' => 'published',
            'published_at' => now(),
        ]);

        Storage::disk('local')->put('downloads/plastic.zip', str_repeat('Z', 10240));
        $file = ProductFile::create([
            'product_id' => $product->id,
            'original_name' => 'plastic.zip',
            'display_name' => 'plastic.zip',
            'storage_path' => 'downloads/plastic.zip',
            'storage_driver' => 'local',
            'mime_type' => 'application/zip',
            'size_bytes' => 10240,
            'is_active' => true,
        ]);
        $product->syncFileSizeCache();

        // Non-subscriber blocked
        $this->actingAs($this->customer)
            ->postJson("/products/{$product->id}/download")
            ->assertStatus(403);

        // Even with a valid signed URL, non-subscriber cannot bypass
        $signedUrl = URL::temporarySignedRoute('downloads.file', now()->addMinutes(5), [
            'product' => $product->id,
            'file' => $file->id,
        ]);
        $this->actingAs($this->customer)->get($signedUrl)->assertStatus(403);

        // Activate plan with limit = 1
        $plan = SubscriptionPlan::create([
            'name' => 'Starter',
            'slug' => 'starter',
            'billing_price_paise' => 29900,
            'billing_interval' => 'monthly',
            'download_limit' => 1,
            'quota_reset_interval' => 'monthly',
            'status' => 'active',
        ]);
        app(SubscriptionService::class)->activatePlanForUser($this->customer, $plan);

        // First download succeeds and deducts 1 credit
        $this->actingAs($this->customer)->get($signedUrl)->assertOk();

        $quota = app(SubscriptionService::class)->getUserQuotaSummary($this->customer);
        $this->assertEquals(1, $quota['downloads_used']);
        $this->assertEquals(0, $quota['downloads_remaining']);
        $this->assertTrue($quota['is_exhausted']);

        // Next download blocked once quota exhausted
        $this->actingAs($this->customer)
            ->postJson("/products/{$product->id}/download")
            ->assertStatus(403);
    }

    public function test_expired_subscription_cannot_download_subscription_assets(): void
    {
        $product = Product::create([
            'title' => 'Pro UI Kit',
            'slug' => 'pro-ui-kit',
            'asset_type' => 'ui_kit',
            'access_type' => 'subscription',
            'is_free' => false,
            'status' => 'published',
            'published_at' => now(),
        ]);

        Storage::disk('local')->put('downloads/ui.fig', 'FIGMA');
        ProductFile::create([
            'product_id' => $product->id,
            'original_name' => 'ui.fig',
            'display_name' => 'ui.fig',
            'storage_path' => 'downloads/ui.fig',
            'storage_driver' => 'local',
            'size_bytes' => 5,
            'is_active' => true,
        ]);

        $plan = SubscriptionPlan::create([
            'name' => 'Pro',
            'slug' => 'pro',
            'billing_price_paise' => 99900,
            'billing_interval' => 'monthly',
            'download_limit' => 50,
            'quota_reset_interval' => 'monthly',
            'status' => 'active',
        ]);

        Subscription::create([
            'user_id' => $this->customer->id,
            'subscription_plan_id' => $plan->id,
            'status' => 'active',
            'starts_at' => now()->subMonths(2),
            'ends_at' => now()->subDay(),
            'current_period_start' => now()->subMonth(),
            'current_period_end' => now()->subDay(),
        ]);

        $this->actingAs($this->customer)
            ->postJson("/products/{$product->id}/download")
            ->assertStatus(403);
    }

    public function test_admin_can_create_subscription_asset_with_auto_size_and_auto_thumbnail_and_no_price(): void
    {
        $image = UploadedFile::fake()->image('hero.png', 1200, 800);

        $response = $this->actingAs($this->admin)->post('/admin/products', [
            'title' => 'Studio Portrait Photo',
            'asset_type' => 'photo',
            'category_id' => $this->category->id,
            'access_type' => 'subscription',
            'status' => 'published',
            'download_files' => [$image],
            'metadata' => [
                'orientation' => 'Landscape',
            ],
        ]);

        $response->assertRedirect();

        $product = Product::where('title', 'Studio Portrait Photo')->firstOrFail();
        $this->assertEquals(0, $product->price_paise);
        $this->assertEquals('subscription', $product->access_type);
        $this->assertGreaterThan(0, $product->downloadable_file_size_bytes);
        $this->assertNotNull($product->thumbnail_path);
        $this->assertEquals('auto_image', $product->thumbnail_source);

        // Product detail page returns formatted file size and no price fields
        $page = $this->get('/products/studio-portrait-photo');
        $page->assertOk();
        $page->assertInertia(fn ($assert) => $assert
            ->component('Storefront/ProductDetail')
            ->where('product.file_size_formatted', FileSizeFormatter::format($product->downloadable_file_size_bytes))
            ->missing('product.price_paise')
            ->missing('product.sale_price_paise')
        );
    }

    public function test_subscription_plan_checkout_simulator_activates_subscription(): void
    {
        $plan = SubscriptionPlan::create([
            'name' => 'Pro Plan',
            'slug' => 'pro-plan',
            'billing_price_paise' => 99900,
            'billing_interval' => 'monthly',
            'download_limit' => 50,
            'quota_reset_interval' => 'monthly',
            'status' => 'active',
        ]);

        $createRes = $this->actingAs($this->customer)->postJson('/subscriptions/create-order', [
            'plan_id' => $plan->id,
        ]);
        $createRes->assertOk();
        $orderId = $createRes->json('razorpay_order_id');

        $verifyRes = $this->actingAs($this->customer)->postJson('/subscriptions/verify', [
            'razorpay_order_id' => $orderId,
            'razorpay_payment_id' => 'sim_pay_12345',
            'razorpay_signature' => 'simulator',
        ]);
        $verifyRes->assertOk()->assertJson(['verified' => true]);

        $quota = app(SubscriptionService::class)->getUserQuotaSummary($this->customer);
        $this->assertTrue($quota['has_active_subscription']);
        $this->assertEquals('Pro Plan', $quota['plan']['name']);
        $this->assertEquals(50, $quota['downloads_remaining']);

        // Subscription order includes OrderItem snapshot for dashboard/receipt/PDF
        $this->actingAs($this->customer)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('orders.0.items.0.item_type', 'subscription')
                ->where('orders.0.items.0.title_snapshot', 'Pro Plan Subscription (monthly)')
            );
    }

    public function test_product_is_free_flag_syncs_access_type_and_admin_dashboard_exposes_subscription_metrics(): void
    {
        $freeProduct = Product::create([
            'category_id' => $this->category->id,
            'title' => 'Synced Free Asset',
            'slug' => 'synced-free-asset',
            'product_type' => 'vector',
            'is_free' => true,
            'status' => 'published',
            'published_at' => now(),
        ]);

        $this->assertEquals('free', $freeProduct->fresh()->access_type);
        $this->assertTrue($freeProduct->fresh()->isFreeAccess());

        $this->actingAs($this->admin)
            ->get('/admin')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Dashboard')
                ->has('metrics.active_subscribers_count')
                ->has('metrics.subscription_revenue_paise')
                ->where('topProducts.0.access_type', 'free')
                ->has('topProducts.0.file_size_formatted')
            );
    }

    public function test_subscription_plan_enforces_30_calendar_days_calculates_45_percent_offer_and_provisions_fallback_checkout(): void
    {
        // Admin creates ₹999 regular / ₹549 offer monthly plan with 30 calendar days
        $this->actingAs($this->admin)->post('/admin/subscription-plans', [
            'name' => 'Full Subscription',
            'billing_price_inr' => '549',
            'original_price_inr' => '999',
            'billing_interval' => 'monthly',
            'duration_days' => 30,
            'download_limit' => 0,
            'quota_reset_interval' => 'monthly',
            'is_featured' => true,
            'status' => 'active',
        ])->assertRedirect();

        $plan = SubscriptionPlan::query()->where('slug', 'full-subscription')->firstOrFail();
        $this->assertEquals(54900, $plan->billing_price_paise);
        $this->assertEquals(99900, $plan->original_price_paise);
        $this->assertEquals(45, $plan->discountPercent());
        $this->assertEquals(45000, $plan->savingsPaise());
        $this->assertEquals(30, $plan->resolvedDurationDays());

        $this->get('/pricing')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('plans.0.billing_price_paise', 54900)
                ->where('plans.0.original_price_paise', 99900)
                ->where('plans.0.discount_percent', 45)
                ->where('plans.0.duration_days', 30)
            );

        // Activating uses exact 30 calendar days regardless of calendar month length
        $sub = app(SubscriptionService::class)->activatePlanForUser($this->customer, $plan);
        $this->assertEquals(
            30,
            (int) $sub->starts_at->copy()->startOfDay()->diffInDays($sub->ends_at->copy()->startOfDay())
        );

        // Fallback checkout when no plans exist in DB provisions ₹549 / ₹999 (45% off, 30 days) on checkout
        Subscription::query()->delete();
        SubscriptionPlan::query()->delete();

        $res = $this->actingAs($this->customer)->postJson('/subscriptions/create-order', [
            'plan_id' => 0,
        ]);
        $res->assertOk()->assertJson([
            'amount_paise' => 54900,
        ]);

        $fallbackPlan = SubscriptionPlan::query()->where('slug', 'full-subscription-monthly')->firstOrFail();
        $this->assertEquals(99900, $fallbackPlan->original_price_paise);
        $this->assertEquals(54900, $fallbackPlan->billing_price_paise);
        $this->assertEquals(30, $fallbackPlan->resolvedDurationDays());
    }

    public function test_starter_199_plan_enforces_5_files_per_day_and_excludes_free_packages(): void
    {
        // Even if a legacy ₹0 free plan exists in DB, homepage & /pricing only show paid subscription packages
        SubscriptionPlan::create([
            'name' => 'Free Starter',
            'slug' => 'free-starter',
            'billing_price_paise' => 0,
            'billing_interval' => 'free',
            'download_limit' => 5,
            'quota_reset_interval' => 'monthly',
            'status' => 'active',
        ]);

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->has('plans', 0));

        // Provision Starter ₹199 (5 files/day, 30 calendar days) via fallback checkout plan_id=-2
        $res = $this->actingAs($this->customer)->postJson('/subscriptions/create-order', [
            'plan_id' => -2,
        ]);
        $res->assertOk()->assertJson(['amount_paise' => 19900]);

        $starter = SubscriptionPlan::query()->where('slug', 'starter-monthly')->firstOrFail();
        $this->assertEquals(5, $starter->resolvedDailyLimit());
        $this->assertEquals(30, $starter->resolvedDurationDays());

        $sub = app(SubscriptionService::class)->activatePlanForUser($this->customer, $starter);

        // Create 6 paid products + 1 free product
        Storage::disk('local')->put('downloads/asset.zip', 'ZIPDATA');
        $paidProducts = [];
        for ($i = 1; $i <= 6; $i++) {
            $p = Product::create([
                'category_id' => $this->category->id,
                'title' => "Paid Asset {$i}",
                'slug' => "paid-asset-{$i}",
                'asset_type' => 'vector',
                'access_type' => 'subscription',
                'is_free' => false,
                'status' => 'published',
                'published_at' => now(),
            ]);
            ProductFile::create([
                'product_id' => $p->id,
                'original_name' => 'asset.zip',
                'display_name' => 'asset.zip',
                'storage_path' => 'downloads/asset.zip',
                'storage_driver' => 'local',
                'size_bytes' => 7,
                'is_active' => true,
            ]);
            $paidProducts[] = $p;
        }

        $freeAsset = Product::create([
            'category_id' => $this->category->id,
            'title' => 'Unlimited Free Asset',
            'slug' => 'unlimited-free-asset',
            'asset_type' => 'vector',
            'access_type' => 'free',
            'is_free' => true,
            'status' => 'published',
            'published_at' => now(),
        ]);
        ProductFile::create([
            'product_id' => $freeAsset->id,
            'original_name' => 'asset.zip',
            'display_name' => 'asset.zip',
            'storage_path' => 'downloads/asset.zip',
            'storage_driver' => 'local',
            'size_bytes' => 7,
            'is_active' => true,
        ]);

        // Download 5 different paid assets today -> succeeds
        for ($i = 0; $i < 5; $i++) {
            $file = $paidProducts[$i]->files()->firstOrFail();
            $signed = URL::temporarySignedRoute('downloads.file', now()->addMinutes(5), [
                'product' => $paidProducts[$i]->id,
                'file' => $file->id,
            ]);
            $this->actingAs($this->customer)->get($signed)->assertOk();
        }

        // 6th paid asset today is blocked by daily limit = 5
        $sixthFile = $paidProducts[5]->files()->firstOrFail();
        $sixthSigned = URL::temporarySignedRoute('downloads.file', now()->addMinutes(5), [
            'product' => $paidProducts[5]->id,
            'file' => $sixthFile->id,
        ]);
        $this->actingAs($this->customer)->get($sixthSigned)->assertStatus(403);

        $quota = app(SubscriptionService::class)->getUserQuotaSummary($this->customer);
        $this->assertEquals(5, $quota['daily_download_limit']);
        $this->assertEquals(5, $quota['daily_downloads_used']);
        $this->assertEquals(0, $quota['daily_downloads_remaining']);
        $this->assertTrue($quota['is_daily_exhausted']);
        $this->assertTrue($quota['is_exhausted']);
        $this->assertEquals($sub->id, $quota['subscription_id']);

        // POST /products/{id}/download returns daily_limit reason + tomorrow message & UI state is quota_exhausted
        $this->actingAs($this->customer)
            ->postJson("/products/{$paidProducts[5]->id}/download")
            ->assertStatus(403)
            ->assertJson([
                'quota_reason' => 'daily_limit',
                'daily_download_limit' => 5,
                'daily_downloads_used' => 5,
            ]);

        $this->actingAs($this->customer)
            ->get("/products/{$paidProducts[5]->slug}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('downloadState', 'quota_exhausted')
                ->where('subscriptionQuota.is_daily_exhausted', true)
            );

        // Next calendar day resets daily allowance back to 5
        $this->travel(1)->days();
        $nextDayQuota = app(SubscriptionService::class)->getUserQuotaSummary($this->customer);
        $this->assertFalse($nextDayQuota['is_daily_exhausted']);
        $this->assertEquals(5, $nextDayQuota['daily_downloads_remaining']);
        $this->actingAs($this->customer)
            ->postJson("/products/{$paidProducts[5]->id}/download")
            ->assertOk()
            ->assertJsonStructure(['download_url']);
        $this->travelBack();

        // Free assets remain completely unlimited even when daily paid limit is exhausted
        $freeFile = $freeAsset->files()->firstOrFail();
        $freeSigned = URL::temporarySignedRoute('downloads.free-file', now()->addMinutes(5), [
            'product' => $freeAsset->id,
            'file' => $freeFile->id,
        ]);
        $this->actingAs($this->customer)->get($freeSigned)->assertOk();

        // Even if DB columns daily_download_limit / original_price_paise are null on legacy DB, model resolves defaults
        $unmigratedFull = SubscriptionPlan::create([
            'name' => 'Full Subscription Legacy',
            'slug' => 'full-subscription-monthly',
            'billing_price_paise' => 54900,
            'billing_interval' => 'monthly',
            'download_limit' => 0,
            'quota_reset_interval' => 'monthly',
            'status' => 'active',
        ]);
        $this->assertEquals(99900, $unmigratedFull->resolvedOriginalPricePaise());
        $this->assertEquals(45, $unmigratedFull->discountPercent());
    }
}
