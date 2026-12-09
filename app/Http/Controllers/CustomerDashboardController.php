<?php

namespace App\Http\Controllers;

use App\Models\Entitlement;
use App\Models\Order;
use App\Services\InvoicePdfService;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Inertia\Response;

class CustomerDashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        $entitlements = Entitlement::query()
            ->where('user_id', $user->id)
            ->active()
            ->with([
                'product' => fn ($q) => $q->withTrashed()->with(['category:id,name,slug', 'activeFiles']),
                'order:id,order_number,total_paise,paid_at,created_at',
            ])
            ->latest('granted_at')
            ->get()
            ->unique('product_id')
            ->values()
            ->map(function (Entitlement $entitlement) {
                $product = $entitlement->product;
                $order = $entitlement->order;

                return [
                    'entitlement_id' => $entitlement->id,
                    'granted_at' => $entitlement->granted_at?->toIso8601String(),
                    'order_number' => $order?->order_number,
                    'product' => [
                        'id' => $product->id,
                        'title' => $product->title,
                        'slug' => $product->slug,
                        'file_format' => $product->file_format,
                        'version' => $product->version,
                        'license_type' => $product->license_type,
                        'license_terms' => $product->license_terms,
                        'thumbnail_url' => $product->thumbnail_path ? '/storage/'.ltrim($product->thumbnail_path, '/') : null,
                        'is_available_on_storefront' => $product->isLiveOnStorefront(),
                        'files' => $product->activeFiles->map(fn ($file) => [
                            'id' => $file->id,
                            'display_name' => $file->display_name,
                            'size_bytes' => $file->size_bytes,
                            'version' => $file->version,
                            'download_url' => URL::temporarySignedRoute(
                                'downloads.file',
                                now()->addMinutes(30),
                                ['product' => $product->id, 'file' => $file->id]
                            ),
                        ])->values()->all(),
                    ],
                ];
            });

        $orders = Order::query()
            ->where('user_id', $user->id)
            ->with('items')
            ->latest()
            ->get()
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'status' => $order->status,
                'payment_provider' => $order->payment_provider,
                'subtotal_paise' => $order->subtotal_paise,
                'discount_paise' => $order->discount_paise,
                'total_paise' => $order->total_paise,
                'coupon_code' => $order->coupon_code,
                'razorpay_payment_id' => $order->razorpay_payment_id,
                'paid_at' => $order->paid_at?->toIso8601String(),
                'created_at' => $order->created_at?->toIso8601String(),
                'receipt_url' => '/orders/'.$order->order_number.'/receipt',
                'invoice_pdf_url' => '/orders/'.$order->order_number.'/invoice.pdf',
                'items' => $order->items->map(fn ($item) => [
                    'id' => $item->id,
                    'item_type' => $item->item_type,
                    'title_snapshot' => $item->title_snapshot,
                    'unit_price_paise' => $item->unit_price_paise,
                    'license_type_snapshot' => $item->license_type_snapshot,
                ])->all(),
            ]);

        return Inertia::render('Customer/MyDownloads', [
            'entitlements' => $entitlements,
            'orders' => $orders,
            'highlightedOrder' => $request->query('order'),
        ]);
    }

    public function receipt(Request $request, Order $order): Response
    {
        Gate::authorize('view', $order);
        $order->load('items');

        return Inertia::render('Customer/Receipt', [
            'order' => [
                'order_number' => $order->order_number,
                'customer_name' => $order->customer_name,
                'customer_email' => $order->customer_email,
                'customer_phone' => $order->customer_phone,
                'status' => $order->status,
                'payment_provider' => $order->payment_provider,
                'razorpay_payment_id' => $order->razorpay_payment_id,
                'subtotal_paise' => $order->subtotal_paise,
                'discount_paise' => $order->discount_paise,
                'total_paise' => $order->total_paise,
                'coupon_code' => $order->coupon_code,
                'paid_at' => $order->paid_at?->toIso8601String(),
                'created_at' => $order->created_at?->toIso8601String(),
                'invoice_pdf_url' => '/orders/'.$order->order_number.'/invoice.pdf',
                'items' => $order->items,
            ],
        ]);
    }

    public function invoicePdf(Order $order, InvoicePdfService $invoicePdf): HttpResponse
    {
        Gate::authorize('view', $order);

        return response($invoicePdf->generate($order), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$invoicePdf->filename($order).'"',
        ]);
    }
}
