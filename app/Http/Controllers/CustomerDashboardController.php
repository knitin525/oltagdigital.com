<?php

namespace App\Http\Controllers;

use App\Models\DownloadLog;
use App\Models\Entitlement;
use App\Models\Order;
use App\Models\SupportQuery;
use App\Models\User;
use App\Services\InvoicePdfService;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Inertia\Response;

class CustomerDashboardController extends Controller
{
    public function dashboard(Request $request): Response
    {
        return Inertia::render('Customer/Dashboard', array_merge(
            $this->buildDashboardPayload($request->user()),
            ['highlightedOrder' => $request->query('order')]
        ));
    }

    public function index(Request $request): Response
    {
        return Inertia::render('Customer/MyDownloads', array_merge(
            $this->buildDashboardPayload($request->user()),
            ['highlightedOrder' => $request->query('order')]
        ));
    }

    /**
     * Build the full customer history payload (library, orders/payments, download logs, and queries).
     *
     * @return array<string, mixed>
     */
    private function buildDashboardPayload(User $user): array
    {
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
            ->map(function (Entitlement $entitlement): array {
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
                        'files' => $product->activeFiles->map(fn ($file): array => [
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

        $ordersCollection = Order::query()
            ->where('user_id', $user->id)
            ->with('items')
            ->latest()
            ->get();

        $orders = $ordersCollection->map(fn (Order $order): array => [
            'id' => $order->id,
            'order_number' => $order->order_number,
            'status' => $order->status,
            'payment_provider' => $order->payment_provider,
            'subtotal_paise' => $order->subtotal_paise,
            'discount_paise' => $order->discount_paise,
            'total_paise' => $order->total_paise,
            'coupon_code' => $order->coupon_code,
            'razorpay_order_id' => $order->razorpay_order_id,
            'razorpay_payment_id' => $order->razorpay_payment_id,
            'failure_reason' => $order->failure_reason,
            'paid_at' => $order->paid_at?->toIso8601String(),
            'created_at' => $order->created_at?->toIso8601String(),
            'receipt_url' => '/orders/'.$order->order_number.'/receipt',
            'invoice_pdf_url' => '/orders/'.$order->order_number.'/invoice.pdf',
            'items' => $order->items->map(fn ($item): array => [
                'id' => $item->id,
                'item_type' => $item->item_type,
                'title_snapshot' => $item->title_snapshot,
                'unit_price_paise' => $item->unit_price_paise,
                'license_type_snapshot' => $item->license_type_snapshot,
            ])->all(),
        ]);

        $downloadLogs = DownloadLog::query()
            ->where('user_id', $user->id)
            ->with(['product:id,title,slug', 'file:id,display_name', 'order:id,order_number'])
            ->latest('downloaded_at')
            ->take(30)
            ->get()
            ->map(fn (DownloadLog $log): array => [
                'id' => $log->id,
                'product_title' => $log->product?->title ?? 'Digital Product',
                'product_slug' => $log->product?->slug,
                'file_name' => $log->file?->display_name ?? 'File',
                'order_number' => $log->order?->order_number,
                'downloaded_at' => $log->downloaded_at?->toIso8601String(),
            ]);

        $supportQueries = SupportQuery::query()
            ->where(function ($q) use ($user): void {
                $q->where('user_id', $user->id)
                    ->orWhere('email', $user->email);
            })
            ->latest()
            ->take(20)
            ->get()
            ->map(fn (SupportQuery $query): array => [
                'id' => $query->id,
                'subject' => $query->subject,
                'order_number' => $query->order_number,
                'status' => $query->status,
                'created_at' => $query->created_at?->toIso8601String(),
            ]);

        $totalSpentPaise = (int) $ordersCollection->where('status', 'paid')->sum('total_paise');
        $paidOrdersCount = $ordersCollection->where('status', 'paid')->count();
        $totalDownloadsCount = DownloadLog::query()->where('user_id', $user->id)->count();

        return [
            'summary' => [
                'total_spent_paise' => $totalSpentPaise,
                'paid_orders_count' => $paidOrdersCount,
                'total_orders_count' => $ordersCollection->count(),
                'owned_products_count' => $entitlements->count(),
                'total_downloads_count' => $totalDownloadsCount,
                'queries_count' => $supportQueries->count(),
                'member_since' => $user->created_at?->toIso8601String(),
            ],
            'entitlements' => $entitlements,
            'orders' => $orders,
            'downloadLogs' => $downloadLogs,
            'supportQueries' => $supportQueries,
        ];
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
        $safeFilename = preg_replace('/[\r\n"\\\\\/]+/', '_', $invoicePdf->filename($order)) ?: 'invoice.pdf';

        return response($invoicePdf->generate($order), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$safeFilename.'"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
