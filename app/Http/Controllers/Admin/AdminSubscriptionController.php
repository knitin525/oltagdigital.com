<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DownloadLog;
use App\Models\Order;
use App\Models\Product;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Services\FileSizeFormatter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminSubscriptionController extends Controller
{
    public function plans(): Response
    {
        SubscriptionPlan::ensureDefaultStarterPlanExists();

        $plans = SubscriptionPlan::query()
            ->withCount([
                'subscriptions',
                'subscriptions as active_subscriptions_count' => fn ($q) => $q->usable(),
            ])
            ->orderBy('sort_order')
            ->orderBy('billing_price_paise')
            ->get()
            ->map(fn (SubscriptionPlan $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'description' => $p->description ?? '',
                'billing_price_paise' => $p->billing_price_paise,
                'billing_price_inr' => number_format($p->billing_price_paise / 100, 2, '.', ''),
                'original_price_paise' => $p->resolvedOriginalPricePaise(),
                'original_price_inr' => $p->resolvedOriginalPricePaise() ? number_format($p->resolvedOriginalPricePaise() / 100, 2, '.', '') : '',
                'discount_percent' => $p->discountPercent(),
                'billing_interval' => $p->billing_interval,
                'duration_days' => $p->resolvedDurationDays(),
                'download_limit' => $p->download_limit,
                'daily_download_limit' => $p->resolvedDailyLimit(),
                'quota_reset_interval' => $p->quota_reset_interval,
                'features' => $p->features ?? [],
                'status' => $p->status,
                'is_featured' => $p->is_featured,
                'sort_order' => $p->sort_order,
                'subscriptions_count' => $p->subscriptions_count,
                'active_subscriptions_count' => $p->active_subscriptions_count,
            ]);

        return Inertia::render('Admin/Subscriptions/Plans', [
            'plans' => $plans,
        ]);
    }

    public function storePlan(Request $request): RedirectResponse
    {
        $validated = $this->validatePlan($request);
        $slug = $this->uniquePlanSlug(($validated['slug'] ?? '') ?: $validated['name']);
        $payload = $this->buildPlanAttributes($validated, $slug);
        $payload['status'] = $validated['status'] ?? 'active';

        SubscriptionPlan::create($payload);

        return back()->with('success', "Subscription plan \"{$validated['name']}\" created.");
    }

    public function updatePlan(Request $request, SubscriptionPlan $plan): RedirectResponse
    {
        $validated = $this->validatePlan($request, $plan->id);
        $slug = $this->uniquePlanSlug(($validated['slug'] ?? '') ?: $validated['name'], $plan->id);
        $payload = $this->buildPlanAttributes($validated, $slug);
        $payload['status'] = $validated['status'] ?? $plan->status;

        $plan->update($payload);

        return back()->with('success', "Subscription plan \"{$plan->name}\" updated.");
    }

    public function togglePlanStatus(SubscriptionPlan $plan): RedirectResponse
    {
        $next = $plan->status === 'active' ? 'inactive' : 'active';
        $plan->update(['status' => $next]);

        return back()->with('success', "Plan \"{$plan->name}\" is now {$next}.");
    }

    public function destroyPlan(SubscriptionPlan $plan): RedirectResponse
    {
        if ($plan->subscriptions()->exists()) {
            $plan->update(['status' => 'inactive']);

            return back()->with('info', "Plan \"{$plan->name}\" has existing subscribers and was deactivated instead of deleted.");
        }

        $plan->delete();

        return back()->with('success', "Plan \"{$plan->name}\" deleted.");
    }

    public function subscribers(Request $request): Response
    {
        $statusFilter = trim((string) $request->query('status', ''));
        $search = trim((string) $request->query('q', ''));

        $query = Subscription::query()
            ->with(['user:id,name,email', 'plan:id,name,billing_interval,download_limit'])
            ->latest('starts_at');

        if ($statusFilter === 'active') {
            $query->usable();
        } elseif ($statusFilter === 'expired') {
            $query->where(function ($q) {
                $q->where('status', 'expired')
                    ->orWhere(function ($sq) {
                        $sq->whereNotNull('ends_at')->where('ends_at', '<=', now());
                    });
            });
        } elseif ($statusFilter === 'cancelled') {
            $query->where('status', 'cancelled');
        }

        if ($search !== '') {
            $query->whereHas('user', function ($uq) use ($search) {
                $uq->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $subscriptions = $query->paginate(20)->withQueryString()->through(function (Subscription $sub) {
            $latestUsage = $sub->usages()->latest('period_start')->first();

            return [
                'id' => $sub->id,
                'user' => $sub->user ? [
                    'id' => $sub->user->id,
                    'name' => $sub->user->name,
                    'email' => $sub->user->email,
                ] : null,
                'plan_name' => $sub->plan?->name ?? 'Unknown',
                'billing_interval' => $sub->plan?->billing_interval ?? 'monthly',
                'status' => $sub->isUsable() ? $sub->status : 'expired',
                'downloads_used' => $latestUsage?->downloads_used ?? 0,
                'download_limit' => $latestUsage?->download_limit ?? ($sub->plan?->download_limit ?? 0),
                'amount_paid_paise' => $sub->amount_paid_paise,
                'starts_at' => $sub->starts_at?->toIso8601String(),
                'ends_at' => $sub->ends_at?->toIso8601String(),
            ];
        });

        $activeSubscribers = Subscription::query()->usable()->count();
        $expiredSubscribers = Subscription::query()->where('status', 'expired')->orWhere(function ($q) {
            $q->whereNotNull('ends_at')->where('ends_at', '<=', now());
        })->count();
        $subscriptionRevenuePaise = (int) Order::query()
            ->where('order_type', 'subscription')
            ->where('status', 'paid')
            ->sum('total_paise');

        $totalDownloads = DownloadLog::query()->count();
        $freeDownloads = DownloadLog::query()->where('access_type', 'free')->count();
        $paidSubDownloads = DownloadLog::query()->where('access_type', 'subscription')->count();

        $topAssets = Product::query()
            ->orderByDesc('download_count')
            ->take(5)
            ->get(['id', 'title', 'slug', 'asset_type', 'access_type', 'download_count', 'downloadable_file_size_bytes'])
            ->map(fn (Product $p) => [
                'id' => $p->id,
                'title' => $p->title,
                'slug' => $p->slug,
                'access_type' => $p->isFreeAccess() ? 'free' : 'subscription',
                'download_count' => $p->download_count,
                'file_size_formatted' => FileSizeFormatter::format((int) $p->downloadable_file_size_bytes),
            ]);

        return Inertia::render('Admin/Subscriptions/Subscribers', [
            'subscriptions' => $subscriptions,
            'analytics' => [
                'active_subscribers' => $activeSubscribers,
                'expired_subscribers' => $expiredSubscribers,
                'subscription_revenue_paise' => $subscriptionRevenuePaise,
                'total_downloads' => $totalDownloads,
                'free_downloads' => $freeDownloads,
                'paid_subscription_downloads' => $paidSubDownloads,
                'top_assets' => $topAssets,
            ],
            'filters' => [
                'status' => $statusFilter,
                'q' => $search,
            ],
        ]);
    }

    public function downloads(Request $request): Response
    {
        $logs = DownloadLog::query()
            ->with(['user:id,name,email', 'product:id,title,slug,asset_type', 'file:id,display_name,size_bytes'])
            ->latest('downloaded_at')
            ->paginate(25)
            ->through(fn (DownloadLog $log) => [
                'id' => $log->id,
                'user_name' => $log->user?->name ?? 'Guest',
                'user_email' => $log->user?->email ?? '',
                'product_title' => $log->product?->title ?? 'Deleted Asset',
                'product_slug' => $log->product?->slug,
                'file_name' => $log->file?->display_name ?? 'File',
                'file_size_formatted' => FileSizeFormatter::format((int) ($log->file_size_bytes ?: ($log->file?->size_bytes ?? 0))),
                'access_type' => $log->access_type ?? 'subscription',
                'credits_deducted' => $log->credits_deducted ?? 0,
                'ip_address' => $log->ip_address,
                'downloaded_at' => $log->downloaded_at?->toIso8601String(),
            ]);

        return Inertia::render('Admin/Subscriptions/Downloads', [
            'logs' => $logs,
        ]);
    }

    private function validatePlan(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'slug' => ['nullable', 'string', 'max:120', Rule::unique('subscription_plans', 'slug')->ignore($ignoreId)],
            'description' => ['nullable', 'string', 'max:1000'],
            'billing_price_inr' => ['required', 'numeric', 'min:0', 'max:1000000'],
            'original_price_inr' => ['nullable', 'numeric', 'min:0', 'max:1000000'],
            'billing_interval' => ['required', 'in:monthly,yearly,lifetime,free'],
            'duration_days' => ['nullable', 'integer', 'min:1', 'max:3650'],
            'download_limit' => ['required', 'integer', 'min:0', 'max:1000000'],
            'daily_download_limit' => ['nullable', 'integer', 'min:0', 'max:10000'],
            'quota_reset_interval' => ['required', 'in:monthly,yearly,never'],
            'features' => ['nullable'],
            'status' => ['nullable', 'in:active,inactive'],
            'is_featured' => ['boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ]);
    }

    private function buildPlanAttributes(array $validated, string $slug): array
    {
        $pricePaise = (int) round(((float) $validated['billing_price_inr']) * 100);
        $originalRaw = $validated['original_price_inr'] ?? null;
        $originalPaise = ($originalRaw !== null && $originalRaw !== '' && (float) $originalRaw > 0)
            ? (int) round(((float) $originalRaw) * 100)
            : null;
        if ($originalPaise !== null && $originalPaise <= $pricePaise) {
            $originalPaise = null;
        }

        $attributes = [
            'name' => $validated['name'],
            'slug' => $slug,
            'description' => $validated['description'] ?? null,
            'billing_price_paise' => $pricePaise,
            'billing_interval' => $validated['billing_interval'],
            'download_limit' => (int) $validated['download_limit'],
            'quota_reset_interval' => $validated['quota_reset_interval'],
            'features' => $this->parseFeatures($validated['features'] ?? ''),
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
            'sort_order' => (int) ($validated['sort_order'] ?? 0),
        ];

        if (Schema::hasColumn('subscription_plans', 'original_price_paise')) {
            $attributes['original_price_paise'] = $originalPaise;
        }
        if (Schema::hasColumn('subscription_plans', 'duration_days')) {
            $days = isset($validated['duration_days']) && $validated['duration_days'] !== ''
                ? (int) $validated['duration_days']
                : match ($validated['billing_interval']) {
                    'monthly' => 30,
                    'yearly' => 365,
                    default => null,
                };
            $attributes['duration_days'] = $days;
        }

        if (Schema::hasColumn('subscription_plans', 'daily_download_limit')) {
            $attributes['daily_download_limit'] = max(0, (int) ($validated['daily_download_limit'] ?? 0));
        }

        return $attributes;
    }

    private function uniquePlanSlug(string $source, ?int $ignoreId = null): string
    {
        $base = Str::slug($source) ?: 'plan';
        $slug = $base;
        $counter = 2;

        while (SubscriptionPlan::query()
            ->where('slug', $slug)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists()) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }

    private function parseFeatures(mixed $input): array
    {
        if (is_array($input)) {
            return collect($input)->map(fn ($v) => trim((string) $v))->filter()->values()->all();
        }

        return collect(preg_split('/[\r\n,]+/', (string) $input) ?: [])
            ->map(fn ($v) => trim($v))
            ->filter()
            ->values()
            ->all();
    }
}
