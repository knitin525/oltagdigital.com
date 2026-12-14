<?php

namespace App\Services;

use App\Models\Product;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use ZipArchive;

class ThumbnailGeneratorService
{
    public function processProduct(
        Product $product,
        bool $forceThumbnail = false,
        ?string $uploadedVideoLocalPath = null,
        ?string $uploadedVideoExtension = null
    ): array {
        $product->loadMissing('activeFiles');
        $primaryFile = $product->activeFiles->first();
        $metadata = $product->metadata ?? [];
        $updates = [];

        // Always sync downloadable file size
        $totalBytes = (int) $product->activeFiles->sum('size_bytes');
        $updates['downloadable_file_size_bytes'] = $totalBytes;

        if ($primaryFile && empty($product->file_format)) {
            $ext = strtoupper(pathinfo($primaryFile->original_name, PATHINFO_EXTENSION));
            if ($ext !== '') {
                $updates['file_format'] = $ext;
            }
        }

        // Only auto-generate thumbnail if none exists or forced
        $shouldGenerateThumb = $forceThumbnail || empty($product->thumbnail_path);

        if ($primaryFile && $primaryFile->storage_driver === 'local' && Storage::disk('local')->exists($primaryFile->storage_path)) {
            $localPath = Storage::disk('local')->path($primaryFile->storage_path);
            $ext = strtolower(pathinfo($primaryFile->original_name, PATHINFO_EXTENSION));

            switch ($product->asset_type) {
                case 'photo':
                case 'illustration':
                case 'graphic_template':
                case 'mockup':
                    if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
                        $info = $this->processImageFile($localPath, $product->id, $shouldGenerateThumb);
                        $metadata = array_merge($metadata, $info['metadata']);
                        if ($shouldGenerateThumb && $info['thumbnail_path']) {
                            $updates['thumbnail_path'] = $info['thumbnail_path'];
                            $updates['thumbnail_source'] = 'auto_image';
                            $updates['thumbnail_generated_at'] = now();
                        }
                    }
                    break;

                case 'vector':
                    if ($ext === 'svg' && $shouldGenerateThumb) {
                        $svgThumb = $this->copySafeSvgThumbnail($localPath, $product->id);
                        if ($svgThumb) {
                            $updates['thumbnail_path'] = $svgThumb;
                            $updates['thumbnail_source'] = 'auto_vector';
                            $updates['thumbnail_generated_at'] = now();
                        }
                    }
                    break;

                case 'video_footage':
                case 'video_template':
                case 'motion_graphics':
                    if (in_array($ext, ['mp4', 'mov', 'webm', 'mkv'], true)) {
                        $videoInfo = $this->probeAndExtractVideoFrame($localPath, $product->id, $shouldGenerateThumb);
                        $metadata = array_merge($metadata, $videoInfo['metadata']);
                        if ($shouldGenerateThumb && $videoInfo['thumbnail_path']) {
                            $updates['thumbnail_path'] = $videoInfo['thumbnail_path'];
                            $updates['thumbnail_source'] = 'auto_video_frame';
                            $updates['thumbnail_generated_at'] = now();
                        }
                    }
                    break;

                case 'music':
                case 'sound_effect':
                    if (in_array($ext, ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'], true)) {
                        $audioMeta = $this->probeAudioMetadata($localPath, $ext);
                        $metadata = array_merge($metadata, $audioMeta);
                    }
                    if ($shouldGenerateThumb) {
                        $updates['thumbnail_source'] = 'auto_audio_icon';
                    }
                    break;

                case 'presentation':
                    if ($ext === 'pptx') {
                        $pptxInfo = $this->processPptxFile($localPath, $product->id, $shouldGenerateThumb);
                        $metadata = array_merge($metadata, $pptxInfo['metadata']);
                        if ($shouldGenerateThumb && $pptxInfo['thumbnail_path']) {
                            $updates['thumbnail_path'] = $pptxInfo['thumbnail_path'];
                            $updates['thumbnail_source'] = 'auto_presentation';
                            $updates['thumbnail_generated_at'] = now();
                        }
                    }
                    break;

                case 'font':
                    if (in_array($ext, ['ttf', 'otf'], true) && $shouldGenerateThumb) {
                        $fontThumb = $this->generateFontSampleThumbnail($localPath, $product->title, $product->id);
                        if ($fontThumb) {
                            $updates['thumbnail_path'] = $fontThumb;
                            $updates['thumbnail_source'] = 'auto_font';
                            $updates['thumbnail_generated_at'] = now();
                        }
                    }
                    break;
            }
        }

        // Fallback: if video was uploaded directly (e.g. to Google Drive) or in preview_media, extract first-scene frame
        if (in_array($product->asset_type, ['video_footage', 'video_template', 'motion_graphics'], true)) {
            $candidateVideoPath = null;
            if ($uploadedVideoLocalPath && is_file($uploadedVideoLocalPath)) {
                $ext = strtolower((string) $uploadedVideoExtension);
                if (in_array($ext, ['mp4', 'mov', 'webm', 'mkv'], true)) {
                    $candidateVideoPath = $uploadedVideoLocalPath;
                }
            }

            if ($candidateVideoPath === null) {
                foreach ($product->preview_media ?? [] as $item) {
                    if (($item['type'] ?? '') === 'video' && ! empty($item['path']) && Storage::disk('public')->exists($item['path'])) {
                        $candidateVideoPath = Storage::disk('public')->path($item['path']);
                        break;
                    }
                }
            }

            if ($candidateVideoPath !== null && ($shouldGenerateThumb && empty($updates['thumbnail_path']) || empty($metadata['duration']))) {
                $videoInfo = $this->probeAndExtractVideoFrame($candidateVideoPath, $product->id, $shouldGenerateThumb && empty($updates['thumbnail_path']));
                $metadata = array_merge($videoInfo['metadata'], $metadata);
                if ($shouldGenerateThumb && empty($updates['thumbnail_path']) && $videoInfo['thumbnail_path']) {
                    $updates['thumbnail_path'] = $videoInfo['thumbnail_path'];
                    $updates['thumbnail_source'] = 'auto_video_frame';
                    $updates['thumbnail_generated_at'] = now();
                }
            }
        }

        // YouTube preview fallback thumbnail for video products
        if ($shouldGenerateThumb && empty($updates['thumbnail_path']) && ! empty($product->video_preview_url)) {
            $parsed = VideoPreviewService::toFrontendPayload($product->video_preview_url);
            if ($parsed && ($parsed['provider'] ?? null) === 'youtube' && ! empty($parsed['video_id'])) {
                $updates['thumbnail_path'] = 'https://img.youtube.com/vi/'.$parsed['video_id'].'/hqdefault.jpg';
                $updates['thumbnail_source'] = 'auto_video_frame';
                $updates['thumbnail_generated_at'] = now();
            }
        }

        if (! empty($metadata)) {
            $updates['metadata'] = $metadata;
        }

        if (! empty($updates)) {
            $product->forceFill($updates)->saveQuietly();
        }

        return $updates;
    }

