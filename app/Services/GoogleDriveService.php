<?php

namespace App\Services;

use App\Models\SiteSetting;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GoogleDriveService
{
    public function isOAuthConfigured(): bool
    {
        return ! empty(config('services.google_drive.client_id'))
            && ! empty(config('services.google_drive.client_secret'));
    }

    public function isConnected(): bool
    {
        return ! empty(SiteSetting::getValue('google_drive_refresh_token'))
            || ! empty(SiteSetting::getValue('google_drive_access_token'));
    }

    public function getConnectedEmail(): ?string
    {
        return SiteSetting::getValue('google_drive_email');
    }

    public function getAuthorizationUrl(string $state): string
    {
        $query = http_build_query([
            'client_id' => config('services.google_drive.client_id'),
            'redirect_uri' => config('services.google_drive.redirect_uri'),
            'response_type' => 'code',
            'scope' => 'https://www.googleapis.com/auth/drive.readonly https://www.googleapis.com/auth/userinfo.email',
            'access_type' => 'offline',
            'prompt' => 'consent',
            'state' => $state,
        ]);

        return 'https://accounts.google.com/o/oauth2/v2/auth?'.$query;
    }

    public function exchangeCodeForTokens(string $code): void
    {
        $response = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'code' => $code,
            'client_id' => config('services.google_drive.client_id'),
            'client_secret' => config('services.google_drive.client_secret'),
            'redirect_uri' => config('services.google_drive.redirect_uri'),
            'grant_type' => 'authorization_code',
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Google OAuth token exchange failed: '.$response->body());
        }

        $data = $response->json();
        $grantedScopes = array_filter(explode(' ', (string) ($data['scope'] ?? '')));
        if ($grantedScopes !== []
            && ! in_array('https://www.googleapis.com/auth/drive.readonly', $grantedScopes, true)
            && ! in_array('https://www.googleapis.com/auth/drive', $grantedScopes, true)
        ) {
            $this->disconnect();
            throw new RuntimeException(
                'Google Drive permission was not granted. Please reconnect and check the "See and download all your Google Drive files" checkbox on Google\'s consent screen.'
            );
        }

        $accessToken = $data['access_token'] ?? null;
        $refreshToken = $data['refresh_token'] ?? null;
        $expiresIn = (int) ($data['expires_in'] ?? 3600);

        if ($accessToken) {
            SiteSetting::setValue('google_drive_access_token', $accessToken);
            SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + $expiresIn - 60));
        }
        if ($refreshToken) {
            SiteSetting::setValue('google_drive_refresh_token', $refreshToken);
        }

        if ($accessToken) {
            $userInfo = Http::withToken($accessToken)->get('https://www.googleapis.com/oauth2/v2/userinfo');
            if ($userInfo->successful() && ! empty($userInfo->json('email'))) {
                SiteSetting::setValue('google_drive_email', $userInfo->json('email'));
            }
        }
    }

    public function disconnect(): void
    {
        SiteSetting::setValue('google_drive_access_token', null);
        SiteSetting::setValue('google_drive_refresh_token', null);
        SiteSetting::setValue('google_drive_token_expires_at', null);
        SiteSetting::setValue('google_drive_email', null);
    }

    public function getValidAccessToken(): string
    {
        $accessToken = SiteSetting::getValue('google_drive_access_token');
        $expiresAt = (int) (SiteSetting::getValue('google_drive_token_expires_at') ?? 0);

        if ($accessToken && ($expiresAt === 0 || $expiresAt > time())) {
            return $accessToken;
        }

        $refreshToken = SiteSetting::getValue('google_drive_refresh_token');
        if (! $refreshToken) {
            throw new RuntimeException('Google Drive is not connected.');
        }

        $response = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'client_id' => config('services.google_drive.client_id'),
            'client_secret' => config('services.google_drive.client_secret'),
            'refresh_token' => $refreshToken,
            'grant_type' => 'refresh_token',
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Failed to refresh Google Drive token: '.$response->body());
        }

        $data = $response->json();
        $newToken = $data['access_token'] ?? throw new RuntimeException('No access_token in refresh response.');
        $expiresIn = (int) ($data['expires_in'] ?? 3600);

        SiteSetting::setValue('google_drive_access_token', $newToken);
        SiteSetting::setValue('google_drive_token_expires_at', (string) (time() + $expiresIn - 60));

        return $newToken;
    }

    public function listFiles(?string $query = null): array
    {
        $token = $this->getValidAccessToken();
        $folderId = config('services.google_drive.folder_id');

        $qParts = ['trashed = false', "mimeType != 'application/vnd.google-apps.folder'"];
        if (! empty($folderId)) {
            $qParts[] = "'{$folderId}' in parents";
        }
        if ($query !== null && trim($query) !== '') {
            $escaped = str_replace("'", "\\'", trim($query));
            $qParts[] = "name contains '{$escaped}'";
        }

        $response = Http::withToken($token)->get('https://www.googleapis.com/drive/v3/files', [
            'q' => implode(' and ', $qParts),
            'pageSize' => 30,
            'fields' => 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
            'orderBy' => 'modifiedTime desc',
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Unable to list Google Drive files: '.$response->body());
        }

        return $response->json('files', []);
    }

    public function getFileMetadata(string $fileId): array
    {
        $token = $this->getValidAccessToken();
        $response = Http::withToken($token)->get("https://www.googleapis.com/drive/v3/files/{$fileId}", [
            'fields' => 'id,name,mimeType,size,webViewLink',
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Unable to read Google Drive file metadata: '.$response->body());
        }

        return $response->json();
    }

    public function downloadFileBody(string $fileId): string
    {
        $token = $this->getValidAccessToken();
        $response = Http::withToken($token)->get("https://www.googleapis.com/drive/v3/files/{$fileId}", [
            'alt' => 'media',
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Unable to download file from Google Drive.');
        }

        return $response->body();
    }

    /**
     * Extract a Google Drive File ID from a Drive URL or raw ID string.
     */
    public static function extractFileId(string $input): ?string
    {
        $trimmed = trim($input);
        if ($trimmed === '') {
            return null;
        }

        if (preg_match('~/d/([a-zA-Z0-9_-]{10,})~', $trimmed, $matches)) {
            return $matches[1];
        }

        if (preg_match('~[?&]id=([a-zA-Z0-9_-]{10,})~', $trimmed, $matches)) {
            return $matches[1];
        }

        if (preg_match('/^[a-zA-Z0-9_-]{10,}$/', $trimmed)) {
            return $trimmed;
        }

        return null;
    }
}
