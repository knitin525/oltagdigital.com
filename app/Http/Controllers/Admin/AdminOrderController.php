<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderItem;
use App\Services\OrderFulfillmentService;
use App\Services\SecurityAuditService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminOrderController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('q', ''));
        $status = trim((string) $request->query('status', ''));

        $query = Order::query()->with([
            'items',
            'entitlements.product:id,title,slug',
        ]);

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('order_number', 'like', "%{$search}%")
                    ->orWhere('customer_email', 'like', "%{$search}%")
                    ->orWhere('customer_name', 'like', "%{$search}%")
                    ->orWhere('razorpay_payment_id', 'like', "%{$search}%")
                    ->orWhere('razorpay_order_id', 'like', "%{$search}%");
            });
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        $orders = $query->latest()->paginate(20)->withQueryString()->through(fn (Order $o) => [
            'id' => $o->id,
            'user_id' => $o->user_id,
            'order_number' => $o->order_number,
            'customer_name' => $o->customer_name,
            'customer_email' => $o->customer_email,
            'customer_phone' => $o->customer_phone,
            'subtotal_paise' => $o->subtotal_paise,
            'discount_paise' => $o->discount_paise,
            'total_paise' => $o->total_paise,
            'coupon_code' => $o->coupon_code,
            'status' => $o->status,
            'payment_provider' => $o->payment_provider,
            'razorpay_order_id' => $o->razorpay_order_id,
            'razorpay_payment_id' => $o->razorpay_payment_id,
            'failure_reason' => $o->failure_reason,
            'paid_at' => $o->paid_at?->toIso8601String(),
            'refunded_at' => $o->refunded_at?->toIso8601String(),
            'created_at' => $o->created_at?->toIso8601String(),
            'invoice_pdf_url' => '/orders/'.$o->order_number.'/invoice.pdf',
            'items' => $o->items->map(fn ($i) => [
                'id' => $i->id,
                'title_snapshot' => $i->title_snapshot,
                'unit_price_paise' => $i->unit_price_paise,
                'item_type' => $i->item_type,
            ])->all(),
            'entitlements' => $o->entitlements->map(fn ($e) => [
                'id' => $e->id,
                'product_title' => $e->product?->title,
                'granted_at' => $e->granted_at?->toIso8601String(),
                'revoked_at' => $e->revoked_at?->toIso8601String(),
            ])->all(),
        ]);

        return Inertia::render('Admin/Orders/Index', [
            'orders' => $orders,
            'filters' => [
                'q' => $search,
                'status' => $status,
            ],
            'paymentSummary' => [
                'paid_total_paise' => (int) Order::query()->where('status', 'paid')->sum('total_paise'),
                'paid_count' => Order::query()->where('status', 'paid')->count(),
                'pending_total_paise' => (int) Order::query()->where('status', 'pending')->sum('total_paise'),
                'pending_count' => Order::query()->where('status', 'pending')->count(),
                'failed_count' => Order::query()->where('status', 'failed')->count(),
                'refunded_total_paise' => (int) Order::query()->where('status', 'refunded')->sum('total_paise'),
                'refunded_count' => Order::query()->where('status', 'refunded')->count(),
                'total_units_sold' => (int) OrderItem::query()->whereHas('order', fn ($q) => $q->where('status', 'paid'))->count(),
            ],
        ]);
    }

    public function updateStatus(Request $request, Order $order, OrderFulfillmentService $fulfillment): RedirectResponse
    {
        $action = $request->input('action');

        if ($action === 'mark_paid') {
            $fulfillment->markOrderAsPaid($order, $order->razorpay_payment_id, null, $order->payment_provider);
            app(SecurityAuditService::class)->record('order_manually_marked_paid', 'warning', $request, null, [
                'order_number' => $order->order_number,
            ]);
            return back()->with('success', "Order {$order->order_number} marked paid and download access granted.");
        }

        if ($action === 'mark_refunded') {
            $fulfillment->markOrderAsRefunded($order);
            app(SecurityAuditService::class)->record('order_marked_refunded', 'warning', $request, null, [
                'order_number' => $order->order_number,
            ]);
            return back()->with('info', "Order {$order->order_number} marked refunded and download access revoked.");
        }

        return back();
    }
}
