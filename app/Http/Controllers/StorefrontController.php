<?php

namespace App\Http\Controllers;

use App\Mail\SupportQueryConfirmationMail;
use App\Mail\SupportQueryReceivedMail;
use App\Models\Bundle;
use App\Models\Category;
use App\Models\HomepageCollection;
use App\Models\Product;
use App\Models\SupportQuery;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;

class StorefrontController extends Controller
{
    public function home(): Response
    {
        $categories = Category::query()
            ->active()
            ->withCount(['products' => fn ($q) => $q->published()])
            ->get();

        $featuredProducts = Product::query()
            ->published()
            ->where('is_featured', true)
            ->with(['category:id,name,slug'])
            ->latest('published_at')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p));

        $newArrivals = Product::query()
            ->published()
            ->with(['category:id,name,slug'])
            ->latest('published_at')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p));

        $featuredBundles = Bundle::query()
            ->published()
            ->where('is_featured', true)
            ->with(['products' => fn ($q) => $q->select('products.id', 'products.title', 'products.slug', 'products.thumbnail_path', 'products.price_paise', 'products.sale_price_paise', 'products.is_free', 'products.file_format')])
            ->latest()
            ->take(4)
            ->get()
            ->map(fn (Bundle $b) => $this->serializeBundleCard($b));

        $collections = HomepageCollection::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->with(['products' => fn ($q) => $q->published()->with('category:id,name,slug')->take(4)])
            ->get()
            ->map(fn (HomepageCollection $c) => [
                'id' => $c->id,
                'title' => $c->title,
                'slug' => $c->slug,
                'subtitle' => $c->subtitle,
                'products' => $c->products->map(fn (Product $p) => $this->serializeProductCard($p)),
            ]);

        return Inertia::render('Storefront/Home', [
            'categories' => $categories,
            'featuredProducts' => $featuredProducts,
            'newArrivals' => $newArrivals,
            'featuredBundles' => $featuredBundles,
            'collections' => $collections,
        ]);
    }

    public function explore(Request $request): Response
    {
        $search = trim((string) $request->query('q', ''));
        $categorySlug = trim((string) $request->query('category', ''));
        $priceFilter = trim((string) $request->query('price', ''));
        $format = trim((string) $request->query('format', ''));
        $software = trim((string) $request->query('software', ''));
        $sort = trim((string) $request->query('sort', 'newest'));

        $query = Product::query()
            ->published()
            ->with(['category:id,name,slug']);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('short_description', 'like', "%{$search}%")
                    ->orWhere('file_format', 'like', "%{$search}%")
                    ->orWhere('software_requirements', 'like', "%{$search}%");
            });
        }

        if ($categorySlug !== '') {
            $query->whereHas('category', fn ($q) => $q->where('slug', $categorySlug));
        }

        if ($priceFilter === 'free') {
            $query->where('is_free', true);
        } elseif ($priceFilter === 'under_500') {
            $query->where('is_free', false)
                ->whereRaw('COALESCE(sale_price_paise, price_paise) < ?', [50000]);
        } elseif ($priceFilter === '500_1500') {
            $query->where('is_free', false)
                ->whereRaw('COALESCE(sale_price_paise, price_paise) BETWEEN ? AND ?', [50000, 150000]);
        } elseif ($priceFilter === 'above_1500') {
            $query->where('is_free', false)
                ->whereRaw('COALESCE(sale_price_paise, price_paise) > ?', [150000]);
        }

        if ($format !== '') {
            $query->where('file_format', 'like', "%{$format}%");
        }

        if ($software !== '') {
            $query->where(function ($q) use ($software) {
                $q->where('software_requirements', 'like', "%{$software}%")
                    ->orWhere('compatible_software', 'like', "%{$software}%");
            });
        }

        match ($sort) {
            'price_asc' => $query->orderByRaw('CASE WHEN is_free = 1 THEN 0 ELSE COALESCE(sale_price_paise, price_paise) END ASC'),
            'price_desc' => $query->orderByRaw('CASE WHEN is_free = 1 THEN 0 ELSE COALESCE(sale_price_paise, price_paise) END DESC'),
            'popular' => $query->orderByDesc('sales_count')->orderByDesc('download_count'),
            default => $query->latest('published_at')->latest('id'),
        };

        $products = $query->paginate(16)->withQueryString()->through(
            fn (Product $p) => $this->serializeProductCard($p)
        );

        $categories = Category::query()
            ->active()
            ->withCount(['products' => fn ($q) => $q->published()])
            ->get();

        $formats = ['PSD', 'AI', 'SVG', 'PNG', 'WAV', 'MP3', 'PDF', 'EPUB', 'MP4', 'PRPROJ', 'FIG'];
        $softwares = ['Adobe Photoshop', 'Adobe Illustrator', 'Figma', 'Adobe Premiere Pro', 'After Effects', 'Ableton Live', 'Lightroom', 'Any PDF Reader'];

        return Inertia::render('Storefront/Explore', [
            'products' => $products,
            'categories' => $categories,
            'formats' => $formats,
            'softwares' => $softwares,
            'filters' => [
                'q' => $search,
                'category' => $categorySlug,
                'price' => $priceFilter,
                'format' => $format,
                'software' => $software,
                'sort' => $sort,
            ],
        ]);
    }

    public function categories(): Response
    {
        $categories = Category::query()
            ->active()
            ->withCount(['products' => fn ($q) => $q->published()])
            ->get();

        return Inertia::render('Storefront/Categories', [
            'categories' => $categories,
        ]);
    }

    public function bundles(): Response
    {
        $bundles = Bundle::query()
            ->published()
            ->with(['products' => fn ($q) => $q->select('products.id', 'products.title', 'products.slug', 'products.thumbnail_path', 'products.price_paise', 'products.sale_price_paise', 'products.is_free', 'products.file_format')])
            ->latest()
            ->get()
            ->map(fn (Bundle $b) => $this->serializeBundleCard($b));

        return Inertia::render('Storefront/Bundles', [
            'bundles' => $bundles,
        ]);
    }

    public function bundleShow(string $slug): Response
    {
        $bundle = Bundle::query()
            ->published()
            ->where('slug', $slug)
            ->with(['products' => fn ($q) => $q->with(['category:id,name,slug', 'activeFiles'])])
            ->firstOrFail();

        return Inertia::render('Storefront/BundleDetail', [
            'bundle' => [
                ...$this->serializeBundleCard($bundle),
                'full_description' => $bundle->full_description,
                'license_type' => $bundle->license_type,
                'license_terms' => $bundle->license_terms,
                'products' => $bundle->products->map(fn (Product $p) => [
                    ...$this->serializeProductCard($p),
                    'files_count' => $p->activeFiles->count(),
                    'total_size_bytes' => (int) $p->activeFiles->sum('size_bytes'),
                ]),
            ],
        ]);
    }

    public function productShow(Request $request, string $slug): Response
    {
        $user = $request->user();
        $isAdminPreview = $user && $user->isAdmin() && $request->boolean('preview');

        $query = Product::query()->with(['category:id,name,slug', 'activeFiles']);
        if (! $isAdminPreview) {
            $query->published();
        }

        $product = $query->where('slug', $slug)->firstOrFail();

        $alreadyOwned = false;
        if ($user) {
            $alreadyOwned = $user->entitlements()
                ->active()
                ->where('product_id', $product->id)
                ->exists();
        }

        $related = Product::query()
            ->published()
            ->where('id', '!=', $product->id)
            ->when($product->category_id, fn ($q) => $q->where('category_id', $product->category_id))
            ->with('category:id,name,slug')
            ->take(4)
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p));

        return Inertia::render('Storefront/ProductDetail', [
            'product' => [
                'id' => $product->id,
                'title' => $product->title,
                'slug' => $product->slug,
                'short_description' => $product->short_description,
                'full_description' => $product->full_description,
                'product_type' => $product->product_type,
                'file_format' => $product->file_format,
                'compatible_software' => $product->compatible_software ?? [],
                'software_requirements' => $product->software_requirements,
                'tags' => $product->tags ?? [],
                'price_paise' => $product->price_paise,
                'sale_price_paise' => $product->sale_price_paise,
                'effective_price_paise' => $product->effectivePricePaise(),
                'is_free' => $product->is_free,
                'license_type' => $product->license_type,
                'license_terms' => $product->license_terms,
                'thumbnail_url' => $this->publicUrl($product->thumbnail_path),
                'preview_type' => $product->preview_type,
                'preview_media' => collect($product->preview_media ?? [])->map(fn ($item) => [
                    'type' => $item['type'] ?? 'image',
                    'url' => $this->publicUrl($item['path'] ?? null),
                    'label' => $item['label'] ?? null,
                ])->filter(fn ($m) => ! empty($m['url']))->values()->all(),
                'status' => $product->status,
                'version' => $product->version,
                'is_demo' => $product->is_demo,
                'category' => $product->category,
                'files' => $product->activeFiles->map(fn ($f) => [
                    'id' => $f->id,
                    'display_name' => $f->display_name,
                    'size_bytes' => $f->size_bytes,
                    'version' => $f->version,
                ]),
                'total_size_bytes' => (int) $product->activeFiles->sum('size_bytes'),
            ],
            'alreadyOwned' => $alreadyOwned,
            'isAdminPreview' => $isAdminPreview,
            'relatedProducts' => $related,
        ]);
    }

    public function support(): Response
    {
        return Inertia::render('Storefront/Support');
    }

    public function submitSupportQuery(
        Request $request,
        \App\Services\TurnstileService $turnstile,
        \App\Services\SecurityAuditService $audit
    ): RedirectResponse {
        if (! $turnstile->verify($request)) {
            $audit->record('turnstile_failed', 'warning', $request, null, ['portal' => 'support']);

            return back()->withErrors([
                'message' => 'Bot verification failed. Please complete the Turnstile check and try again.',
            ])->withInput();
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'order_number' => ['nullable', 'string', 'max:64'],
            'subject' => ['required', 'string', 'max:200'],
            'message' => ['required', 'string', 'min:5', 'max:5000'],
        ]);

        $supportQuery = SupportQuery::create([
            'user_id' => $request->user()?->id,
            'name' => trim($validated['name']),
            'email' => trim($validated['email']),
            'phone' => isset($validated['phone']) && trim($validated['phone']) !== '' ? trim($validated['phone']) : null,
            'order_number' => isset($validated['order_number']) && trim($validated['order_number']) !== '' ? strtoupper(trim($validated['order_number'])) : null,
            'subject' => trim($validated['subject']),
            'message' => trim($validated['message']),
            'status' => 'new',
        ]);

        $adminEmail = trim((string) config('mail.admin_address', ''));
        if ($adminEmail !== '') {
            try {
                Mail::to($adminEmail)->send(new SupportQueryReceivedMail($supportQuery));
            } catch (\Throwable $e) {
                Log::warning('Failed sending support query notification email', [
                    'support_query_id' => $supportQuery->id,
                    'admin_email' => $adminEmail,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        try {
            Mail::to($supportQuery->email)->send(new SupportQueryConfirmationMail($supportQuery));
        } catch (\Throwable $e) {
            Log::warning('Failed sending support query confirmation email', [
                'support_query_id' => $supportQuery->id,
                'customer_email' => $supportQuery->email,
                'error' => $e->getMessage(),
            ]);
        }

        return back()->with('success', 'Your query has been sent! We have emailed a confirmation and will reply soon.');
    }

    private function serializeProductCard(Product $p): array
    {
        return [
            'id' => $p->id,
            'title' => $p->title,
            'slug' => $p->slug,
            'short_description' => $p->short_description,
            'product_type' => $p->product_type,
            'file_format' => $p->file_format,
            'price_paise' => $p->price_paise,
            'sale_price_paise' => $p->sale_price_paise,
            'effective_price_paise' => $p->effectivePricePaise(),
            'is_free' => $p->is_free,
            'is_featured' => $p->is_featured,
            'is_demo' => $p->is_demo,
            'preview_type' => $p->preview_type,
            'thumbnail_url' => $this->publicUrl($p->thumbnail_path),
            'category' => $p->category ? [
                'id' => $p->category->id,
                'name' => $p->category->name,
                'slug' => $p->category->slug,
            ] : null,
        ];
    }

    private function serializeBundleCard(Bundle $b): array
    {
        return [
            'id' => $b->id,
            'title' => $b->title,
            'slug' => $b->slug,
            'short_description' => $b->short_description,
            'price_paise' => $b->price_paise,
            'sale_price_paise' => $b->sale_price_paise,
            'effective_price_paise' => $b->effectivePricePaise(),
            'combined_value_paise' => $b->combinedProductsValuePaise(),
            'is_featured' => $b->is_featured,
            'is_demo' => $b->is_demo,
            'thumbnail_url' => $this->publicUrl($b->thumbnail_path),
            'products_count' => $b->products->count(),
            'included_products' => $b->products->map(fn (Product $p) => [
                'id' => $p->id,
                'title' => $p->title,
                'slug' => $p->slug,
                'file_format' => $p->file_format,
                'thumbnail_url' => $this->publicUrl($p->thumbnail_path),
            ]),
        ];
    }

    private function publicUrl(?string $path): ?string
    {
        if (! $path) {
            return null;
        }
        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, '/')) {
            return $path;
        }

        return '/storage/'.ltrim($path, '/');
    }
}
