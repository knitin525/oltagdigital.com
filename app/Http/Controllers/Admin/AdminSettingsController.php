<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Services\AdSenseService;
use App\Services\GoogleDriveService;
use App\Services\TwoFactorAuthService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminSettingsController extends Controller
{
    public function index(Request $request, GoogleDriveService $drive, TwoFactorAuthService $twoFactor, AdSenseService $adSense): Response
    {
        $user = $request->user();
        $twoFactorEnabled = $user->hasTwoFactorEnabled();
        $twoFactorPending = ! $twoFactorEnabled && ! empty($user->two_factor_secret);

        return Inertia::render('Admin/Settings/Index', [
            'settings' => SiteSetting::getSupportSettings(),
            'adsense' => $adSense->getSettings(),
            'googleDrive' => [
                'configured' => $drive->isOAuthConfigured(),
                'connected' => $drive->isConnected(),
                'can_upload' => $drive->isConnected() && $drive->hasUploadScope(),
                'email' => $drive->getConnectedEmail(),
                'redirect_uri' => config('services.google_drive.redirect_uri'),
                'folder_id' => config('services.google_drive.folder_id'),
            ],
            'twoFactor' => [
                'enabled' => $twoFactorEnabled,
                'pending' => $twoFactorPending,
                'qr_svg' => $twoFactorPending ? $twoFactor->qrCodeSvg($user->email, (string) $user->two_factor_secret) : null,
                'secret' => $twoFactorPending ? (string) $user->two_factor_secret : null,
                'recovery_codes' => $twoFactorEnabled ? ($user->two_factor_recovery_codes ?? []) : [],
            ],
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'support_email' => ['required', 'email', 'max:255'],
            'support_phone' => ['nullable', 'string', 'max:50'],
            'support_whatsapp' => ['nullable', 'string', 'max:50'],
            'support_hours' => ['nullable', 'string', 'max:255'],
            'announcement_text' => ['nullable', 'string', 'max:500'],
            'refund_policy_summary' => ['nullable', 'string', 'max:2000'],
        ]);

        foreach ($validated as $key => $value) {
            SiteSetting::setValue($key, $value);
        }

        return back()->with('success', 'Support and storefront settings updated.');
    }

    public function updateAdSense(Request $request, AdSenseService $adSense): RedirectResponse
    {
        $validated = $request->validate([
            'publisher_id' => ['required', 'string', 'regex:/^ca-pub-\d{16}$/'],
            'verification_enabled' => ['boolean'],
            'global_enabled' => ['boolean'],
            'main_enabled' => ['boolean'],
            'pdf_enabled' => ['boolean'],
            'auto_ads_enabled' => ['boolean'],
            'desktop_enabled' => ['boolean'],
            'mobile_enabled' => ['boolean'],
            'emergency_disable' => ['boolean'],
            'consent_required' => ['boolean'],
            'allowed_pages' => ['nullable', 'array'],
            'allowed_pages.*' => ['string', 'in:'.implode(',', AdSenseService::AVAILABLE_MAIN_PAGES)],
            'slot_ids' => ['nullable', 'array'],
            'slot_ids.*' => ['nullable', 'string', 'regex:/^\d{6,15}$/'],
        ]);

        $adSense->updateSettings($validated);

        return back()->with('success', 'Google AdSense settings updated.');
    }
}
