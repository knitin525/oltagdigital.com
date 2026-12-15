<?php

namespace App\Http\Controllers;

use App\Mail\SupportQueryConfirmationMail;
use App\Mail\SupportQueryReceivedMail;
use App\Models\Bundle;
use App\Models\Category;
use App\Models\HomepageCollection;
use App\Models\Product;
use App\Models\SubscriptionPlan;
use App\Models\SupportQuery;
use App\Services\AdSenseService;
use App\Services\AssetSchemaService;
use App\Services\FileSizeFormatter;
use App\Services\SecurityAuditService;
use App\Services\SubscriptionService;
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
    private const LEGACY_ASSET_MAP = [
        'audio_pack' => 'music',
        'audio' => 'music',
        'sound_effect' => 'sound_effect',
        'psd' => 'graphic_template',
        'design_template' => 'graphic_template',
        'preset' => 'lightroom_preset',
        'video_template' => 'video_template',
        'video_footage' => 'video_footage',
        'motion_graphics' => 'motion_graphics',
        'vector' => 'vector',
        'website_template' => 'website_template',
        'ui_kit' => 'ui_kit',
        'font' => 'font',
        'photo' => 'photo',
        'illustration' => 'illustration',
        'presentation' => 'presentation',
        '3d_model' => '3d_model',
        'mockup' => 'mockup',
        'photoshop_action' => 'photoshop_action',
        'lightroom_preset' => 'lightroom_preset',
    ];

    public function home(): Response
    {
        $categories = Category::query()
            ->active()
            ->withCount(['products' => fn ($q) => $q->published()])
            ->get();

        $countsByAssetType = Product::query()
            ->published()
            ->select(['id', 'asset_type', 'product_type', 'preview_type'])
            ->get()
            ->countBy(fn (Product $p) => $this->resolveEffectiveAssetType($p));

        $assetTypes = collect(AssetSchemaService::ASSET_TYPES)
            ->map(function (array $cfg, string $key) use ($countsByAssetType) {
                $formats = collect($cfg['accepted_extensions'] ?? [])
                    ->reject(fn (string $ext) => $ext === 'zip')
                    ->take(4)
                    ->map(fn (string $ext) => strtoupper($ext))
                    ->implode(', ');

                $href = in_array($key, ['music', 'sound_effect'], true)
                    ? '/audio?asset_type='.$key
                    : '/explore?asset_type='.$key;

                return [
                    'key' => $key,
                    'label' => $cfg['label'],
                    'icon' => $cfg['default_icon'] ?? 'file-archive',
                    'formats' => $formats !== '' ? $formats : 'Digital Pack',
                    'products_count' => (int) ($countsByAssetType->get($key) ?? 0),
                    'href' => $href,
                ];
            })
            ->values()
            ->all();

        $nonAudioFilter = function ($q): void {
            $q->where(function ($aq) {
                $aq->whereNull('asset_type')
                    ->orWhereNotIn('asset_type', ['music', 'sound_effect']);
            })->where(function ($pq) {
                $pq->whereNull('product_type')
                    ->orWhereNotIn('product_type', ['audio', 'audio_pack', 'sound_effect']);
            })->where(function ($pvq) {
                $pvq->whereNull('preview_type')
                    ->orWhere('preview_type', '!=', 'audio');
            });
        };

        $featuredProducts = Product::query()
            ->published()
            ->where('is_featured', true)
            ->tap($nonAudioFilter)
            ->with(['category:id,name,slug', 'activeFiles'])
            ->latest('published_at')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p));

        $newArrivals = Product::query()
            ->published()
            ->tap($nonAudioFilter)
            ->with(['category:id,name,slug', 'activeFiles'])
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
            ->with(['products' => fn ($q) => $q->published()->with(['category:id,name,slug', 'activeFiles'])->take(4)])
            ->get()
            ->map(fn (HomepageCollection $c) => [
                'id' => $c->id,
                'title' => $c->title,
                'slug' => $c->slug,
                'subtitle' => $c->subtitle,
                'products' => $c->products->map(fn (Product $p) => $this->serializeProductCard($p)),
            ]);

        $audioTracks = Product::query()
            ->published()
            ->where(function ($q) {
                $q->whereIn('asset_type', ['music', 'sound_effect'])
                    ->orWhereIn('product_type', ['audio', 'audio_pack', 'sound_effect'])
                    ->orWhere('preview_type', 'audio');
            })
            ->with(['category:id,name,slug', 'activeFiles'])
            ->latest('published_at')
            ->take(8)
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p));

        SubscriptionPlan::ensureDefaultStarterPlanExists();

        $plans = SubscriptionPlan::query()
            ->active()
            ->where('billing_price_paise', '>', 0)
            ->where('billing_interval', '!=', 'free')
            ->take(3)
            ->get()
            ->map(fn (SubscriptionPlan $p) => $p->toShowcasePayload());

        return Inertia::render('Storefront/Home', [
            'categories' => $categories,
            'assetTypes' => $assetTypes,
            'featuredProducts' => $featuredProducts,
            'newArrivals' => $newArrivals,
            'audioTracks' => $audioTracks,
            'featuredBundles' => $featuredBundles,
            'collections' => $collections,
            'plans' => $plans,
        ]);
    }

    public function audio(Request $request): Response
    {
        $search = trim((string) $request->query('q', ''));
        $tag = trim((string) $request->query('tag', ''));
        $accessFilter = trim((string) $request->query('access', $request->query('price', '')));
        $assetType = trim((string) $request->query('asset_type', ''));
        $sort = trim((string) $request->query('sort', 'newest'));

        $query = Product::query()
            ->published()
            ->where(function ($q) {
                $q->whereIn('asset_type', ['music', 'sound_effect'])
                    ->orWhereIn('product_type', ['audio', 'audio_pack', 'sound_effect'])
                    ->orWhere('preview_type', 'audio');
            })
            ->with(['category:id,name,slug', 'activeFiles']);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('short_description', 'like', "%{$search}%")
                    ->orWhere('file_format', 'like', "%{$search}%")
                    ->orWhere('tags', 'like', "%{$search}%");
            });
        }

        if ($tag !== '') {
            $query->where('tags', 'like', "%\"{$tag}\"%");
        }

        if ($assetType === 'music') {
            $query->where(function ($q) {
                $q->where('asset_type', 'music')
                    ->orWhereIn('product_type', ['audio', 'audio_pack']);
            });
        } elseif ($assetType === 'sound_effect') {
            $query->where(function ($q) {
                $q->where('asset_type', 'sound_effect')
                    ->orWhere('product_type', 'sound_effect');
            });
        }

        if ($accessFilter === 'free') {
            $query->where(function ($q) {
                $q->where('access_type', 'free')->orWhere('is_free', true);
            });
        } elseif ($accessFilter === 'subscription') {
            $query->where('access_type', '!=', 'free')->where('is_free', false);
        }

        match ($sort) {
            'popular' => $query->orderByDesc('download_count')->orderByDesc('sales_count'),
            default => $query->latest('published_at')->latest('id'),
        };

        $tracks = $query->paginate(20)
            ->withQueryString()
            ->through(fn (Product $p) => $this->serializeProductCard($p));

        $availableTags = Product::query()
            ->published()
            ->where(function ($q) {
                $q->whereIn('asset_type', ['music', 'sound_effect'])
                    ->orWhereIn('product_type', ['audio', 'audio_pack', 'sound_effect'])
                    ->orWhere('preview_type', 'audio');
            })
            ->pluck('tags')
            ->flatten()
            ->filter(fn ($t) => is_string($t) && trim($t) !== '')
            ->map(fn ($t) => trim($t))
            ->unique()
            ->take(14)
            ->values()
            ->all();

        return Inertia::render('Storefront/Audio', [
            'tracks' => $tracks,
            'availableTags' => $availableTags,
            'filters' => [
                'q' => $search,
                'tag' => $tag,
                'price' => $accessFilter,
                'asset_type' => $assetType,
                'sort' => $sort,
            ],
        ]);
    }

    public function explore(Request $request): Response
    {
        $search = trim((string) $request->query('q', ''));
        $categorySlug = trim((string) $request->query('category', ''));
        $accessFilter = trim((string) $request->query('access', $request->query('price', '')));
        $assetType = trim((string) $request->query('asset_type', ''));
        $format = trim((string) $request->query('format', ''));
        $software = trim((string) $request->query('software', ''));
        $sort = trim((string) $request->query('sort', 'newest'));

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

        if ($accessFilter === 'free') {
            $query->where(function ($q) {
                $q->where('access_type', 'free')->orWhere('is_free', true);
            });
        } elseif ($accessFilter === 'subscription') {
            $query->where('access_type', '!=', 'free')->where('is_free', false);
        }

        if ($assetType !== '') {
            $this->applyAssetTypeFilter($query, $assetType);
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
            'popular' => $query->orderByDesc('download_count')->orderByDesc('sales_count'),
            default => $query->latest('published_at')->latest('id'),
        };

        $products = $query->paginate(16)->withQueryString()->through(
            fn (Product $p) => $this->serializeProductCard($p)
        );

        $categories = Category::query()
            ->active()
            ->withCount(['products' => fn ($q) => $q->published()])
            ->get();

        $formats = ['PSD', 'AI', 'SVG', 'PNG', 'JPG', 'WAV', 'MP3', 'PDF', 'MP4', 'AEP', 'PPTX', 'FIG', 'TTF', 'GLB', 'ZIP'];
        $softwares = ['Adobe Photoshop', 'Adobe Illustrator', 'Figma', 'Adobe Premiere Pro', 'After Effects', 'PowerPoint', 'Lightroom', 'Blender'];

        return Inertia::render('Storefront/Explore', [
            'products' => $products,
            'categories' => $categories,
            'assetTypes' => collect(AssetSchemaService::ASSET_TYPES)->map(fn ($cfg, $key) => [
                'key' => $key,
                'label' => $cfg['label'],
            ])->values()->all(),
            'formats' => $formats,
            'softwares' => $softwares,
            'filters' => [
                'q' => $search,
                'category' => $categorySlug,
                'access' => $accessFilter,
                'asset_type' => $assetType,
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

    public function productShow(Request $request, string $slug, SubscriptionService $subscriptions): Response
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

        $totalSizeBytes = (int) $product->activeFiles->sum('size_bytes');
        $hasFiles = $product->activeFiles->isNotEmpty();
        $quota = $subscriptions->getUserQuotaSummary($user);

        $downloadState = 'unavailable';
        if ($hasFiles) {
            if ($product->isFreeAccess()) {
                $downloadState = 'free';
            } elseif ($user && ($user->isAdmin() || $alreadyOwned)) {
                $downloadState = 'eligible';
            } elseif (! $user) {
                $downloadState = 'subscribe_required';
            } elseif ($quota['status'] === 'expired') {
                $downloadState = 'expired';
            } elseif (! $quota['has_active_subscription']) {
                $downloadState = 'subscribe_required';
            } elseif ($quota['is_exhausted']) {
                $downloadState = 'quota_exhausted';
            } else {
                $downloadState = 'eligible';
            }
        }

        $resolvedAssetType = $this->resolveEffectiveAssetType($product);
        $isAudioProduct = in_array($resolvedAssetType, ['music', 'sound_effect'], true)
            || $product->preview_type === 'audio';
        $isVideoProduct = in_array($resolvedAssetType, ['video_footage', 'video_template', 'motion_graphics'], true)
            || $product->preview_type === 'video';

        $relatedAudio = $isVideoProduct ? $this->resolveRelatedAudioForVideo($product) : null;

        $related = Product::query()
            ->published()
            ->where('id', '!=', $product->id)
            ->when($isAudioProduct, function ($q) {
                $q->where(function ($aq) {
                    $aq->whereIn('asset_type', ['music', 'sound_effect'])
                        ->orWhereIn('product_type', ['audio', 'audio_pack', 'sound_effect'])
                        ->orWhere('preview_type', 'audio');
                });
            }, function ($q) use ($isVideoProduct, $product) {
                if ($isVideoProduct) {
                    $q->where(function ($vq) {
                        $vq->whereIn('asset_type', ['video_footage', 'video_template', 'motion_graphics'])
                            ->orWhereIn('product_type', ['video_footage', 'video_template', 'motion_graphics'])
                            ->orWhere('preview_type', 'video');
                    })
                        ->when($product->category_id, fn ($cq) => $cq->orderByRaw('CASE WHEN category_id = ? THEN 0 ELSE 1 END', [$product->category_id]))
                        ->orderByDesc('download_count')
                        ->latest('published_at');
                } else {
                    $q->when($product->category_id, fn ($cq) => $cq->where('category_id', $product->category_id));
                }
            })
            ->with(['category:id,name,slug', 'activeFiles'])
            ->take($isVideoProduct ? 8 : ($isAudioProduct ? 6 : 4))
            ->get()
            ->map(fn (Product $p) => $this->serializeProductCard($p));

        return Inertia::render('Storefront/ProductDetail', [
            'product' => [
                'id' => $product->id,
                'title' => $product->title,
                'slug' => $product->slug,
                'short_description' => $product->short_description ?? '',
                'full_description' => $product->full_description ?? '',
                'product_type' => $product->product_type,
                'asset_type' => $resolvedAssetType,
                'asset_type_label' => AssetSchemaService::labelFor($resolvedAssetType),
                'file_format' => $product->file_format ?? '',
                'compatible_software' => $product->compatible_software ?? [],
                'software_requirements' => $product->software_requirements,
                'tags' => $product->tags ?? [],
                'metadata' => $product->metadata ?? [],
                'is_free' => $product->isFreeAccess(),
                'access_type' => $product->isFreeAccess() ? 'free' : 'subscription',
                'license_type' => $product->license_type,
                'license_terms' => $product->license_terms,
                'thumbnail_url' => $this->publicUrl($product->thumbnail_path),
                'preview_type' => $product->preview_type,
                'video_preview' => $this->resolveVideoPreview($product),
                'live_preview_url' => $product->live_preview_url ?: ($product->metadata['live_preview_url'] ?? null),
                'preview_media' => $this->resolveProductDetailPreviewMedia($product, $isAudioProduct),
                'status' => $product->status,
                'version' => $product->version,
                'download_count' => $product->download_count,
                'is_demo' => $product->is_demo,
                'category' => $product->category,
                'files' => $product->activeFiles->map(function ($f) use ($product, $alreadyOwned): array {
                    $row = [
                        'id' => $f->id,
                        'display_name' => $f->display_name,
                        'mime_type' => $f->mime_type,
                        'size_bytes' => $f->size_bytes,
                        'size_formatted' => FileSizeFormatter::format((int) $f->size_bytes),
                        'version' => $f->version,
                    ];

                    if ($alreadyOwned || $product->isFreeAccess()) {
                        $row['download_url'] = URL::temporarySignedRoute(
                            $alreadyOwned ? 'downloads.file' : 'downloads.free-file',
                            now()->addMinutes(30),
                            ['product' => $product->id, 'file' => $f->id]
                        );
                    }

                    return $row;
                }),
                'total_size_bytes' => $totalSizeBytes,
                'file_size_formatted' => FileSizeFormatter::format($totalSizeBytes),
            ],
            'downloadState' => $downloadState,
            'alreadyOwned' => $alreadyOwned,
            'isAdminPreview' => $isAdminPreview,
            'relatedAudio' => $relatedAudio,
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

    private function serializeProductCard(Product $p): array
    {
        $sizeBytes = (int) $p->downloadable_file_size_bytes;
        $resolvedAssetType = $this->resolveEffectiveAssetType($p);
        $audioPreview = collect($p->preview_media ?? [])->firstWhere('type', 'audio');
        $isAudioTrack = in_array($resolvedAssetType, ['music', 'sound_effect'], true)
            || $p->preview_type === 'audio';
        $firstFile = $p->relationLoaded('activeFiles') ? $p->activeFiles->first() : null;
        $filesCount = $p->relationLoaded('activeFiles') ? $p->activeFiles->count() : 1;

        $audioPreviewUrl = $audioPreview ? $this->publicUrl($audioPreview['path'] ?? null) : null;
        if ($audioPreviewUrl === null && $isAudioTrack && $this->hasPlayableAudioFile($p)) {
            $audioPreviewUrl = route('audio.preview', ['product' => $p->id], false);
        }

        $downloadUrl = null;
        if ($p->isFreeAccess() && $firstFile) {
            $downloadUrl = URL::temporarySignedRoute(
                $isAudioTrack ? 'downloads.audio-free' : 'downloads.free-file',
                now()->addMinutes(30),
                ['product' => $p->id, 'file' => $firstFile->id]
            );
        }

        return [
            'id' => $p->id,
            'title' => $p->title,
            'slug' => $p->slug,
            'short_description' => $p->short_description ?? '',
            'product_type' => $p->product_type,
            'asset_type' => $resolvedAssetType,
            'asset_type_label' => AssetSchemaService::labelFor($resolvedAssetType),
            'file_format' => $p->file_format ?? '',
            'file_size_bytes' => $sizeBytes,
            'file_size_formatted' => FileSizeFormatter::format($sizeBytes),
            'files_count' => $filesCount,
            'duration' => isset($p->metadata['duration']) ? (string) $p->metadata['duration'] : null,
            'genre_mood' => isset($p->metadata['genre_mood']) ? (string) $p->metadata['genre_mood'] : null,
            'bpm' => isset($p->metadata['bpm']) && $p->metadata['bpm'] !== '' ? (string) $p->metadata['bpm'] : null,
            'is_free' => $p->isFreeAccess(),
            'access_type' => $p->isFreeAccess() ? 'free' : 'subscription',
            'is_featured' => $p->is_featured,
            'is_demo' => $p->is_demo,
            'preview_type' => $p->preview_type,
            'video_preview' => $this->resolveVideoPreview($p),
            'live_preview_url' => $p->live_preview_url ?: ($p->metadata['live_preview_url'] ?? null),
            'audio_preview_url' => $audioPreviewUrl,
            'tags' => array_slice($p->tags ?? [], 0, 3),
            'download_url' => $downloadUrl,
            'thumbnail_url' => $this->publicUrl($p->thumbnail_path),
            'category' => $p->category ? [
                'id' => $p->category->id,
                'name' => $p->category->name,
                'slug' => $p->category->slug,
            ] : null,
        ];
    }

    /**
     * @return array<int, array{type: string, url: ?string, label: ?string}>
     */
    private function resolveProductDetailPreviewMedia(Product $product, bool $isAudioProduct): array
    {
        $items = collect($product->preview_media ?? [])->map(fn ($item) => [
            'type' => $item['type'] ?? 'image',
            'url' => $this->publicUrl($item['path'] ?? null),
            'label' => $item['label'] ?? null,
        ])->filter(fn ($m) => ! empty($m['url']))->values()->all();

        $hasAudio = collect($items)->contains(fn ($m) => $m['type'] === 'audio');
        if (! $hasAudio && $isAudioProduct && $this->hasPlayableAudioFile($product)) {
            $items[] = [
                'type' => 'audio',
                'url' => route('audio.preview', ['product' => $product->id], false),
                'label' => $product->title,
            ];
        }

        return $items;
    }

    private function hasPlayableAudioFile(Product $product): bool
    {
        $files = $product->relationLoaded('activeFiles')
            ? $product->activeFiles
            : $product->activeFiles()->get(['id', 'original_name', 'mime_type']);

        $playableExts = ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'webm'];

        return $files->contains(function ($f) use ($playableExts): bool {
            $ext = strtolower(pathinfo((string) $f->original_name, PATHINFO_EXTENSION));
            $mime = strtolower((string) ($f->mime_type ?? ''));

            return in_array($ext, $playableExts, true) || str_starts_with($mime, 'audio/');
        });
    }

    private function resolveEffectiveAssetType(Product $p): string
    {
        $assetType = (string) ($p->asset_type ?? '');
        if ($assetType !== '' && $assetType !== 'other') {
            return $assetType;
        }

        $legacy = strtolower(trim((string) $p->product_type));
        if (isset(self::LEGACY_ASSET_MAP[$legacy])) {
            return self::LEGACY_ASSET_MAP[$legacy];
        }

        if ($p->preview_type === 'audio') {
            return 'music';
        }

        return $assetType !== '' ? $assetType : 'other';
    }

    /**
     * Match products by asset_type column or legacy product_type/preview_type fallback.
     */
    private function applyAssetTypeFilter($query, string $assetType): void
    {
        if ($assetType === 'other') {
            $nonOtherLegacy = array_keys(self::LEGACY_ASSET_MAP);
            $query->where(function ($q) {
                $q->where('asset_type', 'other')
                    ->orWhereNull('asset_type')
                    ->orWhere('asset_type', '');
            })->where(function ($q) use ($nonOtherLegacy) {
                $q->whereNull('product_type')
                    ->orWhereNotIn('product_type', $nonOtherLegacy);
            })->where(function ($q) {
                $q->whereNull('preview_type')
                    ->orWhere('preview_type', '!=', 'audio');
            });

            return;
        }

        $legacyKeys = array_keys(
            array_filter(self::LEGACY_ASSET_MAP, fn (string $mapped) => $mapped === $assetType)
        );

        $query->where(function ($q) use ($assetType, $legacyKeys) {
            $q->where('asset_type', $assetType);

            if ($legacyKeys !== [] || $assetType === 'music') {
                $q->orWhere(function ($lq) use ($assetType, $legacyKeys) {
                    $lq->where(function ($eq) {
                        $eq->whereNull('asset_type')
                            ->orWhere('asset_type', '')
                            ->orWhere('asset_type', 'other');
                    })->where(function ($mq) use ($assetType, $legacyKeys) {
                        $first = true;
                        if ($legacyKeys !== []) {
                            $mq->whereIn('product_type', $legacyKeys);
                            $first = false;
                        }
                        if ($assetType === 'music') {
                            $first
                                ? $mq->where('preview_type', 'audio')
                                : $mq->orWhere('preview_type', 'audio');
                        }
                    });
                });
            }
        });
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

    /**
     * Resolve an explicit or auto-suggested matching audio track for video products.
     *
     * @return array<string, mixed>|null
     */
    private function resolveRelatedAudioForVideo(Product $videoProduct): ?array
    {
        $audioScope = function ($q): void {
            $q->whereIn('asset_type', ['music', 'sound_effect'])
                ->orWhereIn('product_type', ['audio', 'audio_pack', 'sound_effect'])
                ->orWhere('preview_type', 'audio');
        };

        $explicitId = $videoProduct->metadata['related_audio_id'] ?? null;
        if (is_numeric($explicitId) && (int) $explicitId > 0) {
            $explicit = Product::query()
                ->published()
                ->where('id', (int) $explicitId)
                ->where($audioScope)
                ->with(['category:id,name,slug', 'activeFiles'])
                ->first();

            if ($explicit) {
                return [
                    ...$this->serializeProductCard($explicit),
                    'is_explicit_match' => true,
                ];
            }
        }

        $tags = collect($videoProduct->tags ?? [])
            ->filter(fn ($t) => is_string($t) && trim($t) !== '')
            ->map(fn ($t) => trim($t))
            ->take(5)
            ->values();

        $candidate = null;
        if ($tags->isNotEmpty()) {
            $candidate = Product::query()
                ->published()
                ->where('id', '!=', $videoProduct->id)
                ->where($audioScope)
                ->where(function ($q) use ($tags) {
                    foreach ($tags as $tag) {
                        $q->orWhere('tags', 'like', "%{$tag}%")
                            ->orWhere('title', 'like', "%{$tag}%");
                    }
                })
                ->with(['category:id,name,slug', 'activeFiles'])
                ->orderByDesc('download_count')
                ->latest('published_at')
                ->first();
        }

        if (! $candidate) {
            $candidate = Product::query()
                ->published()
                ->where('id', '!=', $videoProduct->id)
                ->where($audioScope)
                ->with(['category:id,name,slug', 'activeFiles'])
                ->orderByDesc('is_featured')
                ->orderByDesc('download_count')
                ->latest('published_at')
                ->first();
        }

        if (! $candidate) {
            return null;
        }

        return [
            ...$this->serializeProductCard($candidate),
            'is_explicit_match' => false,
        ];
    }

    /**
     * @return array{provider: 'youtube'|'mp4', video_id?: string, embed_url?: string, src?: string}|null
     */
    private function resolveVideoPreview(Product $p): ?array
    {
        $external = VideoPreviewService::toFrontendPayload($p->video_preview_url);
        if ($external !== null) {
            return $external;
        }

        $uploadedVideo = collect($p->preview_media ?? [])->firstWhere('type', 'video');
        if ($uploadedVideo && ! empty($uploadedVideo['path'])) {
            $url = $this->publicUrl($uploadedVideo['path']);
            if ($url) {
                return [
                    'provider' => 'mp4',
                    'src' => $url,
                ];
            }
        }

        return null;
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