    private function processImageFile(string $localPath, int $productId, bool $generateThumb): array
    {
        $metadata = [];
        $thumbnailPath = null;

        $info = @getimagesize($localPath);
        if ($info !== false) {
            [$width, $height] = $info;
            $metadata['resolution'] = "{$width} × {$height} px";
            $metadata['orientation'] = $width > $height ? 'Landscape' : ($height > $width ? 'Portrait' : 'Square');
        }

        if ($generateThumb && function_exists('imagecreatefromstring')) {
            $raw = @file_get_contents($localPath);
            $src = $raw !== false ? @imagecreatefromstring($raw) : false;
            if ($src !== false) {
                $origW = imagesx($src);
                $origH = imagesy($src);
                $maxW = 800;
                $maxH = 600;
                $ratio = min($maxW / max(1, $origW), $maxH / max(1, $origH), 1);
                $newW = max(1, (int) round($origW * $ratio));
                $newH = max(1, (int) round($origH * $ratio));

                $dst = imagecreatetruecolor($newW, $newH);
                imagealphablending($dst, false);
                imagesavealpha($dst, true);
                $transparent = imagecolorallocatealpha($dst, 0, 0, 0, 127);
                imagefill($dst, 0, 0, $transparent);
                imagecopyresampled($dst, $src, 0, 0, 0, 0, $newW, $newH, $origW, $origH);

                $filename = 'previews/thumbnails/auto_'.$productId.'_'.Str::random(8).'.png';
                ob_start();
                imagepng($dst, null, 6);
                $pngData = ob_get_clean();

                if ($pngData !== false) {
                    Storage::disk('public')->put($filename, $pngData);
                    $thumbnailPath = $filename;
                }

                imagedestroy($dst);
                imagedestroy($src);
            }
        }

        return ['metadata' => $metadata, 'thumbnail_path' => $thumbnailPath];
    }

