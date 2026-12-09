<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Services\GoogleDriveService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminSettingsController extends Controller
{
    public function index(GoogleDriveService $drive): Response
    {
        return Inertia::render('Admin/Settings/Index', [
            'settings' => SiteSetting::getSupportSettings(),
            'googleDrive' => [
                'configured' => $drive->isOAuthConfigured(),
                'connected' => $drive->isConnected(),
                'can_upload' => $drive->isConnected() && $drive->hasUploadScope(),
                'email' => $drive->getConnectedEmail(),
                'redirect_uri' => config('services.google_drive.redirect_uri'),
                'folder_id' => config('services.google_drive.folder_id'),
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
}
