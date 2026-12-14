<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Services\VideoPreviewService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class VideoPreviewTest extends TestCase
{
    use RefreshDatabase;

    public function test_video_preview_service_validates_youtube_and_https_mp4_urls(): void
    {
        $watch = VideoPreviewService::toFrontendPayload('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
        $this->assertSame('youtube', $watch['provider'] ?? null);
        $this->assertSame('dQw4w9WgXcQ', $watch['video_id'] ?? null);

        $short = VideoPreviewService::toFrontendPayload('https://youtu.be/dQw4w9WgXcQ?t=10');
        $this->assertSame('youtube', $short['provider'] ?? null);
        $this->assertSame('dQw4w9WgXcQ', $short['video_id'] ?? null);

        $shorts = VideoPreviewService::toFrontendPayload('https://www.youtube.com/shorts/dQw4w9WgXcQ');
        $this->assertSame('youtube', $shorts['provider'] ?? null);
        $this->assertSame('dQw4w9WgXcQ', $shorts['video_id'] ?? null);

        $envatoMp4 = 'https://video-previews.elements.envatousercontent.com/h264-video-previews/5c653994-54a7-45d1-852f-ba689f4a98e8/59830719.mp4';
        $mp4 = VideoPreviewService::toFrontendPayload($envatoMp4);
        $this->assertSame('mp4', $mp4['provider'] ?? null);
        $this->assertSame($envatoMp4, $mp4['src'] ?? null);

        $cdnMp4 = 'https://cdn.example.com/previews/reel.mp4?token=abc123&expires=99999';
        $cdnPayload = VideoPreviewService::toFrontendPayload($cdnMp4);
        $this->assertSame('mp4', $cdnPayload['provider'] ?? null);
        $this->assertSame($cdnMp4, $cdnPayload['src'] ?? null);

        // Reject HTTP, HTML/iframe, and unsupported URLs
        $this->assertNull(VideoPreviewService::validateAndNormalize('http://cdn.example.com/preview.mp4'));
        $this->assertNull(VideoPreviewService::validateAndNormalize('<iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>'));
        $this->assertNull(VideoPreviewService::validateAndNormalize('https://example.com/not-a-video'));
    }

    public function test_admin_can_add_edit_and_remove_video_preview_url_separately_from_paid_files(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $category = Category::create(['name' => 'Video Templates', 'slug' => 'video-templates']);

        $mp4Url = 'https://video-previews.elements.envatousercontent.com/h264-video-previews/5c653994-54a7-45d1-852f-ba689f4a98e8/59830719.mp4';

        // Reject iframe code
        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'Motion Pack',
            'slug' => 'motion-pack',
            'category_id' => $category->id,
            'short_description' => 'Short desc',
            'full_description' => 'Full desc',
            'product_type' => 'video_template',
            'file_format' => 'MP4',
            'price_inr' => '499',
            'license_type' => 'commercial',
            'preview_type' => 'video',
            'video_preview_url' => '<iframe src="https://youtube.com/embed/dQw4w9WgXcQ"></iframe>',
            'status' => 'published',
        ])->assertSessionHasErrors('video_preview_url');

        // Create with valid direct MP4 URL
        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'Motion Pack',
            'slug' => 'motion-pack',
            'category_id' => $category->id,
            'short_description' => 'Short desc',
            'full_description' => 'Full desc',
            'product_type' => 'video_template',
            'file_format' => 'MP4',
            'price_inr' => '499',
            'license_type' => 'commercial',
            'preview_type' => 'video',
            'video_preview_url' => $mp4Url,
            'status' => 'published',
        ])->assertRedirect();

        $product = Product::query()->where('slug', 'motion-pack')->firstOrFail();
        $this->assertSame($mp4Url, $product->video_preview_url);

        // Edit to YouTube Shorts URL
        $ytUrl = 'https://www.youtube.com/shorts/dQw4w9WgXcQ';
        $this->actingAs($admin)->put("/admin/products/{$product->id}", [
            'title' => 'Motion Pack',
            'slug' => 'motion-pack',
            'category_id' => $category->id,
            'short_description' => 'Short desc',
            'full_description' => 'Full desc',
            'product_type' => 'video_template',
            'file_format' => 'MP4',
            'price_inr' => '499',
            'license_type' => 'commercial',
            'preview_type' => 'video',
            'video_preview_url' => $ytUrl,
            'status' => 'published',
        ])->assertRedirect();

        $this->assertSame($ytUrl, $product->fresh()->video_preview_url);

        // Remove preview URL
        $this->actingAs($admin)->put("/admin/products/{$product->id}", [
            'title' => 'Motion Pack',
            'slug' => 'motion-pack',
            'category_id' => $category->id,
            'short_description' => 'Short desc',
            'full_description' => 'Full desc',
            'product_type' => 'video_template',
            'file_format' => 'MP4',
            'price_inr' => '499',
            'license_type' => 'commercial',
            'preview_type' => 'video',
            'video_preview_url' => '',
            'status' => 'published',
        ])->assertRedirect();

        $this->assertNull($product->fresh()->video_preview_url);
    }

    public function test_video_product_allows_optional_thumbnail_and_resolves_auto_video_preview(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $category = Category::create(['name' => 'Video Footage', 'slug' => 'video-footage']);

        // 1. Auto-captured first-scene thumbnail flag is stored as auto_video_frame
        $autoThumb = UploadedFile::fake()->image('auto-video-first-scene.png', 800, 450);
        $previewVideo = UploadedFile::fake()->create('clip.mp4', 200, 'video/mp4');

        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'First Scene Auto Video',
            'asset_type' => 'video_footage',
            'category_id' => $category->id,
            'access_type' => 'subscription',
            'status' => 'published',
            'thumbnail' => $autoThumb,
            'thumbnail_is_auto' => true,
            'preview_files' => [$previewVideo],
        ])->assertRedirect();

        $product = Product::query()->where('slug', 'first-scene-auto-video')->firstOrFail();
        $this->assertSame('auto_video_frame', $product->thumbnail_source);
        $this->assertNotNull($product->thumbnail_path);

        // Uploaded preview_media video is resolved as mp4 video_preview on storefront cards & detail
        $this->get('/explore')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('products.data.0.video_preview.provider', 'mp4')
                ->where('products.data.0.video_preview.src', fn ($src) => is_string($src) && str_contains($src, '/storage/previews/media/'))
            );

        // 2. Video product with YouTube URL and no thumbnail auto-generates YouTube thumbnail
        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'YouTube Auto Thumb Video',
            'asset_type' => 'video_template',
            'category_id' => $category->id,
            'access_type' => 'free',
            'video_preview_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            'status' => 'published',
        ])->assertRedirect();

        $ytProduct = Product::query()->where('slug', 'youtube-auto-thumb-video')->firstOrFail();
        $this->assertSame('https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg', $ytProduct->thumbnail_path);
        $this->assertSame('auto_video_frame', $ytProduct->thumbnail_source);
    }

    public function test_video_product_exposes_explicit_or_auto_matched_related_audio(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $category = Category::create(['name' => 'Video Templates', 'slug' => 'video-templates']);

        $audio = Product::create([
            'category_id' => $category->id,
            'title' => 'Digital Sting Logo',
            'slug' => 'digital-sting-logo',
            'asset_type' => 'music',
            'product_type' => 'audio_pack',
            'file_format' => 'WAV',
            'access_type' => 'free',
            'is_free' => true,
            'tags' => ['logo', 'sting'],
            'preview_type' => 'audio',
            'preview_media' => [['type' => 'audio', 'path' => 'previews/demo/sting.wav', 'label' => 'Preview']],
            'status' => 'published',
            'published_at' => now(),
        ]);

        // 1. Explicit related_audio_id saved by admin
        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'Logo Animated',
            'asset_type' => 'video_template',
            'category_id' => $category->id,
            'access_type' => 'subscription',
            'related_audio_id' => $audio->id,
            'status' => 'published',
        ])->assertRedirect();

        $this->get('/products/logo-animated')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('relatedAudio.id', $audio->id)
                ->where('relatedAudio.title', 'Digital Sting Logo')
                ->where('relatedAudio.is_explicit_match', true)
            );

        // 2. Auto-suggested matching audio when no related_audio_id is chosen
        Product::create([
            'category_id' => $category->id,
            'title' => 'Logo Reveal Template',
            'slug' => 'logo-reveal-template',
            'asset_type' => 'video_template',
            'access_type' => 'subscription',
            'tags' => ['logo'],
            'status' => 'published',
            'published_at' => now(),
        ]);

        $this->get('/products/logo-reveal-template')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('relatedAudio.id', $audio->id)
                ->where('relatedAudio.is_explicit_match', false)
            );
    }

    public function test_video_product_auto_shows_similar_videos_even_across_categories(): void
    {
        $catA = Category::create(['name' => 'Transitions', 'slug' => 'transitions']);
        $catB = Category::create(['name' => 'Motion Backgrounds', 'slug' => 'motion-backgrounds']);

        $currentVideo = Product::create([
            'category_id' => null,
            'title' => 'Uncategorized Video Asset',
            'slug' => 'uncategorized-video-asset',
            'asset_type' => 'video_template',
            'access_type' => 'subscription',
            'preview_type' => 'video',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $otherVideoA = Product::create([
            'category_id' => $catA->id,
            'title' => 'Glitch Transition Pack',
            'slug' => 'glitch-transition-pack',
            'asset_type' => 'video_template',
            'access_type' => 'subscription',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $otherVideoB = Product::create([
            'category_id' => $catB->id,
            'title' => '4K Neon Footage Loop',
            'slug' => '4k-neon-footage-loop',
            'asset_type' => 'video_footage',
            'access_type' => 'free',
            'is_free' => true,
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Non-video asset should NOT be auto-included in Similar Videos
        $nonVideo = Product::create([
            'category_id' => $catA->id,
            'title' => 'Vector Icon Kit',
            'slug' => 'vector-icon-kit',
            'asset_type' => 'vector',
            'access_type' => 'free',
            'is_free' => true,
            'status' => 'published',
            'published_at' => now(),
        ]);

        $this->get("/products/{$currentVideo->slug}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('relatedProducts', 2)
                ->where('relatedProducts', function ($items) use ($otherVideoA, $otherVideoB, $nonVideo) {
                    $ids = collect($items)->pluck('id')->all();

                    return in_array($otherVideoA->id, $ids, true)
                        && in_array($otherVideoB->id, $ids, true)
                        && ! in_array($nonVideo->id, $ids, true);
                })
            );
    }

    public function test_homepage_exposes_all_asset_types_and_explore_matches_legacy_types(): void
    {
        Product::create([
            'title' => 'Cinema Transitions Pack',
            'slug' => 'cinema-transitions-pack',
            'asset_type' => 'video_template',
            'access_type' => 'subscription',
            'status' => 'published',
            'published_at' => now(),
        ]);

        // Legacy product with product_type='audio_pack' and asset_type='other'
        Product::create([
            'title' => 'Warm Lo-Fi Loops',
            'slug' => 'warm-lo-fi-loops',
            'asset_type' => 'other',
            'product_type' => 'audio_pack',
            'preview_type' => 'audio',
            'access_type' => 'free',
            'is_free' => true,
            'status' => 'published',
            'published_at' => now(),
        ]);

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('assetTypes', 18)
                ->where('assetTypes', function ($items) {
                    $byKey = collect($items)->keyBy('key');

                    return $byKey->has('photo')
                        && $byKey->has('sound_effect')
                        && $byKey->has('3d_model')
                        && $byKey['video_template']['products_count'] === 1
                        && $byKey['music']['products_count'] === 1
                        && $byKey['music']['href'] === '/audio?asset_type=music';
                })
            );

        $this->get('/explore?asset_type=music')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('products.data', 1)
                ->where('products.data.0.slug', 'warm-lo-fi-loops')
            );
    }
}
