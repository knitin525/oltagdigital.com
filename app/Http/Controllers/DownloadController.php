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
