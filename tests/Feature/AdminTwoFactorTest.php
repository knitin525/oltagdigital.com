<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class AdminTwoFactorTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_enroll_confirm_and_authenticate_with_totp_and_recovery_codes(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
            'email' => 'admin2fa@oltagdigital.test',
            'password' => Hash::make('StrongPass123!'),
        ]);

        // 1. Enable 2FA (pending scan)
        $this->actingAs($admin)
            ->post('/admin/settings/two-factor/enable')
            ->assertRedirect();

        $admin->refresh();
        $this->assertNotNull($admin->two_factor_secret);
        $this->assertNull($admin->two_factor_confirmed_at);
        $this->assertFalse($admin->hasTwoFactorEnabled());

        // 2. Invalid code cannot confirm 2FA
        $this->actingAs($admin)
            ->post('/admin/settings/two-factor/confirm', ['code' => '000000'])
            ->assertSessionHasErrors('two_factor_code');

        $this->assertFalse($admin->fresh()->hasTwoFactorEnabled());

        // 3. Valid TOTP code confirms 2FA and creates 8 recovery codes
        $google2fa = new Google2FA;
        $validOtp = $google2fa->getCurrentOtp((string) $admin->two_factor_secret);

        $this->actingAs($admin)
            ->post('/admin/settings/two-factor/confirm', ['code' => $validOtp])
            ->assertRedirect()
            ->assertSessionHasNoErrors();

        $admin->refresh();
        $this->assertTrue($admin->hasTwoFactorEnabled());
        $this->assertCount(8, $admin->two_factor_recovery_codes);

        // Log out
        $this->actingAs($admin)->post('/logout')->assertRedirect('/');
        $this->assertGuest();

        // 4. Logging in with email + password stops at /two-factor-challenge (not authenticated yet)
        $this->post('/login', [
            'email' => 'admin2fa@oltagdigital.test',
            'password' => 'StrongPass123!',
        ])->assertRedirect('/two-factor-challenge');

        $this->assertGuest();
        $this->get('/admin')->assertRedirect('/login');

        // 5. Wrong code on challenge fails
        $this->post('/two-factor-challenge', ['code' => '000000'])
            ->assertSessionHasErrors('code');
        $this->assertGuest();

        // 6. Valid TOTP code completes login to /admin
        $validLoginOtp = $google2fa->getCurrentOtp((string) $admin->two_factor_secret);
        $this->post('/two-factor-challenge', ['code' => $validLoginOtp])
            ->assertRedirect('/admin');

        $this->assertAuthenticatedAs($admin);

        // 7. Log out and verify single-use recovery code works once and cannot be reused
        $this->post('/logout');
        $this->assertGuest();

        $recoveryCode = $admin->two_factor_recovery_codes[0];
        $this->post('/login', [
            'email' => 'admin2fa@oltagdigital.test',
            'password' => 'StrongPass123!',
        ])->assertRedirect('/two-factor-challenge');

        $this->post('/two-factor-challenge', ['recovery_code' => $recoveryCode])
            ->assertRedirect('/admin');
        $this->assertAuthenticatedAs($admin);

        $admin->refresh();
        $this->assertCount(7, $admin->two_factor_recovery_codes);
        $this->assertNotContains($recoveryCode, $admin->two_factor_recovery_codes);

        // 8. Disabling 2FA requires correct password
        $this->post('/admin/settings/two-factor/disable', ['current_password' => 'wrong'])
            ->assertSessionHasErrors('two_factor_password');
        $this->assertTrue($admin->fresh()->hasTwoFactorEnabled());

        $this->post('/admin/settings/two-factor/disable', ['current_password' => 'StrongPass123!'])
            ->assertRedirect();
        $this->assertFalse($admin->fresh()->hasTwoFactorEnabled());
    }
}
