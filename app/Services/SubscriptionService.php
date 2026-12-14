<?php

namespace App\Services;

use App\Models\DownloadLog;
use App\Models\Entitlement;
use App\Models\Product;
use App\Models\ProductFile;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Models\SubscriptionUsage;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

class SubscriptionService
{
    public function getUserQuotaSummary(?User $user): array
    {
        if (! $user) {
            return [
                'has_active_subscription' => false,
                'status' => 'none',
                'plan' => null,
                'downloads_used' => 0,
                'download_limit' => 0,
                'downloads_remaining' => 0,
                'daily_download_limit' => 0,
                'daily_downloads_used' => 0,
                'daily_downloads_remaining' => null,
                'is_daily_exhausted' => false,
                'reset_date' => null,
                'ends_at' => null,
                'is_exhausted' => false,
            ];
        }

        $subscription = $user->subscriptions()
            ->with('plan')
            ->latest('starts_at')
            ->first();

        if (! $subscription) {
            return [
                'has_active_subscription' => false,
                'status' => 'none',
                'plan' => null,
                'downloads_used' => 0,
                'download_limit' => 0,
                'downloads_remaining' => 0,
                'daily_download_limit' => 0,
                'daily_downloads_used' => 0,
                'daily_downloads_remaining' => null,
                'is_daily_exhausted' => false,
                'reset_date' => null,
                'ends_at' => null,
                'is_exhausted' => false,
            ];
        }

        if (! $subscription->isUsable()) {
            return [
                'has_active_subscription' => false,
                'status' => 'expired',
                'plan' => $subscription->plan ? [
                    'id' => $subscription->plan->id,
                    'name' => $subscription->plan->name,
                    'slug' => $subscription->plan->slug,
                    'billing_interval' => $subscription->plan->billing_interval,
                    'download_limit' => $subscription->plan->download_limit,
                    'daily_download_limit' => $subscription->plan->resolvedDailyLimit(),
                    'quota_reset_interval' => $subscription->plan->quota_reset_interval,
                    'billing_price_paise' => $subscription->plan->billing_price_paise,
                ] : null,
                'downloads_used' => 0,
                'download_limit' => $subscription->plan?->download_limit ?? 0,
                'downloads_remaining' => 0,
                'daily_download_limit' => $subscription->plan?->resolvedDailyLimit() ?? 0,
                'daily_downloads_used' => 0,
                'daily_downloads_remaining' => 0,
                'is_daily_exhausted' => false,
                'reset_date' => null,
                'ends_at' => $subscription->ends_at?->toIso8601String(),
                'is_exhausted' => false,
            ];
        }

        $usage = $this->getOrCreateCurrentUsage($subscription);
        $remaining = $usage->remainingDownloads();
        $isExhausted = ! $usage->hasRemainingQuota();

        $dailyLimit = $subscription->plan?->resolvedDailyLimit() ?? 0;
        $dailyUsed = $dailyLimit > 0 ? $this->dailyDownloadsUsed($user->id, $subscription->id) : 0;
        $dailyRemaining = $dailyLimit > 0 ? max(0, $dailyLimit - $dailyUsed) : null;
        $isDailyExhausted = $dailyLimit > 0 && $dailyRemaining <= 0;

        if ($dailyLimit > 0) {
            if ($isDailyExhausted) {
                $isExhausted = true;
            }
            $remaining = $remaining === null
                ? $dailyRemaining
                : min($remaining, $dailyRemaining);
        }

        return [
            'has_active_subscription' => true,
            'status' => $subscription->status,
            'subscription_id' => $subscription->id,
            'plan' => [
                'id' => $subscription->plan->id,
                'name' => $subscription->plan->name,
                'slug' => $subscription->plan->slug,
                'billing_interval' => $subscription->plan->billing_interval,
                'download_limit' => $subscription->plan->download_limit,
                'daily_download_limit' => $dailyLimit,
                'quota_reset_interval' => $subscription->plan->quota_reset_interval,
                'billing_price_paise' => $subscription->plan->billing_price_paise,
            ],
            'downloads_used' => $usage->downloads_used,
            'download_limit' => $usage->download_limit,
            'downloads_remaining' => $remaining,
            'daily_download_limit' => $dailyLimit,
            'daily_downloads_used' => $dailyUsed,
            'daily_downloads_remaining' => $dailyRemaining,
            'is_daily_exhausted' => $isDailyExhausted,
            'reset_date' => $usage->period_end?->toIso8601String(),
            'ends_at' => $subscription->ends_at?->toIso8601String(),
            'is_exhausted' => $isExhausted,
        ];
    }

