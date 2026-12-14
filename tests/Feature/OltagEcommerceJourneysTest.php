<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Entitlement;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductFile;
use App\Models\SubscriptionPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class OltagEcommerceJourneysTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $customer;

    private Category $category;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Storage::fake('local');

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'owner@oltag.test',
        ]);

        $this->customer = User::factory()->create([
            'role' => 'customer',
            'email' => 'buyer@oltag.test',
        ]);

        $this->category = Category::create([
            'name' => 'Vector Graphics',
            'slug' => 'vector-graphics',
            'is_active' => true,
        ]);
    }

    public function test_journey_a_admin_creates_previews_and_publishes_product(): void
    {
        $response = $this->actingAs($this->admin)->post('/admin/products', [
            'title' => 'Neon Isometric Icons',
            'slug' => 'neon-isometric-icons',
            'category_id' => $this->category->id,
            'short_description' => '30 isometric icons in SVG.',
            'full_description' => 'Full pack of 30 editable isometric icons.',
            'product_type' => 'vector',
            'file_format' => 'SVG, AI',
            'compatible_software' => 'Figma, Adobe Illustrator',
            'software_requirements' => 'Figma or Illustrator CC',
            'price_inr' => '499',
            'license_type' => 'commercial',
            'preview_type' => 'gallery',
            'status' => 'draft',
            'thumbnail' => UploadedFile::fake()->image('thumb.png', 400, 300),
            'download_files' => [
                UploadedFile::fake()->create('neon-icons.zip', 120, 'application/zip'),
            ],
        ]);

        $product = Product::query()->where('slug', 'neon-isometric-icons')->firstOrFail();
        $response->assertRedirect("/admin/products/{$product->id}/edit");
        $this->assertEquals(0, $product->price_paise);
        $this->assertEquals('subscription', $product->access_type);
        $this->assertEquals(1, $product->files()->count());

        // Draft is hidden from public, visible with admin preview
        $this->get('/products/neon-isometric-icons')->assertNotFound();
        $this->actingAs($this->admin)->get('/products/neon-isometric-icons?preview=1')->assertOk();

        // Publish
        $this->actingAs($this->admin)
            ->post("/admin/products/{$product->id}/status", ['action' => 'publish'])
            ->assertRedirect();

        // Appears in search & category
        $this->get('/explore?q=Neon')->assertOk()->assertSee('Neon Isometric Icons');
        $this->get('/explore?category=vector-graphics')->assertOk()->assertSee('Neon Isometric Icons');
    }

    public function test_journey_b_customer_discovers_pays_with_razorpay_and_downloads_file(): void
    {
        config([
            'services.razorpay.key' => 'rzp_test_key123',
            'services.razorpay.secret' => 'rzp_test_secret123',
        ]);

        Http::fake([
            'https://api.razorpay.com/v1/orders' => Http::response([
                'id' => 'order_RzpTest001',
                'amount' => 59900,
                'currency' => 'INR',
            ], 200),
        ]);

        $product = $this->createPublishedProduct('Studio Sound Kit', 59900);
        $file = $product->files()->firstOrFail();

        $plan = SubscriptionPlan::create([
            'name' => 'Pro Monthly',
            'slug' => 'pro-monthly',
            'billing_price_paise' => 59900,
            'billing_interval' => 'monthly',
            'download_limit' => 50,
            'quota_reset_interval' => 'monthly',
            'status' => 'active',
        ]);

        // Customer subscribes via Razorpay
        $createRes = $this->actingAs($this->customer)->postJson('/subscriptions/create-order', [
            'plan_id' => $plan->id,
        ]);

        $createRes->assertOk()->assertJson([
            'provider' => 'razorpay',
            'razorpay_order_id' => 'order_RzpTest001',
            'amount_paise' => 59900,
        ]);

        $paymentId = 'pay_RzpTest999';
        $signature = hash_hmac('sha256', "order_RzpTest001|{$paymentId}", 'rzp_test_secret123');

        // Verify payment
        $verifyRes = $this->actingAs($this->customer)->postJson('/subscriptions/verify', [
            'razorpay_order_id' => 'order_RzpTest001',
            'razorpay_payment_id' => $paymentId,
            'razorpay_signature' => $signature,
        ]);

        $verifyRes->assertOk()->assertJson(['verified' => true]);

        // Customer downloads via signed URL
        $signedUrl = URL::temporarySignedRoute('downloads.file', now()->addMinutes(15), [
            'product' => $product->id,
            'file' => $file->id,
        ]);

        $this->actingAs($this->customer)
            ->get($signedUrl)
            ->assertOk()
            ->assertHeader('content-disposition');

        $this->assertEquals(1, $product->fresh()->download_count);
    }

    public function test_journey_c_price_change_preserves_previous_order_amounts(): void
    {
        $product = $this->createPublishedProduct('Editorial Template', 49900);

        $order = Order::create([
            'order_number' => 'OLT-20261205-OLD001',
            'user_id' => $this->customer->id,
            'customer_name' => $this->customer->name,
            'customer_email' => $this->customer->email,
            'subtotal_paise' => 49900,
            'discount_paise' => 0,
            'total_paise' => 49900,
            'currency' => 'INR',
            'status' => 'paid',
            'payment_provider' => 'simulator',
            'paid_at' => now(),
        ]);

        $order->items()->create([
            'item_type' => 'product',
            'item_id' => $product->id,
            'title_snapshot' => $product->title,
            'unit_price_paise' => 49900,
            'license_type_snapshot' => 'commercial',
        ]);

        // Admin raises price to ₹899
        $this->actingAs($this->admin)->put("/admin/products/{$product->id}", [
            'title' => $product->title,
            'slug' => $product->slug,
            'category_id' => $this->category->id,
            'short_description' => $product->short_description,
            'full_description' => $product->full_description,
            'product_type' => $product->product_type,
            'file_format' => $product->file_format,
            'price_inr' => '899',
            'license_type' => 'commercial',
            'preview_type' => 'gallery',
            'status' => 'published',
        ])->assertRedirect();

        $this->assertEquals(0, $product->fresh()->price_paise);
        $this->assertEquals(49900, $order->fresh()->total_paise);
        $this->assertEquals(49900, $order->items()->first()->unit_price_paise);
    }

    public function test_journey_d_removing_sold_product_hides_from_storefront_but_preserves_buyer_download(): void
    {
        $product = $this->createPublishedProduct('Sold Asset Pack', 39900);
        $file = $product->files()->firstOrFail();

        $order = Order::create([
            'order_number' => 'OLT-20261205-SOLD01',
            'user_id' => $this->customer->id,
            'customer_name' => $this->customer->name,
            'customer_email' => $this->customer->email,
            'subtotal_paise' => 39900,
            'discount_paise' => 0,
            'total_paise' => 39900,
            'currency' => 'INR',
            'status' => 'paid',
            'payment_provider' => 'simulator',
            'paid_at' => now(),
        ]);

        Entitlement::create([
            'user_id' => $this->customer->id,
            'order_id' => $order->id,
            'product_id' => $product->id,
            'granted_at' => now(),
        ]);

        // Admin removes sold product
        $this->actingAs($this->admin)->delete("/admin/products/{$product->id}")->assertRedirect();

        // Hidden from public storefront
        $this->get("/products/{$product->slug}")->assertNotFound();
        $this->get('/explore?q=Sold+Asset+Pack')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('products.total', 0)
                ->has('products.data', 0)
            );

        // Existing buyer still sees it in My Downloads and can download
        $this->actingAs($this->customer)->get('/my-downloads')->assertOk()->assertSee('Sold Asset Pack');

        $signedUrl = URL::temporarySignedRoute('downloads.file', now()->addMinutes(15), [
            'product' => $product->id,
            'file' => $file->id,
        ]);
        $this->actingAs($this->customer)->get($signedUrl)->assertOk();
    }

    public function test_journey_e_failed_payment_grants_no_access_and_repeated_webhook_is_idempotent(): void
    {
        config([
            'services.razorpay.key' => 'rzp_test_key123',
            'services.razorpay.secret' => 'rzp_test_secret123',
            'services.razorpay.webhook_secret' => 'whsec_test_123',
        ]);

        $product = $this->createPublishedProduct('Webhook Test Pack', 79900);
        $file = $product->files()->firstOrFail();

        $order = Order::create([
            'order_number' => 'OLT-20261205-WH001',
            'user_id' => $this->customer->id,
            'customer_name' => $this->customer->name,
            'customer_email' => $this->customer->email,
            'subtotal_paise' => 79900,
            'discount_paise' => 0,
            'total_paise' => 79900,
            'currency' => 'INR',
            'status' => 'pending',
            'payment_provider' => 'razorpay',
            'razorpay_order_id' => 'order_RzpWH001',
        ]);
        $order->items()->create([
            'item_type' => 'product',
            'item_id' => $product->id,
            'title_snapshot' => $product->title,
            'unit_price_paise' => 79900,
            'license_type_snapshot' => 'commercial',
        ]);

        // 1. Failed signature verification grants NO access
        $this->actingAs($this->customer)->postJson('/checkout/verify', [
            'order_id' => $order->id,
            'razorpay_order_id' => 'order_RzpWH001',
            'razorpay_payment_id' => 'pay_bad',
            'razorpay_signature' => 'invalid_sig',
        ])->assertStatus(422);

        $this->assertEquals('failed', $order->fresh()->status);
        $this->assertEquals(0, Entitlement::query()->where('user_id', $this->customer->id)->count());

        $signedUrl = URL::temporarySignedRoute('downloads.file', now()->addMinutes(15), [
            'product' => $product->id,
            'file' => $file->id,
        ]);
        $this->actingAs($this->customer)->get($signedUrl)->assertForbidden();

        // 2. Customer closed tab, verified webhook arrives twice
        $payload = json_encode([
            'event' => 'payment.captured',
            'payload' => [
                'payment' => [
                    'entity' => [
                        'id' => 'pay_RzpWH_Success',
                        'order_id' => 'order_RzpWH001',
                    ],
                ],
            ],
        ]);
        $sig = hash_hmac('sha256', $payload, 'whsec_test_123');

        $this->postJson('/webhooks/razorpay', json_decode($payload, true), [
            'X-Razorpay-Signature' => $sig,
            'X-Razorpay-Event-Id' => 'evt_unique_001',
        ])->assertOk();

        // Repeated identical webhook
        $this->postJson('/webhooks/razorpay', json_decode($payload, true), [
            'X-Razorpay-Signature' => $sig,
            'X-Razorpay-Event-Id' => 'evt_unique_001',
        ])->assertOk()->assertJson(['status' => 'already_processed']);

        // Different event_id for same order also remains idempotent
        $this->postJson('/webhooks/razorpay', json_decode($payload, true), [
            'X-Razorpay-Signature' => $sig,
            'X-Razorpay-Event-Id' => 'evt_unique_002',
        ])->assertOk();

        $this->assertEquals('paid', $order->fresh()->status);
        $this->assertEquals(1, Entitlement::query()->where('user_id', $this->customer->id)->count());
        $this->assertEquals(1, $product->fresh()->sales_count);
        $this->actingAs($this->customer)->get($signedUrl)->assertOk();
    }

    public function test_customer_cannot_access_another_customers_files_or_admin_routes(): void
    {
        $otherCustomer = User::factory()->create(['role' => 'customer']);
        $product = $this->createPublishedProduct('Private Pack', 29900);
        $file = $product->files()->firstOrFail();

        $order = Order::create([
            'order_number' => 'OLT-20261205-PRIV01',
            'user_id' => $this->customer->id,
            'customer_name' => $this->customer->name,
            'customer_email' => $this->customer->email,
            'subtotal_paise' => 29900,
            'discount_paise' => 0,
            'total_paise' => 29900,
            'currency' => 'INR',
            'status' => 'paid',
            'payment_provider' => 'simulator',
            'paid_at' => now(),
        ]);
        Entitlement::create([
            'user_id' => $this->customer->id,
            'order_id' => $order->id,
            'product_id' => $product->id,
            'granted_at' => now(),
        ]);

        $signedUrl = URL::temporarySignedRoute('downloads.file', now()->addMinutes(15), [
            'product' => $product->id,
            'file' => $file->id,
        ]);

        $this->actingAs($otherCustomer)->get($signedUrl)->assertForbidden();
        $this->actingAs($otherCustomer)->get("/orders/{$order->order_number}/receipt")->assertForbidden();
        $this->actingAs($otherCustomer)->get('/admin')->assertForbidden();
    }

    public function test_free_product_claim_returns_direct_download_url_without_redirect_and_product_page_exposes_it(): void
    {
        $product = $this->createPublishedProduct('Instant Free Pack', 0);

        $response = $this->actingAs($this->customer)->postJson("/products/{$product->id}/claim-free");
        $response->assertOk()
            ->assertJsonPath('status', 'unlocked')
            ->assertJsonCount(1, 'files');

        $downloadUrl = $response->json('files.0.download_url');
        $this->assertNotEmpty($downloadUrl);

        $this->actingAs($this->customer)
            ->get($downloadUrl)
            ->assertOk()
            ->assertDownload('instant-free-pack.zip');

        $this->actingAs($this->customer)
            ->get("/products/{$product->slug}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('alreadyOwned', true)
                ->has('product.files', 1)
                ->where('product.files.0.download_url', fn ($url) => is_string($url) && str_contains($url, '/downloads/'))
            );
    }

    public function test_explore_filters_products_by_access_type_and_asset_type(): void
    {
        $this->createPublishedProduct('Free Starter Kit', 0);
        $this->createPublishedProduct('Subscription Vector Kit', 75000);
        Product::create([
            'category_id' => $this->category->id,
            'title' => '4K Motion Transition',
            'slug' => '4k-motion-transition',
            'product_type' => 'video_template',
            'asset_type' => 'video_template',
            'file_format' => 'AEP, MP4',
            'access_type' => 'subscription',
            'is_free' => false,
            'status' => 'published',
            'published_at' => now(),
        ]);

        $this->get('/explore?access=free')
            ->assertOk()
            ->assertSee('Free Starter Kit')
            ->assertDontSee('Subscription Vector Kit')
            ->assertInertia(fn ($page) => $page
                ->where('filters.access', 'free')
                ->has('assetTypes')
            );

        $this->get('/explore?access=subscription&asset_type=video_template')
            ->assertOk()
            ->assertSee('4K Motion Transition')
            ->assertDontSee('Free Starter Kit')
            ->assertDontSee('Subscription Vector Kit')
            ->assertInertia(fn ($page) => $page
                ->where('filters.access', 'subscription')
                ->where('filters.asset_type', 'video_template')
            );
    }

    public function test_audio_page_and_home_audio_section_expose_audio_tracks_with_preview_and_tags(): void
    {
        $audioCat = Category::create(['name' => 'Audio Packs', 'slug' => 'audio-packs']);
        $audio = Product::create([
            'category_id' => $audioCat->id,
            'title' => 'Rain Sound Effect',
            'slug' => 'rain-sound-effect',
            'short_description' => 'Loopable rain ambience',
            'full_description' => 'Clean stereo rain recording',
            'product_type' => 'audio_pack',
            'file_format' => 'WAV, MP3',
            'tags' => ['sfx', 'nature', 'rain'],
            'price_paise' => 0,
            'is_free' => true,
            'license_type' => 'commercial',
            'preview_type' => 'audio',
            'preview_media' => [
                ['type' => 'audio', 'path' => 'previews/demo/rain.wav', 'label' => 'Rain Preview'],
            ],
            'status' => 'published',
            'published_at' => now(),
        ]);

        Storage::disk('local')->put('downloads/rain.wav', 'RIFF_AUDIO_BYTES');
        ProductFile::create([
            'product_id' => $audio->id,
            'original_name' => 'rain.wav',
            'display_name' => 'rain.wav',
            'storage_path' => 'downloads/rain.wav',
            'mime_type' => 'audio/wav',
            'size_bytes' => 16,
            'version' => '1.0.0',
            'is_active' => true,
        ]);

        $res = $this->get('/audio')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Storefront/Audio')
                ->has('tracks.data', 1)
                ->where('tracks.data.0.title', 'Rain Sound Effect')
                ->where('tracks.data.0.audio_preview_url', '/storage/previews/demo/rain.wav')
                ->where('tracks.data.0.tags', ['sfx', 'nature', 'rain'])
                ->where('tracks.data.0.download_url', fn ($url) => is_string($url) && str_contains($url, '/audio/'))
            );

        $props = $res->viewData('page')['props'];
        $downloadUrl = $props['tracks']['data'][0]['download_url'];

        // Single-click free audio download works immediately even without login
        $this->get($downloadUrl)
            ->assertOk()
            ->assertDownload('rain.wav');

        $this->get('/audio?tag=nature&price=free')
            ->assertOk()
            ->assertSee('Rain Sound Effect');

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('audioTracks', 1)
                ->where('audioTracks.0.title', 'Rain Sound Effect')
            );
    }

    public function test_website_template_live_preview_url_can_be_saved_and_viewed_on_explore_and_product_page(): void
    {
        $webCategory = Category::create([
            'name' => 'Website Templates & Themes',
            'slug' => 'website-templates-themes',
            'is_active' => true,
        ]);

        $this->actingAs($this->admin)->post('/admin/products', [
            'title' => 'Metronic Admin Theme',
            'slug' => 'metronic-admin-theme',
            'category_id' => $webCategory->id,
            'short_description' => 'Responsive SaaS & admin dashboard theme',
            'full_description' => 'Built with Tailwind CSS, React, and Laravel.',
            'product_type' => 'website_template',
            'file_format' => 'HTML, CSS, JS',
            'price_inr' => '1499',
            'license_type' => 'commercial',
            'preview_type' => 'gallery',
            'live_preview_url' => 'https://demo.oltagdigital.com/metronic',
            'status' => 'published',
        ])->assertRedirect();

        $this->get('/explore?category=website-templates-themes')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('products.data', 1)
                ->where('products.data.0.title', 'Metronic Admin Theme')
                ->where('products.data.0.live_preview_url', 'https://demo.oltagdigital.com/metronic')
            );

        $this->get('/products/metronic-admin-theme')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('product.live_preview_url', 'https://demo.oltagdigital.com/metronic')
            );
    }

    private function createPublishedProduct(string $title, int $pricePaise): Product
    {
        $slug = str()->slug($title);
        $product = Product::create([
            'category_id' => $this->category->id,
            'title' => $title,
            'slug' => $slug,
            'short_description' => 'Short summary for '.$title,
            'full_description' => 'Detailed description for '.$title,
            'product_type' => 'vector',
            'file_format' => 'SVG, ZIP',
            'price_paise' => $pricePaise,
            'is_free' => $pricePaise === 0,
            'license_type' => 'commercial',
            'preview_type' => 'gallery',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $path = "downloads/{$slug}.zip";
        Storage::disk('local')->put($path, 'PK_DUMMY_ZIP_CONTENT');

        ProductFile::create([
            'product_id' => $product->id,
            'original_name' => "{$slug}.zip",
            'display_name' => "{$slug}.zip",
            'storage_path' => $path,
            'mime_type' => 'application/zip',
            'size_bytes' => 20,
            'version' => '1.0.0',
            'is_active' => true,
        ]);

        return $product;
    }
}
