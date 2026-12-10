<?php

namespace App\Http\Controllers;

use App\Models\Bundle;
use App\Models\Order;
use App\Models\Product;
use App\Services\OrderFulfillmentService;
use App\Services\RazorpayService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;

class CheckoutController extends Controller
{
    public function show(Request $request, CartController $cartController): Response
    {
        $buyNow = trim((string) $request->query('buy_now', ''));
        $items = [];

        if ($buyNow !== '' && str_contains($buyNow, ':')) {
            [$type, $idStr] = explode(':', $buyNow, 2);
            $id = (int) $idStr;

            if ($type === 'product') {
                $p = Product::query()->published()->findOrFail($id);
                $items[] = [
                    'item_type' => 'product',
                    'item_id' => $p->id,
                    'title' => $p->title,
                    'slug' => $p->slug,
                    'file_format' => $p->file_format,
                    'thumbnail_url' => $p->thumbnail_path ? '/storage/'.ltrim($p->thumbnail_path, '/') : null,
                    'price_paise' => $p->price_paise,
                    'effective_price_paise' => $p->effectivePricePaise(),
                ];
            } elseif ($type === 'bundle') {
                $b = Bundle::query()->published()->with('products:id,title')->findOrFail($id);
                $items[] = [
                    'item_type' => 'bundle',
                    'item_id' => $b->id,
                    'title' => $b->title,
                    'slug' => $b->slug,
                    'file_format' => $b->products->count().' products included',
                    'thumbnail_url' => $b->thumbnail_path ? '/storage/'.ltrim($b->thumbnail_path, '/') : null,
                    'price_paise' => $b->price_paise,
                    'effective_price_paise' => $b->effectivePricePaise(),
                ];
            }
        } else {
            $items = $cartController->getHydratedCartItems($request);
        }

        $subtotalPaise = collect($items)->sum('effective_price_paise');

        return Inertia::render('Storefront/Checkout', [
            'items' => $items,
            'subtotalPaise' => $subtotalPaise,
            'buyNow' => $buyNow ?: null,
        ]);
    }

    public function createOrder(
        Request $request,
        OrderFulfillmentService $fulfillment,
        RazorpayService $razorpay
    ): JsonResponse {
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1'],
            'items.*.item_type' => ['required', 'in:product,bundle'],
            'items.*.item_id' => ['required', 'integer'],
            'coupon_code' => ['nullable', 'string', 'max:50'],
            'customer_name' => ['required', 'string', 'max:255'],
            'customer_email' => ['required', 'email', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:30'],
        ]);

        try {
            $provider = $razorpay->isLiveConfigured() ? 'razorpay' : 'simulator';
            $order = $fulfillment->createOrder(
                user: $request->user(),
                requestedItems: $validated['items'],
                couponCode: $validated['coupon_code'] ?? null,
                customerName: $validated['customer_name'],
                customerEmail: $validated['customer_email'],
                customerPhone: $validated['customer_phone'] ?? null,
                paymentProvider: $provider,
            );
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if ($order->total_paise === 0) {
            $fulfillment->markOrderAsPaid($order, null, null, 'free');

            return response()->json([
                'free' => true,
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'redirect' => '/my-downloads?order='.$order->order_number,
            ]);
        }

        $gatewayOrder = $razorpay->createGatewayOrder($order);
        $order->update([
            'payment_provider' => $gatewayOrder['provider'],
            'razorpay_order_id' => $gatewayOrder['razorpay_order_id'],
        ]);

        return response()->json([
            'free' => false,
            'provider' => $gatewayOrder['provider'],
            'razorpay_key' => $razorpay->publicKey(),
            'razorpay_order_id' => $gatewayOrder['razorpay_order_id'],
            'amount_paise' => $order->total_paise,
            'currency' => $order->currency,
            'order_id' => $order->id,
            'order_number' => $order->order_number,
        ]);
    }

