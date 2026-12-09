<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Entitlement;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductFile;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\GoogleDriveService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class GoogleDriveIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_extracts_google_drive_file_id_from_urls_and_raw_ids(): void
    {
        $this->assertEquals(
            '1AbCDefGhIJkLMnoPQRstuVWxyz123',
            GoogleDriveService::extractFileId('https://drive.google.com/file/d/1AbCDefGhIJkLMnoPQRstuVWxyz123/view?usp=sharing')
        );

        $this->assertEquals(
            '1AbCDefGhIJkLMnoPQRstuVWxyz123',
            GoogleDriveService::extractFileId('https://drive.google.com/open?id=1AbCDefGhIJkLMnoPQRstuVWxyz123')
        );

        $this->assertEquals(
            '1AbCDefGhIJkLMnoPQRstuVWxyz123',
            GoogleDriveService::extractFileId('1AbCDefGhIJkLMnoPQRstuVWxyz123')
        );
    }

    public function test_admin_can_attach_google_drive_file_and_entitled_buyer_can_download_stream(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $buyer = User::factory()->create(['role' => 'customer']);
        $otherBuyer = User::factory()->create(['role' => 'customer']);
        $category = Category::create(['name' => 'Templates', 'slug' => 'templates']);

        SiteSetting::setValue('google_drive_access_token', 'fake_drive_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + 3600));

        $driveFileId = '1DrivePackXYZ987654321';

        Http::fake([
            "https://www.googleapis.com/drive/v3/files/{$driveFileId}?fields=*" => Http::response([
                'id' => $driveFileId,
                'name' => 'oltag-drive-bundle.zip',
                'mimeType' => 'application/zip',
                'size' => '24',
            ], 200),
            "https://www.googleapis.com/drive/v3/files/{$driveFileId}?alt=media" => Http::response(
                'DRIVE_ZIP_BINARY_PAYLOAD',
                200,
                ['Content-Type' => 'application/zip']
            ),
        ]);

        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'Drive Hosted Pack',
            'slug' => 'drive-hosted-pack',
            'category_id' => $category->id,
            'short_description' => 'Hosted privately in Google Drive.',
            'full_description' => 'Delivered securely via signed Oltag URL.',
            'product_type' => 'design_template',
            'file_format' => 'ZIP',
            'price_inr' => '499',
            'license_type' => 'commercial',
            'preview_type' => 'gallery',
            'status' => 'published',
            'google_drive_file_input' => "https://drive.google.com/file/d/{$driveFileId}/view",
        ])->assertRedirect();

        $product = Product::query()->where('slug', 'drive-hosted-pack')->firstOrFail();
        $file = ProductFile::query()->where('product_id', $product->id)->firstOrFail();

        $this->assertEquals('google_drive', $file->storage_driver);
        $this->assertEquals($driveFileId, $file->external_file_id);
        $this->assertEquals('oltag-drive-bundle.zip', $file->original_name);

        $order = Order::create([
            'order_number' => 'OLT-20261207-DRV01',
            'user_id' => $buyer->id,
            'customer_name' => $buyer->name,
            'customer_email' => $buyer->email,
            'subtotal_paise' => 49900,
            'discount_paise' => 0,
            'total_paise' => 49900,
            'currency' => 'INR',
            'status' => 'paid',
            'payment_provider' => 'simulator',
            'paid_at' => now(),
        ]);

        Entitlement::create([
            'user_id' => $buyer->id,
            'order_id' => $order->id,
            'product_id' => $product->id,
            'granted_at' => now(),
        ]);

        $signedUrl = URL::temporarySignedRoute('downloads.file', now()->addMinutes(15), [
            'product' => $product->id,
            'file' => $file->id,
        ]);

        // Unentitled user is blocked
        $this->actingAs($otherBuyer)->get($signedUrl)->assertForbidden();

        // Entitled buyer receives the Drive file stream cleanly
        $res = $this->actingAs($buyer)->get($signedUrl);
        $res->assertOk();
        $this->assertEquals('DRIVE_ZIP_BINARY_PAYLOAD', $res->getContent());
        $this->assertEquals(1, $product->fresh()->download_count);
    }
}
