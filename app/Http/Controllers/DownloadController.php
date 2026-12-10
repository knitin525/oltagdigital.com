<?php

namespace App\Http\Controllers;

use App\Models\DownloadLog;
use App\Models\Entitlement;
use App\Models\Product;
use App\Models\ProductFile;
use App\Services\GoogleDriveService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DownloadController extends Controller
{
    public function download(
        Request $request,
        Product $product,
        ProductFile $file,
        GoogleDriveService $drive
    ): StreamedResponse|Response {
        if (! $request->hasValidSignature()) {
            abort(403, 'Download link has expired or is invalid. Please refresh My Downloads for a new link.');
        }

        if ($file->product_id !== $product->id || ! $file->is_active) {
            abort(404, 'File not found.');
        }

        $user = $request->user();
        $entitlement = Entitlement::query()
            ->where('user_id', $user->id)
            ->where('product_id', $product->id)
            ->active()
            ->latest('granted_at')
            ->first();

        if (! $entitlement && ! $user->isAdmin()) {
            abort(403, 'You do not have an active licence to download this file.');
        }

        return $this->serveProductFile($request, $product, $file, $drive, $entitlement);
    }

    public function downloadFreeAudio(
        Request $request,
        Product $product,
        ProductFile $file,
        GoogleDriveService $drive
    ): StreamedResponse|Response {
        if (! $request->hasValidSignature()) {
            abort(403, 'Download link has expired or is invalid. Please refresh the page for a new link.');
        }

        if ($file->product_id !== $product->id || ! $file->is_active) {
            abort(404, 'File not found.');
        }

        $isFreeAudio = $product->isLiveOnStorefront()
            && $product->effectivePricePaise() === 0
            && ($product->product_type === 'audio_pack' || $product->preview_type === 'audio');

        if (! $isFreeAudio) {
            abort(403, 'This file requires an active licence.');
        }

        return $this->serveProductFile($request, $product, $file, $drive, null);
    }

    private function serveProductFile(
        Request $request,
        Product $product,
        ProductFile $file,
        GoogleDriveService $drive,
        ?Entitlement $entitlement
    ): StreamedResponse|Response {
        if ($file->storage_driver === 'google_drive' && $file->external_file_id) {
            if (! $drive->isConnected()) {
                abort(503, 'Google Drive storage is temporarily disconnected. Please contact support.');
            }

            $stream = $drive->openFileStream($file->external_file_id);
            $this->recordDownload($request, $product, $file, $entitlement);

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

        if (! Storage::disk('local')->exists($file->storage_path)) {
            abort(404, 'Stored file is missing.');
        }

        $this->recordDownload($request, $product, $file, $entitlement);

        return Storage::disk('local')->download(
            $file->storage_path,
            $file->original_name
        );
    }

    private function recordDownload(
        Request $request,
        Product $product,
        ProductFile $file,
        ?Entitlement $entitlement
    ): void {
        if ($request->user()) {
            DownloadLog::create([
                'user_id' => $request->user()->id,
                'product_id' => $product->id,
                'product_file_id' => $file->id,
                'order_id' => $entitlement?->order_id,
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
                'downloaded_at' => now(),
            ]);
        }

        $product->increment('download_count');
    }
}