    public function verifyPayment(
        Request $request,
        OrderFulfillmentService $fulfillment,
        RazorpayService $razorpay
    ): JsonResponse {
        $validated = $request->validate([
            'order_id' => ['required', 'integer'],
            'razorpay_order_id' => ['required', 'string'],
            'razorpay_payment_id' => ['nullable', 'string'],
            'razorpay_signature' => ['nullable', 'string'],
            'simulator_outcome' => ['nullable', 'in:success,failed'],
        ]);

        $order = Order::query()
            ->whereKey($validated['order_id'])
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        if ($order->razorpay_order_id !== $validated['razorpay_order_id']) {
            return response()->json(['message' => 'Order reference mismatch.'], 422);
        }

        if ($order->payment_provider === 'simulator') {
            if (! $razorpay->isSimulatorEnabled()) {
                return response()->json(['message' => 'Local payment simulator is disabled.'], 403);
            }

            if (($validated['simulator_outcome'] ?? 'success') === 'failed') {
                $fulfillment->markOrderAsFailed($order, 'Simulated payment failure by user.');

                return response()->json([
                    'message' => 'Simulated payment failed. No files were unlocked.',
                ], 422);
            }

            $simPaymentId = 'sim_pay_'.Str::upper(Str::random(14));
            $fulfillment->markOrderAsPaid($order, $simPaymentId, 'simulator_verified', 'simulator');

            return response()->json([
                'status' => 'paid',
                'order_number' => $order->order_number,
                'redirect' => '/my-downloads?order='.$order->order_number,
            ]);
        }

        $paymentId = (string) ($validated['razorpay_payment_id'] ?? '');
        $signature = (string) ($validated['razorpay_signature'] ?? '');

        if ($paymentId === '' || $signature === '' || ! $razorpay->verifyCheckoutSignature($order->razorpay_order_id, $paymentId, $signature)) {
            $fulfillment->markOrderAsFailed($order, 'Payment signature verification failed.');

            return response()->json([
                'message' => 'Payment signature verification failed. Please contact support if you were debited.',
            ], 422);
        }

        $fulfillment->markOrderAsPaid($order, $paymentId, $signature, 'razorpay');

        return response()->json([
            'status' => 'paid',
            'order_number' => $order->order_number,
            'redirect' => '/my-downloads?order='.$order->order_number,
        ]);
    }

    public function markFailed(Request $request, OrderFulfillmentService $fulfillment): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => ['required', 'integer'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $order = Order::query()
            ->whereKey($validated['order_id'])
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $fulfillment->markOrderAsFailed($order, $validated['reason'] ?? 'Checkout dismissed by customer.');

        return response()->json(['status' => $order->fresh()->status]);
    }

    public function claimFree(Request $request, Product $product, OrderFulfillmentService $fulfillment): JsonResponse|RedirectResponse
    {
        if (! $product->isLiveOnStorefront() || $product->effectivePricePaise() > 0) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'This product is not available for free download.'], 422);
            }

            return back()->with('error', 'This product is not available for free download.');
        }

        $user = $request->user();
        $alreadyOwned = $user->entitlements()->active()->where('product_id', $product->id)->exists();

        if (! $alreadyOwned) {
            $order = $fulfillment->createOrder(
                user: $user,
                requestedItems: [['item_type' => 'product', 'item_id' => $product->id]],
                couponCode: null,
                customerName: $user->name,
                customerEmail: $user->email,
                customerPhone: $user->phone,
                paymentProvider: 'free',
            );

            $fulfillment->markOrderAsPaid($order, null, null, 'free');
        }

        $files = $product->activeFiles()->get()->map(fn ($file): array => [
            'id' => $file->id,
            'display_name' => $file->display_name,
            'download_url' => URL::temporarySignedRoute(
                'downloads.file',
                now()->addMinutes(30),
                ['product' => $product->id, 'file' => $file->id]
            ),
        ])->values()->all();

        if ($request->expectsJson()) {
            return response()->json([
                'status' => 'unlocked',
                'files' => $files,
                'message' => count($files) > 0
                    ? "{$product->title} download started!"
                    : "{$product->title} added to My Downloads.",
            ]);
        }

        return redirect('/my-downloads')->with('success', "{$product->title} is now ready in My Downloads!");
    }
}
