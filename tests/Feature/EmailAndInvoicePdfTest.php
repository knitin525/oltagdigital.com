<?php

namespace Tests\Feature;

use App\Mail\AdminOrderNotificationMail;
use App\Mail\OrderConfirmedMail;
use App\Mail\SupportQueryConfirmationMail;
use App\Mail\SupportQueryReceivedMail;
use App\Models\Category;
use App\Models\Product;
use App\Models\SupportQuery;
use App\Models\User;
use App\Services\InvoicePdfService;
use App\Services\OrderFulfillmentService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class EmailAndInvoicePdfTest extends TestCase
{
    use RefreshDatabase;

    public function test_paid_order_sends_customer_and_admin_emails_with_pdf_invoice_attached(): void
    {
        Mail::fake();
        config(['mail.admin_address' => 'olltagdigital@gmail.com']);

        $customer = User::factory()->create([
            'role' => 'customer',
            'name' => 'Aarav Buyer',
            'email' => 'aarav@example.com',
        ]);

        $category = Category::create([
            'name' => 'Templates',
            'slug' => 'templates',
            'is_active' => true,
        ]);

        $product = Product::create([
            'category_id' => $category->id,
            'title' => 'Social Media Kit Pro',
            'slug' => 'social-media-kit-pro',
            'short_description' => 'Editable PSD kit',
            'full_description' => 'Full PSD kit',
            'price_paise' => 49900,
            'file_format' => 'PSD',
            'version' => '1.0',
            'license_type' => 'commercial',
            'status' => 'published',
            'published_at' => now(),
        ]);

        $fulfillment = app(OrderFulfillmentService::class);
        $order = $fulfillment->createOrder(
            $customer,
            [['item_type' => 'product', 'item_id' => $product->id]],
            null,
            $customer->name,
            $customer->email,
            '+91 99999 88888',
            'razorpay'
        );

        $paidOrder = $fulfillment->markOrderAsPaid($order, 'pay_Test12345', 'sig_abc', 'razorpay');

        Mail::assertSent(OrderConfirmedMail::class, function (OrderConfirmedMail $mail) use ($paidOrder) {
            return $mail->hasTo('aarav@example.com')
                && $mail->order->is($paidOrder)
                && count($mail->attachments()) === 1;
        });

        Mail::assertSent(AdminOrderNotificationMail::class, function (AdminOrderNotificationMail $mail) use ($paidOrder) {
            return $mail->hasTo('olltagdigital@gmail.com')
                && $mail->order->is($paidOrder)
                && count($mail->attachments()) === 1;
        });

        $pdfBytes = app(InvoicePdfService::class)->generate($paidOrder);
        $this->assertStringStartsWith('%PDF-', $pdfBytes);
    }

    public function test_authorized_customer_and_admin_can_download_order_invoice_pdf_and_stranger_cannot(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);
        $otherUser = User::factory()->create(['role' => 'customer']);
        $admin = User::factory()->create(['role' => 'admin']);

        $category = Category::create([
            'name' => 'Audio',
            'slug' => 'audio',
            'is_active' => true,
        ]);

        $product = Product::create([
            'category_id' => $category->id,
            'title' => 'Podcast Intro Pack',
            'slug' => 'podcast-intro-pack',
            'short_description' => 'WAV files',
            'full_description' => 'Audio pack',
            'price_paise' => 29900,
            'file_format' => 'WAV',
            'version' => '1.0',
            'license_type' => 'personal',
            'status' => 'published',
            'published_at' => now(),
        ]);

        Mail::fake();
        $fulfillment = app(OrderFulfillmentService::class);
        $order = $fulfillment->createOrder(
            $customer,
            [['item_type' => 'product', 'item_id' => $product->id]],
            null,
            $customer->name,
            $customer->email,
            null,
            'simulator'
        );
        $fulfillment->markOrderAsPaid($order, 'sim_pay_1', null, 'simulator');

        $response = $this->actingAs($customer)->get("/orders/{$order->order_number}/invoice.pdf");
        $response->assertOk();
        $response->assertHeader('content-type', 'application/pdf');
        $this->assertStringStartsWith('%PDF-', $response->getContent());

        $this->actingAs($admin)
            ->get("/orders/{$order->order_number}/invoice.pdf")
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');

        $this->actingAs($otherUser)
            ->get("/orders/{$order->order_number}/invoice.pdf")
            ->assertForbidden();
    }

    public function test_support_query_stores_record_and_sends_admin_and_customer_emails(): void
    {
        Mail::fake();
        config(['mail.admin_address' => 'olltagdigital@gmail.com']);

        $response = $this->post('/support', [
            'name' => 'Riya Sharma',
            'email' => 'riya@example.com',
            'phone' => '+91 98111 22233',
            'order_number' => 'OLT-20261209-ABC123',
            'subject' => 'Invoice GST question',
            'message' => 'Could you verify my invoice details for order OLT-20261209-ABC123?',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->assertDatabaseHas('support_queries', [
            'name' => 'Riya Sharma',
            'email' => 'riya@example.com',
            'order_number' => 'OLT-20261209-ABC123',
            'subject' => 'Invoice GST question',
            'status' => 'new',
        ]);

        $query = SupportQuery::query()->firstOrFail();

        Mail::assertSent(SupportQueryReceivedMail::class, function (SupportQueryReceivedMail $mail) use ($query) {
            return $mail->hasTo('olltagdigital@gmail.com')
                && $mail->hasReplyTo('riya@example.com')
                && $mail->supportQuery->is($query);
        });

        Mail::assertSent(SupportQueryConfirmationMail::class, function (SupportQueryConfirmationMail $mail) use ($query) {
            return $mail->hasTo('riya@example.com')
                && $mail->supportQuery->is($query);
        });
    }
}
