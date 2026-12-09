<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\SecurityAuditService;
use App\Services\TwoFactorAuthService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AdminTwoFactorController extends Controller
{
    public function enable(Request $request, TwoFactorAuthService $twoFactor): RedirectResponse
    {
        $user = $request->user();

        if ($user->hasTwoFactorEnabled()) {
            return back()->with('info', 'Authenticator 2-Step Verification is already enabled.');
        }

        $user->two_factor_secret = $twoFactor->generateSecretKey();
        $user->two_factor_recovery_codes = null;
        $user->two_factor_confirmed_at = null;
        $user->save();

        return back()->with('info', 'Scan the QR code in Google Authenticator or Authy, then enter the 6-digit code to activate 2-Step Verification.');
    }

    public function confirm(Request $request, TwoFactorAuthService $twoFactor): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string'],
        ]);

        $user = $request->user();
        if (empty($user->two_factor_secret)) {
            return back()->withErrors([
                'two_factor_code' => 'Click Enable Authenticator 2FA first to generate a setup QR code.',
            ]);
        }

        if (! $twoFactor->verifyCode($user->two_factor_secret, $validated['code'])) {
            return back()->withErrors([
                'two_factor_code' => 'The 6-digit authenticator code is invalid or expired. Please try the current code.',
            ]);
        }

        $user->two_factor_confirmed_at = now();
        $user->two_factor_recovery_codes = $twoFactor->generateRecoveryCodes();
        $user->save();
        app(SecurityAuditService::class)->record('admin_2fa_enabled', 'info', $request, $user);

        return back()->with('success', 'Admin 2-Step Verification (Authenticator App) is now active! Save your recovery codes below.');
    }

    public function regenerateRecoveryCodes(Request $request, TwoFactorAuthService $twoFactor): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
        ]);

        $user = $request->user();
        if (! Hash::check($validated['current_password'], $user->password)) {
            return back()->withErrors([
                'two_factor_password' => 'Your current password is incorrect.',
            ]);
        }

        if (! $user->hasTwoFactorEnabled()) {
            return back()->with('error', 'Enable 2-Step Verification before generating recovery codes.');
        }

        $user->two_factor_recovery_codes = $twoFactor->generateRecoveryCodes();
        $user->save();

        return back()->with('success', 'New recovery codes generated. Previous recovery codes are no longer valid.');
    }

    public function disable(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
        ]);

        $user = $request->user();
        if (! Hash::check($validated['current_password'], $user->password)) {
            return back()->withErrors([
                'two_factor_password' => 'Your current password is incorrect.',
            ]);
        }

        $user->two_factor_secret = null;
        $user->two_factor_recovery_codes = null;
        $user->two_factor_confirmed_at = null;
        $user->save();
        app(SecurityAuditService::class)->record('admin_2fa_disabled', 'warning', $request, $user, [], true);

        return back()->with('info', 'Admin 2-Step Verification has been disabled.');
    }
}
