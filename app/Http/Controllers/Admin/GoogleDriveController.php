<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\GoogleDriveService;
use App\Services\SecurityAuditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class GoogleDriveController extends Controller
{
    public function connect(Request $request, GoogleDriveService $drive): RedirectResponse
    {
        if (! $drive->isOAuthConfigured()) {
            return redirect('/admin/settings')->with(
                'error',
                'Add GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET in .env before connecting Google Drive.'
            );
        }

        $state = Str::random(32);
        $request->session()->put('google_drive_oauth_state', $state);

        return redirect()->away($drive->getAuthorizationUrl($state));
    }

    public function callback(Request $request, GoogleDriveService $drive): RedirectResponse
    {
        $expectedState = $request->session()->pull('google_drive_oauth_state');
        if (! $expectedState || $expectedState !== $request->query('state')) {
            return redirect('/admin/settings')->with('error', 'Invalid Google OAuth state.');
        }

        if ($request->filled('error')) {
            $errCode = (string) $request->query('error', '');
            $errDesc = (string) $request->query('error_description', '');
            $message = match ($errCode) {
                'access_denied' => 'Google Drive access was denied. If your Google Cloud OAuth Consent Screen is in "Testing" mode, either publish it to "In production (Live)" or add your Gmail as a Test User, then try again.'
                    .($errDesc !== '' ? " ({$errDesc})" : ''),
                default => 'Google Drive authorization failed: '.($errDesc !== '' ? $errDesc : $errCode),
            };
            \App\Models\SiteSetting::setValue('google_drive_last_error', $message);

            return redirect('/admin/settings')->with('error', $message);
        }

        $code = (string) $request->query('code', '');
        if ($code === '') {
            return redirect('/admin/settings')->with('error', 'Missing authorization code from Google.');
        }

        try {
            $drive->exchangeCodeForTokens($code);
        } catch (\Throwable $e) {
            return redirect('/admin/settings')->with('error', 'Could not connect Google Drive: '.$e->getMessage());
        }

        app(SecurityAuditService::class)->record('google_drive_connected', 'info', $request);

        return redirect('/admin/settings')->with('success', 'Google Drive connected successfully!');
    }

    public function disconnect(Request $request, GoogleDriveService $drive): RedirectResponse
    {
        $drive->disconnect();
        app(SecurityAuditService::class)->record('google_drive_disconnected', 'warning', $request);

        return redirect('/admin/settings')->with('info', 'Google Drive disconnected.');
    }

    public function testConnection(Request $request, GoogleDriveService $drive): RedirectResponse
    {
        $health = $drive->checkConnectionHealth();

        if (! $health['ok']) {
            return redirect('/admin/settings')->with('error', $health['message']);
        }

        if (! $drive->hasUploadScope()) {
            return redirect('/admin/settings')->with(
                'warning',
                $health['message'].' Note: Connected with read-only access — reconnect to grant file upload access.'
            );
        }

        return redirect('/admin/settings')->with('success', $health['message']);
    }

    public function listFiles(Request $request, GoogleDriveService $drive): JsonResponse
    {
        if (! $drive->isConnected()) {
            return response()->json(['message' => 'Google Drive is not connected.', 'files' => []], 422);
        }

        try {
            $files = $drive->listFiles($request->query('q'));
            return response()->json(['files' => $files]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage(), 'files' => []], 500);
        }
    }

    public function browse(Request $request, GoogleDriveService $drive): JsonResponse
    {
        if (! $drive->isConnected()) {
            return response()->json([
                'message' => 'Google Drive is not connected.',
                'folders' => [],
                'files' => [],
                'breadcrumbs' => [],
            ], 422);
        }

        try {
            $data = $drive->browseFolder(
                $request->query('folder_id'),
                $request->query('q')
            );

            return response()->json($data);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'folders' => [],
                'files' => [],
                'breadcrumbs' => [],
            ], 500);
        }
    }

    public function listFolders(Request $request, GoogleDriveService $drive): JsonResponse
    {
        if (! $drive->isConnected()) {
            return response()->json(['message' => 'Google Drive is not connected.', 'folders' => []], 422);
        }

        try {
            $parentId = $request->query('parent_id');

            return response()->json([
                'folders' => $drive->listFolders(is_string($parentId) && $parentId !== '' ? $parentId : null),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage(), 'folders' => []], 500);
        }
    }

    public function createFolder(Request $request, GoogleDriveService $drive): JsonResponse
    {
        if (! $drive->isConnected()) {
            return response()->json(['message' => 'Google Drive is not connected.'], 422);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:100'],
            'parent_id' => ['nullable', 'string', 'max:128'],
        ]);

        $name = trim($validated['name']);
        $parentId = isset($validated['parent_id']) && trim((string) $validated['parent_id']) !== ''
            ? trim((string) $validated['parent_id'])
            : null;

        try {
            $folderId = $drive->findOrCreateSubfolder($name, $parentId);
            $folders = $drive->listFolders($parentId);

            return response()->json([
                'folder' => [
                    'id' => $folderId,
                    'name' => $name,
                    'parent_id' => $parentId,
                ],
                'folders' => $folders,
            ], 201);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 500);
        }
    }
}
