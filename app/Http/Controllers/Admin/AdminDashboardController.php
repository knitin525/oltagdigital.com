<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DownloadLog;
use App\Models\Order;
use App\Models\Product;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function index(): Response
    {
        $paidSalesPaise = (int) Order::query()->where('status', 'paid')->sum('total_paise');
        $refundsPaise = (int) Order::query()->where('status', 'refunded')->sum('total_paise');
        $netReceiptsPaise = $paidSalesPaise;

        $paidOrdersCount = Order::query()->where('status', 'paid')->count();
        $refundedOrdersCount = Order::query()->where('status', 'refunded')->count();
        $totalDownloadsCount = DownloadLog::query()->count();
        $totalProductsCount = Product::query()->count();
        $publishedProductsCount = Product::query()->published()->count();

        $topProducts = Product::query()
            ->with('category:id,name')
            ->orderByDesc('sales_count')
            ->orderByDesc('download_count')
            ->take(5)
            ->get()
            ->map(fn (Product $p) => [
                'id' => $p->id,
                'title' => $p->title,
                'slug' => $p->slug,
                'category' => $p->category?->name,
                'sales_count' => $p->sales_count,
                'download_count' => $p->download_count,
                'effective_price_paise' => $p->effectivePricePaise(),
                'status' => $p->status,
            ]);

        $recentOrders = Order::query()
            ->with('items:id,order_id,title_snapshot')
            ->latest()
            ->take(6)
            ->get()
            ->map(fn (Order $o) => [
                'id' => $o->id,
                'order_number' => $o->order_number,
                'customer_name' => $o->customer_name,
                'customer_email' => $o->customer_email,
                'total_paise' => $o->total_paise,
                'status' => $o->status,
                'payment_provider' => $o->payment_provider,
                'created_at' => $o->created_at?->toIso8601String(),
                'items_summary' => $o->items->pluck('title_snapshot')->implode(', '),
            ]);

        return Inertia::render('Admin/Dashboard', [
            'metrics' => [
                'paid_sales_paise' => $paidSalesPaise,
                'refunds_paise' => $refundsPaise,
                'net_receipts_paise' => $netReceiptsPaise,
                'paid_orders_count' => $paidOrdersCount,
                'refunded_orders_count' => $refundedOrdersCount,
                'total_downloads_count' => $totalDownloadsCount,
                'total_products_count' => $totalProductsCount,
                'published_products_count' => $publishedProductsCount,
            ],
            'topProducts' => $topProducts,
            'recentOrders' => $recentOrders,
        ]);
    }
}
