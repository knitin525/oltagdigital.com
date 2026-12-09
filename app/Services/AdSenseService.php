<?php

namespace App\Services;

use App\Models\SiteSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class AdSenseService
{
    public const DEFAULT_PUBLISHER_ID = 'ca-pub-9067808309837795';

    public const ADS_TXT_ENTRY = 'google.com, pub-9067808309837795, DIRECT, f08c47fec0942fa0';

    public const AVAILABLE_MAIN_PAGES = [
        'home',
        'explore',
        'categories',
        'bundles',
        'product_detail',
        'support',
    ];

    public const DEFAULT_SLOT_IDS = [
        'main_horizontal' => '',
        'pdf_home_top' => '',
        'pdf_home_bottom' => '',
        'pdf_blog_horizontal' => '',
        'pdf_tool_footer' => '',
    ];

    private const PRIVATE_ROUTE_PATTERNS = [
        'admin',
        'admin/*',
        'login',
        'register',
        'forgot-password',
        'reset-password/*',
        'password/*',
        'two-factor-challenge',
        'dashboard',
        'user',
        'user/*',
        'my-downloads',
        'checkout',
        'checkout/*',
        'cart',
        'cart/*',
        'orders/*',
        'downloads/*',
        'impersonation/*',
        'wishlist',
        'webhooks/*',
        'up',
    ];

    /**
     * Retrieve merged Google AdSense settings from SiteSetting and config defaults.
     *
     * @return array<string, mixed>
     */
    public function getSettings(): array
    {
        $defaults = [
            'publisher_id' => $this->sanitizePublisherId((string) config('services.adsense.publisher_id', self::DEFAULT_PUBLISHER_ID)),
            'verification_enabled' => (bool) config('services.adsense.verification_enabled', true),
            'global_enabled' => (bool) config('services.adsense.ads_enabled', false),
            'main_enabled' => false,
            'pdf_enabled' => false,
            'auto_ads_enabled' => (bool) config('services.adsense.auto_ads_enabled', false),
            'desktop_enabled' => true,
            'mobile_enabled' => true,
            'emergency_disable' => (bool) config('services.adsense.emergency_disable', false),
            'consent_required' => false,
            'allowed_pages' => self::AVAILABLE_MAIN_PAGES,
            'slot_ids' => self::DEFAULT_SLOT_IDS,
        ];

        if (! Schema::hasTable('site_settings')) {
            return $defaults;
        }

        $allowedPagesRaw = SiteSetting::getValue('adsense_allowed_pages');
        $allowedPages = $defaults['allowed_pages'];
        if (is_string($allowedPagesRaw) && $allowedPagesRaw !== '') {
            $decodedPages = json_decode($allowedPagesRaw, true);
            if (is_array($decodedPages)) {
                $allowedPages = array_values(array_intersect(self::AVAILABLE_MAIN_PAGES, $decodedPages));
            }
        }

        $slotIdsRaw = SiteSetting::getValue('adsense_slot_ids');
        $slotIds = $defaults['slot_ids'];
        if (is_string($slotIdsRaw) && $slotIdsRaw !== '') {
            $decodedSlots = json_decode($slotIdsRaw, true);
            if (is_array($decodedSlots)) {
                foreach (self::DEFAULT_SLOT_IDS as $key => $fallback) {
                    $candidate = trim((string) ($decodedSlots[$key] ?? $fallback));
                    $slotIds[$key] = preg_match('/^\d{6,15}$/', $candidate) === 1 ? $candidate : '';
                }
            }
        }

        return [
            'publisher_id' => $this->sanitizePublisherId(
                (string) SiteSetting::getValue('adsense_publisher_id', $defaults['publisher_id'])
            ),
            'verification_enabled' => $this->toBool(
                SiteSetting::getValue('adsense_verification_enabled'),
                $defaults['verification_enabled']
            ),
            'global_enabled' => $this->toBool(
                SiteSetting::getValue('adsense_global_enabled'),
                $defaults['global_enabled']
            ),
            'main_enabled' => $this->toBool(
                SiteSetting::getValue('adsense_main_enabled'),
                $defaults['main_enabled']
            ),
            'pdf_enabled' => $this->toBool(
                SiteSetting::getValue('adsense_pdf_enabled'),
                $defaults['pdf_enabled']
            ),
            'auto_ads_enabled' => $this->toBool(
                SiteSetting::getValue('adsense_auto_ads_enabled'),
                $defaults['auto_ads_enabled']
            ),
            'desktop_enabled' => $this->toBool(
                SiteSetting::getValue('adsense_desktop_enabled'),
                $defaults['desktop_enabled']
            ),
            'mobile_enabled' => $this->toBool(
                SiteSetting::getValue('adsense_mobile_enabled'),
                $defaults['mobile_enabled']
            ),
            'emergency_disable' => $this->toBool(
                SiteSetting::getValue('adsense_emergency_disable'),
                $defaults['emergency_disable']
            ),
            'consent_required' => $this->toBool(
                SiteSetting::getValue('adsense_consent_required'),
                $defaults['consent_required']
            ),
            'allowed_pages' => $allowedPages,
            'slot_ids' => $slotIds,
        ];
    }

    /**
     * Persist validated Google AdSense settings.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateSettings(array $data): void
    {
        SiteSetting::setValue('adsense_publisher_id', $this->sanitizePublisherId((string) ($data['publisher_id'] ?? self::DEFAULT_PUBLISHER_ID)));
        SiteSetting::setValue('adsense_verification_enabled', ! empty($data['verification_enabled']) ? '1' : '0');
        SiteSetting::setValue('adsense_global_enabled', ! empty($data['global_enabled']) ? '1' : '0');
        SiteSetting::setValue('adsense_main_enabled', ! empty($data['main_enabled']) ? '1' : '0');
        SiteSetting::setValue('adsense_pdf_enabled', ! empty($data['pdf_enabled']) ? '1' : '0');
        SiteSetting::setValue('adsense_auto_ads_enabled', ! empty($data['auto_ads_enabled']) ? '1' : '0');
        SiteSetting::setValue('adsense_desktop_enabled', ! empty($data['desktop_enabled']) ? '1' : '0');
        SiteSetting::setValue('adsense_mobile_enabled', ! empty($data['mobile_enabled']) ? '1' : '0');
        SiteSetting::setValue('adsense_emergency_disable', ! empty($data['emergency_disable']) ? '1' : '0');
        SiteSetting::setValue('adsense_consent_required', ! empty($data['consent_required']) ? '1' : '0');

        $allowedPages = array_values(array_intersect(
            self::AVAILABLE_MAIN_PAGES,
            is_array($data['allowed_pages'] ?? null) ? $data['allowed_pages'] : []
        ));
        SiteSetting::setValue('adsense_allowed_pages', json_encode($allowedPages) ?: '[]');

        $cleanSlots = self::DEFAULT_SLOT_IDS;
        $incomingSlots = is_array($data['slot_ids'] ?? null) ? $data['slot_ids'] : [];
        foreach (self::DEFAULT_SLOT_IDS as $key => $fallback) {
            $candidate = trim((string) ($incomingSlots[$key] ?? $fallback));
            $cleanSlots[$key] = preg_match('/^\d{6,15}$/', $candidate) === 1 ? $candidate : '';
        }
        SiteSetting::setValue('adsense_slot_ids', json_encode($cleanSlots) ?: '{}');
    }

    /**
     * Check whether the current request is a public storefront document eligible for AdSense verification.
     */
    public function isPublicStorefrontRequest(Request $request): bool
    {
        if (! $request->isMethod('GET')) {
            return false;
        }

        if ($request->is('ads.txt', 'robots.txt', 'sitemap.xml')) {
            return false;
        }

        return ! $request->is(...self::PRIVATE_ROUTE_PATTERNS);
    }

    /**
     * Determine whether the global AdSense verification script should be rendered on this request.
     */
    public function shouldLoadVerificationScript(Request $request): bool
    {
        $settings = $this->getSettings();

        if ($settings['emergency_disable']) {
            return false;
        }

        if (! $settings['verification_enabled'] && ! ($settings['global_enabled'] && $settings['main_enabled'])) {
            return false;
        }

        if (! $this->isPublicStorefrontRequest($request)) {
            return false;
        }

        if ($settings['consent_required'] && $request->cookie('oltag_ad_consent') !== 'granted') {
            return false;
        }

        return true;
    }

    /**
     * Sanitize Publisher ID to enforce exact Google AdSense ca-pub format.
     */
    private function sanitizePublisherId(string $publisherId): string
    {
        $trimmed = trim($publisherId);

        if (preg_match('/^ca-pub-\d{16}$/', $trimmed) === 1) {
            return $trimmed;
        }

        return self::DEFAULT_PUBLISHER_ID;
    }

    private function toBool(?string $value, bool $default): bool
    {
        if ($value === null || $value === '') {
            return $default;
        }

        return filter_var($value, FILTER_VALIDATE_BOOL);
    }
}
