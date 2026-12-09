<?php

namespace Tests\Feature;

use App\Mail\SecurityAlertMail;
use App\Models\Category;
use App\Models\SecurityEvent;
use App\Models\User;
use App\Services\GoogleDriveService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_security_headers_are_applied_and_private_routes_are_noindex(): void
    {
        $res = $this->get('/');
        $res->assertOk();
        $res->assertHeader('X-Content-Type-Options', 'nosniff');
        $res->assertHeader('X-Frame-Options', 'SAMEORIGIN');
        $res->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $res->assertHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
        $this->assertNotEmpty($res->headers->get('Content-Security-Policy'));
        $this->assertNotEmpty($res->headers->get('Permissions-Policy'));
        $this->assertNull($res->headers->get('X-Powered-By'));

        $loginRes = $this->get('/login');
        $loginRes->assertOk();
        $this->assertStringContainsString('noindex', (string) $loginRes->headers->get('X-Robots-Tag'));
    }

    public function test_blocks_path_probes_traversal_and_sqli_xss_queries(): void
    {
        $this->get('/.env')->assertForbidden();
        $this->get('/.git/config')->assertForbidden();
        $this->get('/wp-login.php')->assertForbidden();
        $this->get('/composer.json')->assertForbidden();
        $this->get('/explore?q=%3Cscript%3Ealert(1)%3C/script%3E')->assertForbidden();
        $this->get('/explore?q=1+UNION+SELECT+*+FROM+users')->assertForbidden();

        $this->assertGreaterThanOrEqual(4, SecurityEvent::query()->where('event_type', 'bot_probe_blocked')->count());
        $this->assertGreaterThanOrEqual(2, SecurityEvent::query()->where('event_type', 'suspicious_query_blocked')->count());
    }

    public function test_ai_agents_and_cli_bots_are_blocked_on_sensitive_routes_while_search_crawlers_keep_seo_access(): void
    {
        // Search engine crawler preserves public storefront SEO
        $this->withHeaders(['User-Agent' => 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'])
            ->get('/')
            ->assertOk();

        // AI bots / automated agents are blocked from protected resources
        foreach (['GPTBot/1.0', 'ClaudeBot/1.0', 'curl/8.4.0', 'python-requests/2.31.0'] as $agent) {
            $this->withHeaders(['User-Agent' => $agent])
                ->get('/admin')
                ->assertForbidden();

            $this->withHeaders(['User-Agent' => $agent])
                ->get('/dashboard')
                ->assertForbidden();
        }
    }

    public function test_login_rate_limiting_and_open_redirect_prevention_and_suspicious_alert(): void
    {
        Mail::fake();
        config(['mail.admin_address' => 'olltagdigital@gmail.com']);

        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'secadmin@oltagdigital.test',
            'password' => Hash::make('VeryStrong99!'),
        ]);

        // Protocol-relative open redirect attempt is blocked/ignored
        $this->post('/login', [
            'email' => 'secadmin@oltagdigital.test',
            'password' => 'VeryStrong99!',
            'redirect' => '//evil.example/phish',
        ])->assertRedirect('/admin');

        Mail::assertSent(SecurityAlertMail::class, function (SecurityAlertMail $mail) {
            return $mail->hasTo('olltagdigital@gmail.com')
                && $mail->event->event_type === 'suspicious_new_ip_admin_login';
        });

        $this->post('/logout');

        // Brute-force attempts trigger rate limit (429) on the 8th failed attempt (1 prior login already counted)
        for ($i = 0; $i < 7; $i++) {
            $this->post('/admin/login', [
                'email' => 'secadmin@oltagdigital.test',
                'password' => 'WrongPassword!',
            ])->assertSessionHasErrors('email');
        }

        $this->post('/admin/login', [
            'email' => 'secadmin@oltagdigital.test',
            'password' => 'WrongPassword!',
        ])->assertStatus(429);
    }

    public function test_rejects_svg_upload_xss_and_invalid_drive_ids(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $category = Category::create(['name' => 'Templates', 'slug' => 'templates', 'is_active' => true]);

        $svgUpload = UploadedFile::fake()->createWithContent(
            'evil.svg',
            '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        );

        $this->actingAs($admin)->post('/admin/products', [
            'title' => 'Bad SVG Product',
            'category_id' => $category->id,
            'short_description' => 'Testing upload filter',
            'full_description' => 'Should reject SVG thumbnail.',
            'product_type' => 'design_template',
            'file_format' => 'ZIP',
            'price_inr' => '499',
            'license_type' => 'commercial',
            'preview_type' => 'gallery',
            'status' => 'draft',
            'thumbnail' => $svgUpload,
        ])->assertSessionHasErrors('thumbnail');

        $this->expectException(\RuntimeException::class);
        app(GoogleDriveService::class)->openFileStream('../../etc/passwd');
    }

    public function test_turnstile_verification_enforced_when_configured_and_security_console_is_admin_only(): void
    {
        config([
            'services.turnstile.site_key' => '1x00000000000000000000AA',
            'services.turnstile.secret_key' => '1x0000000000000000000000000000000AA',
        ]);

        Http::fake([
            'https://challenges.cloudflare.com/turnstile/v0/siteverify' => Http::sequence()
                ->push(['success' => false], 200)
                ->push(['success' => true], 200),
        ]);

        $this->post('/support', [
            'name' => 'Test User',
            'email' => 'user@example.com',
            'subject' => 'Help',
            'message' => 'Testing bot protection',
            'cf-turnstile-response' => 'bad-token',
        ])->assertSessionHasErrors('message');

        $this->post('/support', [
            'name' => 'Test User',
            'email' => 'user@example.com',
            'subject' => 'Help',
            'message' => 'Testing valid turnstile token',
            'cf-turnstile-response' => 'good-token',
        ])->assertRedirect()->assertSessionHas('success');

        $customer = User::factory()->create(['role' => 'customer']);
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($customer)->get('/admin/security')->assertForbidden();
        $this->actingAs($admin)
            ->get('/admin/security')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Security/Index')
                ->where('posture.turnstile_enabled', true)
            );
    }
}
