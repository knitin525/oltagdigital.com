<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\SubscriptionPlan;
use App\Services\RazorpayService;
use App\Services\SubscriptionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class SubscriptionController extends Controller
{
    public function pricing(Request $request, SubscriptionService $subscriptions): Response
    {
        $plans = SubscriptionPlan::query()
            ->active()
            ->where('billing_price_paise', '>', 0)
            ->where('billing_interval', '!=', 'free')
            ->get()
            ->map(fn (SubscriptionPlan $p) => $p->toShowcasePayload());

        return Inertia::render('Storefront/Pricing', [
            'plans' => $plans,
            'quota' => $subscriptions->getUserQuotaSummary($request->user()),
        ]);
    }

    public function createOrder(
        Request $request,
        RazorpayService $razorpay,
        SubscriptionService $subscriptions
    ): JsonResponse {
        $validated = $request->validate([
            'plan_id' => ['required', 'integer'],
        ]);

        $planId = (int) $validated['plan_id'];
        if (in_array($planId, [0, -2], true) && SubscriptionPlan::query()->where('billing_price_paise', '>', 0)->count() === 0) {
            if ($planId === -2) {
                $attrs = [
                    'name' => 'Starter Plan',
                    'slug' => 'starter-monthly',
                    'description' => '5 files every day across 30 full calendar days.',
                    'billing_price_paise' => 19900,
                    'billing_interval' => 'monthly',
                    'download_limit' => 0,
                    'quota_reset_interval' => 'monthly',
                    'features' => [
                        '5 downloadable files per day',
                        'Valid for 30 calendar days from activation',
                        'Templates, vectors, audio, photos & fonts included',
                        'Commercial client licence included',
                    ],
                    'status' => 'active',
                    'is_featured' => false,
                    'sort_order' => 1,
                ];
                if (Schema::hasColumn('subscription_plans', 'duration_days')) {
                    $attrs['duration_days'] = 30;
                }
                if (Schema::hasColumn('subscription_plans', 'daily_download_limit')) {
                    $attrs['daily_download_limit'] = 5;
                }
                $plan = SubscriptionPlan::create($attrs);
            } else {
                $attrs = [
                    'name' => 'Full Subscription',
                    'slug' => 'full-subscription-monthly',
                    'description' => 'Complete all-access creative library pass for 30 exact calendar days.',
                    'billing_price_paise' => 54900,
                    'billing_interval' => 'monthly',
                    'download_limit' => 0,
                    'quota_reset_interval' => 'monthly',
                    'features' => [
                        'Full 30 calendar days unlimited access',
                        'All Video Templates, Footage, WAV Audio & SFX',
                        'Vectors, Design Kits, Fonts, UI Kits & 3D Assets',
                        'Commercial client licence & instant PDF invoices',
                    ],
                    'status' => 'active',
                    'is_featured' => true,
                    'sort_order' => 2,
                ];
                if (Schema::hasColumn('subscription_plans', 'original_price_paise')) {
                    $attrs['original_price_paise'] = 99900;
                }
                if (Schema::hasColumn('subscription_plans', 'duration_days')) {
                    $attrs['duration_days'] = 30;
                }
                if (Schema::hasColumn('subscription_plans', 'daily_download_limit')) {
                    $attrs['daily_download_limit'] = 0;
                }
                $plan = SubscriptionPlan::create($attrs);
            }
        } else {
            $plan = SubscriptionPlan::query()->where('status', 'active')->findOrFail($planId);
        }

        $user = $request->user();

        if ($plan->isFreePlan()) {
            $subscription = $subscriptions->activatePlanForUser($user, $plan, [
                'amount_paid_paise' => 0,
            ]);

            return response()->json([
                'free_activated' => true,
                'subscription_id' => $subscription->id,
                'redirect' => route('customer.dashboard'),
            ]);
        }

        $order = DB::transaction(function () use ($plan, $user, $razorpay) {
            $order = Order::create([
                'order_number' => 'SUB-'.now()->format('Ymd').'-'.Str::upper(Str::random(6)),
                'order_type' => 'subscription',
                'subscription_plan_id' => $plan->id,
                'user_id' => $user->id,
                'customer_name' => $user->name,
                'customer_email' => $user->email,
                'customer_phone' => $user->phone,
                'subtotal_paise' => $plan->billing_price_paise,
                'discount_paise' => 0,
                'total_paise' => $plan->billing_price_paise,
                'currency' => 'INR',
                'status' => 'pending',
                'payment_provider' => $razorpay->isLiveConfigured() ? 'razorpay' : 'simulator',
                'metadata' => [
                    'plan_id' => $plan->id,
                    'plan_name' => $plan->name,
                    'billing_interval' => $plan->billing_interval,
                    'download_limit' => $plan->download_limit,
                ],
            ]);

            $order->items()->create([
                'item_type' => 'subscription',
                'item_id' => $plan->id,
                'title_snapshot' => "{$plan->name} Subscription ({$plan->billing_interval})",
                'unit_price_paise' => $plan->billing_price_paise,
                'license_type_snapshot' => 'subscription',
            ]);

            return $order;
        });

        $gateway = $razorpay->createGatewayOrder($order);
        $order->update([
            'razorpay_order_id' => $gateway['razorpay_order_id'],
            'payment_provider' => $gateway['provider'],
        ]);

        return response()->json([
            'free_activated' => false,
            'provider' => $gateway['provider'],
            'order_number' => $order->order_number,
            'razorpay_order_id' => $gateway['razorpay_order_id'],
            'amount_paise' => $gateway['amount_paise'],
            'currency' => $gateway['currency'],
            'key' => $razorpay->publicKey(),
            'plan' => [
                'id' => $plan->id,
                'name' => $plan->name,
            ],
            'customer' => [
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
            ],
        ]);
    }

    public function verifyPayment(
        Request $request,
        RazorpayService $razorpay,
        SubscriptionService $subscriptions
    ): JsonResponse {
        $validated = $request->validate([
            'razorpay_order_id' => ['required', 'string', 'max:100'],
            'razorpay_payment_id' => ['required', 'string', 'max:100'],
            'razorpay_signature' => ['nullable', 'string', 'max:255'],
        ]);

        $order = Order::query()
            ->where('razorpay_order_id', $validated['razorpay_order_id'])
            ->where('user_id', $request->user()->id)
            ->where('order_type', 'subscription')
            ->firstOrFail();

        if ($order->isPaid()) {
            return response()->json([
                'verified' => true,
                'redirect' => route('customer.dashboard'),
            ]);
        }

        if ($order->payment_provider === 'razorpay') {
            $sig = (string) ($validated['razorpay_signature'] ?? '');
            if (! $razorpay->verifyCheckoutSignature($order->razorpay_order_id, $validated['razorpay_payment_id'], $sig)) {
                $order->update([
                    'status' => 'failed',
                    'failure_reason' => 'Invalid Razorpay signature.',
                ]);

                return response()->json(['message' => 'Payment signature verification failed.'], 422);
            }
        } elseif (! $razorpay->isSimulatorEnabled()) {
            return response()->json(['message' => 'Payment simulator is disabled.'], 403);
        }

        $plan = SubscriptionPlan::findOrFail($order->subscription_plan_id);

        DB::transaction(function () use ($order, $validated, $plan, $subscriptions) {
            $order->update([
                'status' => 'paid',
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'razorpay_signature' => $validated['razorpay_signature'] ?? null,
                'paid_at' => now(),
            ]);

            $subscriptions->activatePlanForUser($order->user, $plan, [
                'razorpay_order_id' => $order->razorpay_order_id,
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'amount_paid_paise' => $order->total_paise,
                'metadata' => ['order_number' => $order->order_number],
            ]);
        });

        return response()->json([
            'verified' => true,
            'redirect' => route('customer.dashboard'),
        ]);
    }

    public function cancel(Request $request): RedirectResponse
    {
        $user = $request->user();
        $subscription = $user->subscriptions()
            ->where('status', 'active')
            ->latest('starts_at')
            ->first();

        if (! $subscription) {
            return back()->with('error', 'No active subscription found to cancel.');
        }

        $subscription->update([
            'status' => 'cancelled',
            'cancelled_at' => now(),
            'auto_renew' => false,
        ]);

        return back()->with('success', 'Your subscription has been cancelled. You retain access until your current billing period ends.');
    }
}