    private function copySafeSvgThumbnail(string $localPath, int $productId): ?string
    {
        $content = @file_get_contents($localPath);
        if ($content === false || stripos($content, '<svg') === false) {
            return null;
        }
        // Reject unsafe scripts in SVG
        if (preg_match('/<script\b|on\w+\s*=|javascript:/i', $content)) {
            return null;
        }

        $filename = 'previews/thumbnails/auto_'.$productId.'_'.Str::random(8).'.svg';
        Storage::disk('public')->put($filename, $content);

        return $filename;
    }

    private function probeAndExtractVideoFrame(string $localPath, int $productId, bool $generateThumb): array
    {
        $metadata = [];
        $thumbnailPath = null;

        if (! $this->commandExists('ffprobe')) {
            return ['metadata' => $metadata, 'thumbnail_path' => $thumbnailPath];
        }

        $cmd = 'ffprobe -v quiet -print_format json -show_format -show_streams '.escapeshellarg($localPath);
        $json = @shell_exec($cmd);
        if (is_string($json) && $json !== '') {
            $data = json_decode($json, true);
            if (is_array($data)) {
                $duration = (float) ($data['format']['duration'] ?? 0);
                if ($duration > 0) {
                    $mins = (int) floor($duration / 60);
                    $secs = (int) round($duration % 60);
                    $metadata['duration'] = sprintf('%d:%02d', $mins, $secs);
                }
                foreach ($data['streams'] ?? [] as $stream) {
                    if (($stream['codec_type'] ?? '') === 'video') {
                        if (! empty($stream['width']) && ! empty($stream['height'])) {
                            $metadata['resolution'] = $stream['width'].' × '.$stream['height'].' px';
                        }
                        if (! empty($stream['r_frame_rate']) && str_contains($stream['r_frame_rate'], '/')) {
                            [$num, $den] = array_map('floatval', explode('/', $stream['r_frame_rate'], 2));
                            if ($den > 0) {
                                $metadata['fps'] = round($num / $den, 2).' fps';
                            }
                        }
                        break;
                    }
                }
            }
        }

        if ($generateThumb && $this->commandExists('ffmpeg')) {
            $filename = 'previews/thumbnails/auto_'.$productId.'_'.Str::random(8).'.jpg';
            $absTarget = Storage::disk('public')->path($filename);
            @mkdir(dirname($absTarget), 0775, true);
            // Capture the first scene (0.2s in, falling back to 0.0s for very short clips)
            $ffCmd = 'ffmpeg -y -ss 00:00:00.200 -i '.escapeshellarg($localPath).' -vframes 1 -q:v 3 '.escapeshellarg($absTarget).' 2>&1';
            @shell_exec($ffCmd);
            if (! is_file($absTarget) || filesize($absTarget) === 0) {
                $ffFallbackCmd = 'ffmpeg -y -ss 00:00:00 -i '.escapeshellarg($localPath).' -vframes 1 -q:v 3 '.escapeshellarg($absTarget).' 2>&1';
                @shell_exec($ffFallbackCmd);
            }
            if (is_file($absTarget) && filesize($absTarget) > 0) {
                $thumbnailPath = $filename;
            }
        }

        return ['metadata' => $metadata, 'thumbnail_path' => $thumbnailPath];
    }

