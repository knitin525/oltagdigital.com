<?php

namespace App\Http\Controllers;

use App\Models\CartItem;
use App\Models\User;
use App\Services\SecurityAuditService;
use App\Services\TwoFactorAuthService;
use App\Services\TurnstileService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class AuthController extends Controller
{
    public function showLogin(Request $request): Response
    {
        return Inertia::render('Auth/Login', [
            'redirect' => $request->query('redirect', '/dashboard'),
        ]);
    }

    public function showAdminLogin(): Response
    {
        return Inertia::render('Auth/AdminLogin');
    }

    public function adminLogin(
        Request $request,
        SecurityAuditService $audit,
        TurnstileService $turnstile
    ): RedirectResponse {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! $turnstile->verify($request)) {
            $audit->record('turnstile_failed', 'warning', $request, null, ['portal' => 'admin']);

            return back()->withErrors([
                'email' => 'Bot verification failed. Please complete the Turnstile check and try again.',
            ])->onlyInput('email');
        }

        $email = strtolower(trim($credentials['email']));
        $remember = $request->boolean('remember');
        $user = User::query()->where('email', $email)->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            $audit->handleFailedLogin($request, $email, true);

            return back()->withErrors([
                'email' => 'These credentials do not match our records.',
            ])->onlyInput('email');
        }

        if (! $user->isAdmin()) {
            $audit->record('non_admin_admin_login_blocked', 'warning', $request, $user, [
                'email' => $email,
            ], true);

            return back()->withErrors([
                'email' => 'Access denied: Customer accounts do not have Admin login permission. Please sign in at the User Panel instead.',
            ])->onlyInput('email');
        }

        if ($user->hasTwoFactorEnabled()) {
            $request->session()->put('two_factor', [
                'login_id' => $user->id,
                'remember' => $remember,
                'redirect' => '/admin',
                'old_session_id' => $request->session()->getId(),
                'expires_at' => now()->addMinutes(10)->timestamp,
            ]);
            $request->session()->regenerate();

            return redirect('/two-factor-challenge');
        }

        Auth::login($user, $remember);
        $request->session()->regenerate();
        $audit->handleAdminLoginSuccess($request, $user);

        return redirect('/admin');
    }

    public function login(
        Request $request,
        SecurityAuditService $audit,
        TurnstileService $turnstile
    ): RedirectResponse {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! $turnstile->verify($request)) {
            $audit->record('turnstile_failed', 'warning', $request, null, ['portal' => 'login']);

            return back()->withErrors([
                'email' => 'Bot verification failed. Please complete the Turnstile check and try again.',
            ])->onlyInput('email');
        }

        $oldSessionId = $request->session()->getId();
        $email = strtolower(trim($credentials['email']));
        $remember = $request->boolean('remember');
        $redirect = is_string($request->input('redirect')) ? $request->input('redirect') : null;

        $user = User::query()->where('email', $email)->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            $audit->handleFailedLogin($request, $email, is_string($redirect) && str_starts_with($redirect, '/admin'));

            return back()->withErrors([
                'email' => 'These credentials do not match our records.',
            ])->onlyInput('email');
        }

        if ($redirect !== null && str_starts_with($redirect, '/admin') && ! $user->isAdmin()) {
            $audit->record('non_admin_admin_login_blocked', 'warning', $request, $user, [
                'email' => $email,
                'redirect' => $redirect,
            ], true);

            return back()->withErrors([
                'email' => 'Access denied: Customer accounts do not have Admin login permission.',
            ])->onlyInput('email');
        }

        if ($user->isAdmin() && $user->hasTwoFactorEnabled()) {
            $request->session()->put('two_factor', [
                'login_id' => $user->id,
                'remember' => $remember,
                'redirect' => $redirect,
                'old_session_id' => $oldSessionId,
                'expires_at' => now()->addMinutes(10)->timestamp,
            ]);
            $request->session()->regenerate();

            return redirect('/two-factor-challenge');
        }

        Auth::login($user, $remember);
        $request->session()->regenerate();
        $this->mergeGuestCart($oldSessionId, $user);

        if ($user->isAdmin()) {
            $audit->handleAdminLoginSuccess($request, $user);
        }

        if ($this->isSafeLocalRedirect($redirect)) {
            return redirect($redirect);
        }

        return redirect()->intended($user->isAdmin() ? '/admin' : '/dashboard');
    }

    public function showTwoFactorChallenge(Request $request): Response|RedirectResponse
    {
        $pending = $request->session()->get('two_factor');
        if (! is_array($pending) || empty($pending['login_id']) || ($pending['expires_at'] ?? 0) < now()->timestamp) {
            $request->session()->forget('two_factor');

            return redirect('/login')->with('error', 'Please sign in again to verify your authenticator code.');
        }

        return Inertia::render('Auth/TwoFactorChallenge');
    }

    public function verifyTwoFactorChallenge(
        Request $request,
        TwoFactorAuthService $twoFactor,
        SecurityAuditService $audit
    ): RedirectResponse {
        $validated = $request->validate([
            'code' => ['nullable', 'string'],
            'recovery_code' => ['nullable', 'string'],
        ]);

        $pending = $request->session()->get('two_factor');
        if (! is_array($pending) || empty($pending['login_id']) || ($pending['expires_at'] ?? 0) < now()->timestamp) {
            $request->session()->forget('two_factor');

            return redirect('/login')->with('error', 'Two-factor session expired. Please sign in again.');
        }

        $user = User::query()->find($pending['login_id']);
        if (! $user || ! $user->hasTwoFactorEnabled()) {
            $request->session()->forget('two_factor');

            return redirect('/login')->with('error', 'Unable to verify account. Please sign in again.');
        }

        $code = trim((string) ($validated['code'] ?? ''));
        $recoveryCode = trim((string) ($validated['recovery_code'] ?? ''));

        if ($code === '' && $recoveryCode === '') {
            return back()->withErrors([
                'code' => 'Enter the 6-digit code from your Authenticator app or a recovery code.',
            ]);
        }

        $verified = false;
        $usedRecovery = false;
        if ($code !== '') {
            $verified = $twoFactor->verifyCode((string) $user->two_factor_secret, $code);
        } elseif ($recoveryCode !== '') {
            $verified = $twoFactor->consumeRecoveryCode($user, $recoveryCode);
            $usedRecovery = $verified;
        }

        if (! $verified) {
            $audit->record('2fa_failed', 'warning', $request, $user, [
                'email' => $user->email,
            ], true);

            return back()->withErrors([
                'code' => 'Invalid authenticator code or recovery code.',
            ]);
        }

        $remember = (bool) ($pending['remember'] ?? false);
        $redirect = is_string($pending['redirect'] ?? null) ? $pending['redirect'] : null;
        $oldSessionId = (string) ($pending['old_session_id'] ?? '');

        $request->session()->forget('two_factor');
        Auth::login($user, $remember);
        $request->session()->regenerate();

        if ($oldSessionId !== '') {
            $this->mergeGuestCart($oldSessionId, $user);
        }

        if ($usedRecovery) {
            $audit->record('admin_2fa_recovery_code_used', 'warning', $request, $user, [
                'remaining_codes' => count($user->two_factor_recovery_codes ?? []),
            ], true);
        }

        if ($user->isAdmin()) {
            $audit->handleAdminLoginSuccess($request, $user);
        }

        if ($this->isSafeLocalRedirect($redirect)) {
            return redirect($redirect);
        }

        return redirect()->intended($user->isAdmin() ? '/admin' : '/dashboard');
    }

    public function showRegister(Request $request): Response
    {
        return Inertia::render('Auth/Register', [
            'redirect' => $request->query('redirect', '/dashboard'),
        ]);
    }

    public function register(
        Request $request,
        SecurityAuditService $audit,
        TurnstileService $turnstile
    ): RedirectResponse {
        if (! $turnstile->verify($request)) {
            $audit->record('turnstile_failed', 'warning', $request, null, ['portal' => 'register']);

            return back()->withErrors([
                'email' => 'Bot verification failed. Please complete the Turnstile check and try again.',
            ])->onlyInput('name', 'email');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $oldSessionId = $request->session()->getId();

        $user = User::create([
            'name' => trim($validated['name']),
            'email' => strtolower(trim($validated['email'])),
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
            'role' => 'customer',
        ]);

        Auth::login($user);
        $request->session()->regenerate();
        $this->mergeGuestCart($oldSessionId, $user);

        $redirect = is_string($request->input('redirect')) ? $request->input('redirect') : null;
        if ($this->isSafeLocalRedirect($redirect) && ! str_starts_with($redirect, '/admin')) {
            return redirect($redirect);
        }

        return redirect('/dashboard')->with('success', 'Welcome to Oltag Digital!');
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }

    private function isSafeLocalRedirect(?string $url): bool
    {
        if ($url === null || $url === '') {
            return false;
        }

        return str_starts_with($url, '/')
            && ! str_starts_with($url, '//')
            && ! str_contains($url, '\\')
            && ! preg_match('/[\r\n\0]/', $url);
    }

    private function mergeGuestCart(string $oldSessionId, User $user): void
    {
        $guestItems = CartItem::query()->where('session_id', $oldSessionId)->get();
        foreach ($guestItems as $item) {
            $exists = CartItem::query()
                ->where('user_id', $user->id)
                ->where('item_type', $item->item_type)
                ->where('item_id', $item->item_id)
                ->exists();

            if ($exists) {
                $item->delete();
            } else {
                $item->update([
                    'user_id' => $user->id,
                    'session_id' => null,
                ]);
            }
        }
    }
}
