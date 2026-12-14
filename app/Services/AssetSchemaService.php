<?php

namespace App\Services;

class AssetSchemaService
{
    public const ASSET_TYPES = [
        'photo' => [
            'label' => 'Photos / Stock Images',
            'legacy_type' => 'photo',
            'preview_type' => 'gallery',
            'auto_thumbnail' => true,
            'default_icon' => 'image',
            'accepted_extensions' => ['jpg', 'jpeg', 'png', 'webp', 'tiff', 'raw', 'zip'],
            'fields' => [
                ['key' => 'resolution', 'label' => 'Resolution', 'type' => 'text', 'placeholder' => 'e.g. 6000 × 4000 px'],
                ['key' => 'orientation', 'label' => 'Orientation', 'type' => 'select', 'options' => ['Landscape', 'Portrait', 'Square']],
                ['key' => 'color_space', 'label' => 'Color Space', 'type' => 'text', 'placeholder' => 'e.g. sRGB'],
            ],
        ],
        'vector' => [
            'label' => 'Vector Graphics',
            'legacy_type' => 'vector',
            'preview_type' => 'gallery',
            'auto_thumbnail' => true,
            'default_icon' => 'pen-tool',
            'accepted_extensions' => ['svg', 'ai', 'eps', 'pdf', 'zip'],
            'fields' => [
                ['key' => 'vector_format', 'label' => 'Vector Format', 'type' => 'text', 'placeholder' => 'e.g. SVG, AI, EPS'],
                ['key' => 'compatible_software', 'label' => 'Compatible Software', 'type' => 'text', 'placeholder' => 'e.g. Adobe Illustrator, Figma'],
            ],
        ],
        'illustration' => [
            'label' => 'Illustrations',
            'legacy_type' => 'illustration',
            'preview_type' => 'gallery',
            'auto_thumbnail' => true,
            'default_icon' => 'palette',
            'accepted_extensions' => ['svg', 'ai', 'eps', 'png', 'psd', 'zip'],
            'fields' => [
                ['key' => 'resolution', 'label' => 'Resolution / Canvas', 'type' => 'text', 'placeholder' => 'e.g. 4000 × 4000 px'],
                ['key' => 'compatible_software', 'label' => 'Compatible Software', 'type' => 'text', 'placeholder' => 'e.g. Illustrator, Procreate'],
            ],
        ],
        'graphic_template' => [
            'label' => 'Graphic Templates',
            'legacy_type' => 'design_template',
            'preview_type' => 'gallery',
            'auto_thumbnail' => false,
            'default_icon' => 'layers',
            'accepted_extensions' => ['psd', 'ai', 'indd', 'fig', 'canva', 'zip'],
            'fields' => [
                ['key' => 'resolution', 'label' => 'Dimensions / Print Size', 'type' => 'text', 'placeholder' => 'e.g. A4 / 1080 × 1080 px'],
                ['key' => 'compatible_software', 'label' => 'Compatible Software', 'type' => 'text', 'placeholder' => 'e.g. Adobe Photoshop, Illustrator'],
            ],
        ],
        'video_footage' => [
            'label' => 'Video Footage',
            'legacy_type' => 'video_footage',
            'preview_type' => 'video',
            'auto_thumbnail' => true,
            'default_icon' => 'film',
            'accepted_extensions' => ['mp4', 'mov', 'webm', 'mxf', 'zip'],
            'fields' => [
                ['key' => 'resolution', 'label' => 'Resolution', 'type' => 'text', 'placeholder' => 'e.g. 3840 × 2160 (4K)'],
                ['key' => 'duration', 'label' => 'Duration', 'type' => 'text', 'placeholder' => 'e.g. 0:18'],
                ['key' => 'fps', 'label' => 'FPS', 'type' => 'text', 'placeholder' => 'e.g. 60 fps'],
            ],
        ],
        'video_template' => [
            'label' => 'Video Templates',
            'legacy_type' => 'video_template',
            'preview_type' => 'video',
            'auto_thumbnail' => true,
            'default_icon' => 'clapperboard',
            'accepted_extensions' => ['aep', 'prproj', 'mogrt', 'drp', 'fcpx', 'zip'],
            'fields' => [
                ['key' => 'editing_software', 'label' => 'Editing Software', 'type' => 'text', 'placeholder' => 'e.g. Adobe After Effects'],
                ['key' => 'required_plugins', 'label' => 'Required Plugins', 'type' => 'text', 'placeholder' => 'e.g. None required'],
                ['key' => 'resolution', 'label' => 'Resolution', 'type' => 'text', 'placeholder' => 'e.g. 1920 × 1080 (Full HD)'],
                ['key' => 'duration', 'label' => 'Duration', 'type' => 'text', 'placeholder' => 'e.g. 0:30'],
                ['key' => 'fps', 'label' => 'FPS', 'type' => 'text', 'placeholder' => 'e.g. 30 fps'],
            ],
        ],
        'motion_graphics' => [
            'label' => 'Motion Graphics',
            'legacy_type' => 'motion_graphics',
            'preview_type' => 'video',
            'auto_thumbnail' => true,
            'default_icon' => 'sparkles',
            'accepted_extensions' => ['mp4', 'mov', 'webm', 'aep', 'json', 'zip'],
            'fields' => [
                ['key' => 'resolution', 'label' => 'Resolution', 'type' => 'text', 'placeholder' => 'e.g. 3840 × 2160'],
                ['key' => 'duration', 'label' => 'Duration', 'type' => 'text', 'placeholder' => 'e.g. 0:12'],
                ['key' => 'fps', 'label' => 'FPS', 'type' => 'text', 'placeholder' => 'e.g. 60 fps'],
                ['key' => 'alpha_channel', 'label' => 'Alpha Channel', 'type' => 'boolean'],
            ],
        ],
        'music' => [
            'label' => 'Music',
            'legacy_type' => 'audio',
            'preview_type' => 'audio',
            'auto_thumbnail' => true,
            'default_icon' => 'music',
            'accepted_extensions' => ['mp3', 'wav', 'flac', 'aac', 'ogg', 'zip'],
            'fields' => [
                ['key' => 'duration', 'label' => 'Duration', 'type' => 'text', 'placeholder' => 'e.g. 2:45'],
                ['key' => 'audio_format', 'label' => 'Audio Format', 'type' => 'text', 'placeholder' => 'e.g. WAV, MP3 (320 kbps)'],
                ['key' => 'genre_mood', 'label' => 'Genre / Mood', 'type' => 'text', 'placeholder' => 'e.g. Cinematic, Uplifting'],
                ['key' => 'bpm', 'label' => 'BPM', 'type' => 'text', 'placeholder' => 'e.g. 120'],
            ],
        ],
        'sound_effect' => [
            'label' => 'Sound Effects',
            'legacy_type' => 'sound_effect',
            'preview_type' => 'audio',
            'auto_thumbnail' => true,
            'default_icon' => 'volume-2',
            'accepted_extensions' => ['wav', 'mp3', 'ogg', 'aiff', 'zip'],
            'fields' => [
                ['key' => 'duration', 'label' => 'Duration', 'type' => 'text', 'placeholder' => 'e.g. 0:04'],
                ['key' => 'audio_format', 'label' => 'Audio Format', 'type' => 'text', 'placeholder' => 'e.g. WAV 24-bit / 48kHz'],
                ['key' => 'genre_mood', 'label' => 'Category / Mood', 'type' => 'text', 'placeholder' => 'e.g. UI, Whoosh, Impact'],
            ],
        ],
        'presentation' => [
            'label' => 'Presentation Templates',
            'legacy_type' => 'presentation',
            'preview_type' => 'presentation',
            'auto_thumbnail' => true,
            'default_icon' => 'presentation',
            'accepted_extensions' => ['pptx', 'ppt', 'key', 'odp', 'pdf', 'zip'],
            'fields' => [
                ['key' => 'slide_count', 'label' => 'Slide Count', 'type' => 'number', 'placeholder' => 'e.g. 32'],
                ['key' => 'editing_software', 'label' => 'Software', 'type' => 'text', 'placeholder' => 'e.g. PowerPoint, Keynote, Google Slides'],
                ['key' => 'aspect_ratio', 'label' => 'Aspect Ratio', 'type' => 'select', 'options' => ['16:9', '4:3', 'A4']],
            ],
        ],
        'website_template' => [
            'label' => 'Website Templates',
            'legacy_type' => 'website_template',
            'preview_type' => 'website',
            'auto_thumbnail' => true,
            'default_icon' => 'globe',
            'accepted_extensions' => ['zip', 'html', 'tsx', 'jsx'],
            'fields' => [
                ['key' => 'framework', 'label' => 'Framework / Technology', 'type' => 'text', 'placeholder' => 'e.g. React, Next.js, Tailwind CSS, HTML5'],
                ['key' => 'live_preview_url', 'label' => 'Live Preview URL', 'type' => 'url', 'placeholder' => 'https://demo.oltagdigital.com/...'],
                ['key' => 'responsive_support', 'label' => 'Responsive Support', 'type' => 'boolean'],
            ],
        ],
        'ui_kit' => [
            'label' => 'UI Kits',
            'legacy_type' => 'ui_kit',
            'preview_type' => 'website',
            'auto_thumbnail' => false,
            'default_icon' => 'layout-grid',
            'accepted_extensions' => ['fig', 'sketch', 'xd', 'psd', 'zip'],
            'fields' => [
                ['key' => 'framework', 'label' => 'Design Tool / Framework', 'type' => 'text', 'placeholder' => 'e.g. Figma, Sketch, Adobe XD'],
                ['key' => 'live_preview_url', 'label' => 'Live Preview URL (optional)', 'type' => 'url', 'placeholder' => 'https://...'],
                ['key' => 'responsive_support', 'label' => 'Responsive Components', 'type' => 'boolean'],
            ],
        ],
        'font' => [
            'label' => 'Fonts',
            'legacy_type' => 'font',
            'preview_type' => 'font',
            'auto_thumbnail' => true,
            'default_icon' => 'type',
            'accepted_extensions' => ['ttf', 'otf', 'woff', 'woff2', 'zip'],
            'fields' => [
                ['key' => 'font_family', 'label' => 'Font Family', 'type' => 'text', 'placeholder' => 'e.g. Oltag Sans'],
                ['key' => 'font_styles', 'label' => 'Styles & Weights', 'type' => 'text', 'placeholder' => 'e.g. Regular, Medium, Bold, Italic'],
                ['key' => 'supported_formats', 'label' => 'Supported Formats', 'type' => 'text', 'placeholder' => 'e.g. OTF, TTF, WOFF2'],
            ],
        ],
        '3d_model' => [
            'label' => '3D Models',
            'legacy_type' => '3d_model',
            'preview_type' => '3d',
            'auto_thumbnail' => false,
            'default_icon' => 'box',
            'accepted_extensions' => ['glb', 'gltf', 'obj', 'fbx', 'blend', 'c4d', 'zip'],
            'fields' => [
                ['key' => 'model_format', 'label' => 'Model Format', 'type' => 'text', 'placeholder' => 'e.g. GLB, FBX, OBJ, BLEND'],
                ['key' => 'texture_info', 'label' => 'Texture Information', 'type' => 'text', 'placeholder' => 'e.g. 4K PBR Textures Included'],
                ['key' => 'poly_count', 'label' => 'Poly Count', 'type' => 'text', 'placeholder' => 'e.g. 24,500 tris'],
            ],
        ],
        'mockup' => [
            'label' => 'Mockups',
            'legacy_type' => 'design_template',
            'preview_type' => 'gallery',
            'auto_thumbnail' => false,
            'default_icon' => 'smartphone',
            'accepted_extensions' => ['psd', 'fig', 'ai', 'zip'],
            'fields' => [
                ['key' => 'resolution', 'label' => 'Resolution', 'type' => 'text', 'placeholder' => 'e.g. 4500 × 3000 px'],
                ['key' => 'compatible_software', 'label' => 'Compatible Software', 'type' => 'text', 'placeholder' => 'e.g. Adobe Photoshop (Smart Objects)'],
            ],
        ],
        'photoshop_action' => [
            'label' => 'Photoshop Actions',
            'legacy_type' => 'design_template',
            'preview_type' => 'gallery',
            'auto_thumbnail' => false,
            'default_icon' => 'wand-2',
            'accepted_extensions' => ['atn', 'zip'],
            'fields' => [
                ['key' => 'compatible_software', 'label' => 'Photoshop Version', 'type' => 'text', 'placeholder' => 'e.g. Adobe Photoshop CC 2020+'],
            ],
        ],
        'lightroom_preset' => [
            'label' => 'Lightroom Presets',
            'legacy_type' => 'design_template',
            'preview_type' => 'gallery',
            'auto_thumbnail' => false,
            'default_icon' => 'sliders',
            'accepted_extensions' => ['xmp', 'lrtemplate', 'dng', 'zip'],
            'fields' => [
                ['key' => 'compatible_software', 'label' => 'Lightroom Version', 'type' => 'text', 'placeholder' => 'e.g. Lightroom Classic & Mobile'],
            ],
        ],
        'other' => [
            'label' => 'Other Digital Assets',
            'legacy_type' => 'ebook',
            'preview_type' => 'gallery',
            'auto_thumbnail' => false,
            'default_icon' => 'file-archive',
            'accepted_extensions' => ['zip', 'pdf', 'epub', 'json', 'csv', 'txt'],
            'fields' => [
                ['key' => 'compatible_software', 'label' => 'Compatible Software', 'type' => 'text', 'placeholder' => 'Optional'],
            ],
        ],
    ];