    private function probeAudioMetadata(string $localPath, string $ext): array
    {
        $metadata = [
            'audio_format' => strtoupper($ext),
        ];

        if ($this->commandExists('ffprobe')) {
            $cmd = 'ffprobe -v quiet -print_format json -show_format '.escapeshellarg($localPath);
            $json = @shell_exec($cmd);
            if (is_string($json) && $json !== '') {
                $data = json_decode($json, true);
                $duration = (float) ($data['format']['duration'] ?? 0);
                if ($duration > 0) {
                    $mins = (int) floor($duration / 60);
                    $secs = (int) round($duration % 60);
                    $metadata['duration'] = sprintf('%d:%02d', $mins, $secs);
                }
            }
        }

        return $metadata;
    }

    private function processPptxFile(string $localPath, int $productId, bool $generateThumb): array
    {
        $metadata = [];
        $thumbnailPath = null;

        if (! class_exists(ZipArchive::class)) {
            return ['metadata' => $metadata, 'thumbnail_path' => $thumbnailPath];
        }

        $zip = new ZipArchive;
        if ($zip->open($localPath) === true) {
            $slideCount = 0;
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $name = $zip->getNameIndex($i);
                if (is_string($name) && preg_match('#^ppt/slides/slide\d+\.xml$#', $name)) {
                    $slideCount++;
                }
            }
            if ($slideCount > 0) {
                $metadata['slide_count'] = $slideCount;
            }

            if ($generateThumb) {
                foreach (['docProps/thumbnail.jpeg', 'docProps/thumbnail.jpg', 'docProps/thumbnail.png'] as $thumbEntry) {
                    $contents = $zip->getFromName($thumbEntry);
                    if ($contents !== false && strlen($contents) > 0) {
                        $ext = pathinfo($thumbEntry, PATHINFO_EXTENSION);
                        $filename = 'previews/thumbnails/auto_'.$productId.'_'.Str::random(8).'.'.$ext;
                        Storage::disk('public')->put($filename, $contents);
                        $thumbnailPath = $filename;
                        break;
                    }
                }
            }

            $zip->close();
        }

        return ['metadata' => $metadata, 'thumbnail_path' => $thumbnailPath];
    }

    private function generateFontSampleThumbnail(string $localPath, string $title, int $productId): ?string
    {
        if (! function_exists('imagecreatetruecolor') || ! function_exists('imagettftext')) {
            return null;
        }

        $w = 800;
        $h = 600;
        $img = imagecreatetruecolor($w, $h);
        $bg = imagecolorallocate($img, 248, 250, 252);
        $accent = imagecolorallocate($img, 40, 167, 69);
        $dark = imagecolorallocate($img, 24, 24, 27);
        $muted = imagecolorallocate($img, 113, 113, 122);

        imagefill($img, 0, 0, $bg);
        imagefilledrectangle($img, 0, 0, $w, 12, $accent);

        $ok = @imagettftext($img, 54, 0, 60, 210, $dark, $localPath, 'Aa Bb Cc');
        if ($ok === false) {
            imagedestroy($img);

            return null;
        }

        @imagettftext($img, 26, 0, 60, 310, $muted, $localPath, 'The quick brown fox jumps');
        @imagettftext($img, 22, 0, 60, 380, $muted, $localPath, '0123456789 !@#$%&');
        @imagettftext($img, 18, 0, 60, 510, $accent, $localPath, Str::limit($title, 32));

        $filename = 'previews/thumbnails/auto_'.$productId.'_'.Str::random(8).'.png';
        ob_start();
        imagepng($img, null, 6);
        $data = ob_get_clean();
        imagedestroy($img);

        if ($data === false) {
            return null;
        }

        Storage::disk('public')->put($filename, $data);

        return $filename;
    }

    private function commandExists(string $command): bool
    {
        $where = PHP_OS_FAMILY === 'Windows' ? 'where.exe' : 'which';
        $result = @shell_exec($where.' '.escapeshellarg($command).' 2>'.(PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null'));

        return is_string($result) && trim($result) !== '';
    }
}
