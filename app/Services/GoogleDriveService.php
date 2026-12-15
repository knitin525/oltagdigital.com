<?php

namespace App\Services;

use App\Models\Product;
use App\Models\SiteSetting;
use Illuminate\Http\Client\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Psr\Http\Message\StreamInterface;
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

    public function hasUploadScope(): bool
    {
        $raw = (string) SiteSetting::getValue('google_drive_scopes', '');
        $scopes = array_filter(explode(' ', $raw));

        return in_array('https://www.googleapis.com/auth/drive', $scopes, true)
            || in_array('https://www.googleapis.com/auth/drive.file', $scopes, true);
    }

    public function getAuthorizationUrl(string $state): string
    {
        $query = http_build_query([
            'client_id' => config('services.google_drive.client_id'),
            'redirect_uri' => config('services.google_drive.redirect_uri'),
            'response_type' => 'code',
            'scope' => 'https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/userinfo.email',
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

        SiteSetting::setValue('google_drive_scopes', implode(' ', $grantedScopes));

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
        SiteSetting::setValue('google_drive_scopes', null);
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

    /**
     * List subfolders inside the configured Google Drive root folder.
     *
     * @return array<int, array{id: string, name: string, webViewLink?: string}>
     */
    public function listFolders(?string $parentFolderId = null): array
    {
        $token = $this->getValidAccessToken();
        $folderId = $parentFolderId !== null
            ? ($parentFolderId === 'root' ? 'root' : $this->resolveConfiguredFolderId($parentFolderId))
            : $this->resolveConfiguredFolderId();

        if ($folderId !== '') {
            $response = $this->querySubfolders($token, $folderId);
            if ($response->successful()) {
                return $response->json('files', []);
            }

            if ($response->status() !== 404 || $parentFolderId !== null) {
                throw new RuntimeException('Unable to list Google Drive folders: '.$response->body());
            }
        }

        // Fallback when GOOGLE_DRIVE_FOLDER_ID is unset, invalid (e.g. "."), or 404s:
        // look up the "oltag assets" folder by name, or list root-level folders.
        $fallbackParentId = $this->findOltagAssetsFolderId($token) ?? 'root';
        $fallbackResponse = $this->querySubfolders($token, $fallbackParentId);

        if (! $fallbackResponse->successful()) {
            throw new RuntimeException('Unable to list Google Drive folders: '.$fallbackResponse->body());
        }

        return $fallbackResponse->json('files', []);
    }

    /**
     * Browse a Google Drive folder (including nested subfolders, files, and breadcrumbs).
     *
     * @return array{
     *     rootFolder: array{id: string, name: string},
     *     currentFolder: array{id: string, name: string},
     *     breadcrumbs: array<int, array{id: string, name: string}>,
     *     folders: array<int, array<string, mixed>>,
     *     files: array<int, array<string, mixed>>
     * }
     */
    public function browseFolder(?string $folderId = null, ?string $query = null): array
    {
        $token = $this->getValidAccessToken();
        $configuredId = $this->resolveConfiguredFolderId();
        $defaultRootId = $configuredId !== '' ? $configuredId : ($this->findOltagAssetsFolderId($token) ?? 'root');

        $requested = trim((string) ($folderId ?? ''));
        if ($requested === 'root') {
            $targetId = 'root';
        } elseif ($requested !== '') {
            $this->assertValidDriveId($requested);
            $targetId = $requested;
        } else {
            $targetId = $defaultRootId;
        }

        $trimmedQuery = trim((string) ($query ?? ''));

        if ($trimmedQuery !== '') {
            $escaped = str_replace("'", "\\'", $trimmedQuery);
            $folderRes = Http::withToken($token)->get('https://www.googleapis.com/drive/v3/files', [
                'q' => "trashed = false and mimeType = 'application/vnd.google-apps.folder' and name contains '{$escaped}'",
                'pageSize' => 40,
                'fields' => 'files(id,name,mimeType,modifiedTime,webViewLink,parents)',
                'orderBy' => 'name',
            ]);
            $fileRes = Http::withToken($token)->get('https://www.googleapis.com/drive/v3/files', [
                'q' => "trashed = false and mimeType != 'application/vnd.google-apps.folder' and name contains '{$escaped}'",
                'pageSize' => 60,
                'fields' => 'files(id,name,mimeType,size,modifiedTime,webViewLink,parents)',
                'orderBy' => 'modifiedTime desc',
            ]);

            if (! $folderRes->successful() || ! $fileRes->successful()) {
                $err = ! $fileRes->successful() ? $fileRes->body() : $folderRes->body();
                throw new RuntimeException('Unable to search Google Drive: '.$err);
            }

            $breadcrumbs = $this->buildFolderBreadcrumbs($token, $targetId, $defaultRootId);
            $current = $breadcrumbs[count($breadcrumbs) - 1] ?? ['id' => $targetId, 'name' => 'Google Drive'];

            return [
                'rootFolder' => ['id' => $defaultRootId, 'name' => $defaultRootId === 'root' ? 'My Drive' : ($breadcrumbs[0]['name'] ?? 'Drive Root')],
                'currentFolder' => $current,
                'breadcrumbs' => $breadcrumbs,
                'folders' => $folderRes->json('files', []),
                'files' => $fileRes->json('files', []),
            ];
        }

        $foldersRes = $this->querySubfolders($token, $targetId);
        if ($foldersRes->status() === 404 && $requested === '') {
            $fallbackId = $this->findOltagAssetsFolderId($token) ?? 'root';
            if ($fallbackId !== $targetId) {
                $targetId = $fallbackId;
                $defaultRootId = $fallbackId;
                $foldersRes = $this->querySubfolders($token, $targetId);
            }
        }

        if (! $foldersRes->successful()) {
            throw new RuntimeException('Unable to list Google Drive folders: '.$foldersRes->body());
        }

        $filesRes = Http::withToken($token)->get('https://www.googleapis.com/drive/v3/files', [
            'q' => "trashed = false and mimeType != 'application/vnd.google-apps.folder' and '{$targetId}' in parents",
            'pageSize' => 100,
            'fields' => 'files(id,name,mimeType,size,modifiedTime,webViewLink,parents)',
            'orderBy' => 'name',
        ]);

        if (! $filesRes->successful()) {
            throw new RuntimeException('Unable to list Google Drive files: '.$filesRes->body());
        }

        $breadcrumbs = $this->buildFolderBreadcrumbs($token, $targetId, $defaultRootId);
        $current = $breadcrumbs[count($breadcrumbs) - 1] ?? ['id' => $targetId, 'name' => 'Google Drive'];

        return [
            'rootFolder' => ['id' => $defaultRootId, 'name' => $defaultRootId === 'root' ? 'My Drive' : ($breadcrumbs[0]['name'] ?? 'Drive Root')],
            'currentFolder' => $current,
            'breadcrumbs' => $breadcrumbs,
            'folders' => $foldersRes->json('files', []),
            'files' => $filesRes->json('files', []),
        ];
    }

    public function listFiles(?string $query = null): array
    {
        $token = $this->getValidAccessToken();
        $folderId = $this->resolveConfiguredFolderId();
        if ($folderId === '') {
            $folderId = $this->findOltagAssetsFolderId($token) ?? '';
        }

        $qParts = ['trashed = false', "mimeType != 'application/vnd.google-apps.folder'"];
        $folderNameById = [];

        if ($folderId !== '') {
            $parentIds = [$folderId];
            try {
                foreach ($this->listFolders() as $folder) {
                    if (! empty($folder['id'])) {
                        $parentIds[] = $folder['id'];
                        $folderNameById[$folder['id']] = (string) ($folder['name'] ?? '');
                    }
                }
            } catch (\Throwable) {
                // Fallback to listing only root folder if subfolder lookup fails
            }

            $parentClauses = array_map(
                fn (string $id): string => "'{$id}' in parents",
                array_unique($parentIds)
            );
            $qParts[] = '('.implode(' or ', $parentClauses).')';
        }

        if ($query !== null && trim($query) !== '') {
            $escaped = str_replace("'", "\\'", trim($query));
            $qParts[] = "name contains '{$escaped}'";
        }

        $response = Http::withToken($token)->get('https://www.googleapis.com/drive/v3/files', [
            'q' => implode(' and ', $qParts),
            'pageSize' => 50,
            'fields' => 'files(id,name,mimeType,size,modifiedTime,webViewLink,parents)',
            'orderBy' => 'modifiedTime desc',
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Unable to list Google Drive files: '.$response->body());
        }

        $files = $response->json('files', []);

        return array_map(function (array $file) use ($folderNameById): array {
            $parents = $file['parents'] ?? [];
            $folderName = null;
            foreach ($parents as $pid) {
                if (isset($folderNameById[$pid]) && $folderNameById[$pid] !== '') {
                    $folderName = $folderNameById[$pid];
                    break;
                }
            }
            $file['folderName'] = $folderName;

            return $file;
        }, $files);
    }

    public function getFileMetadata(string $fileId): array
    {
        $this->assertValidDriveId($fileId);
        $token = $this->getValidAccessToken();
        $response = Http::withToken($token)->get("https://www.googleapis.com/drive/v3/files/{$fileId}", [
            'fields' => 'id,name,mimeType,size,webViewLink',
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Unable to read Google Drive file metadata: '.$response->body());
        }

        return $response->json();
    }

    public function openFileStream(string $fileId): StreamInterface
    {
        $this->assertValidDriveId($fileId);
        $token = $this->getValidAccessToken();
        $response = Http::withToken($token)
            ->withOptions(['stream' => true])
            ->connectTimeout(15)
            ->timeout(0)
            ->get("https://www.googleapis.com/drive/v3/files/{$fileId}", [
                'alt' => 'media',
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Unable to download file from Google Drive.');
        }

        return $response->toPsrResponse()->getBody();
    }

    public function downloadFileBody(string $fileId): string
    {
        return (string) $this->openFileStream($fileId);
    }

    /**
     * Resolve the target Google Drive subfolder name inside "oltag assets" for a product/file.
     */
    public static function resolveSubfolderName(Product $product, ?UploadedFile $file = null): string
    {
        if ($file !== null) {
            $mime = strtolower((string) ($file->getMimeType() ?? ''));
            $ext = strtolower((string) $file->getClientOriginalExtension());

            if (str_starts_with($mime, 'audio/') || in_array($ext, ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'aiff'], true)) {
                return 'Music';
            }

            if (str_starts_with($mime, 'video/') || in_array($ext, ['mp4', 'mov', 'mkv', 'avi', 'webm', 'prproj', 'aep', 'mogrt'], true)) {
                return 'Video';
            }
        }

        $assetTypeMap = [
            'music' => 'Music',
            'sound_effect' => 'Music',
            'video_footage' => 'Video',
            'video_template' => 'Video',
            'motion_graphics' => 'Video',
            'vector' => 'Vector Graphics',
            'graphic_template' => 'Design Templates',
            'mockup' => 'Design Templates',
            'photoshop_action' => 'Design Templates',
            'lightroom_preset' => 'Design Templates',
            'website_template' => 'Website Templates',
            'ui_kit' => 'Website Templates',
            '3d_model' => '3D Models',
            'font' => 'Fonts',
            'photo' => 'Photos',
            'illustration' => 'Illustrations',
            'presentation' => 'Presentations',
        ];

        $productTypeMap = [
            'audio_pack' => 'Music',
            'audio' => 'Music',
            'sound_effect' => 'Music',
            'video_template' => 'Video',
            'video_footage' => 'Video',
            'motion_graphics' => 'Video',
            'preset' => 'Video',
            'design_template' => 'Design Templates',
            'psd' => 'Design Templates',
            'vector' => 'Vector Graphics',
            'ebook' => 'E-Books',
        ];

        $productType = strtolower(trim((string) $product->product_type));
        $assetType = strtolower(trim((string) $product->asset_type));

        if ($assetType !== '' && $assetType !== 'other' && isset($assetTypeMap[$assetType])) {
            return $assetTypeMap[$assetType];
        }

        if (isset($productTypeMap[$productType])) {
            return $productTypeMap[$productType];
        }

        $product->loadMissing('category');
        $categoryText = strtolower(trim(($product->category?->slug ?? '').' '.($product->category?->name ?? '')));
        if ($categoryText !== '') {
            if (str_contains($categoryText, 'audio') || str_contains($categoryText, 'music') || str_contains($categoryText, 'sound')) {
                return 'Music';
            }
            if (str_contains($categoryText, 'video') || str_contains($categoryText, 'preset') || str_contains($categoryText, 'lut')) {
                return 'Video';
            }
            if (str_contains($categoryText, 'vector') || str_contains($categoryText, 'svg')) {
                return 'Vector Graphics';
            }
            if (str_contains($categoryText, 'ebook') || str_contains($categoryText, 'e-book') || str_contains($categoryText, 'guide')) {
                return 'E-Books';
            }
            if (str_contains($categoryText, 'design') || str_contains($categoryText, 'template') || str_contains($categoryText, 'psd')) {
                return 'Design Templates';
            }

            $sanitized = trim(preg_replace('/[^A-Za-z0-9 &_-]+/', '', (string) $product->category?->name));
            if ($sanitized !== '') {
                return $sanitized;
            }
        }

        return 'Other Assets';
    }

    /**
     * Find or create a named subfolder inside the configured parent Google Drive folder.
     */
    public function findOrCreateSubfolder(string $folderName, ?string $parentFolderId = null): string
    {
        $token = $this->getValidAccessToken();
        $parentId = $parentFolderId === 'root'
            ? 'root'
            : $this->resolveConfiguredFolderId($parentFolderId);

        if ($parentId === '' && $parentFolderId === null) {
            $parentId = $this->findOrCreateRootAssetsFolderId($token);
        }

        try {
            return $this->findOrCreateFolderUnderParent($token, $folderName, $parentId);
        } catch (RuntimeException $e) {
            // If configured GOOGLE_DRIVE_FOLDER_ID returned 404, fall back to "oltag assets".
            if ($parentFolderId === null && $parentId !== '' && str_contains($e->getMessage(), '"code": 404')) {
                $fallbackParentId = $this->findOrCreateRootAssetsFolderId($token);
                if ($fallbackParentId !== $parentId) {
                    return $this->findOrCreateFolderUnderParent($token, $folderName, $fallbackParentId);
                }
            }

            throw $e;
        }
    }

    /**
     * Upload a local file directly to the configured Google Drive folder.
     *
     * @return array{id: string, name?: string, mimeType?: string, size?: string|int, webViewLink?: string}
     */
    public function uploadFile(UploadedFile $file, ?string $folderId = null): array
    {
        $token = $this->getValidAccessToken();
        $targetFolderId = $this->resolveConfiguredFolderId($folderId);
        if ($targetFolderId === '' && $folderId === null) {
            $targetFolderId = $this->findOrCreateRootAssetsFolderId($token);
        }

        $metadata = [
            'name' => $file->getClientOriginalName(),
        ];
        if ($targetFolderId !== '') {
            $metadata['parents'] = [$targetFolderId];
        }

        $boundary = 'oltag_drive_'.bin2hex(random_bytes(12));
        $metadataJson = json_encode($metadata, JSON_THROW_ON_ERROR);
        $mimeType = $file->getMimeType() ?: 'application/octet-stream';
        $fileContents = file_get_contents($file->getRealPath());

        if ($fileContents === false) {
            throw new RuntimeException('Unable to read uploaded file for Google Drive upload.');
        }

        $body = "--{$boundary}\r\n"
            ."Content-Type: application/json; charset=UTF-8\r\n\r\n"
            ."{$metadataJson}\r\n"
            ."--{$boundary}\r\n"
            ."Content-Type: {$mimeType}\r\n\r\n"
            ."{$fileContents}\r\n"
            ."--{$boundary}--";

        $response = Http::withToken($token)
            ->withBody($body, "multipart/related; boundary={$boundary}")
            ->timeout(120)
            ->post('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink');

        if (! $response->successful()) {
            if ($response->status() === 403 || str_contains($response->body(), 'insufficientPermissions')) {
                throw new RuntimeException(
                    'Google Drive upload permission is missing. Go to Admin → Settings, click Disconnect Drive, and reconnect Google Drive to grant upload access.'
                );
            }

            throw new RuntimeException('Unable to upload file to Google Drive: '.$response->body());
        }

        $uploaded = $response->json();
        if (empty($uploaded['id'])) {
            throw new RuntimeException('Google Drive did not return a file ID after upload.');
        }

        return $uploaded;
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

        if (preg_match('~/folders/([a-zA-Z0-9_-]{10,})~', $trimmed, $matches)) {
            return $matches[1];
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

    private function resolveConfiguredFolderId(?string $override = null): string
    {
        $raw = trim((string) ($override ?? config('services.google_drive.folder_id', '')));
        if ($raw === '') {
            return '';
        }

        return self::extractFileId($raw) ?? '';
    }

    private function querySubfolders(string $token, string $parentId): Response
    {
        $qParts = [
            'trashed = false',
            "mimeType = 'application/vnd.google-apps.folder'",
            "'{$parentId}' in parents",
        ];

        return Http::withToken($token)->get('https://www.googleapis.com/drive/v3/files', [
            'q' => implode(' and ', $qParts),
            'pageSize' => 100,
            'fields' => 'files(id,name,mimeType,modifiedTime,webViewLink)',
            'orderBy' => 'name',
        ]);
    }

    /**
     * Build breadcrumb chain from root up to the target folder ID.
     *
     * @return array<int, array{id: string, name: string}>
     */
    private function buildFolderBreadcrumbs(string $token, string $targetId, string $stopAtId): array
    {
        if ($targetId === 'root') {
            return [['id' => 'root', 'name' => 'My Drive']];
        }

        $chain = [];
        $cursor = $targetId;
        $visited = [];

        for ($depth = 0; $depth < 10 && $cursor !== '' && ! isset($visited[$cursor]); $depth++) {
            $visited[$cursor] = true;
            if ($cursor === 'root') {
                array_unshift($chain, ['id' => 'root', 'name' => 'My Drive']);
                break;
            }

            $metaRes = Http::withToken($token)->get("https://www.googleapis.com/drive/v3/files/{$cursor}", [
                'fields' => 'id,name,parents',
            ]);
            if (! $metaRes->successful()) {
                break;
            }

            $meta = $metaRes->json();
            array_unshift($chain, [
                'id' => (string) ($meta['id'] ?? $cursor),
                'name' => (string) ($meta['name'] ?? 'Folder'),
            ]);

            if ($cursor === $stopAtId) {
                break;
            }

            $parents = $meta['parents'] ?? [];
            $cursor = ! empty($parents[0]) ? (string) $parents[0] : '';
        }

        if ($chain === []) {
            $chain[] = [
                'id' => $targetId,
                'name' => $targetId === $stopAtId ? 'Drive Folder' : 'Folder',
            ];
        }

        return $chain;
    }

    private function findOltagAssetsFolderId(string $token): ?string
    {
        $response = Http::withToken($token)->get('https://www.googleapis.com/drive/v3/files', [
            'q' => "trashed = false and mimeType = 'application/vnd.google-apps.folder' and name = 'oltag assets'",
            'pageSize' => 1,
            'fields' => 'files(id,name)',
        ]);

        if (! $response->successful()) {
            return null;
        }

        $id = $response->json('files.0.id');

        return is_string($id) && $id !== '' ? $id : null;
    }

    private function findOrCreateRootAssetsFolderId(string $token): string
    {
        return $this->findOltagAssetsFolderId($token)
            ?? $this->findOrCreateFolderUnderParent($token, 'oltag assets', '');
    }

    private function findOrCreateFolderUnderParent(string $token, string $folderName, string $parentId): string
    {
        $escapedName = str_replace("'", "\\'", $folderName);
        $qParts = [
            'trashed = false',
            "mimeType = 'application/vnd.google-apps.folder'",
            "name = '{$escapedName}'",
        ];
        if ($parentId !== '') {
            $qParts[] = "'{$parentId}' in parents";
        }

        $search = Http::withToken($token)->get('https://www.googleapis.com/drive/v3/files', [
            'q' => implode(' and ', $qParts),
            'pageSize' => 1,
            'fields' => 'files(id,name)',
        ]);

        if (! $search->successful()) {
            if ($search->status() === 403 || str_contains($search->body(), 'insufficientPermissions')) {
                throw new RuntimeException(
                    'Google Drive upload permission is missing. Go to Admin → Settings, click Disconnect Drive, and reconnect Google Drive to grant upload access.'
                );
            }

            throw new RuntimeException('Unable to look up Google Drive subfolder: '.$search->body());
        }

        $existing = $search->json('files', []);
        if (! empty($existing[0]['id'])) {
            return (string) $existing[0]['id'];
        }

        $payload = [
            'name' => $folderName,
            'mimeType' => 'application/vnd.google-apps.folder',
        ];
        if ($parentId !== '') {
            $payload['parents'] = [$parentId];
        }

        $create = Http::withToken($token)->post('https://www.googleapis.com/drive/v3/files?fields=id,name', $payload);

        if (! $create->successful()) {
            if ($create->status() === 403 || str_contains($create->body(), 'insufficientPermissions')) {
                throw new RuntimeException(
                    'Google Drive upload permission is missing. Go to Admin → Settings, click Disconnect Drive, and reconnect Google Drive to grant upload access.'
                );
            }

            throw new RuntimeException("Unable to create Google Drive folder \"{$folderName}\": ".$create->body());
        }

        $createdId = $create->json('id');
        if (empty($createdId)) {
            throw new RuntimeException("Google Drive did not return a folder ID for \"{$folderName}\".");
        }

        return (string) $createdId;
    }

    private function assertValidDriveId(string $fileId): void
    {
        if (! preg_match('/^[a-zA-Z0-9_-]{10,128}$/', $fileId)) {
            throw new RuntimeException('Invalid Google Drive file identifier.');
        }
    }
}