    public static function all(): array
    {
        return self::ASSET_TYPES;
    }

    public static function get(string $assetType): array
    {
        return self::ASSET_TYPES[$assetType] ?? self::ASSET_TYPES['other'];
    }

    public static function keys(): array
    {
        return array_keys(self::ASSET_TYPES);
    }

    public static function labelFor(?string $assetType): string
    {
        return (self::ASSET_TYPES[$assetType ?? 'other'] ?? self::ASSET_TYPES['other'])['label'];
    }

    public static function legacyProductType(string $assetType): string
    {
        return self::get($assetType)['legacy_type'];
    }

    public static function defaultPreviewType(string $assetType): string
    {
        return self::get($assetType)['preview_type'];
    }

    public static function sanitizeMetadata(string $assetType, array $input): array
    {
        $schema = self::get($assetType);
        $allowedKeys = collect($schema['fields'])->pluck('key')->all();
        $clean = [];

        foreach ($allowedKeys as $key) {
            if (! array_key_exists($key, $input)) {
                continue;
            }
            $val = $input[$key];
            if ($val === null || $val === '') {
                continue;
            }
            if ($key === 'live_preview_url') {
                $url = filter_var(trim((string) $val), FILTER_VALIDATE_URL);
                if ($url && preg_match('#^https?://#i', $url)) {
                    $clean[$key] = $url;
                }
                continue;
            }
            $clean[$key] = is_bool($val) ? $val : (is_numeric($val) && $key === 'slide_count' ? (int) $val : trim((string) $val));
        }

        return $clean;
    }

    /**
     * Frontend schema payload for dynamic conditional forms.
     */
    public static function frontendSchema(): array
    {
        $out = [];
        foreach (self::ASSET_TYPES as $key => $config) {
            $out[] = [
                'key' => $key,
                'label' => $config['label'],
                'preview_type' => $config['preview_type'],
                'auto_thumbnail' => $config['auto_thumbnail'],
                'default_icon' => $config['default_icon'],
                'accepted_extensions' => $config['accepted_extensions'],
                'fields' => $config['fields'],
            ];
        }

        return $out;
    }
}
