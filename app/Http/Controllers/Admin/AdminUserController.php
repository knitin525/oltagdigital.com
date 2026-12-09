<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DownloadLog;
use App\Models\Order;
use App\Models\SupportQuery;
use App\Models\User;
use App\Services\SecurityAuditService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class AdminUserController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('q', ''));
        $filter = trim((string) $request->query('filter', ''));

        $query = User::query()
            ->withCount([
                'orders as total_orders_count',
                'orders as paid_orders_count' => fn ($q) => $q->where('status', 'paid'),
                'entitlements as entitlements_count' => fn ($q) => $q->whereNull('revoked_at'),
                'downloadLogs as downloads_count',
                'supportQueries as queries_count',
            ])
            ->withSum(['orders as total_spent_paise' => fn ($q) => $q->where('status', 'paid')], 'total_paise')
            ->withMax('orders as last_order_at', 'created_at');

        if ($search !== '') {
            $query->where(function ($q) use ($search): void {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if ($filter === 'customer' || $filter === 'admin') {
            $query->where('role', $filter);
        } elseif ($filter === 'buyers') {
            $query->whereHas('orders', fn ($q) => $q->where('status', 'paid'));
        }

        $users = $query->latest()->paginate(20)->withQueryString()->through(fn (User $u): array => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'role' => $u->role,
            'two_factor_enabled' => $u->hasTwoFactorEnabled(),
            'total_orders_count' => (int) ($u->total_orders_count ?? 0),
            'paid_orders_count' => (int) ($u->paid_orders_count ?? 0),
            'total_spent_paise' => (int) ($u->total_spent_paise ?? 0),
            'entitlements_count' => (int) ($u->entitlements_count ?? 0),
            'downloads_count' => (int) ($u->downloads_count ?? 0),
            'queries_count' => (int) ($u->queries_count ?? 0),
            'last_order_at' => $u->last_order_at,
            'created_at' => $u->created_at?->toIso8601String(),
        ]);

        return Inertia::render('Admin/Users/Index', [
            'users' => $users,
            'filters' => [
                'q' => $search,
                'filter' => $filter,
            ],
            'summary' => [
                'total_users' => User::query()->count(),
                'customers_count' => User::query()->where('role', 'customer')->count(),
                'paying_customers_count' => User::query()->whereHas('orders', fn ($q) => $q->where('status', 'paid'))->count(),
                'total_customer_spend_paise' => (int) Order::query()->where('status', 'paid')->sum('total_paise'),
            ],
        ]);
    }

    public function show(User $user): Response
    {
        $orders = $user->orders()
            ->with('items')
            ->latest()
            ->get()
            ->map(fn (Order $o): array => [
                'id' => $o->id,
                'order_number' => $o->order_number,
                'status' => $o->status,
                'payment_provider' => $o->payment_provider,
                'razorpay_order_id' => $o->razorpay_order_id,
                'razorpay_payment_id' => $o->razorpay_payment_id,
                'subtotal_paise' => $o->subtotal_paise,
                'discount_paise' => $o->discount_paise,
                'total_paise' => $o->total_paise,
                'coupon_code' => $o->coupon_code,
                'failure_reason' => $o->failure_reason,
                'paid_at' => $o->paid_at?->toIso8601String(),
                'created_at' => $o->created_at?->toIso8601String(),
                'invoice_pdf_url' => '/orders/'.$o->order_number.'/invoice.pdf',
                'items' => $o->items->map(fn ($i): array => [
                    'id' => $i->id,
                    'title_snapshot' => $i->title_snapshot,
                    'unit_price_paise' => $i->unit_price_paise,
                    'license_type_snapshot' => $i->license_type_snapshot,
                ])->all(),
            ]);

        $entitlements = $user->entitlements()
            ->with(['product' => fn ($q) => $q->withTrashed()->select('id', 'title', 'slug', 'file_format'), 'order:id,order_number'])
            ->latest('granted_at')
            ->get()
            ->map(fn ($e): array => [
                'id' => $e->id,
                'product_title' => $e->product?->title ?? 'Deleted Product',
                'product_format' => $e->product?->file_format,
                'order_number' => $e->order?->order_number,
                'granted_at' => $e->granted_at?->toIso8601String(),
                'revoked_at' => $e->revoked_at?->toIso8601String(),
            ]);

        $downloadLogs = DownloadLog::query()
            ->where('user_id', $user->id)
            ->with(['product:id,title', 'file:id,display_name', 'order:id,order_number'])
            ->latest('downloaded_at')
            ->take(50)
            ->get()
            ->map(fn (DownloadLog $log): array => [
                'id' => $log->id,
                'product_title' => $log->product?->title ?? 'Product',
                'file_name' => $log->file?->display_name ?? 'File',
                'order_number' => $log->order?->order_number,
                'ip_address' => $log->ip_address,
                'downloaded_at' => $log->downloaded_at?->toIso8601String(),
            ]);

        $supportQueries = SupportQuery::query()
            ->where(function ($q) use ($user): void {
                $q->where('user_id', $user->id)
                    ->orWhere('email', $user->email);
            })
            ->latest()
            ->get()
            ->map(fn (SupportQuery $q): array => [
                'id' => $q->id,
                'subject' => $q->subject,
                'order_number' => $q->order_number,
                'message' => $q->message,
                'status' => $q->status,
                'created_at' => $q->created_at?->toIso8601String(),
            ]);

        return Inertia::render('Admin/Users/Show', [
            'profile' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'role' => $user->role,
                'two_factor_enabled' => $user->hasTwoFactorEnabled(),
                'created_at' => $user->created_at?->toIso8601String(),
                'total_spent_paise' => (int) $user->orders()->where('status', 'paid')->sum('total_paise'),
                'paid_orders_count' => $user->orders()->where('status', 'paid')->count(),
                'total_orders_count' => $user->orders()->count(),
                'owned_products_count' => $user->entitlements()->whereNull('revoked_at')->count(),
                'total_downloads_count' => $user->downloadLogs()->count(),
            ],
            'orders' => $orders,
            'entitlements' => $entitlements,
            'downloadLogs' => $downloadLogs,
            'supportQueries' => $supportQueries,
        ]);
    }

    public function impersonate(Request $request, User $user): RedirectResponse
    {
        $admin = $request->user();
        if (! $admin || ! $admin->isAdmin()) {
            abort(403);
        }

        if ($user->isAdmin()) {
            return back()->with('error', 'You can only open a customer user panel from here.');
        }

        $request->session()->put('impersonator_admin_id', $admin->id);
        app(SecurityAuditService::class)->record('admin_impersonation_started', 'warning', $request, $admin, [
            'target_user_id' => $user->id,
            'target_email' => $user->email,
        ]);
        Auth::login($user);
        $request->session()->regenerate();

        return redirect('/dashboard')->with('info', "Signed into {$user->name}'s User Panel as Admin.");
    }

    public function stopImpersonating(Request $request): RedirectResponse
    {
        $adminId = $request->session()->pull('impersonator_admin_id');
        if (! $adminId) {
            return redirect('/dashboard');
        }

        $impersonatedUserId = $request->user()?->id;
        $admin = User::query()->whereKey($adminId)->where('role', 'admin')->first();

        if (! $admin) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect('/admin/login');
        }

        Auth::login($admin);
        $request->session()->regenerate();
        app(SecurityAuditService::class)->record('admin_impersonation_stopped', 'info', $request, $admin, [
            'target_user_id' => $impersonatedUserId,
        ]);

        return redirect($impersonatedUserId ? "/admin/users/{$impersonatedUserId}" : '/admin/users')
            ->with('success', 'Returned to Admin Panel.');
    }
}