    public function getOrCreateCurrentUsage(Subscription $subscription): SubscriptionUsage
    {
        $subscription->loadMissing('plan');
        $plan = $subscription->plan;

        $this->advancePeriodIfNeeded($subscription, $plan);

        return SubscriptionUsage::firstOrCreate(
            [
                'subscription_id' => $subscription->id,
                'period_start' => $subscription->current_period_start,
            ],
            [
                'user_id' => $subscription->user_id,
                'period_end' => $subscription->current_period_end,
                'downloads_used' => 0,
                'download_limit' => $plan->download_limit,
            ]
        );
    }

    private function advancePeriodIfNeeded(Subscription $subscription, SubscriptionPlan $plan): void
    {
        if ($plan->quota_reset_interval === 'never' || $subscription->current_period_end === null) {
            return;
        }

        $now = now();
        if ($subscription->current_period_end->gt($now)) {
            return;
        }

        $periodStart = $subscription->current_period_end->copy();
        $days = $plan->resolvedDurationDays();
        $periodEnd = $this->calculatePeriodEnd($periodStart, $plan->quota_reset_interval, $days);

        while ($periodEnd !== null && $periodEnd->lte($now)) {
            $periodStart = $periodEnd->copy();
            $periodEnd = $this->calculatePeriodEnd($periodStart, $plan->quota_reset_interval, $days);
        }

        $subscription->forceFill([
            'current_period_start' => $periodStart,
            'current_period_end' => $periodEnd,
        ])->save();
    }

    public function calculatePeriodEnd(Carbon $start, string $interval, ?int $durationDays = null): ?Carbon
    {
        return match ($interval) {
            'monthly' => $start->copy()->addDays($durationDays && $durationDays > 0 ? $durationDays : 30),
            'yearly' => $start->copy()->addDays($durationDays && $durationDays > 0 ? $durationDays : 365),
            default => null,
        };
    }

    public function calculatePlanEndsAt(Carbon $start, string $billingInterval, ?int $durationDays = null): ?Carbon
    {
        return match ($billingInterval) {
            'monthly' => $start->copy()->addDays($durationDays && $durationDays > 0 ? $durationDays : 30),
            'yearly' => $start->copy()->addDays($durationDays && $durationDays > 0 ? $durationDays : 365),
            'lifetime', 'free' => null,
            default => $start->copy()->addDays($durationDays && $durationDays > 0 ? $durationDays : 30),
        };
    }

    /**
     * Concurrency-safe authorization and credit deduction.
     *
     * @param  callable(): mixed  $prepareDelivery  Must verify file availability or throw before credit is committed.
     * @return array{access_type: string, credits_deducted: int, subscription_id: ?int, entitlement_id: ?int, order_id: ?int, delivery: mixed}
     */
    public function authorizeAndConsumeForDownload(
        Request $request,
        User $user,
        Product $product,
        ProductFile $file,
        callable $prepareDelivery
    ): array {
        // 1. Free product: never consumes paid subscription credits
        if ($product->isFreeAccess()) {
            $delivery = $prepareDelivery();
            $this->logDownload($request, $user, $product, $file, 'free', 0, null, null);

            return [
                'access_type' => 'free',
                'credits_deducted' => 0,
                'subscription_id' => null,
                'entitlement_id' => null,
                'order_id' => null,
                'delivery' => $delivery,
            ];
        }

        // 2. Admin preview/testing
        if ($user->isAdmin()) {
            $delivery = $prepareDelivery();
            $this->logDownload($request, $user, $product, $file, 'admin', 0, null, null);

            return [
                'access_type' => 'admin',
                'credits_deducted' => 0,
                'subscription_id' => null,
                'entitlement_id' => null,
                'order_id' => null,
                'delivery' => $delivery,
            ];
        }

        // 3. Legacy purchased entitlement (preserved for historical customers)
        $entitlement = Entitlement::query()
            ->where('user_id', $user->id)
            ->where('product_id', $product->id)
            ->active()
            ->latest('granted_at')
            ->first();

        if ($entitlement) {
            $delivery = $prepareDelivery();
            $this->logDownload($request, $user, $product, $file, 'entitlement', 0, $entitlement->order_id, null);

            return [
                'access_type' => 'entitlement',
                'credits_deducted' => 0,
                'subscription_id' => null,
                'entitlement_id' => $entitlement->id,
                'order_id' => $entitlement->order_id,
                'delivery' => $delivery,
            ];
        }

        // 4. Subscription-required asset: atomic transaction with row lock
        return DB::transaction(function () use ($request, $user, $product, $file, $prepareDelivery) {
            $subscription = Subscription::query()
                ->with('plan')
                ->where('user_id', $user->id)
                ->usable()
                ->latest('starts_at')
                ->lockForUpdate()
                ->first();

            if (! $subscription || ! $subscription->isUsable()) {
                throw new HttpException(403, 'An active subscription is required to download this asset.');
            }

            $usage = $this->getOrCreateCurrentUsage($subscription);

            /** @var SubscriptionUsage $lockedUsage */
            $lockedUsage = SubscriptionUsage::query()
                ->where('id', $usage->id)
                ->lockForUpdate()
                ->firstOrFail();

            // Retry-dedup guard: avoid accidental double deduction from browser retries within 15s
            $recentSameDownload = DownloadLog::query()
                ->where('user_id', $user->id)
                ->where('product_id', $product->id)
                ->where('product_file_id', $file->id)
                ->where('subscription_id', $subscription->id)
                ->where('credits_deducted', '>', 0)
                ->where('downloaded_at', '>=', now()->subSeconds(15))
                ->exists();

            if (! $recentSameDownload && ! $lockedUsage->hasRemainingQuota()) {
                throw new HttpException(403, 'Download limit reached for your current subscription period. Upgrade your plan to continue.');
            }

            $dailyLimit = $subscription->plan?->resolvedDailyLimit() ?? 0;
            if (! $recentSameDownload && $dailyLimit > 0) {
                $usedToday = $this->dailyDownloadsUsed($user->id, $subscription->id);
                if ($usedToday >= $dailyLimit) {
                    throw new HttpException(
                        403,
                        "Daily download limit reached ({$usedToday}/{$dailyLimit} assets downloaded today). Please try again tomorrow — your daily quota resets at midnight, or upgrade to Full Subscription for unlimited downloads."
                    );
                }
            }

            // Prepare/verify file delivery BEFORE committing the credit deduction
            $delivery = $prepareDelivery();

            $creditsDeducted = 0;
            if (! $recentSameDownload) {
                $lockedUsage->increment('downloads_used');
                $creditsDeducted = 1;
            }

            $this->logDownload($request, $user, $product, $file, 'subscription', $creditsDeducted, null, $subscription->id);

            return [
                'access_type' => 'subscription',
                'credits_deducted' => $creditsDeducted,
                'subscription_id' => $subscription->id,
                'entitlement_id' => null,
                'order_id' => null,
                'delivery' => $delivery,
            ];
        });
    }

