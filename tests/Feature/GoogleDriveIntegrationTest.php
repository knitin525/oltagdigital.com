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
use Illuminate\Http\UploadedFile;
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
            "https://www.googleapis.com/drive/v3/files/{$driveFileId}?alt=media*" => Http::response(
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
        $this->assertEquals('DRIVE_ZIP_BINARY_PAYLOAD', $res->streamedContent());
        $this->assertEquals(1, $product->fresh()->download_count);
    }

    public function test_admin_uploaded_product_file_auto_uploads_to_matching_google_drive_subfolder(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $audioCategory = Category::create(['name' => 'Audio Packs', 'slug' => 'audio-packs']);
        $videoCategory = Category::create(['name' => 'Video & Presets', 'slug' => 'video-presets']);

        config(['services.google_drive.folder_id' => 'folder_OltagAssets123']);
        SiteSetting::setValue('google_drive_access_token', 'fake_drive_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + 3600));
        SiteSetting::setValue('google_drive_scopes', 'https://www.googleapis.com/auth/drive');

        Http::fake(function ($request) {
            $url = $request->url();

            if (str_starts_with($url, 'https://www.googleapis.com/drive/v3/files') && $request->method() === 'GET') {
                if (str_contains((string) $request['q'], "name = 'Video'")) {
                    return Http::response(['files' => [['id' => 'folder_VideoExisting', 'name' => 'Video']]], 200);
                }

                return Http::response(['files' => []], 200);
            }

            if (str_starts_with($url, 'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name') && $request->method() === 'POST') {
                return Http::response(['id' => 'folder_MusicCreated', 'name' => 'Music'], 200);
            }

            if (str_starts_with($url, 'https://www.googleapis.com/upload/drive/v3/files')) {
                $isMusic = str_contains($request->body(), 'folder_MusicCreated');
                $id = $isMusic ? '1UploadedMusic999' : '1UploadedVideo888';
                $name = $isMusic ? 'beat-pack.zip' : 'reel-lut.mp4';

                return Http::response([
                    'id' => $id,
                    'name' => $name,
                    'mimeType' => $isMusic ? 'application/zip' : 'video/mp4',
                    'size' => '18',
                    'webViewLink' => "https://drive.google.com/file/d/{$id}/view",
                ], 200);
            }

            return Http::response([], 404);
        });

        $musicFile = UploadedFile::fake()->createWithContent('beat-pack.zip', 'MUSIC_ZIP_CONTENT');
        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'Lo-Fi Music Pack',
            'slug' => 'lofi-music-pack',
            'category_id' => $audioCategory->id,
            'short_description' => 'Music beats pack',
            'full_description' => 'Stored in Music subfolder.',
            'product_type' => 'audio_pack',
            'file_format' => 'ZIP',
            'price_inr' => '599',
            'license_type' => 'commercial',
            'preview_type' => 'audio',
            'status' => 'published',
            'upload_to_google_drive' => true,
            'download_files' => [$musicFile],
        ])->assertRedirect();

        $videoFile = UploadedFile::fake()->createWithContent('reel-lut.mp4', 'VIDEO_MP4_CONTENT');
        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'Cinematic Reel Pack',
            'slug' => 'cinematic-reel-pack',
            'category_id' => $videoCategory->id,
            'short_description' => 'Video transitions pack',
            'full_description' => 'Stored in Video subfolder.',
            'product_type' => 'video_template',
            'file_format' => 'MP4',
            'price_inr' => '799',
            'license_type' => 'commercial',
            'preview_type' => 'video',
            'status' => 'published',
            'upload_to_google_drive' => true,
            'download_files' => [$videoFile],
        ])->assertRedirect();

        Http::assertSent(function ($request) {
            return str_starts_with($request->url(), 'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name')
                && ($request['name'] ?? null) === 'Music'
                && ($request['parents'] ?? null) === ['folder_OltagAssets123'];
        });

        Http::assertSent(function ($request) {
            return str_starts_with($request->url(), 'https://www.googleapis.com/upload/drive/v3/files')
                && str_contains($request->body(), 'folder_MusicCreated')
                && str_contains($request->body(), 'MUSIC_ZIP_CONTENT');
        });

        Http::assertSent(function ($request) {
            return str_starts_with($request->url(), 'https://www.googleapis.com/upload/drive/v3/files')
                && str_contains($request->body(), 'folder_VideoExisting')
                && str_contains($request->body(), 'VIDEO_MP4_CONTENT');
        });

        $musicProduct = Product::query()->where('slug', 'lofi-music-pack')->firstOrFail();
        $musicRecord = ProductFile::query()->where('product_id', $musicProduct->id)->firstOrFail();
        $this->assertEquals('1UploadedMusic999', $musicRecord->external_file_id);

        $videoProduct = Product::query()->where('slug', 'cinematic-reel-pack')->firstOrFail();
        $videoRecord = ProductFile::query()->where('product_id', $videoProduct->id)->firstOrFail();
        $this->assertEquals('1UploadedVideo888', $videoRecord->external_file_id);
    }

    public function test_admin_can_create_drive_folder_and_upload_into_explicitly_selected_folder(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $category = Category::create(['name' => 'Design & PSD Templates', 'slug' => 'design-templates']);

        config(['services.google_drive.folder_id' => 'folder_OltagAssets123']);
        SiteSetting::setValue('google_drive_access_token', 'fake_drive_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + 3600));
        SiteSetting::setValue('google_drive_scopes', 'https://www.googleapis.com/auth/drive');

        Http::fake(function ($request) {
            $url = $request->url();

            if (str_starts_with($url, 'https://www.googleapis.com/drive/v3/files') && $request->method() === 'GET') {
                $q = (string) ($request['q'] ?? '');
                if (str_contains($q, "name = '3D Models'")) {
                    return Http::response(['files' => []], 200);
                }

                return Http::response([
                    'files' => [
                        ['id' => 'folder_3DModels777', 'name' => '3D Models'],
                        ['id' => 'folder_Music111', 'name' => 'Music'],
                    ],
                ], 200);
            }

            if (str_starts_with($url, 'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name') && $request->method() === 'POST') {
                return Http::response(['id' => 'folder_3DModels777', 'name' => '3D Models'], 200);
            }

            if (str_starts_with($url, 'https://www.googleapis.com/upload/drive/v3/files')) {
                return Http::response([
                    'id' => '1CustomFolderFile555',
                    'name' => 'chair-model.glb',
                    'mimeType' => 'model/gltf-binary',
                    'size' => '16',
                    'webViewLink' => 'https://drive.google.com/file/d/1CustomFolderFile555/view',
                ], 200);
            }

            return Http::response([], 404);
        });

        $createRes = $this->actingAs($admin)->postJson('/admin/google-drive/folders', [
            'name' => '3D Models',
        ]);

        $createRes->assertCreated();
        $createRes->assertJsonPath('folder.id', 'folder_3DModels777');
        $createRes->assertJsonPath('folder.name', '3D Models');
        $createRes->assertJsonCount(2, 'folders');

        $modelFile = UploadedFile::fake()->createWithContent('chair-model.glb', 'GLB_MODEL_BINARY');

        $this->actingAs($admin)->post('/admin/products', [
            'title' => '3D Chair Asset',
            'slug' => '3d-chair-asset',
            'category_id' => $category->id,
            'short_description' => '3D asset in custom folder',
            'full_description' => 'Uploaded to selected Drive folder.',
            'product_type' => 'design_template',
            'file_format' => 'GLB',
            'price_inr' => '999',
            'license_type' => 'commercial',
            'preview_type' => 'gallery',
            'status' => 'published',
            'upload_to_google_drive' => true,
            'google_drive_folder_id' => 'folder_3DModels777',
            'download_files' => [$modelFile],
        ])->assertRedirect();

        Http::assertSent(function ($request) {
            return str_starts_with($request->url(), 'https://www.googleapis.com/upload/drive/v3/files')
                && str_contains($request->body(), 'folder_3DModels777')
                && str_contains($request->body(), 'GLB_MODEL_BINARY');
        });

        $product = Product::query()->where('slug', '3d-chair-asset')->firstOrFail();
        $record = ProductFile::query()->where('product_id', $product->id)->firstOrFail();
        $this->assertEquals('1CustomFolderFile555', $record->external_file_id);
    }

    public function test_list_folders_extracts_folder_id_from_url(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        SiteSetting::setValue('google_drive_access_token', 'fake_drive_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + 3600));

        // 1. Folder URL in GOOGLE_DRIVE_FOLDER_ID
        config(['services.google_drive.folder_id' => 'https://drive.google.com/drive/folders/folder_OltagAssets123?usp=sharing']);
        Http::fake([
            'https://www.googleapis.com/drive/v3/files*' => Http::response([
                'files' => [['id' => 'folder_Design111', 'name' => 'Design Templates']],
            ], 200),
        ]);

        $this->actingAs($admin)->getJson('/admin/google-drive/folders')
            ->assertOk()
            ->assertJsonPath('folders.0.name', 'Design Templates');
    }

    public function test_list_folders_recovers_from_dot_folder_id(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        SiteSetting::setValue('google_drive_access_token', 'fake_drive_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + 3600));

        // 2. Invalid "." in GOOGLE_DRIVE_FOLDER_ID falls back to "oltag assets"
        config(['services.google_drive.folder_id' => '.']);
        Http::fake(function ($request) {
            $q = (string) ($request['q'] ?? '');
            if (str_contains($q, "name = 'oltag assets'")) {
                return Http::response(['files' => [['id' => 'folder_OltagAssets123', 'name' => 'oltag assets']]], 200);
            }

            return Http::response([
                'files' => [['id' => 'folder_Music111', 'name' => 'Music']],
            ], 200);
        });

        $this->actingAs($admin)->getJson('/admin/google-drive/folders')
            ->assertOk()
            ->assertJsonPath('folders.0.name', 'Music');
    }

    public function test_list_folders_recovers_from_404_folder_id(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        SiteSetting::setValue('google_drive_access_token', 'fake_drive_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + 3600));

        // 3. 404 on configured folder ID falls back to "oltag assets"
        config(['services.google_drive.folder_id' => 'folder_MissingOld123']);
        Http::fake(function ($request) {
            $q = (string) ($request['q'] ?? '');
            if (str_contains($q, "'folder_MissingOld123' in parents")) {
                return Http::response(['error' => ['code' => 404, 'message' => 'File not found: .']], 404);
            }
            if (str_contains($q, "name = 'oltag assets'")) {
                return Http::response(['files' => [['id' => 'folder_OltagAssets123', 'name' => 'oltag assets']]], 200);
            }

            return Http::response([
                'files' => [['id' => 'folder_Video111', 'name' => 'Video']],
            ], 200);
        });

        $this->actingAs($admin)->getJson('/admin/google-drive/folders')
            ->assertOk()
            ->assertJsonPath('folders.0.name', 'Video');
    }

    public function test_admin_can_browse_nested_subfolders_files_and_create_nested_subfolder(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        config(['services.google_drive.folder_id' => 'folder_RootAssets123']);
        SiteSetting::setValue('google_drive_access_token', 'fake_drive_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + 3600));
        SiteSetting::setValue('google_drive_scopes', 'https://www.googleapis.com/auth/drive');

        Http::fake(function ($request) {
            $url = $request->url();
            $q = (string) ($request['q'] ?? '');

            if ($request->method() === 'GET' && str_contains($url, '/drive/v3/files/folder_SubLevel2')) {
                return Http::response([
                    'id' => 'folder_SubLevel2',
                    'name' => 'Cinematic LUTs',
                    'parents' => ['folder_SubLevel1'],
                ], 200);
            }
            if ($request->method() === 'GET' && str_contains($url, '/drive/v3/files/folder_SubLevel1')) {
                return Http::response([
                    'id' => 'folder_SubLevel1',
                    'name' => 'Video',
                    'parents' => ['folder_RootAssets123'],
                ], 200);
            }
            if ($request->method() === 'GET' && str_contains($url, '/drive/v3/files/folder_RootAssets123')) {
                return Http::response([
                    'id' => 'folder_RootAssets123',
                    'name' => 'oltag assets',
                    'parents' => ['root'],
                ], 200);
            }

            if ($request->method() === 'GET' && str_contains($q, "name = 'Teal Collection'")) {
                return Http::response(['files' => []], 200);
            }

            if ($request->method() === 'GET' && str_contains($q, "'folder_SubLevel2' in parents") && str_contains($q, "mimeType = 'application/vnd.google-apps.folder'")) {
                return Http::response([
                    'files' => [['id' => 'folder_SubLevel3', 'name' => '4K Packs']],
                ], 200);
            }

            if ($request->method() === 'GET' && str_contains($q, "'folder_SubLevel2' in parents") && str_contains($q, "mimeType != 'application/vnd.google-apps.folder'")) {
                return Http::response([
                    'files' => [[
                        'id' => 'file_TargetLut999',
                        'name' => 'teal-orange-lut.cube',
                        'mimeType' => 'application/octet-stream',
                        'size' => '4096',
                    ]],
                ], 200);
            }

            if (str_starts_with($url, 'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name') && $request->method() === 'POST') {
                return Http::response(['id' => 'folder_TealCreated555', 'name' => 'Teal Collection'], 200);
            }

            return Http::response(['files' => []], 200);
        });

        $browse = $this->actingAs($admin)->getJson('/admin/google-drive/browse?folder_id=folder_SubLevel2');
        $browse->assertOk()
            ->assertJsonPath('currentFolder.id', 'folder_SubLevel2')
            ->assertJsonPath('currentFolder.name', 'Cinematic LUTs')
            ->assertJsonPath('breadcrumbs.0.name', 'oltag assets')
            ->assertJsonPath('breadcrumbs.1.name', 'Video')
            ->assertJsonPath('breadcrumbs.2.name', 'Cinematic LUTs')
            ->assertJsonPath('folders.0.id', 'folder_SubLevel3')
            ->assertJsonPath('files.0.id', 'file_TargetLut999')
            ->assertJsonPath('files.0.name', 'teal-orange-lut.cube');

        $createNested = $this->actingAs($admin)->postJson('/admin/google-drive/folders', [
            'name' => 'Teal Collection',
            'parent_id' => 'folder_SubLevel2',
        ]);
        $createNested->assertCreated()
            ->assertJsonPath('folder.id', 'folder_TealCreated555')
            ->assertJsonPath('folder.parent_id', 'folder_SubLevel2');

        Http::assertSent(function ($request) {
            return str_starts_with($request->url(), 'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name')
                && ($request['name'] ?? null) === 'Teal Collection'
                && ($request['parents'] ?? null) === ['folder_SubLevel2'];
        });
    }

    public function test_invalid_grant_refresh_records_live_mode_guidance_and_clears_access_token(): void
    {
        config([
            'services.google_drive.client_id' => 'test-client-id',
            'services.google_drive.client_secret' => 'test-client-secret',
        ]);
        SiteSetting::setValue('google_drive_access_token', 'stale_access_token');
        SiteSetting::setValue('google_drive_refresh_token', 'expired_testing_refresh_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() - 10));

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'error' => 'invalid_grant',
                'error_description' => 'Token has been expired or revoked.',
            ], 400),
        ]);

        $drive = app(GoogleDriveService::class);
        $health = $drive->checkConnectionHealth();

        $this->assertFalse($health['ok']);
        $this->assertStringContainsString('In production (Live)', $health['message']);
        $this->assertNull(SiteSetting::getValue('google_drive_access_token'));
        $this->assertNotNull(SiteSetting::getValue('google_drive_last_error'));
    }

    public function test_refresh_token_rotation_and_live_health_check_succeed(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        config([
            'services.google_drive.client_id' => 'test-client-id',
            'services.google_drive.client_secret' => 'test-client-secret',
        ]);
        SiteSetting::setValue('google_drive_access_token', 'expired_token');
        SiteSetting::setValue('google_drive_refresh_token', 'old_refresh_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() - 60));
        SiteSetting::setValue('google_drive_scopes', 'https://www.googleapis.com/auth/drive');
        SiteSetting::setValue('google_drive_last_error', 'Previous error');

        Http::fake([
            'https://oauth2.googleapis.com/token' => Http::response([
                'access_token' => 'fresh_live_access_token',
                'refresh_token' => 'rotated_refresh_token',
                'expires_in' => 3600,
            ], 200),
            'https://www.googleapis.com/drive/v3/about*' => Http::response([
                'user' => ['emailAddress' => 'owner@oltagdigital.com'],
                'storageQuota' => ['usage' => '1024', 'limit' => '16106127360'],
            ], 200),
        ]);

        $this->actingAs($admin)
            ->post('/admin/google-drive/test')
            ->assertRedirect('/admin/settings')
            ->assertSessionHas('success');

        $this->assertSame('fresh_live_access_token', SiteSetting::getValue('google_drive_access_token'));
        $this->assertSame('rotated_refresh_token', SiteSetting::getValue('google_drive_refresh_token'));
        $this->assertSame('owner@oltagdigital.com', SiteSetting::getValue('google_drive_email'));
        $this->assertNull(SiteSetting::getValue('google_drive_last_error'));
    }

    public function test_oauth_callback_surfaces_access_denied_testing_mode_message(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)
            ->withSession(['google_drive_oauth_state' => 'state123'])
            ->get('/admin/google-drive/callback?state=state123&error=access_denied&error_description=App+not+verified')
            ->assertRedirect('/admin/settings')
            ->assertSessionHas('error', function (string $msg): bool {
                return str_contains($msg, 'In production (Live)') && str_contains($msg, 'App not verified');
            });
    }

    public function test_upload_to_root_preserves_root_parent(): void
    {
        SiteSetting::setValue('google_drive_access_token', 'fake_drive_token');
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + 3600));

        Http::fake([
            'https://www.googleapis.com/upload/drive/v3/files*' => Http::response([
                'id' => '1RootFile123456',
                'name' => 'root-asset.zip',
                'mimeType' => 'application/zip',
                'size' => '12',
            ], 200),
        ]);

        $file = UploadedFile::fake()->createWithContent('root-asset.zip', 'ROOT_PAYLOAD');
        $uploaded = app(GoogleDriveService::class)->uploadFile($file, 'root');

        $this->assertSame('1RootFile123456', $uploaded['id']);
        Http::assertSent(function ($request) {
            return str_starts_with($request->url(), 'https://www.googleapis.com/upload/drive/v3/files')
                && str_contains($request->body(), '"parents":["root"]');
        });
    }
}
