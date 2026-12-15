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
        ?string $uploadedVideoExtension = null,
        ?string $uploadedAudioLocalPath = null,
        ?string $uploadedAudioExtension = null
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

        // Audio metadata & auto cover artwork fallback (supports local, Drive-uploaded, or preview audio)
        $isAudioProduct = in_array($product->asset_type, ['music', 'sound_effect'], true)
            || in_array($product->product_type, ['audio', 'audio_pack', 'sound_effect'], true)
            || $product->preview_type === 'audio';

        if ($isAudioProduct) {
            $candidateAudioPath = null;
            $candidateAudioExt = '';

            if ($uploadedAudioLocalPath && is_file($uploadedAudioLocalPath)) {
                $candidateAudioPath = $uploadedAudioLocalPath;
                $candidateAudioExt = strtolower((string) $uploadedAudioExtension);
            } elseif ($primaryFile && $primaryFile->storage_driver === 'local' && Storage::disk('local')->exists($primaryFile->storage_path)) {
                $ext = strtolower(pathinfo($primaryFile->original_name, PATHINFO_EXTENSION));
                if (in_array($ext, ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'], true)) {
                    $candidateAudioPath = Storage::disk('local')->path($primaryFile->storage_path);
                    $candidateAudioExt = $ext;
                }
            }

            if ($candidateAudioPath === null) {
                foreach ($product->preview_media ?? [] as $item) {
                    if (($item['type'] ?? '') === 'audio' && ! empty($item['path']) && Storage::disk('public')->exists($item['path'])) {
                        $candidateAudioPath = Storage::disk('public')->path($item['path']);
                        $candidateAudioExt = strtolower(pathinfo($item['path'], PATHINFO_EXTENSION));
                        break;
                    }
                }
            }

            if ($candidateAudioPath !== null) {
                $audioMeta = $this->probeAudioMetadata($candidateAudioPath, $candidateAudioExt);
                $metadata = array_merge($audioMeta, $metadata);

                if ($shouldGenerateThumb && empty($updates['thumbnail_path'])) {
                    $embeddedThumb = $this->extractEmbeddedAudioCover($candidateAudioPath, $candidateAudioExt, $product->id);
                    if ($embeddedThumb !== null) {
                        $updates['thumbnail_path'] = $embeddedThumb;
                        $updates['thumbnail_source'] = 'auto_audio_embedded';
                        $updates['thumbnail_generated_at'] = now();
                    }
                }
            }

            if ($shouldGenerateThumb && empty($updates['thumbnail_path'])) {
                $generatedCover = $this->generateAudioCoverThumbnail($product);
                if ($generatedCover !== null) {
                    $updates['thumbnail_path'] = $generatedCover;
                    $updates['thumbnail_source'] = 'auto_audio_cover';
                    $updates['thumbnail_generated_at'] = now();
                }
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
        $metadata = [];
        if ($ext !== '') {
            $metadata['audio_format'] = strtoupper($ext);
        }

        if ($this->commandExists('ffprobe')) {
            $cmd = 'ffprobe -v quiet -print_format json -show_format '.escapeshellarg($localPath);
            $json = @shell_exec($cmd);
            if (is_string($json) && $json !== '') {
                $data = json_decode($json, true);
                $duration = (float) ($data['format']['duration'] ?? 0);
                if ($duration > 0) {
                    $mins = (int) floor($duration / 60);
                    $secs = (int) round($duration % 60);
                    if ($secs === 60) {
                        $mins++;
                        $secs = 0;
                    }
                    $metadata['duration'] = sprintf('%d:%02d', $mins, $secs);
                }
            }
        }

        if (empty($metadata['duration']) && $ext === 'wav') {
            $wavDuration = $this->probeWavDurationSeconds($localPath);
            if ($wavDuration > 0) {
                $mins = (int) floor($wavDuration / 60);
                $secs = (int) round($wavDuration % 60);
                if ($secs === 60) {
                    $mins++;
                    $secs = 0;
                }
                $metadata['duration'] = sprintf('%d:%02d', $mins, $secs);
            }
        }

        return $metadata;
    }

    private function probeWavDurationSeconds(string $localPath): float
    {
        $fp = @fopen($localPath, 'rb');
        if ($fp === false) {
            return 0.0;
        }
        $header = fread($fp, 64);
        fclose($fp);

        if (! is_string($header) || strlen($header) < 44) {
            return 0.0;
        }
        if (substr($header, 0, 4) !== 'RIFF' || substr($header, 8, 4) !== 'WAVE') {
            return 0.0;
        }

        $byteRate = unpack('V', substr($header, 28, 4))[1] ?? 0;
        $size = (int) @filesize($localPath);
        if ($byteRate <= 0 || $size <= 44) {
            return 0.0;
        }

        return max(0.0, ($size - 44) / $byteRate);
    }

    private function extractEmbeddedAudioCover(string $localPath, string $ext, int $productId): ?string
    {
        if ($ext !== 'mp3' || ! is_file($localPath)) {
            return null;
        }

        $fp = @fopen($localPath, 'rb');
        if ($fp === false) {
            return null;
        }

        $head = fread($fp, 10);
        if (! is_string($head) || strlen($head) < 10 || substr($head, 0, 3) !== 'ID3') {
            fclose($fp);

            return null;
        }

        $majorVersion = ord($head[3]);
        if ($majorVersion < 3 || $majorVersion > 4) {
            fclose($fp);

            return null;
        }

        $tagSize = ((ord($head[6]) & 0x7F) << 21)
            | ((ord($head[7]) & 0x7F) << 14)
            | ((ord($head[8]) & 0x7F) << 7)
            | (ord($head[9]) & 0x7F);

        $readLimit = min($tagSize, 4 * 1024 * 1024);
        $tagData = $readLimit > 0 ? fread($fp, $readLimit) : '';
        fclose($fp);

        if (! is_string($tagData) || $tagData === '') {
            return null;
        }

        $offset = 0;
        $len = strlen($tagData);
        while ($offset + 10 <= $len) {
            $frameId = substr($tagData, $offset, 4);
            if ($frameId === "\0\0\0\0" || ! preg_match('/^[A-Z0-9]{4}$/', $frameId)) {
                break;
            }

            if ($majorVersion === 4) {
                $frameSize = ((ord($tagData[$offset + 4]) & 0x7F) << 21)
                    | ((ord($tagData[$offset + 5]) & 0x7F) << 14)
                    | ((ord($tagData[$offset + 6]) & 0x7F) << 7)
                    | (ord($tagData[$offset + 7]) & 0x7F);
            } else {
                $frameSize = (ord($tagData[$offset + 4]) << 24)
                    | (ord($tagData[$offset + 5]) << 16)
                    | (ord($tagData[$offset + 6]) << 8)
                    | ord($tagData[$offset + 7]);
            }

            $offset += 10;
            if ($frameSize <= 0 || $offset + $frameSize > $len) {
                break;
            }

            if ($frameId === 'APIC') {
                $payload = substr($tagData, $offset, $frameSize);
                $encoding = ord($payload[0]);
                $mimeEnd = strpos($payload, "\0", 1);
                if ($mimeEnd === false) {
                    break;
                }
                $mime = strtolower(substr($payload, 1, $mimeEnd - 1));
                $pos = $mimeEnd + 2; // skip null + picture type byte

                if ($encoding === 1 || $encoding === 2) {
                    while ($pos + 1 < strlen($payload)) {
                        if ($payload[$pos] === "\0" && $payload[$pos + 1] === "\0") {
                            $pos += 2;
                            break;
                        }
                        $pos += 2;
                    }
                } else {
                    $descEnd = strpos($payload, "\0", $pos);
                    $pos = $descEnd !== false ? $descEnd + 1 : $pos;
                }

                $imgBytes = substr($payload, $pos);
                if (strlen($imgBytes) > 128) {
                    $imgExt = str_contains($mime, 'png') ? 'png' : (str_contains($mime, 'webp') ? 'webp' : 'jpg');
                    $filename = 'previews/thumbnails/auto_audio_'.$productId.'_'.Str::random(8).'.'.$imgExt;
                    Storage::disk('public')->put($filename, $imgBytes);

                    return $filename;
                }
            }

            $offset += $frameSize;
        }

        return null;
    }

    private function generateAudioCoverThumbnail(Product $product): ?string
    {
        $isSfx = $product->asset_type === 'sound_effect' || $product->product_type === 'sound_effect';
        $palettes = $isSfx
            ? [
                ['#065F46', '#10B981', '#A7F3D0'],
                ['#0F172A', '#0EA5E9', '#BAE6FD'],
                ['#1E293B', '#28A745', '#86EFAC'],
                ['#312E81', '#06B6D4', '#A5F3FC'],
            ]
            : [
                ['#1E1B4B', '#7C3AED', '#F472B6'],
                ['#064E3B', '#28A745', '#FDE047'],
                ['#0F172A', '#2563EB', '#38BDF8'],
                ['#4C1D95', '#EC4899', '#FDBA74'],
                ['#134E4A', '#14B8A6', '#A7F3D0'],
            ];

        $seed = abs(crc32(($product->title ?: 'audio').'|'.$product->id));
        $palette = $palettes[$seed % count($palettes)];
        $bars = '';
        for ($i = 0; $i < 22; $i++) {
            $h = 18 + (($seed >> ($i % 16)) + ($i * 19)) % 86;
            $x = 68 + $i * 22;
            $y = 300 - (int) round($h / 2);
            $bars .= "<rect x=\"{$x}\" y=\"{$y}\" width=\"11\" height=\"{$h}\" rx=\"5.5\" fill=\"#ffffff\" fill-opacity=\"0.88\"/>";
        }

        $badgeText = $isSfx ? 'SFX' : 'AUDIO';
        $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="{$palette[0]}"/>
      <stop offset="55%" stop-color="{$palette[1]}"/>
      <stop offset="100%" stop-color="{$palette[2]}"/>
    </linearGradient>
    <radialGradient id="glow" cx="30%" cy="25%" r="70%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="600" height="600" rx="48" fill="url(#bg)"/>
  <rect width="600" height="600" rx="48" fill="url(#glow)"/>
  <circle cx="485" cy="115" r="110" fill="#ffffff" fill-opacity="0.1"/>
  <circle cx="115" cy="495" r="140" fill="#000000" fill-opacity="0.12"/>
  <rect x="44" y="44" width="112" height="42" rx="21" fill="#000000" fill-opacity="0.32"/>
  <text x="100" y="71" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-size="18" font-weight="800" letter-spacing="2">{$badgeText}</text>
  {$bars}
</svg>
SVG;

        $filename = 'previews/thumbnails/auto_audio_'.$product->id.'_'.Str::random(8).'.svg';
        Storage::disk('public')->put($filename, $svg);

        return $filename;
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
