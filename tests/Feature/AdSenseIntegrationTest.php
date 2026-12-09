<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\AdSenseService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdSenseIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_ads_txt_serves_exact_google_adsense_entry_with_plain_text(): void
    {
        $response = $this->get('/ads.txt');

        $response->assertOk();
        $this->assertStringContainsString('text/plain', (string) $response->headers->get('Content-Type'));
        $this->assertSame(
            AdSenseService::ADS_TXT_ENTRY,
            trim((string) $response->getContent())
        );
    }

    public function test_public_storefront_renders_exact_adsense_script_once_without_visible_ad_slots(): void
    {
        foreach (['/', '/explore', '/support'] as $uri) {
            $response = $this->get($uri);
            $response->assertOk();

            $html = (string) $response->getContent();
            $expectedSrc = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9067808309837795';

            $this->assertSame(1, substr_count($html, $expectedSrc), "Expected single AdSense script on {$uri}");
            $this->assertStringNotContainsString('<ins class="adsbygoogle"', $html);
            $this->assertStringNotContainsString('enable_page_level_ads', $html);

            $csp = (string) $response->headers->get('Content-Security-Policy');
            $this->assertStringContainsString('https://pagead2.googlesyndication.com', $csp);
            $this->assertStringContainsString("object-src 'none'", $csp);
            $this->assertStringContainsString("frame-ancestors 'self'", $csp);
        }
    }

    public function test_private_and_auth_routes_exclude_adsense_script_and_csp_hosts(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'ads-admin@oltagdigital.test',
            'password' => Hash::make('StrongPass99!'),
        ]);

        foreach (['/login', '/admin/login', '/cart'] as $publicAuthUri) {
            $response = $this->get($publicAuthUri);
            $response->assertOk();
            $this->assertStringNotContainsString('pagead2.googlesyndication.com', (string) $response->getContent());
            $this->assertStringNotContainsString('pagead2.googlesyndication.com', (string) $response->headers->get('Content-Security-Policy'));
        }

        $adminResponse = $this->actingAs($admin)->get('/admin/settings');
        $adminResponse->assertOk();
        $this->assertStringNotContainsString('pagead2.googlesyndication.com/pagead/js/adsbygoogle.js', (string) $adminResponse->getContent());
        $this->assertStringNotContainsString('pagead2.googlesyndication.com', (string) $adminResponse->headers->get('Content-Security-Policy'));
    }

    public function test_emergency_disable_and_consent_gate_suppress_adsense_script(): void
    {
        $service = app(AdSenseService::class);
        $service->updateSettings([
            'publisher_id' => AdSenseService::DEFAULT_PUBLISHER_ID,
            'verification_enabled' => true,
            'emergency_disable' => true,
        ]);

        $emergencyResponse = $this->get('/');
        $emergencyResponse->assertOk();
        $this->assertStringNotContainsString('adsbygoogle.js', (string) $emergencyResponse->getContent());
        $this->assertStringNotContainsString('pagead2.googlesyndication.com', (string) $emergencyResponse->headers->get('Content-Security-Policy'));

        $service->updateSettings([
            'publisher_id' => AdSenseService::DEFAULT_PUBLISHER_ID,
            'verification_enabled' => true,
            'emergency_disable' => false,
            'consent_required' => true,
        ]);

        $withoutConsent = $this->get('/');
        $withoutConsent->assertOk();
        $this->assertStringNotContainsString('adsbygoogle.js', (string) $withoutConsent->getContent());

        $withConsent = $this->withCookie('oltag_ad_consent', 'granted')->get('/');
        $withConsent->assertOk();
        $this->assertStringContainsString('ca-pub-9067808309837795', (string) $withConsent->getContent());
    }

    public function test_google_adsense_crawlers_can_access_public_pages_and_ads_txt(): void
    {
        foreach ([
            'Mediapartners-Google/2.1',
            'AdsBot-Google (+http://www.google.com/adsbot.html)',
            'Google-Display-Ads-Bot',
            'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        ] as $crawlerUa) {
            $this->withHeaders(['User-Agent' => $crawlerUa])->get('/')->assertOk();
            $this->withHeaders(['User-Agent' => $crawlerUa])->get('/ads.txt')->assertOk();
        }
    }

    public function test_admin_can_update_adsense_controls_and_invalid_inputs_are_rejected(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);
        $this->actingAs($customer)
            ->post('/admin/settings/adsense', ['publisher_id' => AdSenseService::DEFAULT_PUBLISHER_ID])
            ->assertForbidden();

        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)
            ->post('/admin/settings/adsense', [
                'publisher_id' => 'ca-pub-invalid',
            ])
            ->assertSessionHasErrors('publisher_id');

        $this->actingAs($admin)
            ->post('/admin/settings/adsense', [
                'publisher_id' => AdSenseService::DEFAULT_PUBLISHER_ID,
                'verification_enabled' => true,
                'global_enabled' => false,
                'main_enabled' => false,
                'pdf_enabled' => false,
                'auto_ads_enabled' => false,
                'desktop_enabled' => true,
                'mobile_enabled' => false,
                'emergency_disable' => false,
                'consent_required' => false,
                'allowed_pages' => ['home', 'explore'],
                'slot_ids' => ['main_horizontal' => 'not-a-slot-id'],
            ])
            ->assertSessionHasErrors('slot_ids.main_horizontal');

        $this->actingAs($admin)
            ->post('/admin/settings/adsense', [
                'publisher_id' => AdSenseService::DEFAULT_PUBLISHER_ID,
                'verification_enabled' => true,
                'global_enabled' => false,
                'main_enabled' => false,
                'pdf_enabled' => false,
                'auto_ads_enabled' => false,
                'desktop_enabled' => true,
                'mobile_enabled' => false,
                'emergency_disable' => false,
                'consent_required' => false,
                'allowed_pages' => ['home', 'explore'],
                'slot_ids' => ['main_horizontal' => ''],
            ])
            ->assertRedirect();

        $saved = app(AdSenseService::class)->getSettings();
        $this->assertFalse($saved['mobile_enabled']);
        $this->assertSame(['home', 'explore'], $saved['allowed_pages']);
        $this->assertSame('', $saved['slot_ids']['main_horizontal']);
    }

    public function test_compliance_policy_pages_are_publicly_accessible_and_render_single_verification_script(): void
    {
        foreach (['/about', '/privacy-policy', '/terms', '/cookie-policy'] as $policyUri) {
            $response = $this->get($policyUri);
            $response->assertOk();
            $this->assertSame(
                1,
                substr_count((string) $response->getContent(), 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9067808309837795')
            );
        }
    }
}
