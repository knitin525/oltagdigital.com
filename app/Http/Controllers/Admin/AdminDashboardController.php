<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DownloadLog;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Subscription;
use App\Models\User;
use App\Services\FileSizeFormatter;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function index(): Response
    {
        $paidSalesPaise = (int) Order::query()->where('status', 'paid')->sum('total_paise');
        $pendingSalesPaise = (int) Order::query()->where('status', 'pending')->sum('total_paise');
        $refundsPaise = (int) Order::query()->where('status', 'refunded')->sum('total_paise');
        $netReceiptsPaise = $paidSalesPaise;

        $paidOrdersCount = Order::query()->where('status', 'paid')->count();
        $pendingOrdersCount = Order::query()->where('status', 'pending')->count();
        $failedOrdersCount = Order::query()->where('status', 'failed')->count();
        $refundedOrdersCount = Order::query()->where('status', 'refunded')->count();
        $totalDownloadsCount = DownloadLog::query()->count();
        $totalProductsCount = Product::query()->count();
        $publishedProductsCount = Product::query()->published()->count();

        $totalUnitsSold = (int) OrderItem::query()
            ->whereHas('order', fn ($q) => $q->where('status', 'paid'))
            ->count();

        $totalUsersCount = User::query()->count();
        $customersCount = User::query()->where('role', 'customer')->count();
        $payingCustomersCount = User::query()->whereHas('orders', fn ($q) => $q->where('status', 'paid'))->count();

        $activeSubscribersCount = Subscription::query()->usable()->count();
        $subscriptionRevenuePaise = (int) Order::query()
            ->where('order_type', 'subscription')
            ->where('status', 'paid')
            ->sum('total_paise');
        $freeDownloadsCount = DownloadLog::query()->where('access_type', 'free')->count();
        $paidSubDownloadsCount = DownloadLog::query()->where('access_type', 'subscription')->count();

        $topProducts = Product::query()
            ->with('category:id,name')
            ->orderByDesc('download_count')
            ->orderByDesc('sales_count')
            ->take(8)
            ->get()
            ->map(fn (Product $p): array => [
                'id' => $p->id,
                'title' => $p->title,
                'slug' => $p->slug,
                'category' => $p->category?->name,
                'access_type' => $p->isFreeAccess() ? 'free' : 'subscription',
                'file_size_formatted' => FileSizeFormatter::format((int) $p->downloadable_file_size_bytes),
                'sales_count' => $p->sales_count,
                'download_count' => $p->download_count,
                'status' => $p->status,
            ]);

        $recentOrders = Order::query()
            ->with('items:id,order_id,title_snapshot')
            ->latest()
            ->take(10)
            ->get()
            ->map(fn (Order $o): array => [
                'id' => $o->id,
                'user_id' => $o->user_id,
                'order_number' => $o->order_number,
                'customer_name' => $o->customer_name,
                'customer_email' => $o->customer_email,
                'total_paise' => $o->total_paise,
                'status' => $o->status,
                'payment_provider' => $o->payment_provider,
                'razorpay_payment_id' => $o->razorpay_payment_id,
                'paid_at' => $o->paid_at?->toIso8601String(),
                'created_at' => $o->created_at?->toIso8601String(),
                'invoice_pdf_url' => '/orders/'.$o->order_number.'/invoice.pdf',
                'items_summary' => $o->items->pluck('title_snapshot')->implode(', '),
            ]);

        return Inertia::render('Admin/Dashboard', [
            'metrics' => [
                'paid_sales_paise' => $paidSalesPaise,
                'pending_sales_paise' => $pendingSalesPaise,
                'refunds_paise' => $refundsPaise,
                'net_receipts_paise' => $netReceiptsPaise,
                'paid_orders_count' => $paidOrdersCount,
                'pending_orders_count' => $pendingOrdersCount,
                'failed_orders_count' => $failedOrdersCount,
                'refunded_orders_count' => $refundedOrdersCount,
                'total_units_sold' => $totalUnitsSold,
                'total_downloads_count' => $totalDownloadsCount,
                'free_downloads_count' => $freeDownloadsCount,
                'paid_subscription_downloads_count' => $paidSubDownloadsCount,
                'active_subscribers_count' => $activeSubscribersCount,
                'subscription_revenue_paise' => $subscriptionRevenuePaise,
                'total_products_count' => $totalProductsCount,
                'published_products_count' => $publishedProductsCount,
                'total_users_count' => $totalUsersCount,
                'customers_count' => $customersCount,
                'paying_customers_count' => $payingCustomersCount,
            ],
            'topProducts' => $topProducts,
            'recentOrders' => $recentOrders,
        ]);
    }
}
