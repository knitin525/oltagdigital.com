<?php

namespace App\Http\Middleware;

use App\Models\CartItem;
use App\Models\SiteSetting;
use App\Models\Wishlist;
use App\Services\RazorpayService;
use App\Services\SubscriptionService;
use App\Services\TurnstileService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();
        $cartCount = 0;
        $wishlistProductIds = [];
        $support = [];

        if (Schema::hasTable('cart_items')) {
            if ($user) {
                $cartCount = CartItem::query()->where('user_id', $user->id)->count();
            } else {
                $sessionId = $request->session()->getId();
                $cartCount = CartItem::query()->where('session_id', $sessionId)->count();
            }
        }

        if ($user && Schema::hasTable('wishlists')) {
            $wishlistProductIds = Wishlist::query()
                ->where('user_id', $user->id)
                ->pluck('product_id')
                ->all();
        }

        if (Schema::hasTable('site_settings')) {
            $support = SiteSetting::getSupportSettings();
        }

        $razorpay = app(RazorpayService::class);
        $subscriptionQuota = null;
        if (Schema::hasTable('subscription_plans') && Schema::hasTable('subscriptions')) {
            $subscriptionQuota = app(SubscriptionService::class)->getUserQuotaSummary($user);
        }

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'role' => $user->role,
                    'phone' => $user->phone,
                ] : null,
            ],
            'impersonating' => $request->hasSession() && $request->session()->has('impersonator_admin_id'),
            'cartCount' => $cartCount,
            'wishlistProductIds' => $wishlistProductIds,
            'subscriptionQuota' => $subscriptionQuota,
            'support' => $support,
            'razorpay' => [
                'testMode' => (bool) config('services.razorpay.test_mode', true),
                'configured' => $razorpay->isLiveConfigured(),
                'simulatorEnabled' => $razorpay->isSimulatorEnabled(),
            ],
            'turnstileSiteKey' => app(TurnstileService::class)->siteKey(),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'info' => fn () => $request->session()->get('info'),
            ],
        ];
    }
}
