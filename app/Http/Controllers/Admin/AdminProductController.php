<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductFile;
use App\Services\AssetSchemaService;
use App\Services\FileSizeFormatter;
use App\Services\GoogleDriveService;
use App\Services\SecurityAuditService;
use App\Services\ThumbnailGeneratorService;
use App\Services\VideoPreviewService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AdminProductController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('q', ''));
        $status = trim((string) $request->query('status', ''));
        $categoryId = trim((string) $request->query('category_id', ''));
        $sort = trim((string) $request->query('sort', 'updated_desc'));

        $query = Product::withTrashed()->with('category:id,name');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('file_format', 'like', "%{$search}%");
            });
        }

        if ($status === 'trashed') {
            $query->onlyTrashed();
        } elseif ($status !== '') {
            $query->whereNull('deleted_at')->where('status', $status);
        }

        if ($categoryId !== '') {
            $query->where('category_id', (int) $categoryId);
        }

        match ($sort) {
            'title_asc' => $query->orderBy('title'),
            'downloads_desc' => $query->orderByDesc('download_count'),
            'size_desc' => $query->orderByDesc('downloadable_file_size_bytes'),
            default => $query->latest('updated_at'),
        };

        $products = $query->paginate(15)->withQueryString()->through(fn (Product $p) => [
            'id' => $p->id,
            'title' => $p->title,
            'slug' => $p->slug,
            'category' => $p->category?->name,
            'asset_type' => $p->asset_type ?? 'other',
            'asset_type_label' => AssetSchemaService::labelFor($p->asset_type ?? 'other'),
            'access_type' => $p->isFreeAccess() ? 'free' : 'subscription',
            'file_format' => $p->file_format,
            'file_size_bytes' => (int) $p->downloadable_file_size_bytes,
            'file_size_formatted' => FileSizeFormatter::format((int) $p->downloadable_file_size_bytes),
            'status' => $p->trashed() ? 'removed' : $p->status,
            'is_trashed' => $p->trashed(),
            'is_featured' => $p->is_featured,
            'is_free' => $p->isFreeAccess(),
            'is_demo' => $p->is_demo,
            'sales_count' => $p->sales_count,
            'download_count' => $p->download_count,
            'has_sales' => $p->hasSalesOrEntitlements(),
            'thumbnail_url' => $this->resolveThumbnailUrl($p->thumbnail_path),
            'updated_at' => $p->updated_at?->toIso8601String(),
        ]);

        return Inertia::render('Admin/Products/Index', [
            'products' => $products,
            'categories' => Category::query()->orderBy('name')->get(['id', 'name']),
            'filters' => [
                'q' => $search,
                'status' => $status,
                'category_id' => $categoryId,
                'sort' => $sort,
            ],
        ]);
    }

    public function create(GoogleDriveService $drive): Response
    {
        return Inertia::render('Admin/Products/Form', [
            'product' => null,
            'categories' => Category::query()->orderBy('name')->get(['id', 'name']),
            'audioOptions' => $this->audioProductOptions(),
            'assetSchema' => AssetSchemaService::frontendSchema(),
            'googleDriveConnected' => $drive->isConnected(),
            'googleDriveCanUpload' => $drive->isConnected() && $drive->hasUploadScope(),
            'googleDriveFolders' => $this->safeDriveFolders($drive),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateProduct($request);

        $slug = $this->uniqueSlug(($validated['slug'] ?? null) ?: $validated['title']);
        $accessType = $this->resolveAccessType($request, $validated);
        $isFree = $accessType === 'free';
        $assetType = $this->resolveAssetType($validated);
        $metadataInput = (array) ($request->input('metadata') ?? []);
        $topLivePreviewUrl = $this->normalizeLivePreviewUrl($validated['live_preview_url'] ?? null);
        if ($topLivePreviewUrl && empty($metadataInput['live_preview_url'])) {
            $metadataInput['live_preview_url'] = $topLivePreviewUrl;
        }
        $metadata = AssetSchemaService::sanitizeMetadata($assetType, $metadataInput);
        $relatedAudioId = $validated['related_audio_id'] ?? ($metadataInput['related_audio_id'] ?? null);
        if (is_numeric($relatedAudioId) && (int) $relatedAudioId > 0) {
            $metadata['related_audio_id'] = (int) $relatedAudioId;
        }
        $livePreviewUrl = $topLivePreviewUrl ?? $this->normalizeLivePreviewUrl($metadata['live_preview_url'] ?? null);

        $thumbnailPath = null;
        $thumbnailSource = null;
        $thumbnailGeneratedAt = null;
        if ($request->hasFile('thumbnail')) {
            $thumbnailPath = $request->file('thumbnail')->store('previews/thumbnails', 'public');
            $isAutoThumb = $request->boolean('thumbnail_is_auto');
            $thumbnailSource = $isAutoThumb
                ? (in_array($assetType, ['music', 'sound_effect'], true) ? 'auto_audio_cover' : 'auto_video_frame')
                : 'manual';
            $thumbnailGeneratedAt = $isAutoThumb ? now() : null;
        }

        [$uploadedVideoPath, $uploadedVideoExt] = $this->extractUploadedVideoTempInfo($request);
        [$uploadedAudioPath, $uploadedAudioExt] = $this->extractUploadedAudioTempInfo($request);

        $previewMedia = $this->storePreviewUploads($request);
        $previewMedia = $this->attachAutoAudioPreviewFromUploads($request, $previewMedia, false);

        $status = $validated['status'];
        $publishedAt = $status === 'published' ? now() : null;

        $product = DB::transaction(function () use (
            $request,
            $validated,
            $slug,
            $accessType,
            $isFree,
            $assetType,
            $metadata,
            $livePreviewUrl,
            $thumbnailPath,
            $thumbnailSource,
            $thumbnailGeneratedAt,
            $previewMedia,
            $status,
            $publishedAt
        ): Product {
            $product = Product::create([
                'category_id' => $validated['category_id'] ?: null,
                'title' => $validated['title'],
                'slug' => $slug,
                'short_description' => $validated['short_description'] ?? '',
                'full_description' => $validated['full_description'] ?? '',
                'product_type' => AssetSchemaService::legacyProductType($assetType),
                'asset_type' => $assetType,
                'file_format' => $validated['file_format'] ?? '',
                'compatible_software' => $this->parseCsvOrArray($validated['compatible_software'] ?? ''),
                'software_requirements' => $validated['software_requirements'] ?? null,
                'tags' => $this->parseCsvOrArray($validated['tags'] ?? ''),
                'metadata' => $metadata,
                'price_paise' => 0,
                'sale_price_paise' => null,
                'is_free' => $isFree,
                'access_type' => $accessType,
                'license_type' => $validated['license_type'] ?? 'commercial',
                'license_terms' => $validated['license_terms'] ?? null,
                'thumbnail_path' => $thumbnailPath,
                'thumbnail_source' => $thumbnailSource,
                'thumbnail_generated_at' => $thumbnailGeneratedAt,
                'preview_type' => $validated['preview_type'] ?? AssetSchemaService::defaultPreviewType($assetType),
                'video_preview_url' => VideoPreviewService::validateAndNormalize($validated['video_preview_url'] ?? null),
                'live_preview_url' => $livePreviewUrl,
                'preview_media' => $previewMedia,
                'status' => $status,
                'published_at' => $publishedAt,
                'scheduled_for' => $status === 'scheduled' ? ($validated['scheduled_for'] ?? null) : null,
                'is_featured' => (bool) ($validated['is_featured'] ?? false),
                'version' => $validated['version'] ?? '1.0.0',
            ]);

            $this->storeDownloadableFiles($request, $product, false);
            $product->syncFileSizeCache();

            return $product;
        });

        app(ThumbnailGeneratorService::class)->processProduct(
            $product,
            false,
            $uploadedVideoPath,
            $uploadedVideoExt,
            $uploadedAudioPath,
            $uploadedAudioExt
        );

        return redirect("/admin/products/{$product->id}/edit")
            ->with('success', "Product \"{$product->title}\" created ({$product->status}).");
    }

    public function edit(Product $product, GoogleDriveService $drive): Response
    {
        $product->load(['files', 'category:id,name']);

        return Inertia::render('Admin/Products/Form', [
            'product' => [
                'id' => $product->id,
                'category_id' => $product->category_id,
                'title' => $product->title,
                'slug' => $product->slug,
                'short_description' => $product->short_description ?? '',
                'full_description' => $product->full_description ?? '',
                'product_type' => $product->product_type,
                'asset_type' => $product->asset_type ?? 'other',
                'file_format' => $product->file_format ?? '',
                'downloadable_file_size_bytes' => (int) $product->downloadable_file_size_bytes,
                'file_size_formatted' => FileSizeFormatter::format((int) $product->downloadable_file_size_bytes),
                'compatible_software' => implode(', ', $product->compatible_software ?? []),
                'software_requirements' => $product->software_requirements ?? '',
                'tags' => implode(', ', $product->tags ?? []),
                'metadata' => array_merge(
                    $product->metadata ?? [],
                    $product->live_preview_url && empty($product->metadata['live_preview_url'])
                        ? ['live_preview_url' => $product->live_preview_url]
                        : []
                ),
                'is_free' => $product->isFreeAccess(),
                'access_type' => $product->isFreeAccess() ? 'free' : 'subscription',
                'license_type' => $product->license_type,
                'license_terms' => $product->license_terms ?? '',
                'thumbnail_url' => $this->resolveThumbnailUrl($product->thumbnail_path),
                'thumbnail_source' => $product->thumbnail_source,
                'preview_type' => $product->preview_type,
                'video_preview_url' => $product->video_preview_url ?? '',
                'live_preview_url' => $product->live_preview_url ?? ($product->metadata['live_preview_url'] ?? ''),
                'preview_media' => collect($product->preview_media ?? [])->map(fn ($m, $idx) => [
                    'index' => $idx,
                    'type' => $m['type'] ?? 'image',
                    'path' => $m['path'] ?? '',
                    'url' => ! empty($m['path']) ? '/storage/'.ltrim($m['path'], '/') : null,
                    'label' => $m['label'] ?? null,
                ])->values()->all(),
                'status' => $product->status,
                'scheduled_for' => $product->scheduled_for?->format('Y-m-d\TH:i'),
                'is_featured' => $product->is_featured,
                'version' => $product->version,
                'has_sales' => $product->hasSalesOrEntitlements(),
                'files' => $product->files->map(fn (ProductFile $f) => [
                    'id' => $f->id,
                    'display_name' => $f->display_name,
                    'original_name' => $f->original_name,
                    'storage_driver' => $f->storage_driver ?? 'local',
                    'external_file_id' => $f->external_file_id,
                    'size_bytes' => $f->size_bytes,
                    'version' => $f->version,
                    'is_active' => $f->is_active,
                ])->values()->all(),
            ],
            'categories' => Category::query()->orderBy('name')->get(['id', 'name']),
            'audioOptions' => $this->audioProductOptions($product->id),
            'assetSchema' => AssetSchemaService::frontendSchema(),
            'googleDriveConnected' => $drive->isConnected(),
            'googleDriveCanUpload' => $drive->isConnected() && $drive->hasUploadScope(),
            'googleDriveFolders' => $this->safeDriveFolders($drive),
        ]);
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $validated = $this->validateProduct($request, $product->id);

        $slug = $this->uniqueSlug(($validated['slug'] ?? null) ?: $validated['title'], $product->id);
        $accessType = $this->resolveAccessType($request, $validated);
        $isFree = $accessType === 'free';
        $assetType = $this->resolveAssetType($validated, $product->asset_type ?? 'other');
        $metadataInput = (array) ($request->input('metadata') ?? []);
        $topLivePreviewUrl = $this->normalizeLivePreviewUrl($validated['live_preview_url'] ?? null);
        if ($topLivePreviewUrl && empty($metadataInput['live_preview_url'])) {
            $metadataInput['live_preview_url'] = $topLivePreviewUrl;
        }
        $metadata = AssetSchemaService::sanitizeMetadata($assetType, $metadataInput);
        $relatedAudioId = $validated['related_audio_id'] ?? ($metadataInput['related_audio_id'] ?? null);
        if (is_numeric($relatedAudioId) && (int) $relatedAudioId > 0 && (int) $relatedAudioId !== $product->id) {
            $metadata['related_audio_id'] = (int) $relatedAudioId;
        } else {
            unset($metadata['related_audio_id']);
        }
        $livePreviewUrl = $topLivePreviewUrl ?? $this->normalizeLivePreviewUrl($metadata['live_preview_url'] ?? null);

        $thumbnailPath = $product->thumbnail_path;
        $thumbnailSource = $product->thumbnail_source;
        $thumbnailGeneratedAt = $product->thumbnail_generated_at;
        if ($request->hasFile('thumbnail')) {
            $thumbnailPath = $request->file('thumbnail')->store('previews/thumbnails', 'public');
            $isAutoThumb = $request->boolean('thumbnail_is_auto');
            $thumbnailSource = $isAutoThumb
                ? (in_array($assetType, ['music', 'sound_effect'], true) ? 'auto_audio_cover' : 'auto_video_frame')
                : 'manual';
            $thumbnailGeneratedAt = $isAutoThumb ? now() : null;
        }

        [$uploadedVideoPath, $uploadedVideoExt] = $this->extractUploadedVideoTempInfo($request);
        [$uploadedAudioPath, $uploadedAudioExt] = $this->extractUploadedAudioTempInfo($request);

        $existingPreviews = $product->preview_media ?? [];
        $newPreviews = $this->storePreviewUploads($request);
        $mergedPreviews = array_merge($existingPreviews, $newPreviews);
        $replaceExistingFiles = (bool) $request->boolean('replace_existing_files');
        $mergedPreviews = $this->attachAutoAudioPreviewFromUploads($request, $mergedPreviews, $replaceExistingFiles);

        $status = $validated['status'];
        $publishedAt = $product->published_at;
        if ($status === 'published' && $publishedAt === null) {
            $publishedAt = now();
        }

        $product->update([
            'category_id' => $validated['category_id'] ?: null,
            'title' => $validated['title'],
            'slug' => $slug,
            'short_description' => $validated['short_description'] ?? '',
            'full_description' => $validated['full_description'] ?? '',
            'product_type' => AssetSchemaService::legacyProductType($assetType),
            'asset_type' => $assetType,
            'file_format' => $validated['file_format'] ?? ($product->file_format ?? ''),
            'compatible_software' => $this->parseCsvOrArray($validated['compatible_software'] ?? ''),
            'software_requirements' => $validated['software_requirements'] ?? null,
            'tags' => $this->parseCsvOrArray($validated['tags'] ?? ''),
            'metadata' => $metadata,
            'price_paise' => 0,
            'sale_price_paise' => null,
            'is_free' => $isFree,
            'access_type' => $accessType,
            'license_type' => $validated['license_type'] ?? 'commercial',
            'license_terms' => $validated['license_terms'] ?? null,
            'thumbnail_path' => $thumbnailPath,
            'thumbnail_source' => $thumbnailSource,
            'thumbnail_generated_at' => $thumbnailGeneratedAt,
            'preview_type' => $validated['preview_type'] ?? AssetSchemaService::defaultPreviewType($assetType),
            'video_preview_url' => VideoPreviewService::validateAndNormalize($validated['video_preview_url'] ?? null),
            'live_preview_url' => $livePreviewUrl,
            'preview_media' => $mergedPreviews,
            'status' => $status,
            'published_at' => $publishedAt,
            'scheduled_for' => $status === 'scheduled' ? ($validated['scheduled_for'] ?? null) : null,
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
            'version' => $validated['version'] ?? $product->version,
        ]);

        $this->storeDownloadableFiles($request, $product, $replaceExistingFiles);
        $product->syncFileSizeCache();

        app(ThumbnailGeneratorService::class)->processProduct(
            $product,
            false,
            $uploadedVideoPath,
            $uploadedVideoExt,
            $uploadedAudioPath,
            $uploadedAudioExt
        );

        return back()->with('success', "Product \"{$product->title}\" updated.");
    }

    public function duplicate(Product $product): RedirectResponse
    {
        $copy = $product->replicate(['sales_count', 'download_count', 'published_at']);
        $copy->title = $product->title.' (Copy)';
        $copy->slug = $this->uniqueSlug($product->slug.'-copy');
        $copy->status = 'draft';
        $copy->is_featured = false;
        $copy->sales_count = 0;
        $copy->download_count = 0;
        $copy->published_at = null;
        $copy->save();

        foreach ($product->activeFiles as $file) {
            ProductFile::create([
                'product_id' => $copy->id,
                'original_name' => $file->original_name,
                'display_name' => $file->display_name,
                'storage_path' => $file->storage_path,
                'storage_driver' => $file->storage_driver ?? 'local',
                'external_file_id' => $file->external_file_id,
                'external_url' => $file->external_url,
                'mime_type' => $file->mime_type,
                'size_bytes' => $file->size_bytes,
                'version' => $file->version,
                'is_active' => true,
                'sort_order' => $file->sort_order,
            ]);
        }
        $copy->syncFileSizeCache();

        return redirect("/admin/products/{$copy->id}/edit")
            ->with('success', 'Duplicated as a new draft.');
    }

    public function updateStatus(Request $request, int $id): RedirectResponse
    {
        $product = Product::withTrashed()->findOrFail($id);
        $action = $request->input('action');

        if ($action === 'publish') {
            if ($product->trashed()) {
                $product->restore();
            }
            $product->update([
                'status' => 'published',
                'published_at' => $product->published_at ?? now(),
            ]);

            return back()->with('success', "Published \"{$product->title}\".");
        }

        if ($action === 'unpublish') {
            $product->update(['status' => 'unpublished']);

            return back()->with('info', "Unpublished \"{$product->title}\".");
        }

        if ($action === 'archive') {
            $product->update(['status' => 'archived', 'is_featured' => false]);

            return back()->with('info', "Archived \"{$product->title}\".");
        }

        if ($action === 'restore') {
            if ($product->trashed()) {
                $product->restore();
            }
            $product->update(['status' => 'draft']);

            return back()->with('success', "Restored \"{$product->title}\" as draft.");
        }

        if ($action === 'toggle_featured') {
            $product->update(['is_featured' => ! $product->is_featured]);

            return back()->with('success', 'Featured status updated.');
        }

        return back();
    }

    public function destroy(Product $product): RedirectResponse
    {
        if ($product->hasSalesOrEntitlements()) {
            // Preserve buyers' download access and order history while removing from storefront
            $product->update([
                'status' => 'archived',
                'is_featured' => false,
            ]);
            $product->delete();
            app(SecurityAuditService::class)->record('product_archived', 'info', request(), null, [
                'product_id' => $product->id,
                'title' => $product->title,
            ]);

            return redirect('/admin/products')->with(
                'info',
                "\"{$product->title}\" was removed from the storefront. Existing buyers retain their download access and order history."
            );
        }

        if ($product->status !== 'draft') {
            return back()->with('error', 'Only unused drafts can be permanently deleted. Archive or unpublish live products first.');
        }

        foreach ($product->files as $file) {
            if (Storage::disk('local')->exists($file->storage_path)) {
                Storage::disk('local')->delete($file->storage_path);
            }
        }

        $product->forceDelete();

        return redirect('/admin/products')->with('success', 'Draft permanently deleted.');
    }

    public function deleteFile(Product $product, ProductFile $file): RedirectResponse
    {
        if ($file->product_id !== $product->id) {
            abort(404);
        }

        if ($product->hasSalesOrEntitlements()) {
            $file->update(['is_active' => false]);
            $product->syncFileSizeCache();

            return back()->with('info', 'File deactivated for new versions.');
        }

        $file->delete();
        $product->syncFileSizeCache();

        return back()->with('success', 'File removed.');
    }

    public function deletePreviewMedia(Product $product, int $index): RedirectResponse
    {
        $media = $product->preview_media ?? [];
        if (isset($media[$index])) {
            array_splice($media, $index, 1);
            $product->update(['preview_media' => array_values($media)]);
        }

        return back()->with('success', 'Preview media removed.');
    }

    private function validateProduct(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('products', 'slug')->ignore($ignoreId)],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'short_description' => ['nullable', 'string', 'max:500'],
            'full_description' => ['nullable', 'string'],
            'asset_type' => ['nullable', 'string', Rule::in(AssetSchemaService::keys())],
            'product_type' => ['nullable', 'string', 'max:40'],
            'file_format' => ['nullable', 'string', 'max:120'],
            'compatible_software' => ['nullable', 'string', 'max:500'],
            'software_requirements' => ['nullable', 'string', 'max:1000'],
            'tags' => ['nullable', 'string', 'max:500'],
            'metadata' => ['nullable', 'array'],
            'related_audio_id' => ['nullable', 'integer', 'exists:products,id'],
            'access_type' => ['nullable', 'in:free,subscription'],
            'is_free' => ['boolean'],
            'license_type' => ['nullable', 'in:personal,commercial,extended,custom'],
            'license_terms' => ['nullable', 'string', 'max:4000'],
            'preview_type' => ['nullable', 'in:gallery,audio,video,website,font,3d,presentation'],
            'video_preview_url' => [
                'nullable',
                'string',
                'max:2048',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (is_string($value) && trim($value) !== '' && VideoPreviewService::validateAndNormalize($value) === null) {
                        $fail('Video Preview URL must be a valid HTTPS YouTube link (watch, youtu.be, or Shorts) or a direct HTTPS .mp4 URL. Do not paste iframe or HTML code.');
                    }
                },
            ],
            'live_preview_url' => ['nullable', 'url:http,https', 'max:2048'],
            'status' => ['required', 'in:draft,scheduled,published,unpublished,archived'],
            'scheduled_for' => ['nullable', 'date'],
            'is_featured' => ['boolean'],
            'version' => ['nullable', 'string', 'max:40'],
            'thumbnail' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:20480'],
            'thumbnail_is_auto' => ['nullable', 'boolean'],
            'preview_files.*' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,mp3,wav,ogg,flac,aac,m4a,mp4,webm', 'max:102400'],
            'download_files.*' => ['nullable', 'file', 'max:512000'],
            'upload_to_google_drive' => ['boolean'],
            'google_drive_folder_id' => ['nullable', 'string', 'max:120'],
            'google_drive_file_input' => ['nullable', 'string', 'max:500'],
            'google_drive_file_name' => ['nullable', 'string', 'max:255'],
        ]);
    }

    private function resolveAssetType(array $validated, string $fallback = 'other'): string
    {
        if (! empty($validated['asset_type'])) {
            return $validated['asset_type'];
        }

        $legacy = $validated['product_type'] ?? '';
        $map = [
            'design_template' => 'graphic_template',
            'psd' => 'graphic_template',
            'audio' => 'music',
            'audio_pack' => 'music',
            'preset' => 'lightroom_preset',
            'ebook' => 'other',
        ];

        $mapped = $map[$legacy] ?? $legacy;

        return in_array($mapped, AssetSchemaService::keys(), true) ? $mapped : $fallback;
    }

    private function normalizeLivePreviewUrl(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim($value);

        return $trimmed !== '' ? $trimmed : null;
    }

    private function resolveAccessType(Request $request, array $validated): string
    {
        if (! empty($validated['access_type'])) {
            return $validated['access_type'] === 'free' ? 'free' : 'subscription';
        }

        return $request->boolean('is_free') ? 'free' : 'subscription';
    }

    private function resolveThumbnailUrl(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, '/')) {
            return $path;
        }

        return '/storage/'.ltrim($path, '/');
    }

    private function uniqueSlug(string $source, ?int $ignoreId = null): string
    {
        $base = Str::slug($source) ?: 'product';
        $slug = $base;
        $counter = 2;

        while (Product::withTrashed()
            ->where('slug', $slug)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }

    private function parseCsvOrArray(string $input): array
    {
        return collect(explode(',', $input))
            ->map(fn ($v) => trim($v))
            ->filter()
            ->values()
            ->all();
    }

    private function storePreviewUploads(Request $request): array
    {
        $stored = [];
        if (! $request->hasFile('preview_files')) {
            return $stored;
        }

        foreach ($request->file('preview_files') as $file) {
            if (! $file) {
                continue;
            }
            $mime = $file->getMimeType() ?? '';
            $type = str_starts_with($mime, 'audio/')
                ? 'audio'
                : (str_starts_with($mime, 'video/') ? 'video' : 'image');

            $path = $file->store('previews/media', 'public');
            $stored[] = [
                'type' => $type,
                'path' => $path,
                'label' => $file->getClientOriginalName(),
            ];
        }

        return $stored;
    }

    private function storeDownloadableFiles(Request $request, Product $product, bool $replaceExisting): void
    {
        $hasLocalFiles = $request->hasFile('download_files');
        $driveInput = trim((string) $request->input('google_drive_file_input', ''));
        $driveFileId = $driveInput !== '' ? GoogleDriveService::extractFileId($driveInput) : null;

        if (! $hasLocalFiles && ! $driveFileId) {
            return;
        }

        if ($replaceExisting) {
            $product->files()->update(['is_active' => false]);
        }

        $nextOrder = (int) $product->files()->max('sort_order') + 1;

        if ($hasLocalFiles) {
            $drive = app(GoogleDriveService::class);
            $uploadToDrive = $request->has('upload_to_google_drive')
                ? $request->boolean('upload_to_google_drive')
                : $drive->isConnected();
            $selectedFolderId = trim((string) $request->input('google_drive_folder_id', ''));

            foreach ($request->file('download_files') as $file) {
                if (! $file) {
                    continue;
                }

                if ($uploadToDrive && $drive->isConnected()) {
                    try {
                        $targetFolderId = $selectedFolderId !== ''
                            ? $selectedFolderId
                            : $drive->findOrCreateSubfolder(
                                GoogleDriveService::resolveSubfolderName($product, $file)
                            );
                        $uploaded = $drive->uploadFile($file, $targetFolderId);
                    } catch (\Throwable $e) {
                        throw ValidationException::withMessages([
                            'download_files' => $e->getMessage(),
                        ]);
                    }

                    $uploadedId = (string) $uploaded['id'];
                    $uploadedName = (string) ($uploaded['name'] ?? $file->getClientOriginalName());

                    ProductFile::create([
                        'product_id' => $product->id,
                        'original_name' => $file->getClientOriginalName(),
                        'display_name' => $uploadedName,
                        'storage_path' => "google-drive://{$uploadedId}",
                        'storage_driver' => 'google_drive',
                        'external_file_id' => $uploadedId,
                        'external_url' => $uploaded['webViewLink'] ?? "https://drive.google.com/file/d/{$uploadedId}/view",
                        'mime_type' => (string) ($uploaded['mimeType'] ?? ($file->getMimeType() ?: 'application/octet-stream')),
                        'size_bytes' => (int) ($uploaded['size'] ?? ($file->getSize() ?: 0)),
                        'version' => $product->version,
                        'is_active' => true,
                        'sort_order' => $nextOrder++,
                    ]);

                    continue;
                }

                $storagePath = $file->store("downloads/product-{$product->id}", 'local');
                ProductFile::create([
                    'product_id' => $product->id,
                    'original_name' => $file->getClientOriginalName(),
                    'display_name' => $file->getClientOriginalName(),
                    'storage_path' => $storagePath,
                    'storage_driver' => 'local',
                    'mime_type' => $file->getMimeType(),
                    'size_bytes' => $file->getSize() ?: 0,
                    'version' => $product->version,
                    'is_active' => true,
                    'sort_order' => $nextOrder++,
                ]);
            }
        }

        if ($driveFileId) {
            $drive = app(GoogleDriveService::class);
            $fileName = trim((string) $request->input('google_drive_file_name', ''));
            $mimeType = 'application/octet-stream';
            $sizeBytes = 0;

            if ($drive->isConnected()) {
                try {
                    $meta = $drive->getFileMetadata($driveFileId);
                    $fileName = $fileName ?: ($meta['name'] ?? "drive-{$driveFileId}");
                    $mimeType = $meta['mimeType'] ?? $mimeType;
                    $sizeBytes = (int) ($meta['size'] ?? 0);
                } catch (\Throwable) {
                    // Fallback to manual name if Drive metadata lookup fails
                }
            }

            $fileName = $fileName ?: "google-drive-{$driveFileId}";

            ProductFile::create([
                'product_id' => $product->id,
                'original_name' => $fileName,
                'display_name' => $fileName,
                'storage_path' => "google-drive://{$driveFileId}",
                'storage_driver' => 'google_drive',
                'external_file_id' => $driveFileId,
                'external_url' => str_starts_with($driveInput, 'http') ? $driveInput : null,
                'mime_type' => $mimeType,
                'size_bytes' => $sizeBytes,
                'version' => $product->version,
                'is_active' => true,
                'sort_order' => $nextOrder++,
            ]);
        }
    }

    /**
     * @return array<int, array{id: int, title: string, file_format: string, access_type: string}>
     */
    private function audioProductOptions(?int $excludeProductId = null): array
    {
        return Product::query()
            ->when($excludeProductId, fn ($q) => $q->where('id', '!=', $excludeProductId))
            ->where(function ($q) {
                $q->whereIn('asset_type', ['music', 'sound_effect'])
                    ->orWhereIn('product_type', ['audio', 'audio_pack', 'sound_effect'])
                    ->orWhere('preview_type', 'audio');
            })
            ->orderBy('title')
            ->get(['id', 'title', 'file_format', 'access_type', 'is_free'])
            ->map(fn (Product $p): array => [
                'id' => $p->id,
                'title' => $p->title,
                'file_format' => $p->file_format ?: 'Audio',
                'access_type' => $p->isFreeAccess() ? 'free' : 'subscription',
            ])
            ->values()
            ->all();
    }

    /**
     * @return array{0: ?string, 1: ?string}
     */
    private function extractUploadedVideoTempInfo(Request $request): array
    {
        if (! $request->hasFile('download_files')) {
            return [null, null];
        }

        foreach ($request->file('download_files') as $file) {
            if (! $file) {
                continue;
            }
            $ext = strtolower((string) $file->getClientOriginalExtension());
            if (in_array($ext, ['mp4', 'mov', 'webm', 'mkv'], true)) {
                return [$file->getRealPath() ?: null, $ext];
            }
        }

        return [null, null];
    }

    /**
     * @return array{0: ?string, 1: ?string}
     */
    private function extractUploadedAudioTempInfo(Request $request): array
    {
        if (! $request->hasFile('download_files')) {
            return [null, null];
        }

        foreach ($request->file('download_files') as $file) {
            if (! $file) {
                continue;
            }
            $ext = strtolower((string) $file->getClientOriginalExtension());
            $mime = strtolower((string) ($file->getMimeType() ?? ''));
            if (in_array($ext, ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'], true) || str_starts_with($mime, 'audio/')) {
                return [$file->getRealPath() ?: null, $ext ?: 'mp3'];
            }
        }

        return [null, null];
    }

    /**
     * Automatically create a playable public audio preview when an audio file is uploaded
     * in download_files and no explicit audio preview was uploaded in preview_files.
     *
     * @param  array<int, array<string, mixed>>  $previewMedia
     * @return array<int, array<string, mixed>>
     */
    private function attachAutoAudioPreviewFromUploads(
        Request $request,
        array $previewMedia,
        bool $replaceExistingAudio
    ): array {
        if (! $request->hasFile('download_files')) {
            return $previewMedia;
        }

        $hasAudioPreview = collect($previewMedia)->contains(fn ($item) => ($item['type'] ?? '') === 'audio');
        if ($hasAudioPreview && ! $replaceExistingAudio) {
            return $previewMedia;
        }

        foreach ($request->file('download_files') as $file) {
            if (! $file) {
                continue;
            }
            $ext = strtolower((string) $file->getClientOriginalExtension());
            $mime = strtolower((string) ($file->getMimeType() ?? ''));
            if (! in_array($ext, ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'], true) && ! str_starts_with($mime, 'audio/')) {
                continue;
            }

            $realPath = $file->getRealPath();
            if (! $realPath || ! is_file($realPath)) {
                continue;
            }

            $safeExt = in_array($ext, ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a'], true) ? $ext : 'mp3';
            $previewPath = 'previews/audio/'.Str::random(24).'.'.$safeExt;
            $contents = @file_get_contents($realPath);
            if ($contents !== false && $contents !== '') {
                Storage::disk('public')->put($previewPath, $contents);
                if ($replaceExistingAudio) {
                    $previewMedia = array_values(array_filter(
                        $previewMedia,
                        fn ($item) => ($item['type'] ?? '') !== 'audio'
                    ));
                }
                $previewMedia[] = [
                    'type' => 'audio',
                    'path' => $previewPath,
                    'label' => $file->getClientOriginalName(),
                ];
                break;
            }
        }

        return $previewMedia;
    }

    /**
     * @return array<int, array{id: string, name: string, webViewLink?: string}>
     */
    private function safeDriveFolders(GoogleDriveService $drive): array
    {
        if (! $drive->isConnected()) {
            return [];
        }

        try {
            return $drive->listFolders();
        } catch (\Throwable) {
            return [];
        }
    }
}
