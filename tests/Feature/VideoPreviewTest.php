<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Services\VideoPreviewService;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
}
