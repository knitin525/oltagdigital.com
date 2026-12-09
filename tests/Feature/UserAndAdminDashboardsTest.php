<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\DownloadLog;
use App\Models\Entitlement;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductFile;
use App\Models\SupportQuery;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UserAndAdminDashboardsTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_dashboard_and_admin_user_tracking_with_sales_and_payment_history(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Store Owner']);
        $customer = User::factory()->create(['role' => 'customer', 'name' => 'Priya Customer', 'email' => 'priya@example.com']);
        $otherCustomer = User::factory()->create(['role' => 'customer', 'name' => 'Amit Visitor', 'email' => 'amit@example.com']);

        $category = Category::create(['name' => 'Video & Presets', 'slug' => 'video-presets', 'is_active' => true]);
        $product = Product::create([
            'category_id' => $category->id,
            'title' => 'Cinema LUT Pack',
            'slug' => 'cinema-lut-pack',
            'short_description' => 'Color grading LUTs',
            'full_description' => 'Full Cinema LUT Pack',
            'price_paise' => 79900,
            'file_format' => 'CUBE',
            'version' => '1.0',
            'license_type' => 'commercial',
            'status' => 'published',
            'published_at' => now(),
            'sales_count' => 1,
            'download_count' => 2,
        ]);

        $file = ProductFile::create([
            'product_id' => $product->id,
            'original_name' => 'cinema-luts.zip',
            'display_name' => 'cinema-luts.zip',
            'storage_path' => 'google-drive://file123',
            'storage_driver' => 'google_drive',
            'external_file_id' => 'file123',
            'size_bytes' => 2048,
            'version' => '1.0',
            'is_active' => true,
            'sort_order' => 1,
        ]);

        $order = Order::create([
            'order_number' => 'OLT-20261210-USR01',
            'user_id' => $customer->id,
            'customer_name' => $customer->name,
            'customer_email' => $customer->email,
            'subtotal_paise' => 79900,
            'discount_paise' => 0,
            'total_paise' => 79900,
            'currency' => 'INR',
            'status' => 'paid',
            'payment_provider' => 'razorpay',
            'razorpay_order_id' => 'order_RzpHist01',
            'razorpay_payment_id' => 'pay_RzpHist01',
            'paid_at' => now(),
        ]);

        OrderItem::create([
            'order_id' => $order->id,
            'item_type' => 'product',
            'item_id' => $product->id,
            'title_snapshot' => $product->title,
            'unit_price_paise' => 79900,
            'license_type_snapshot' => 'commercial',
        ]);

        Entitlement::create([
            'user_id' => $customer->id,
            'order_id' => $order->id,
            'product_id' => $product->id,
            'granted_at' => now(),
        ]);

        DownloadLog::create([
            'user_id' => $customer->id,
            'product_id' => $product->id,
            'product_file_id' => $file->id,
            'order_id' => $order->id,
            'ip_address' => '127.0.0.1',
            'downloaded_at' => now(),
        ]);

        SupportQuery::create([
            'user_id' => $customer->id,
            'name' => $customer->name,
            'email' => $customer->email,
            'order_number' => $order->order_number,
            'subject' => 'LUT installation question',
            'message' => 'How to import into Premiere?',
            'status' => 'new',
        ]);

        // Customer Dashboard shows full personal history
        $this->actingAs($customer)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Customer/Dashboard')
                ->where('summary.total_spent_paise', 79900)
                ->where('summary.paid_orders_count', 1)
                ->where('summary.owned_products_count', 1)
                ->where('summary.total_downloads_count', 1)
                ->where('summary.queries_count', 1)
                ->has('orders', 1)
                ->has('downloadLogs', 1)
                ->has('supportQueries', 1)
            );

        // /user and /user/dashboard also route to Customer Dashboard
        $this->actingAs($customer)->get('/user')->assertRedirect('/dashboard');
        $this->actingAs($customer)->get('/user/dashboard')->assertRedirect('/dashboard');

        // Customer cannot access Admin Users page
        $this->actingAs($customer)->get('/admin/users')->assertForbidden();

        // Admin Dashboard includes users, units sold, and payment history
        $this->actingAs($admin)
            ->get('/admin')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Dashboard')
                ->where('metrics.total_users_count', 3)
                ->where('metrics.customers_count', 2)
                ->where('metrics.paying_customers_count', 1)
                ->where('metrics.total_units_sold', 1)
                ->where('metrics.paid_sales_paise', 79900)
            );

        // Admin Users directory lists all users & filters paying buyers
        $this->actingAs($admin)
            ->get('/admin/users')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Users/Index')
                ->where('summary.total_users', 3)
                ->where('summary.paying_customers_count', 1)
                ->where('summary.total_customer_spend_paise', 79900)
                ->has('users.data', 3)
            );

        $this->actingAs($admin)
            ->get('/admin/users?filter=buyers')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('users.data', 1)
                ->where('users.data.0.email', $customer->email)
            );

        // Admin can view full history of any user
        $this->actingAs($admin)
            ->get("/admin/users/{$customer->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Users/Show')
                ->where('profile.total_spent_paise', 79900)
                ->where('profile.total_downloads_count', 1)
                ->has('orders', 1)
                ->has('entitlements', 1)
                ->has('downloadLogs', 1)
                ->has('supportQueries', 1)
            );

        // Admin Orders page includes paymentSummary
        $this->actingAs($admin)
            ->get('/admin/orders')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Orders/Index')
                ->where('paymentSummary.paid_total_paise', 79900)
                ->where('paymentSummary.total_units_sold', 1)
            );
    }

    public function test_customers_cannot_use_admin_login_while_admin_can_access_and_open_user_panel(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'boss@oltagdigital.test',
            'password' => Hash::make('AdminPass123!'),
        ]);
        $customer = User::factory()->create([
            'role' => 'customer',
            'email' => 'buyer@oltagdigital.test',
            'password' => Hash::make('UserPass123!'),
        ]);

        // Customer is rejected at /admin/login
        $this->get('/admin/login')->assertOk();
        $this->post('/admin/login', [
            'email' => 'buyer@oltagdigital.test',
            'password' => 'UserPass123!',
        ])->assertSessionHasErrors('email');
        $this->assertGuest();

        // Customer is rejected at /login when targeting /admin
        $this->post('/login', [
            'email' => 'buyer@oltagdigital.test',
            'password' => 'UserPass123!',
            'redirect' => '/admin',
        ])->assertSessionHasErrors('email');
        $this->assertGuest();

        // Customer cannot impersonate anyone
        $this->actingAs($customer)
            ->post("/admin/users/{$customer->id}/impersonate")
            ->assertForbidden();

        // Admin signs in via /admin/login -> /admin
        $this->actingAs($customer)->post('/logout');
        $this->post('/admin/login', [
            'email' => 'boss@oltagdigital.test',
            'password' => 'AdminPass123!',
        ])->assertRedirect('/admin');
        $this->assertAuthenticatedAs($admin);

        // Admin can open the User Panel directly
        $this->get('/dashboard')->assertOk();

        // Admin can open a customer's User Panel and return to Admin
        $this->post("/admin/users/{$customer->id}/impersonate")
            ->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($customer);
        $this->get('/admin')->assertForbidden();

        $this->post('/impersonation/stop')
            ->assertRedirect("/admin/users/{$customer->id}");
        $this->assertAuthenticatedAs($admin);
    }
}
