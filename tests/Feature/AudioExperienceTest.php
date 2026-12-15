<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductFile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AudioExperienceTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private Category $audioCategory;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->admin = User::factory()->create(['role' => 'admin']);
        $this->audioCategory = Category::create([
            'name' => 'Music & SFX',
            'slug' => 'music-sfx',
            'is_active' => true,
        ]);
    }

    private function buildFakeWavBytes(int $durationSeconds = 2, int $sampleRate = 8000): string
    {
        $numChannels = 1;
        $bitsPerSample = 8;
        $byteRate = $sampleRate * $numChannels * ($bitsPerSample / 8);
        $dataSize = $byteRate * $durationSeconds;
        $riffSize = 36 + $dataSize;

        return 'RIFF'
            .pack('V', $riffSize)
            .'WAVE'
            .'fmt '
            .pack('V', 16)
            .pack('v', 1)
            .pack('v', $numChannels)
            .pack('V', $sampleRate)
            .pack('V', $byteRate)
            .pack('v', 1)
            .pack('v', $bitsPerSample)
            .'data'
            .pack('V', $dataSize)
            .str_repeat("\x80", $dataSize);
    }

    public function test_uploading_audio_file_auto_creates_playable_preview_duration_and_cover_icon(): void
    {
        $wavFile = UploadedFile::fake()->createWithContent('whoosh-hit.wav', $this->buildFakeWavBytes(2));

        $res = $this->actingAs($this->admin)->post('/admin/products', [
            'title' => 'Cinematic Whoosh Hit',
            'asset_type' => 'sound_effect',
            'category_id' => $this->audioCategory->id,
            'access_type' => 'free',
            'status' => 'published',
            'tags' => 'whoosh, impact, sfx',
            'metadata' => [
                'genre_mood' => 'Transitions',
            ],
            'download_files' => [$wavFile],
        ]);

        $res->assertRedirect();

        $product = Product::where('title', 'Cinematic Whoosh Hit')->firstOrFail();

        $this->assertNotNull($product->thumbnail_path);
        $this->assertEquals('auto_audio_cover', $product->thumbnail_source);
        Storage::disk('public')->assertExists($product->thumbnail_path);

        $audioPreview = collect($product->preview_media ?? [])->firstWhere('type', 'audio');
        $this->assertNotNull($audioPreview);
        Storage::disk('public')->assertExists($audioPreview['path']);

        $this->assertEquals('0:02', $product->metadata['duration'] ?? null);
        $this->assertEquals('WAV', $product->metadata['audio_format'] ?? null);
    }

    public function test_audio_preview_stream_supports_range_requests_and_fallback_for_tracks_without_preview_media(): void
    {
        $wavBytes = $this->buildFakeWavBytes(1);
        Storage::disk('local')->put('downloads/ambient-loop.wav', $wavBytes);

        $track = Product::create([
            'category_id' => $this->audioCategory->id,
            'title' => 'Ambient Horizon Loop',
            'slug' => 'ambient-horizon-loop',
            'asset_type' => 'music',
            'product_type' => 'audio',
            'file_format' => 'WAV',
            'tags' => ['ambient', 'calm'],
            'metadata' => ['genre_mood' => 'Ambient', 'bpm' => '95', 'duration' => '0:01'],
            'access_type' => 'subscription',
            'is_free' => false,
            'is_featured' => true,
            'preview_type' => 'audio',
            'preview_media' => [],
            'status' => 'published',
            'published_at' => now(),
        ]);

        ProductFile::create([
            'product_id' => $track->id,
            'original_name' => 'ambient-loop.wav',
            'display_name' => 'ambient-loop.wav',
            'storage_path' => 'downloads/ambient-loop.wav',
            'storage_driver' => 'local',
            'mime_type' => 'audio/wav',
            'size_bytes' => strlen($wavBytes),
            'is_active' => true,
        ]);

        // 1. Storefront exposes fallback /audio/{id}/preview stream URL & metadata
        $this->get('/audio')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('tracks.data.0.audio_preview_url', "/audio/{$track->id}/preview")
                ->where('tracks.data.0.genre_mood', 'Ambient')
                ->where('tracks.data.0.bpm', '95')
            );

        // 2. Full stream returns 200 with Accept-Ranges
        $fullRes = $this->get("/audio/{$track->id}/preview");
        $fullRes->assertOk();
        $fullRes->assertHeader('Accept-Ranges', 'bytes');

        // 3. Range request returns 206 Partial Content for seeking
        $rangeRes = $this->get("/audio/{$track->id}/preview", ['Range' => 'bytes=0-15']);
        $rangeRes->assertStatus(206);
        $rangeRes->assertHeader('Content-Range', 'bytes 0-15/'.strlen($wavBytes));
    }

    public function test_home_keeps_audio_tracks_out_of_regular_product_card_grids(): void
    {
        $photo = Product::create([
            'category_id' => $this->audioCategory->id,
            'title' => 'Minimal Poster Template',
            'slug' => 'minimal-poster-template',
            'asset_type' => 'graphic_template',
            'product_type' => 'design_template',
            'access_type' => 'free',
            'is_free' => true,
            'is_featured' => true,
            'preview_type' => 'gallery',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $track = Product::create([
            'category_id' => $this->audioCategory->id,
            'title' => 'Upbeat Corporate Beat',
            'slug' => 'upbeat-corporate-beat',
            'asset_type' => 'music',
            'product_type' => 'audio',
            'access_type' => 'free',
            'is_free' => true,
            'is_featured' => true,
            'preview_type' => 'audio',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $this->get('/')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('featuredProducts', 1)
                ->where('featuredProducts.0.id', $photo->id)
                ->has('newArrivals', 1)
                ->where('newArrivals.0.id', $photo->id)
                ->has('audioTracks', 1)
                ->where('audioTracks.0.id', $track->id)
            );
    }
}
