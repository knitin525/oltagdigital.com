<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\ProductFile;
use App\Services\GoogleDriveService;
use App\Services\SubscriptionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DownloadController extends Controller
{
    /**
     * Entry point from the Product Detail "Download" button.
     * Pre-checks eligibility and redirects to a short-lived signed download URL.
     */
    public function requestDownload(
        Request $request,
        Product $product,
        SubscriptionService $subscriptions
    ): RedirectResponse|JsonResponse {
        if (! $product->isLiveOnStorefront() && ! ($request->user()?->isAdmin())) {
            abort(404, 'Product is not available.');
        }

        $fileId = $request->input('file_id');
        $file = $fileId
            ? $product->activeFiles()->where('id', (int) $fileId)->first()
            : $product->activeFiles()->first();

        if (! $file) {
            return back()->with('error', 'No downloadable file is currently available for this asset.');
        }

        $user = $request->user();

        if (! $product->isFreeAccess()) {
            if (! $user) {
                if ($request->expectsJson()) {
                    return response()->json(['message' => 'Please sign in and subscribe to download this asset.'], 401);
                }

                return redirect()->route('login')->with('info', 'Sign in to download subscription assets.');
            }

            if (! $user->isAdmin()) {
                $hasLegacyEntitlement = $user->entitlements()
                    ->active()
                    ->where('product_id', $product->id)
                    ->exists();

                if (! $hasLegacyEntitlement) {
                    $quota = $subscriptions->getUserQuotaSummary($user);
                    if (! $quota['has_active_subscription']) {
                        if ($request->expectsJson()) {
                            return response()->json(['message' => 'Active subscription required.'], 403);
                        }

                        return redirect()->route('pricing')->with('error', 'An active subscription is required to download this asset.');
                    }
                    if ($quota['is_exhausted']) {
                        $isDaily = (bool) ($quota['is_daily_exhausted'] ?? false);
                        $dailyLimit = (int) ($quota['daily_download_limit'] ?? 0);
                        $dailyUsed = (int) ($quota['daily_downloads_used'] ?? $dailyLimit);
                        $message = $isDaily
                            ? "Daily download limit reached ({$dailyUsed}/{$dailyLimit} assets downloaded today). Please try again tomorrow — your daily limit resets at midnight, or upgrade to Full Subscription."
                            : 'Download limit reached for your current billing period. Upgrade your plan to continue.';

                        if ($request->expectsJson()) {
                            return response()->json([
                                'message' => $message,
                                'quota_reason' => $isDaily ? 'daily_limit' : 'period_limit',
                                'daily_download_limit' => $dailyLimit,
                                'daily_downloads_used' => $dailyUsed,
                            ], 403);
                        }

                        return back()->with('error', $message);
                    }
                }
            }
        }

        $signedUrl = URL::temporarySignedRoute(
            $product->isFreeAccess() ? 'downloads.free-file' : 'downloads.file',
            now()->addMinutes(5),
            ['product' => $product->id, 'file' => $file->id]
        );

        if ($request->expectsJson()) {
            return response()->json(['download_url' => $signedUrl]);
        }

        return redirect()->away($signedUrl);
    }

    public function download(
        Request $request,
        Product $product,
        ProductFile $file,
        GoogleDriveService $drive,
        SubscriptionService $subscriptions
    ): StreamedResponse|Response {
        if (! $request->hasValidSignature()) {
            abort(403, 'Download link has expired or is invalid. Please request a fresh download.');
        }

        if ($file->product_id !== $product->id || ! $file->is_active) {
            abort(404, 'File not found.');
        }

        $user = $request->user();

        if (! $product->isLiveOnStorefront() && ! ($user?->isAdmin())) {
            // Allow legacy entitlement owners to download even if product was later unpublished/trashed
            $hasEntitlement = $user && $user->entitlements()->active()->where('product_id', $product->id)->exists();
            if (! $hasEntitlement) {
                abort(404, 'This product is no longer published.');
            }
        }

        if (! $product->isFreeAccess() && ! $user) {
            abort(403, 'Authentication and an active subscription are required.');
        }

        $prepareDelivery = function () use ($file, $drive): array {
            if ($file->storage_driver === 'google_drive' && $file->external_file_id) {
                if (! $drive->isConnected()) {
                    abort(503, 'Google Drive storage is temporarily disconnected. Please contact support.');
                }

                return [
                    'driver' => 'google_drive',
                    'stream' => $drive->openFileStream($file->external_file_id),
                ];
            }

            if (! Storage::disk('local')->exists($file->storage_path)) {
                abort(404, 'Stored file is missing.');
            }

            return [
                'driver' => 'local',
            ];
        };

        if ($user) {
            $result = $subscriptions->authorizeAndConsumeForDownload($request, $user, $product, $file, $prepareDelivery);
            $delivery = $result['delivery'];
        } else {
            // Guest downloading a Free product
            if (! $product->isFreeAccess()) {
                abort(403, 'Authentication required.');
            }
            $delivery = $prepareDelivery();
            $product->increment('download_count');
        }

        return $this->streamPreparedFile($file, $delivery);
    }

    public function downloadFreeAudio(
        Request $request,
        Product $product,
        ProductFile $file,
        GoogleDriveService $drive,
        SubscriptionService $subscriptions
    ): StreamedResponse|Response {
        if (! $request->hasValidSignature()) {
            abort(403, 'Download link has expired or is invalid. Please refresh the page for a new link.');
        }

        if ($file->product_id !== $product->id || ! $file->is_active) {
            abort(404, 'File not found.');
        }

        $isAudio = in_array($product->asset_type, ['music', 'sound_effect'], true)
            || in_array($product->product_type, ['audio', 'audio_pack', 'sound_effect'], true)
            || $product->preview_type === 'audio';

        if (! $product->isLiveOnStorefront() || ! $product->isFreeAccess() || ! $isAudio) {
            abort(403, 'This audio file requires an active subscription.');
        }

        return $this->download($request, $product, $file, $drive, $subscriptions);
    }

    /**
     * Stream an inline audio preview with HTTP Byte-Range support for seeking & waveform decoding.
     */
    public function streamAudioPreview(
        Request $request,
        Product $product,
        GoogleDriveService $drive
    ): StreamedResponse|Response {
        if (! $product->isLiveOnStorefront() && ! ($request->user()?->isAdmin())) {
            abort(404, 'Audio preview unavailable.');
        }

        $playableExtensions = ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'webm'];

        foreach ($product->preview_media ?? [] as $item) {
            if (($item['type'] ?? '') === 'audio' && ! empty($item['path'])) {
                $relPath = ltrim((string) $item['path'], '/');
                if (Storage::disk('public')->exists($relPath)) {
                    $absPath = Storage::disk('public')->path($relPath);
                    $ext = strtolower(pathinfo($relPath, PATHINFO_EXTENSION));

                    return $this->streamLocalAudioWithRanges(
                        $request,
                        $absPath,
                        $this->audioMimeForExtension($ext),
                        basename($relPath)
                    );
                }
            }
        }

        $audioFile = $product->activeFiles()->get()->first(function (ProductFile $f) use ($playableExtensions): bool {
            $ext = strtolower(pathinfo($f->original_name, PATHINFO_EXTENSION));
            $mime = strtolower((string) $f->mime_type);

            return in_array($ext, $playableExtensions, true) || str_starts_with($mime, 'audio/');
        });

        if (! $audioFile) {
            abort(404, 'No playable audio preview found.');
        }

        $ext = strtolower(pathinfo($audioFile->original_name, PATHINFO_EXTENSION));
        $mime = $this->audioMimeForExtension($ext, $audioFile->mime_type);

        if ($audioFile->storage_driver === 'local' && Storage::disk('local')->exists($audioFile->storage_path)) {
            return $this->streamLocalAudioWithRanges(
                $request,
                Storage::disk('local')->path($audioFile->storage_path),
                $mime,
                $audioFile->original_name
            );
        }

        if ($audioFile->storage_driver === 'google_drive' && $audioFile->external_file_id) {
            $safeExt = in_array($ext, $playableExtensions, true) ? $ext : 'mp3';
            $cacheRelPath = "previews/audio/drive_{$product->id}_{$audioFile->id}.{$safeExt}";

            if (! Storage::disk('public')->exists($cacheRelPath)) {
                if (! $drive->isConnected()) {
                    abort(503, 'Audio preview storage is temporarily unavailable.');
                }

                $stream = $drive->openFileStream($audioFile->external_file_id);
                $absCachePath = Storage::disk('public')->path($cacheRelPath);
                @mkdir(dirname($absCachePath), 0775, true);

                $tmpPath = $absCachePath.'.tmp';
                $out = @fopen($tmpPath, 'wb');
                if ($out === false) {
                    abort(500, 'Unable to prepare audio preview.');
                }

                $written = 0;
                $maxPreviewBytes = 35 * 1024 * 1024; // cap cached preview at 35 MB
                while (! $stream->eof() && $written < $maxPreviewBytes) {
                    $chunk = $stream->read(65536);
                    if ($chunk === '') {
                        break;
                    }
                    fwrite($out, $chunk);
                    $written += strlen($chunk);
                }
                fclose($out);
                $stream->close();

                if ($written > 0) {
                    @rename($tmpPath, $absCachePath);
                } else {
                    @unlink($tmpPath);
                    abort(404, 'Audio preview is empty.');
                }
            }

            return $this->streamLocalAudioWithRanges(
                $request,
                Storage::disk('public')->path($cacheRelPath),
                $mime,
                $audioFile->original_name
            );
        }

        abort(404, 'Stored audio file is missing.');
    }

    private function streamLocalAudioWithRanges(
        Request $request,
        string $absPath,
        string $mimeType,
        string $filename
    ): StreamedResponse {
        $size = (int) filesize($absPath);
        $start = 0;
        $end = max(0, $size - 1);
        $status = 200;

        $rangeHeader = $request->header('Range');
        if (is_string($rangeHeader) && preg_match('/bytes=(\d*)-(\d*)/i', $rangeHeader, $matches)) {
            $rangeStart = $matches[1] !== '' ? (int) $matches[1] : null;
            $rangeEnd = $matches[2] !== '' ? (int) $matches[2] : null;

            if ($rangeStart === null && $rangeEnd !== null) {
                $start = max(0, $size - $rangeEnd);
                $end = max(0, $size - 1);
            } elseif ($rangeStart !== null) {
                $start = $rangeStart;
                $end = $rangeEnd !== null ? min($rangeEnd, max(0, $size - 1)) : max(0, $size - 1);
            }

            if ($start <= $end && $start < $size) {
                $status = 206;
            } else {
                $start = 0;
                $end = max(0, $size - 1);
            }
        }

        $length = max(0, $end - $start + 1);
        $safeName = preg_replace('/[\r\n"\\\\\/]+/', '_', $filename) ?: 'audio-preview';

        $headers = [
            'Content-Type' => $mimeType,
            'Content-Length' => (string) $length,
            'Accept-Ranges' => 'bytes',
            'Content-Disposition' => 'inline; filename="'.$safeName.'"',
            'Cache-Control' => 'public, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ];

        if ($status === 206 && $size > 0) {
            $headers['Content-Range'] = "bytes {$start}-{$end}/{$size}";
        }

        return response()->stream(function () use ($absPath, $start, $length): void {
            $fp = @fopen($absPath, 'rb');
            if ($fp === false) {
                return;
            }
            if ($start > 0) {
                fseek($fp, $start);
            }
            $remaining = $length;
            while ($remaining > 0 && ! feof($fp)) {
                $chunkSize = min(65536, $remaining);
                $data = fread($fp, $chunkSize);
                if ($data === false || $data === '') {
                    break;
                }
                echo $data;
                $remaining -= strlen($data);
                if (ob_get_level() > 0 && ! app()->runningUnitTests()) {
                    @ob_flush();
                }
                flush();
            }
            fclose($fp);
        }, $status, $headers);
    }

    private function audioMimeForExtension(string $ext, ?string $fallbackMime = null): string
    {
        return match ($ext) {
            'mp3' => 'audio/mpeg',
            'wav' => 'audio/wav',
            'ogg' => 'audio/ogg',
            'flac' => 'audio/flac',
            'aac' => 'audio/aac',
            'm4a' => 'audio/mp4',
            'webm' => 'audio/webm',
            default => ($fallbackMime && str_starts_with($fallbackMime, 'audio/'))
                ? $fallbackMime
                : 'audio/mpeg',
        };
    }

    /**
     * @param  array{driver: string, stream?: mixed}  $delivery
     */
    private function streamPreparedFile(ProductFile $file, array $delivery): StreamedResponse|Response
    {
        if ($delivery['driver'] === 'google_drive') {
            $stream = $delivery['stream'];
            $safeName = preg_replace('/[\r\n"\\\\\/]+/', '_', $file->original_name) ?: 'download';

            $headers = [
                'Content-Type' => $file->mime_type ?: 'application/octet-stream',
                'Content-Disposition' => 'attachment; filename="'.$safeName.'"',
                'Cache-Control' => 'private, no-store, no-cache, must-revalidate',
                'X-Content-Type-Options' => 'nosniff',
                'X-Accel-Buffering' => 'no',
            ];
            if ($file->size_bytes > 0) {
                $headers['Content-Length'] = (string) $file->size_bytes;
            }

            return response()->stream(function () use ($stream): void {
                if (function_exists('set_time_limit') && ! app()->runningUnitTests()) {
                    @set_time_limit(0);
                }

                while (! $stream->eof()) {
                    echo $stream->read(65536);
                    if (ob_get_level() > 0 && ! app()->runningUnitTests()) {
                        @ob_flush();
                    }
                    flush();
                }

                $stream->close();
            }, 200, $headers);
        }

        return Storage::disk('local')->download(
            $file->storage_path,
            $file->original_name
        );
    }
}
