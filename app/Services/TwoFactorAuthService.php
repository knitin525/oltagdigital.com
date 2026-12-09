<?php

namespace App\Services;

use App\Models\User;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorAuthService
{
    private Google2FA $google2fa;

    public function __construct()
    {
        $this->google2fa = new Google2FA;
    }

    public function generateSecretKey(): string
    {
        return $this->google2fa->generateSecretKey();
    }

    public function getOtpAuthUrl(string $email, string $secret): string
    {
        return $this->google2fa->getQRCodeUrl(
            config('app.name', 'Oltag Digital'),
            $email,
            $secret
        );
    }

    public function qrCodeSvg(string $email, string $secret): string
    {
        $renderer = new ImageRenderer(
            new RendererStyle(200, 1),
            new SvgImageBackEnd
        );

        return (new Writer($renderer))->writeString($this->getOtpAuthUrl($email, $secret));
    }

    public function verifyCode(string $secret, string $code): bool
    {
        $normalized = preg_replace('/\s+/', '', $code) ?? '';
        if ($normalized === '' || ! preg_match('/^\d{6}$/', $normalized)) {
            return false;
        }

        return (bool) $this->google2fa->verifyKey($secret, $normalized, 1);
    }

    /**
     * @return array<int, string>
     */
    public function generateRecoveryCodes(): array
    {
        $codes = [];
        for ($i = 0; $i < 8; $i++) {
            $codes[] = Str::upper(Str::random(4).'-'.Str::random(4));
        }

        return $codes;
    }

    public function consumeRecoveryCode(User $user, string $inputCode): bool
    {
        $normalized = strtoupper(trim($inputCode));
        if ($normalized === '') {
            return false;
        }

        $codes = $user->two_factor_recovery_codes ?? [];
        if (! is_array($codes) || $codes === []) {
            return false;
        }

        $matchedIndex = null;
        foreach ($codes as $index => $storedCode) {
            if (is_string($storedCode) && hash_equals(strtoupper($storedCode), $normalized)) {
                $matchedIndex = $index;
                break;
            }
        }

        if ($matchedIndex === null) {
            return false;
        }

        unset($codes[$matchedIndex]);
        $user->two_factor_recovery_codes = array_values($codes);
        $user->save();

        return true;
    }
}
