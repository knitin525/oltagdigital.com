<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductFile;
use App\Services\GoogleDriveService;
use App\Services\SecurityAuditService;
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
            'price_desc' => $query->orderByDesc('price_paise'),
            'sales_desc' => $query->orderByDesc('sales_count'),
            default => $query->latest('updated_at'),
        };

        $products = $query->paginate(15)->withQueryString()->through(fn (Product $p) => [
            'id' => $p->id,
            'title' => $p->title,
            'slug' => $p->slug,
            'category' => $p->category?->name,
            'status' => $p->trashed() ? 'removed' : $p->status,
            'is_trashed' => $p->trashed(),
            'is_featured' => $p->is_featured,
            'is_free' => $p->is_free,
            'is_demo' => $p->is_demo,
            'price_paise' => $p->price_paise,
            'sale_price_paise' => $p->sale_price_paise,
            'effective_price_paise' => $p->effectivePricePaise(),
            'sales_count' => $p->sales_count,
            'download_count' => $p->download_count,
            'has_sales' => $p->hasSalesOrEntitlements(),
            'thumbnail_url' => $p->thumbnail_path ? '/storage/'.ltrim($p->thumbnail_path, '/') : null,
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
            'googleDriveConnected' => $drive->isConnected(),
            'googleDriveCanUpload' => $drive->isConnected() && $drive->hasUploadScope(),
            'googleDriveFolders' => $this->safeDriveFolders($drive),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateProduct($request);

        $slug = $this->uniqueSlug($validated['slug'] ?: $validated['title']);
        $isFree = (bool) ($validated['is_free'] ?? false);
        $pricePaise = $isFree ? 0 : (int) round(((float) $validated['price_inr']) * 100);
        $salePricePaise = (! $isFree && ! empty($validated['sale_price_inr']))
            ? (int) round(((float) $validated['sale_price_inr']) * 100)
            : null;

        $thumbnailPath = null;
        if ($request->hasFile('thumbnail')) {
            $thumbnailPath = $request->file('thumbnail')->store('previews/thumbnails', 'public');
        }

        $previewMedia = $this->storePreviewUploads($request);

        $status = $validated['status'];
        $publishedAt = $status === 'published' ? now() : null;

        $product = DB::transaction(function () use (
            $request,
            $validated,
            $slug,
            $pricePaise,
            $salePricePaise,
            $isFree,
            $thumbnailPath,
            $previewMedia,
            $status,
            $publishedAt
        ): Product {
            $product = Product::create([
                'category_id' => $validated['category_id'] ?: null,
                'title' => $validated['title'],
                'slug' => $slug,
                'short_description' => $validated['short_description'],
                'full_description' => $validated['full_description'],
                'product_type' => $validated['product_type'],
                'file_format' => $validated['file_format'],
                'compatible_software' => $this->parseCsvOrArray($validated['compatible_software'] ?? ''),
                'software_requirements' => $validated['software_requirements'] ?? null,
                'tags' => $this->parseCsvOrArray($validated['tags'] ?? ''),
                'price_paise' => $pricePaise,
                'sale_price_paise' => $salePricePaise,
                'is_free' => $isFree,
                'license_type' => $validated['license_type'],
                'license_terms' => $validated['license_terms'] ?? null,
                'thumbnail_path' => $thumbnailPath,
                'preview_type' => $validated['preview_type'] ?? 'gallery',
                'video_preview_url' => VideoPreviewService::validateAndNormalize($validated['video_preview_url'] ?? null),
                'live_preview_url' => $this->normalizeLivePreviewUrl($validated['live_preview_url'] ?? null),
                'preview_media' => $previewMedia,
                'status' => $status,
                'published_at' => $publishedAt,
                'scheduled_for' => $status === 'scheduled' ? ($validated['scheduled_for'] ?? null) : null,
                'is_featured' => (bool) ($validated['is_featured'] ?? false),
                'version' => $validated['version'] ?? '1.0.0',
            ]);

            $this->storeDownloadableFiles($request, $product, false);

            return $product;
        });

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
                'short_description' => $product->short_description,
                'full_description' => $product->full_description,
                'product_type' => $product->product_type,
                'file_format' => $product->file_format,
                'compatible_software' => implode(', ', $product->compatible_software ?? []),
                'software_requirements' => $product->software_requirements ?? '',
                'tags' => implode(', ', $product->tags ?? []),
                'price_inr' => number_format($product->price_paise / 100, 2, '.', ''),
                'sale_price_inr' => $product->sale_price_paise !== null
                    ? number_format($product->sale_price_paise / 100, 2, '.', '')
                    : '',
                'is_free' => $product->is_free,
                'license_type' => $product->license_type,
                'license_terms' => $product->license_terms ?? '',
                'thumbnail_url' => $product->thumbnail_path ? '/storage/'.ltrim($product->thumbnail_path, '/') : null,
                'preview_type' => $product->preview_type,
                'video_preview_url' => $product->video_preview_url ?? '',
                'live_preview_url' => $product->live_preview_url ?? '',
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
            'googleDriveConnected' => $drive->isConnected(),
            'googleDriveCanUpload' => $drive->isConnected() && $drive->hasUploadScope(),
            'googleDriveFolders' => $this->safeDriveFolders($drive),
        ]);
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $validated = $this->validateProduct($request, $product->id);

        $slug = $this->uniqueSlug($validated['slug'] ?: $validated['title'], $product->id);
        $isFree = (bool) ($validated['is_free'] ?? false);
        $pricePaise = $isFree ? 0 : (int) round(((float) $validated['price_inr']) * 100);
        $salePricePaise = (! $isFree && ! empty($validated['sale_price_inr']))
            ? (int) round(((float) $validated['sale_price_inr']) * 100)
            : null;

        $thumbnailPath = $product->thumbnail_path;
        if ($request->hasFile('thumbnail')) {
            $thumbnailPath = $request->file('thumbnail')->store('previews/thumbnails', 'public');
        }

        $existingPreviews = $product->preview_media ?? [];
        $newPreviews = $this->storePreviewUploads($request);
        $mergedPreviews = array_merge($existingPreviews, $newPreviews);

        $status = $validated['status'];
        $publishedAt = $product->published_at;
        if ($status === 'published' && $publishedAt === null) {
            $publishedAt = now();
        }

        $product->update([
            'category_id' => $validated['category_id'] ?: null,
            'title' => $validated['title'],
            'slug' => $slug,
            'short_description' => $validated['short_description'],
            'full_description' => $validated['full_description'],
            'product_type' => $validated['product_type'],
            'file_format' => $validated['file_format'],
            'compatible_software' => $this->parseCsvOrArray($validated['compatible_software'] ?? ''),
            'software_requirements' => $validated['software_requirements'] ?? null,
            'tags' => $this->parseCsvOrArray($validated['tags'] ?? ''),
            'price_paise' => $pricePaise,
            'sale_price_paise' => $salePricePaise,
            'is_free' => $isFree,
            'license_type' => $validated['license_type'],
            'license_terms' => $validated['license_terms'] ?? null,
            'thumbnail_path' => $thumbnailPath,
            'preview_type' => $validated['preview_type'] ?? 'gallery',
            'video_preview_url' => VideoPreviewService::validateAndNormalize($validated['video_preview_url'] ?? null),
            'live_preview_url' => $this->normalizeLivePreviewUrl($validated['live_preview_url'] ?? null),
            'preview_media' => $mergedPreviews,
            'status' => $status,
            'published_at' => $publishedAt,
            'scheduled_for' => $status === 'scheduled' ? ($validated['scheduled_for'] ?? null) : null,
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
            'version' => $validated['version'] ?? $product->version,
        ]);

        $replaceExistingFiles = (bool) $request->boolean('replace_existing_files');
        $this->storeDownloadableFiles($request, $product, $replaceExistingFiles);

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
                'mime_type' => $file->mime_type,
                'size_bytes' => $file->size_bytes,
                'version' => $file->version,
                'is_active' => true,
                'sort_order' => $file->sort_order,
            ]);
        }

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

            return back()->with('info', 'File deactivated for new versions.');
        }

        $file->delete();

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
            'short_description' => ['required', 'string', 'max:500'],
            'full_description' => ['required', 'string'],
            'product_type' => ['required', 'string', 'max:40'],
            'file_format' => ['required', 'string', 'max:120'],
            'compatible_software' => ['nullable', 'string', 'max:500'],
            'software_requirements' => ['nullable', 'string', 'max:1000'],
            'tags' => ['nullable', 'string', 'max:500'],
            'is_free' => ['boolean'],
            'price_inr' => ['required_unless:is_free,true,1', 'nullable', 'numeric', 'min:0', 'max:1000000'],
            'sale_price_inr' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'license_type' => ['required', 'in:personal,commercial,extended,custom'],
            'license_terms' => ['nullable', 'string', 'max:4000'],
            'preview_type' => ['required', 'in:gallery,audio,video'],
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
            'preview_files.*' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,mp3,wav,ogg,mp4,webm', 'max:102400'],
            'download_files.*' => ['nullable', 'file', 'max:512000'],
            'upload_to_google_drive' => ['boolean'],
            'google_drive_folder_id' => ['nullable', 'string', 'max:120'],
            'google_drive_file_input' => ['nullable', 'string', 'max:500'],
            'google_drive_file_name' => ['nullable', 'string', 'max:255'],
        ]);
    }

    private function normalizeLivePreviewUrl(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim($value);

        return $trimmed !== '' ? $trimmed : null;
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
