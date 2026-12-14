<?php

namespace Database\Seeders;

use App\Models\Bundle;
use App\Models\Category;
use App\Models\Coupon;
use App\Models\HomepageCollection;
use App\Models\Product;
use App\Models\ProductFile;
use App\Models\SiteSetting;
use App\Models\SubscriptionPlan;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use ZipArchive;

class DemoCatalogSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['name' => 'Vector Graphics', 'slug' => 'vector-graphics', 'description' => 'Scalable SVG, AI, and EPS illustration & icon packs.', 'sort_order' => 1],
            ['name' => 'Design & PSD Templates', 'slug' => 'design-templates', 'description' => 'Editable social media, branding, and mockup kits.', 'sort_order' => 2],
            ['name' => 'Audio Packs', 'slug' => 'audio-packs', 'description' => 'Royalty-free WAV loops, SFX, and creator stems.', 'sort_order' => 3],
            ['name' => 'E-Books & Guides', 'slug' => 'ebooks-guides', 'description' => 'Practical playbooks and workflows in PDF/EPUB.', 'sort_order' => 4],
            ['name' => 'Video & Presets', 'slug' => 'video-presets', 'description' => 'Motion graphics, LUTs, and Lightroom presets.', 'sort_order' => 5],
            ['name' => 'Website Templates & Themes', 'slug' => 'website-templates-themes', 'description' => 'Responsive HTML, React, Tailwind, Laravel, and WordPress templates.', 'sort_order' => 6],
        ];

        $catMap = [];
        foreach ($categories as $cat) {
            $catMap[$cat['slug']] = Category::updateOrCreate(['slug' => $cat['slug']], $cat);
        }

        // 1. Editable Vector Pack
        $vectorThumb = $this->createPngCover('previews/demo/vector-pack.png', 'Oltag Geometric Vector Pack', 'SVG • AI • EPS | 48 Editable Assets', [109, 40, 217], [15, 23, 42]);
        $vectorZip = $this->createZipArchive('downloads/demo/oltag-geometric-vector-pack.zip', [
            '01-oltag-prism.svg' => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#8b5cf6"/><stop offset="100%" stop-color="#ec4899"/></linearGradient></defs><rect width="240" height="240" rx="32" fill="#09090b"/><polygon points="120,36 204,192 36,192" fill="url(#g)"/></svg>',
            '02-oltag-orbit.svg' => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><rect width="240" height="240" rx="32" fill="#09090b"/><circle cx="120" cy="120" r="70" fill="none" stroke="#8b5cf6" stroke-width="14"/><circle cx="120" cy="120" r="24" fill="#22d3ee"/></svg>',
            'README-LICENCE.txt' => "Oltag Digital — Commercial Licence\nUse in unlimited personal and commercial client projects.",
        ]);

        $vectorProduct = Product::updateOrCreate(
            ['slug' => 'oltag-geometric-brand-vector-pack'],
            [
                'category_id' => $catMap['vector-graphics']->id,
                'title' => 'Oltag Geometric Brand Vector Pack',
                'short_description' => '48 crisp, editable geometric shapes, badges, and brand marks in SVG & EPS.',
                'full_description' => "Built for modern brand identities, pitch decks, and landing pages.\n\nIncludes 48 layered vector shapes with clean anchor points, ready to recolor in Illustrator, Figma, or Affinity Designer.",
                'product_type' => 'vector',
                'asset_type' => 'vector',
                'file_format' => 'SVG, EPS',
                'compatible_software' => ['Adobe Illustrator', 'Figma', 'Affinity Designer'],
                'software_requirements' => 'Works in Figma, Adobe Illustrator CC+, or any SVG-compatible editor.',
                'tags' => ['vector', 'geometric', 'branding', 'svg'],
                'price_paise' => 49900,
                'sale_price_paise' => 34900,
                'is_free' => false,
                'license_type' => 'commercial',
                'license_terms' => 'Commercial use allowed for client branding, web, and print. Do not resell raw source files.',
                'thumbnail_path' => $vectorThumb,
                'preview_type' => 'gallery',
                'preview_media' => [
                    ['type' => 'image', 'path' => $vectorThumb, 'label' => 'Vector Sheet Overview'],
                ],
                'status' => 'published',
                'published_at' => now()->subDays(5),
                'is_featured' => true,
                'is_demo' => true,
                'version' => '1.2.0',
            ]
        );
        $this->attachSingleFile($vectorProduct, 'oltag-geometric-vector-pack.zip', $vectorZip, 'application/zip');

        // 2. Social Media Carousel Kit (used in Bundle)
        $socialThumb1 = $this->createPngCover('previews/demo/social-carousel.png', 'Instagram Carousel PSD & Figma Kit', '20 Editable Layouts • 1080x1350', [192, 38, 211], [24, 24, 27]);
        $socialZip1 = $this->createZipArchive('downloads/demo/instagram-carousel-kit.zip', [
            'carousel-grid-spec.txt' => "20 Instagram Carousel Layouts (1080x1350px)\nSafe margins: 80px\nFonts: Plus Jakarta Sans & Inter",
            'slide-template.svg' => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350"><rect width="1080" height="1350" fill="#18181b"/><text x="90" y="200" fill="#ffffff" font-size="64" font-family="sans-serif">Carousel Slide 01</text></svg>',
        ]);
        $socialProduct1 = Product::updateOrCreate(
            ['slug' => 'instagram-carousel-psd-figma-kit'],
            [
                'category_id' => $catMap['design-templates']->id,
                'title' => 'Instagram Carousel PSD & Figma Kit',
                'short_description' => '20 high-converting editorial carousel templates for creators and agencies.',
                'full_description' => 'Swipe-ready carousel templates designed for crisp typography and fast brand customization.',
                'product_type' => 'psd',
                'asset_type' => 'graphic_template',
                'file_format' => 'PSD, FIG, SVG',
                'compatible_software' => ['Adobe Photoshop', 'Figma'],
                'software_requirements' => 'Adobe Photoshop CC 2020+ or free Figma account.',
                'tags' => ['instagram', 'social media', 'psd', 'figma'],
                'price_paise' => 79900,
                'sale_price_paise' => null,
                'is_free' => false,
                'license_type' => 'commercial',
                'license_terms' => 'Use for unlimited client and personal social accounts.',
                'thumbnail_path' => $socialThumb1,
                'preview_type' => 'gallery',
                'preview_media' => [['type' => 'image', 'path' => $socialThumb1, 'label' => 'Carousel Previews']],
                'status' => 'published',
                'published_at' => now()->subDays(4),
                'is_featured' => true,
                'is_demo' => true,
                'version' => '1.0.0',
            ]
        );
        $this->attachSingleFile($socialProduct1, 'instagram-carousel-kit.zip', $socialZip1, 'application/zip');

        // 3. YouTube Thumbnail & Story Kit (used in Bundle)
        $socialThumb2 = $this->createPngCover('previews/demo/youtube-thumbs.png', 'YouTube Thumbnail & Story Kit', '15 High-CTR PSD & PNG Layouts', [225, 29, 72], [24, 24, 27]);
        $socialZip2 = $this->createZipArchive('downloads/demo/youtube-thumbnail-kit.zip', [
            'thumbnail-guide.txt' => '15 YouTube Thumbnail Templates (1280x720) + 10 Story Frames (1080x1920)',
        ]);
        $socialProduct2 = Product::updateOrCreate(
            ['slug' => 'youtube-thumbnail-story-templates'],
            [
                'category_id' => $catMap['design-templates']->id,
                'title' => 'YouTube Thumbnail & Story Templates',
                'short_description' => '15 bold YouTube thumbnail layouts and 10 matching vertical story frames.',
                'full_description' => 'Stand out in crowded feeds with layered headline treatments, glow accents, and cutout frames.',
                'product_type' => 'design_template',
                'asset_type' => 'graphic_template',
                'file_format' => 'PSD, PNG',
                'compatible_software' => ['Adobe Photoshop', 'Canva', 'Figma'],
                'software_requirements' => 'Adobe Photoshop CC+ or PNG overlays in Canva.',
                'tags' => ['youtube', 'thumbnails', 'social'],
                'price_paise' => 69900,
                'sale_price_paise' => null,
                'is_free' => false,
                'license_type' => 'commercial',
                'license_terms' => 'Commercial use for your channels and client channels.',
                'thumbnail_path' => $socialThumb2,
                'preview_type' => 'gallery',
                'preview_media' => [['type' => 'image', 'path' => $socialThumb2, 'label' => 'Thumbnail Showcase']],
                'status' => 'published',
                'published_at' => now()->subDays(3),
                'is_featured' => false,
                'is_demo' => true,
                'version' => '1.0.0',
            ]
        );
        $this->attachSingleFile($socialProduct2, 'youtube-thumbnail-kit.zip', $socialZip2, 'application/zip');

        // Social Media Template Bundle
        $bundleThumb = $this->createPngCover('previews/demo/social-bundle.png', 'Creator Launch Social Media Bundle', '2 Complete Kits • Save ₹699', [124, 58, 237], [9, 9, 11]);
        $bundle = Bundle::updateOrCreate(
            ['slug' => 'creator-launch-social-media-bundle'],
            [
                'title' => 'Creator Launch Social Media Bundle',
                'short_description' => 'Everything you need for Instagram carousels, YouTube thumbnails, and Stories in one discounted bundle.',
                'full_description' => "Get both our Instagram Carousel Kit and YouTube Thumbnail & Story Kit together and save ₹699.\n\nBoth products unlock immediately in your My Downloads dashboard after payment.",
                'thumbnail_path' => $bundleThumb,
                'price_paise' => 149800,
                'sale_price_paise' => 79900,
                'license_type' => 'commercial',
                'license_terms' => 'Full commercial rights across all included template packs.',
                'status' => 'published',
                'is_featured' => true,
                'is_demo' => true,
            ]
        );
        $bundle->products()->sync([
            $socialProduct1->id => ['sort_order' => 0],
            $socialProduct2->id => ['sort_order' => 1],
        ]);

        // 4. Downloadable E-Book
        $ebookThumb = $this->createPngCover('previews/demo/ebook-cover.png', 'Digital Product Playbook', '84-Page PDF Guide for Creators', [14, 165, 233], [15, 23, 42]);
        $ebookPdf = $this->createMinimalPdf('downloads/demo/indian-creators-digital-playbook.pdf', 'The Indian Creator Digital Product Playbook - Oltag Digital');
        $ebookProduct = Product::updateOrCreate(
            ['slug' => 'indian-creator-digital-product-playbook'],
            [
                'category_id' => $catMap['ebooks-guides']->id,
                'title' => "The Indian Creator's Digital Product Playbook",
                'short_description' => 'Step-by-step guide to packaging, pricing in INR, and launching digital downloads.',
                'full_description' => "Learn how to turn your design templates, presets, and knowledge into repeatable digital products.\n\nCovers INR pricing psychology, licensing clarity, and launch checklists.",
                'product_type' => 'ebook',
                'asset_type' => 'other',
                'file_format' => 'PDF',
                'compatible_software' => ['Any PDF Reader', 'Apple Books', 'Kindle'],
                'software_requirements' => 'Readable on any phone, tablet, or desktop PDF reader.',
                'tags' => ['ebook', 'guide', 'creator', 'pdf'],
                'price_paise' => 29900,
                'sale_price_paise' => null,
                'is_free' => false,
                'license_type' => 'personal',
                'license_terms' => 'Personal reading & reference licence for one buyer.',
                'thumbnail_path' => $ebookThumb,
                'preview_type' => 'gallery',
                'preview_media' => [['type' => 'image', 'path' => $ebookThumb, 'label' => 'E-Book Cover']],
                'status' => 'published',
                'published_at' => now()->subDays(2),
                'is_featured' => true,
                'is_demo' => true,
                'version' => '2.0.0',
            ]
        );
        $this->attachSingleFile($ebookProduct, 'indian-creators-digital-playbook.pdf', $ebookPdf, 'application/pdf');

        // 5. Audio Sample Pack (with real playable WAV preview)
        $audioThumb = $this->createPngCover('previews/demo/audio-pack.png', 'Lo-Fi & Cinematic Audio Pack', '24-bit WAV Stems & Transitions', [16, 185, 129], [9, 9, 11]);
        $audioSamplePublic = $this->createWavSample('previews/demo/lofi-chord-preview.wav', 2.0, 261.63);
        $audioZip = $this->createZipArchive('downloads/demo/lofi-cinematic-audio-pack.zip', [
            '01-warm-chord-261hz.wav' => Storage::disk('public')->get($audioSamplePublic),
            'LICENSE.txt' => 'Royalty-free for YouTube, podcasts, reels, and commercial client videos.',
        ]);
        $audioProduct = Product::updateOrCreate(
            ['slug' => 'lofi-cinematic-creator-audio-pack'],
            [
                'category_id' => $catMap['audio-packs']->id,
                'title' => 'Lo-Fi & Cinematic Creator Audio Pack',
                'short_description' => 'Warm chord loops, risers, and subtle foley transitions in 24-bit WAV.',
                'full_description' => "Designed for YouTube storytelling, product reels, and podcasts.\n\nListen to the live audio preview above before purchasing.",
                'product_type' => 'audio_pack',
                'asset_type' => 'music',
                'file_format' => 'WAV',
                'compatible_software' => ['Adobe Premiere Pro', 'Ableton Live', 'Final Cut Pro', 'DaVinci Resolve'],
                'software_requirements' => 'Standard 44.1kHz WAV — works in every video editor and DAW.',
                'tags' => ['audio', 'wav', 'lofi', 'sfx'],
                'price_paise' => 59900,
                'sale_price_paise' => 44900,
                'is_free' => false,
                'license_type' => 'commercial',
                'license_terms' => '100% royalty-free for YouTube, client ads, and podcasts.',
                'thumbnail_path' => $audioThumb,
                'preview_type' => 'audio',
                'preview_media' => [
                    ['type' => 'audio', 'path' => $audioSamplePublic, 'label' => 'Warm Pad Chord Preview (WAV)'],
                ],
                'status' => 'published',
                'published_at' => now()->subDay(),
                'is_featured' => true,
                'is_demo' => true,
                'version' => '1.0.0',
            ]
        );
        $this->attachSingleFile($audioProduct, 'lofi-cinematic-audio-pack.zip', $audioZip, 'application/zip');

        // 6. Free Sample Product
        $freeThumb = $this->createPngCover('previews/demo/free-starter.png', 'Minimalist UI Badge Starter', 'FREE SAMPLE • SVG & PNG', [5, 150, 105], [15, 23, 42]);
        $freeZip = $this->createZipArchive('downloads/demo/oltag-free-badge-starter.zip', [
            'badge-verified.svg' => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#10b981"/><path d="M38 62l14 14 30-32" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/></svg>',
        ]);
        $freeProduct = Product::updateOrCreate(
            ['slug' => 'minimalist-ui-badge-starter-free-sample'],
            [
                'category_id' => $catMap['vector-graphics']->id,
                'title' => 'Minimalist UI Badge Starter (Free Sample)',
                'short_description' => 'Try Oltag Digital quality for free with 10 crisp SVG UI badges.',
                'full_description' => 'A free starter pack so you can test our vector quality and instant download flow before purchasing.',
                'product_type' => 'vector',
                'asset_type' => 'vector',
                'file_format' => 'SVG',
                'compatible_software' => ['Figma', 'Adobe Illustrator'],
                'software_requirements' => 'Any vector editor or browser.',
                'tags' => ['free', 'sample', 'svg', 'ui'],
                'price_paise' => 0,
                'sale_price_paise' => null,
                'is_free' => true,
                'license_type' => 'commercial',
                'license_terms' => 'Free for personal and commercial projects.',
                'thumbnail_path' => $freeThumb,
                'preview_type' => 'gallery',
                'preview_media' => [['type' => 'image', 'path' => $freeThumb, 'label' => 'Free Starter Preview']],
                'status' => 'published',
                'published_at' => now(),
                'is_featured' => false,
                'is_demo' => true,
                'version' => '1.0.0',
            ]
        );
        $this->attachSingleFile($freeProduct, 'oltag-free-badge-starter.zip', $freeZip, 'application/zip');

        // Coupons
        Coupon::updateOrCreate(['code' => 'OLTAG20'], [
            'description' => '20% off launch offer on all products and bundles',
            'discount_type' => 'percent',
            'discount_value' => 20,
            'min_order_paise' => 0,
            'is_active' => true,
        ]);

        Coupon::updateOrCreate(['code' => 'WELCOME100'], [
            'description' => 'Flat ₹100 off on orders above ₹400',
            'discount_type' => 'fixed_paise',
            'discount_value' => 10000,
            'min_order_paise' => 40000,
            'is_active' => true,
        ]);

        // Homepage Collection
        $collection = HomepageCollection::updateOrCreate(['slug' => 'creator-essentials'], [
            'title' => 'Creator Essentials',
            'subtitle' => 'Our most-downloaded packs for Indian designers, editors, and educators.',
            'sort_order' => 1,
            'is_active' => true,
        ]);
        $collection->products()->sync([
            $vectorProduct->id => ['sort_order' => 0],
            $socialProduct1->id => ['sort_order' => 1],
            $ebookProduct->id => ['sort_order' => 2],
            $audioProduct->id => ['sort_order' => 3],
        ]);

        // Support defaults
        SiteSetting::setValue('support_email', 'support@oltagdigital.in');
        SiteSetting::setValue('support_phone', '+91 98765 43210');
        SiteSetting::setValue('support_whatsapp', '+91 98765 43210');
        SiteSetting::setValue('support_hours', 'Mon–Sat, 10:00 AM – 7:00 PM IST');
        SiteSetting::setValue('announcement_text', 'All-access digital creative plans — download templates, videos, vectors, audio & more!');

        // Default Subscription Plans (Free assets remain unlimited outside paid packages)
        SubscriptionPlan::query()->where('slug', 'free-starter')->update(['status' => 'inactive']);

        SubscriptionPlan::updateOrCreate(['slug' => 'starter-monthly'], [
            'name' => 'Starter Plan',
            'description' => '5 files per day for 30 exact calendar days.',
            'billing_price_paise' => 19900,
            'original_price_paise' => null,
            'billing_interval' => 'monthly',
            'duration_days' => 30,
            'download_limit' => 0,
            'daily_download_limit' => 5,
            'quota_reset_interval' => 'monthly',
            'features' => [
                '5 downloadable files per day',
                'Full 30 calendar days validity',
                'Templates, vectors, audio, photos & fonts included',
                'Commercial client licence on all downloads',
            ],
            'status' => 'active',
            'is_featured' => false,
            'sort_order' => 1,
        ]);

        SubscriptionPlan::updateOrCreate(['slug' => 'creator-monthly'], [
            'name' => 'Full Subscription (1 Month)',
            'description' => 'Full creative library pass — valid for 30 calendar days from activation.',
            'billing_price_paise' => 54900,
            'original_price_paise' => 99900,
            'billing_interval' => 'monthly',
            'duration_days' => 30,
            'download_limit' => 0,
            'daily_download_limit' => 0,
            'quota_reset_interval' => 'monthly',
            'features' => [
                'Full 30 calendar days all-access pass',
                'Unlimited downloads across videos, audio, templates & fonts',
                'Commercial client licence on all packs',
                'Instant Razorpay UPI, card & netbanking checkout',
            ],
            'status' => 'active',
            'is_featured' => true,
            'sort_order' => 2,
        ]);

        SubscriptionPlan::updateOrCreate(['slug' => 'pro-annual'], [
            'name' => 'Pro Annual',
            'description' => 'Unlimited downloads for studios, agencies, and teams.',
            'billing_price_paise' => 399900,
            'billing_interval' => 'yearly',
            'download_limit' => 0,
            'quota_reset_interval' => 'yearly',
            'features' => ['Unlimited downloads across all categories', 'Extended commercial rights', 'Priority support & PDF invoices'],
            'status' => 'active',
            'is_featured' => false,
            'sort_order' => 3,
        ]);
    }

    private function attachSingleFile(Product $product, string $displayName, string $storagePath, string $mime): void
    {
        $size = Storage::disk('local')->size($storagePath);
        ProductFile::updateOrCreate(
            ['product_id' => $product->id, 'storage_path' => $storagePath],
            [
                'original_name' => $displayName,
                'display_name' => $displayName,
                'mime_type' => $mime,
                'size_bytes' => $size,
                'version' => $product->version,
                'is_active' => true,
                'sort_order' => 0,
            ]
        );
        $product->syncFileSizeCache();
    }

    private function createPngCover(string $relativePath, string $title, string $subtitle, array $accentRgb, array $bgRgb): string
    {
        $width = 800;
        $height = 600;
        $im = imagecreatetruecolor($width, $height);
        $bg = imagecolorallocate($im, $bgRgb[0], $bgRgb[1], $bgRgb[2]);
        $accent = imagecolorallocate($im, $accentRgb[0], $accentRgb[1], $accentRgb[2]);
        $white = imagecolorallocate($im, 255, 255, 255);
        $muted = imagecolorallocate($im, 212, 212, 216);

        imagefill($im, 0, 0, $bg);
        imagefilledellipse($im, 640, 120, 340, 340, $accent);
        imagefilledrectangle($im, 48, 430, 752, 545, imagecolorallocate($im, 24, 24, 27));

        imagestring($im, 5, 64, 455, $title, $white);
        imagestring($im, 3, 64, 490, $subtitle, $muted);
        imagestring($im, 2, 64, 52, 'OLTAG DIGITAL', $muted);

        ob_start();
        imagepng($im);
        $png = ob_get_clean();
        imagedestroy($im);

        Storage::disk('public')->put($relativePath, $png);

        return $relativePath;
    }

    private function createZipArchive(string $relativePath, array $files): string
    {
        $fullPath = Storage::disk('local')->path($relativePath);
        $dir = dirname($fullPath);
        if (! is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $zip = new ZipArchive;
        $zip->open($fullPath, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        foreach ($files as $name => $content) {
            $zip->addFromString($name, $content);
        }
        $zip->close();

        return $relativePath;
    }

    private function createWavSample(string $relativePath, float $seconds, float $freq): string
    {
        $sampleRate = 22050;
        $numSamples = (int) ($sampleRate * $seconds);
        $data = '';

        for ($i = 0; $i < $numSamples; $i++) {
            $t = $i / $sampleRate;
            $envelope = min(1.0, $t * 8) * max(0.0, 1.0 - ($t / $seconds));
            $wave = 0.5 * sin(2 * M_PI * $freq * $t) + 0.3 * sin(2 * M_PI * ($freq * 1.25) * $t);
            $sample = (int) ($wave * $envelope * 16000);
            $data .= pack('v', $sample & 0xFFFF);
        }

        $dataSize = strlen($data);
        $header = 'RIFF'.pack('V', 36 + $dataSize).'WAVEfmt '.pack('VvvVVvv', 16, 1, 1, $sampleRate, $sampleRate * 2, 2, 16).'data'.pack('V', $dataSize);
        Storage::disk('public')->put($relativePath, $header.$data);

        return $relativePath;
    }

    private function createMinimalPdf(string $relativePath, string $heading): string
    {
        $escaped = str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $heading);
        $stream = "BT /F1 18 Tf 54 720 Td ({$escaped}) Tj 0 -32 Td /F1 12 Tf (Oltag Digital - Digital Product Playbook Sample Edition) Tj ET";
        $len = strlen($stream);
        $pdf = "%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n4 0 obj << /Length {$len} >> stream\n{$stream}\nendstream endobj\n5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000241 00000 n \n0000000390 00000 n \ntrailer << /Size 6 /Root 1 0 R >>\nstartxref\n458\n%%EOF";

        Storage::disk('local')->put($relativePath, $pdf);

        return $relativePath;
    }
}
