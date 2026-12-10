<?php

namespace App\Http\Controllers;

use App\Mail\SupportQueryConfirmationMail;
use App\Mail\SupportQueryReceivedMail;
use App\Models\Bundle;
use App\Models\Category;
use App\Models\HomepageCollection;
use App\Models\Product;
use App\Models\SupportQuery;
use App\Services\AdSenseService;
use App\Services\SecurityAuditService;
use App\Services\TurnstileService;
use App\Services\VideoPreviewService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Inertia\Response;

class StorefrontController extends Controller
{
    public function home(Request $request): Response
    {
        $user = $request->user();
        $ownedIds = $user
            ? $user->entitlements()->active()->pluck('product_id')->all()
            : [];

        $categories = Category::query()
            ->active()
            ->withCount(['products' => fn ($q) => $q->published()])
            ->get();

        $featuredProducts = Product::query()
            ->published()
            ->where('is_featured', true)
            ->with(['category:id,name,slug', 'activeFiles'])
            ->latest('published_at')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p, $ownedIds));

        $newArrivals = Product::query()
            ->published()
            ->with(['category:id,name,slug', 'activeFiles'])
            ->latest('published_at')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p, $ownedIds));

        $audioTracks = Product::query()
            ->published()
            ->where(function ($q) {
                $q->where('product_type', 'audio_pack')
                    ->orWhere('preview_type', 'audio')
                    ->orWhereHas('category', fn ($cq) => $cq->where('slug', 'audio-packs'));
            })
            ->with(['category:id,name,slug', 'activeFiles'])
            ->latest('published_at')
            ->take(6)
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p, $ownedIds));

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
            ->with(['products' => fn ($q) => $q->published()->with(['category:id,name,slug', 'activeFiles'])->take(4)])
            ->get()
            ->map(fn (HomepageCollection $c) => [
                'id' => $c->id,
                'title' => $c->title,
                'slug' => $c->slug,
                'subtitle' => $c->subtitle,
                'products' => $c->products->map(fn (Product $p) => $this->serializeProductCard($p, $ownedIds)),
            ]);

        return Inertia::render('Storefront/Home', [
            'categories' => $categories,
            'featuredProducts' => $featuredProducts,
            'newArrivals' => $newArrivals,
            'audioTracks' => $audioTracks,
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

        $effectivePaiseExpr = 'CASE WHEN is_free = 1 THEN 0 ELSE COALESCE(sale_price_paise, price_paise) END';
        $publishedPaise = Product::query()
            ->published()
            ->selectRaw("{$effectivePaiseExpr} as effective_paise")
            ->pluck('effective_paise')
            ->map(fn ($v) => (int) $v);

        $maxRupees = (int) ceil(((int) ($publishedPaise->max() ?? 0)) / 100);
        $sliderMax = max(2000, (int) (ceil($maxRupees / 500) * 500));
        $sliderStep = $sliderMax <= 3000 ? 50 : 100;

        $bucketCount = 10;
        $histogram = array_fill(0, $bucketCount, 0);
        foreach ($publishedPaise as $paise) {
            $rupees = $paise / 100;
            $idx = (int) floor(($rupees / $sliderMax) * $bucketCount);
            $idx = max(0, min($bucketCount - 1, $idx));
            $histogram[$idx]++;
        }

        $minPriceRaw = $request->query('min_price');
        $maxPriceRaw = $request->query('max_price');
        $minPrice = is_numeric($minPriceRaw) && (int) $minPriceRaw >= 0 ? (int) $minPriceRaw : null;
        $maxPrice = is_numeric($maxPriceRaw) && (int) $maxPriceRaw >= 0 ? (int) $maxPriceRaw : null;

        if ($minPrice !== null && $maxPrice !== null && $minPrice > $maxPrice) {
            [$minPrice, $maxPrice] = [$maxPrice, $minPrice];
        }

        $user = $request->user();
        $ownedIds = $user
            ? $user->entitlements()->active()->pluck('product_id')->all()
            : [];

        $query = Product::query()
            ->published()
            ->with(['category:id,name,slug', 'activeFiles']);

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

        if ($minPrice !== null || $maxPrice !== null) {
            if ($minPrice !== null && $minPrice > 0) {
                $query->whereRaw("{$effectivePaiseExpr} >= ?", [$minPrice * 100]);
            }
            if ($maxPrice !== null && $maxPrice < $sliderMax) {
                $query->whereRaw("{$effectivePaiseExpr} <= ?", [$maxPrice * 100]);
            }
        } elseif ($priceFilter === 'free') {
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
            'price_asc' => $query->orderByRaw("{$effectivePaiseExpr} ASC"),
            'price_desc' => $query->orderByRaw("{$effectivePaiseExpr} DESC"),
            'popular' => $query->orderByDesc('sales_count')->orderByDesc('download_count'),
            default => $query->latest('published_at')->latest('id'),
        };

        $products = $query->paginate(16)->withQueryString()->through(
            fn (Product $p) => $this->serializeProductCard($p, $ownedIds)
        );

        $categories = Category::query()
            ->active()
            ->withCount(['products' => fn ($q) => $q->published()])
            ->get();

        $formats = ['PSD', 'AI', 'SVG', 'PNG', 'HTML', 'CSS', 'JS', 'React', 'Tailwind', 'Laravel', 'Next.js', 'WordPress', 'WAV', 'MP3', 'PDF', 'EPUB', 'MP4', 'PRPROJ', 'FIG'];
        $softwares = ['Adobe Photoshop', 'Adobe Illustrator', 'Figma', 'HTML5 / CSS3', 'Tailwind CSS', 'React / Next.js', 'Laravel', 'WordPress', 'Adobe Premiere Pro', 'After Effects', 'Ableton Live', 'Lightroom', 'Any PDF Reader'];

        $resolvedMin = $minPrice ?? match ($priceFilter) {
            '500_1500' => 500,
            'above_1500' => 1500,
            default => 0,
        };
        $resolvedMax = $maxPrice ?? match ($priceFilter) {
            'free' => 0,
            'under_500' => 500,
            '500_1500' => 1500,
            default => $sliderMax,
        };

        return Inertia::render('Storefront/Explore', [
            'products' => $products,
            'categories' => $categories,
            'formats' => $formats,
            'softwares' => $softwares,
            'priceBounds' => [
                'min' => 0,
                'max' => $sliderMax,
                'step' => $sliderStep,
                'histogram' => $histogram,
            ],
            'filters' => [
                'q' => $search,
                'category' => $categorySlug,
                'price' => $priceFilter,
                'min_price' => $minPrice !== null || $priceFilter !== '' ? (string) $resolvedMin : '',
                'max_price' => $maxPrice !== null || $priceFilter !== '' ? (string) min($sliderMax, $resolvedMax) : '',
                'format' => $format,
                'software' => $software,
                'sort' => $sort,
            ],
        ]);
    }

    public function audio(Request $request): Response
    {
        $search = trim((string) $request->query('q', ''));
        $tag = trim((string) $request->query('tag', ''));
        $price = trim((string) $request->query('price', ''));
        $user = $request->user();
        $ownedIds = $user
            ? $user->entitlements()->active()->pluck('product_id')->all()
            : [];

        $baseQuery = Product::query()
            ->published()
            ->where(function ($q) {
                $q->where('product_type', 'audio_pack')
                    ->orWhere('preview_type', 'audio')
                    ->orWhereHas('category', fn ($cq) => $cq->where('slug', 'audio-packs'));
            });

        $availableTags = (clone $baseQuery)
            ->pluck('tags')
            ->flatten()
            ->map(fn ($t) => trim((string) $t))
            ->filter()
            ->unique()
            ->take(12)
            ->values()
            ->all();

        $query = (clone $baseQuery)->with(['category:id,name,slug', 'activeFiles']);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('short_description', 'like', "%{$search}%")
                    ->orWhere('file_format', 'like', "%{$search}%")
                    ->orWhere('tags', 'like', "%{$search}%");
            });
        }

        if ($tag !== '') {
            $query->where('tags', 'like', "%{$tag}%");
        }

        if ($price === 'free') {
            $query->where('is_free', true);
        }

        $tracks = $query
            ->latest('published_at')
            ->latest('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Product $p) => $this->serializeProductCard($p, $ownedIds));

        return Inertia::render('Storefront/Audio', [
            'tracks' => $tracks,
            'availableTags' => $availableTags,
            'filters' => [
                'q' => $search,
                'tag' => $tag,
                'price' => $price,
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

        $isFreeAudio = $product->isLiveOnStorefront()
            && $product->effectivePricePaise() === 0
            && ($product->product_type === 'audio_pack' || $product->preview_type === 'audio');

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
                'video_preview' => VideoPreviewService::toFrontendPayload($product->video_preview_url),
                'live_preview_url' => $product->live_preview_url,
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
                    'download_url' => $alreadyOwned
                        ? URL::temporarySignedRoute(
                            'downloads.file',
                            now()->addMinutes(30),
                            ['product' => $product->id, 'file' => $f->id]
                        )
                        : ($isFreeAudio
                            ? URL::temporarySignedRoute(
                                'downloads.audio-free',
                                now()->addMinutes(30),
                                ['product' => $product->id, 'file' => $f->id]
                            )
                            : null),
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

    public function adsTxt(): \Illuminate\Http\Response
    {
        $path = public_path('ads.txt');
        $content = is_file($path)
            ? (string) file_get_contents($path)
            : AdSenseService::ADS_TXT_ENTRY."\n";

        return response($content, 200, [
            'Content-Type' => 'text/plain; charset=UTF-8',
            'X-Robots-Tag' => 'all',
        ]);
    }

    public function about(): Response
    {
        return Inertia::render('Storefront/Policy', [
            'slug' => 'about',
            'title' => 'About Oltag Digital',
            'subtitle' => 'Creative digital assets, commercial design packs, and privacy-first productivity tools.',
            'sections' => [
                [
                    'heading' => 'Who We Are',
                    'body' => [
                        'Oltag Digital is an independent digital creative storefront and developer utility platform offering original vector graphics, PSD and Figma templates, audio packs, creator e-books, and browser-based PDF tools.',
                    ],
                ],
                [
                    'heading' => 'Digital Delivery & Client-Side Privacy',
                    'body' => [
                        'All marketplace products purchased on oltagdigital.com are delivered digitally with verified checkout and signed time-limited downloads.',
                        'Our companion PDF platform at pdf.oltagdigital.com processes documents locally inside your browser via WebAssembly so sensitive user files are not uploaded to remote servers.',
                    ],
                ],
                [
                    'heading' => 'Contact Information',
                    'body' => [
                        'For licensing questions, customer support, or copyright inquiries, reach us at {{SUPPORT_EMAIL}} or through the Contact Support form.',
                    ],
                ],
            ],
        ]);
    }

    public function privacyPolicy(): Response
    {
        return Inertia::render('Storefront/Policy', [
            'slug' => 'privacy-policy',
            'title' => 'Privacy Policy',
            'subtitle' => 'How Oltag Digital handles account details, digital orders, security logs, and advertising services.',
            'sections' => [
                [
                    'heading' => 'Information We Collect',
                    'body' => [
                        'When you register, purchase a digital product, or submit a support query, we collect only the name, email address, and order metadata needed to fulfil your digital licence and email your invoice.',
                        'Payment transactions are handled by Razorpay; Oltag Digital does not store raw card numbers or banking credentials.',
                    ],
                ],
                [
                    'heading' => 'Google AdSense & Third-Party Services',
                    'body' => [
                        'We partner with Google AdSense for site verification and future compliant advertising placements on public content pages.',
                        'Third-party vendors, including Google, may use cookies or device identifiers in accordance with applicable privacy laws and user consent preferences. You may manage personalized advertising settings via Google Ads Settings.',
                    ],
                ],
                [
                    'heading' => 'Your Rights & Contact',
                    'body' => [
                        'To request account data updates or deletion inquiries under applicable data protection regulations, contact {{SUPPORT_EMAIL}}.',
                    ],
                ],
            ],
        ]);
    }

    public function terms(): Response
    {
        return Inertia::render('Storefront/Policy', [
            'slug' => 'terms',
            'title' => 'Terms & Conditions',
            'subtitle' => 'Licence grant, digital delivery terms, and acceptable use for Oltag Digital.',
            'sections' => [
                [
                    'heading' => 'Digital Product Licence',
                    'body' => [
                        'Each paid or free digital asset downloaded from Oltag Digital grants a non-exclusive licence for personal and commercial client projects in accordance with the item description.',
                        'You may not redistribute, resell, or sub-licence unmodified source packs or asset archives as standalone stock marketplaces.',
                    ],
                ],
                [
                    'heading' => 'Payments & Refunds',
                    'body' => [
                        'All prices are settled in INR via verified Razorpay checkout. Because digital files are delivered instantaneously, refunds are evaluated on a case-by-case basis if a file is corrupted or materially defective.',
                    ],
                ],
                [
                    'heading' => 'Copyright & Intellectual Property',
                    'body' => [
                        'All original assets, branding, documentation, and site content remain the intellectual property of Oltag Digital. Report any suspected infringement to {{SUPPORT_EMAIL}}.',
                    ],
                ],
            ],
        ]);
    }

    public function cookiePolicy(): Response
    {
        return Inertia::render('Storefront/Policy', [
            'slug' => 'cookie-policy',
            'title' => 'Cookie Policy',
            'subtitle' => 'Overview of essential session, security, and advertising cookies used on Oltag Digital.',
            'sections' => [
                [
                    'heading' => 'Essential & Security Cookies',
                    'body' => [
                        'Oltag Digital uses essential HTTP-only session and CSRF protection cookies to keep shopping carts, authentication sessions, two-factor verification, and download access secure.',
                    ],
                ],
                [
                    'heading' => 'Preference & Advertising Cookies',
                    'body' => [
                        'Optional preference cookies remember display currency selections and advertising consent choices (`oltag_ad_consent`). Advertising scripts do not access private orders, invoice PDFs, or client-side PDF tool documents.',
                    ],
                ],
                [
                    'heading' => 'Managing Cookies',
                    'body' => [
                        'You can clear or block cookies through your browser settings at any time. Contact {{SUPPORT_EMAIL}} for additional privacy questions.',
                    ],
                ],
            ],
        ]);
    }

    public function submitSupportQuery(
        Request $request,
        TurnstileService $turnstile,
        SecurityAuditService $audit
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

    private function serializeProductCard(Product $p, array $ownedProductIds = []): array
    {
        $audioPreview = collect($p->preview_media ?? [])->first(
            fn ($item) => ($item['type'] ?? '') === 'audio' && ! empty($item['path'])
        );
        $isOwned = in_array($p->id, $ownedProductIds, true);
        $firstFile = $p->relationLoaded('activeFiles') ? $p->activeFiles->first() : null;

        $isFreeAudio = $p->effectivePricePaise() === 0
            && ($p->product_type === 'audio_pack' || $p->preview_type === 'audio');

        $downloadUrl = null;
        if ($firstFile) {
            if ($isOwned) {
                $downloadUrl = URL::temporarySignedRoute(
                    'downloads.file',
                    now()->addMinutes(30),
                    ['product' => $p->id, 'file' => $firstFile->id]
                );
            } elseif ($isFreeAudio) {
                $downloadUrl = URL::temporarySignedRoute(
                    'downloads.audio-free',
                    now()->addMinutes(30),
                    ['product' => $p->id, 'file' => $firstFile->id]
                );
            }
        }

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
            'video_preview' => VideoPreviewService::toFrontendPayload($p->video_preview_url),
            'live_preview_url' => $p->live_preview_url,
            'audio_preview_url' => $audioPreview ? $this->publicUrl($audioPreview['path'] ?? null) : null,
            'tags' => array_slice($p->tags ?? [], 0, 3),
            'is_owned' => $isOwned,
            'download_url' => $downloadUrl,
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