    private function dailyDownloadsUsed(int $userId, int $subscriptionId): int
    {
        return DownloadLog::query()
            ->where('user_id', $userId)
            ->where('subscription_id', $subscriptionId)
            ->where('access_type', 'subscription')
            ->where('credits_deducted', '>', 0)
            ->where('downloaded_at', '>=', now()->startOfDay())
            ->count();
    }

    private function logDownload(
        Request $request,
        User $user,
        Product $product,
        ProductFile $file,
        string $accessType,
        int $creditsDeducted,
        ?int $orderId,
        ?int $subscriptionId
    ): void {
        DownloadLog::create([
            'user_id' => $user->id,
            'product_id' => $product->id,
            'product_file_id' => $file->id,
            'order_id' => $orderId,
            'subscription_id' => $subscriptionId,
            'access_type' => $accessType,
            'credits_deducted' => $creditsDeducted,
            'file_size_bytes' => (int) $file->size_bytes,
            'ip_address' => $request->ip(),
            'user_agent' => $request->userAgent(),
            'downloaded_at' => now(),
        ]);

        $product->increment('download_count');
    }

    public function activatePlanForUser(User $user, SubscriptionPlan $plan, array $paymentMeta = []): Subscription
    {
        return DB::transaction(function () use ($user, $plan, $paymentMeta) {
            // Expire previous active/cancelled subscriptions so only one is active
            Subscription::query()
                ->where('user_id', $user->id)
                ->whereIn('status', ['active', 'cancelled'])
                ->update([
                    'status' => 'expired',
                    'ends_at' => now(),
                ]);

            $now = now();
            $days = $plan->resolvedDurationDays();
            $endsAt = $this->calculatePlanEndsAt($now, $plan->billing_interval, $days);
            $periodEnd = $this->calculatePeriodEnd($now, $plan->quota_reset_interval, $days);

            $subscription = Subscription::create([
                'user_id' => $user->id,
                'subscription_plan_id' => $plan->id,
                'status' => 'active',
                'starts_at' => $now,
                'ends_at' => $endsAt,
                'current_period_start' => $now,
                'current_period_end' => $periodEnd,
                'razorpay_order_id' => $paymentMeta['razorpay_order_id'] ?? null,
                'razorpay_payment_id' => $paymentMeta['razorpay_payment_id'] ?? null,
                'razorpay_subscription_id' => $paymentMeta['razorpay_subscription_id'] ?? null,
                'amount_paid_paise' => $paymentMeta['amount_paid_paise'] ?? $plan->billing_price_paise,
                'currency' => 'INR',
                'auto_renew' => $plan->billing_interval !== 'lifetime',
                'metadata' => $paymentMeta['metadata'] ?? null,
            ]);

            SubscriptionUsage::create([
                'subscription_id' => $subscription->id,
                'user_id' => $user->id,
                'period_start' => $now,
                'period_end' => $periodEnd,
                'downloads_used' => 0,
                'download_limit' => $plan->download_limit,
            ]);

            return $subscription;
        });
    }
}
