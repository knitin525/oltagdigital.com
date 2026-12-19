import React, { useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Copy, ExternalLink, HardDrive, KeyRound, Link2Off, Megaphone, RefreshCw, ShieldAlert, ShieldCheck, ShieldOff } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';

interface AdSenseSettings {
    publisher_id: string;
    verification_enabled: boolean;
    global_enabled: boolean;
    main_enabled: boolean;
    pdf_enabled: boolean;
    auto_ads_enabled: boolean;
    desktop_enabled: boolean;
    mobile_enabled: boolean;
    emergency_disable: boolean;
    consent_required: boolean;
    allowed_pages: string[];
    slot_ids: Record<string, string>;
}

const MAIN_PAGE_OPTIONS = [
    { key: 'home', label: 'Home' },
    { key: 'explore', label: 'Explore' },
    { key: 'categories', label: 'Categories' },
    { key: 'bundles', label: 'Bundles' },
    { key: 'product_detail', label: 'Product Detail' },
    { key: 'support', label: 'Support' },
];

export default function AdminSettingsIndex({
    settings,
    adsense,
    googleDrive,
    twoFactor,
}: {
    settings: {
        support_email: string;
        support_phone: string;
        support_whatsapp: string;
        support_hours: string;
        announcement_text: string;
        refund_policy_summary: string;
    };
    adsense: AdSenseSettings;
    googleDrive: {
        configured: boolean;
        connected: boolean;
        has_refresh_token?: boolean;
        token_expired?: boolean;
        can_upload?: boolean;
        email: string | null;
        redirect_uri: string;
        folder_id: string | null;
        folder_configured?: boolean;
        client_id_configured?: boolean;
        client_secret_configured?: boolean;
        connected_at?: string | null;
        last_error?: string | null;
    };
    twoFactor: {
        enabled: boolean;
        pending: boolean;
        qr_svg: string | null;
        secret: string | null;
        recovery_codes: string[];
    };
}) {
    const { errors } = usePage<{ errors: Record<string, string> }>().props;
    const form = useForm(settings);
    const adSenseForm = useForm<AdSenseSettings>(adsense);
    const confirmTwoFactorForm = useForm({ code: '' });
    const passwordForm = useForm({ current_password: '' });
    const [showRecoveryCodes, setShowRecoveryCodes] = useState(false);
    const [copiedRecovery, setCopiedRecovery] = useState(false);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/settings');
    };

    const submitAdSense = (e: React.FormEvent) => {
        e.preventDefault();
        adSenseForm.post('/admin/settings/adsense', { preserveScroll: true });
    };

    const toggleAllowedPage = (pageKey: string) => {
        const current = adSenseForm.data.allowed_pages || [];
        const next = current.includes(pageKey)
            ? current.filter((item) => item !== pageKey)
            : [...current, pageKey];
        adSenseForm.setData('allowed_pages', next);
    };

    const handleConfirmTwoFactor = (e: React.FormEvent) => {
        e.preventDefault();
        confirmTwoFactorForm.post('/admin/settings/two-factor/confirm', {
            preserveScroll: true,
            onSuccess: () => {
                confirmTwoFactorForm.reset();
                setShowRecoveryCodes(true);
            },
        });
    };

    const handleRegenerateCodes = () => {
        passwordForm.post('/admin/settings/two-factor/recovery-codes', {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.reset();
                setShowRecoveryCodes(true);
            },
        });
    };

    const handleDisableTwoFactor = () => {
        passwordForm.post('/admin/settings/two-factor/disable', {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.reset();
                setShowRecoveryCodes(false);
            },
        });
    };

    const copyRecoveryCodes = () => {
        if (!twoFactor.recovery_codes.length) return;
        navigator.clipboard?.writeText(twoFactor.recovery_codes.join('\n'));
        setCopiedRecovery(true);
        setTimeout(() => setCopiedRecovery(false), 2000);
    };

    return (
        <AdminLayout title="Support & Store Settings">
            <Head title="Support & Settings" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-6">
                <form
                    onSubmit={submit}
                    className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4"
                >
                    <h2 className="font-display font-bold text-base text-zinc-900">
                        Storefront &amp; Support Details
                    </h2>
                    <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                            Announcement Bar Text
                        </label>
                        <input
                            type="text"
                            value={form.data.announcement_text}
                            onChange={(e) => form.setData('announcement_text', e.target.value)}
                            className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                        />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-zinc-700 mb-1">
                                Support Email *
                            </label>
                            <input
                                type="email"
                                required
                                value={form.data.support_email}
                                onChange={(e) => form.setData('support_email', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-zinc-700 mb-1">
                                Support Hours
                            </label>
                            <input
                                type="text"
                                value={form.data.support_hours}
                                onChange={(e) => form.setData('support_hours', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                            />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-medium text-zinc-700 mb-1">
                                Support Phone
                            </label>
                            <input
                                type="text"
                                value={form.data.support_phone}
                                onChange={(e) => form.setData('support_phone', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-zinc-700 mb-1">
                                WhatsApp Number
                            </label>
                            <input
                                type="text"
                                value={form.data.support_whatsapp}
                                onChange={(e) => form.setData('support_whatsapp', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                            Refund Policy Summary
                        </label>
                        <textarea
                            rows={4}
                            value={form.data.refund_policy_summary}
                            onChange={(e) => form.setData('refund_policy_summary', e.target.value)}
                            className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-xs text-zinc-900"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="px-6 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-sm font-semibold text-white"
                    >
                        Save Settings
                    </button>
                </form>

                {/* Google AdSense Verification & Controls */}
                <form
                    onSubmit={submitAdSense}
                    className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4"
                >
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <span className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                                <Megaphone className="w-5 h-5" />
                            </span>
                            <div>
                                <h2 className="font-display font-bold text-base text-zinc-900">
                                    Google AdSense Controls
                                </h2>
                                <p className="text-xs text-zinc-500">
                                    Keep visible ads off until Google AdSense approval and owner confirmation
                                </p>
                            </div>
                        </div>
                        <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                adSenseForm.data.emergency_disable
                                    ? 'bg-rose-100 text-rose-800'
                                    : adSenseForm.data.global_enabled
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                            }`}
                        >
                            {adSenseForm.data.emergency_disable
                                ? 'Emergency Off'
                                : adSenseForm.data.global_enabled
                                  ? 'Ads Active'
                                  : 'Verification Only'}
                        </span>
                    </div>

                    <div className="rounded-xl bg-rose-50/70 border border-rose-200 px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs text-rose-900 font-medium">
                            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                            Emergency Disable Switch (blocks all AdSense scripts &amp; slots immediately)
                        </div>
                        <input
                            type="checkbox"
                            checked={adSenseForm.data.emergency_disable}
                            onChange={(e) => adSenseForm.setData('emergency_disable', e.target.checked)}
                            className="h-4 w-4 accent-rose-600"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">
                            AdSense Publisher ID
                        </label>
                        <input
                            type="text"
                            required
                            value={adSenseForm.data.publisher_id}
                            onChange={(e) => adSenseForm.setData('publisher_id', e.target.value)}
                            className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2 text-sm font-mono text-zinc-900"
                        />
                        {adSenseForm.errors.publisher_id && (
                            <p className="text-xs text-rose-600 mt-1">{adSenseForm.errors.publisher_id}</p>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {[
                            ['verification_enabled', 'Verification Script (Head Tag)'],
                            ['global_enabled', 'Global Visible Ads (Master)'],
                            ['main_enabled', 'Main Domain Ads (oltagdigital.com)'],
                            ['pdf_enabled', 'PDF Subdomain Ads (pdf.oltagdigital.com)'],
                            ['desktop_enabled', 'Desktop Ad Placements'],
                            ['mobile_enabled', 'Mobile Ad Placements'],
                            ['auto_ads_enabled', 'Auto Ads (Recommended: Off)'],
                            ['consent_required', 'Require GDPR Consent Cookie'],
                        ].map(([field, label]) => (
                            <label
                                key={field}
                                className="flex items-center justify-between rounded-xl border border-zinc-200 px-3 py-2 cursor-pointer"
                            >
                                <span className="text-zinc-700 font-medium">{label}</span>
                                <input
                                    type="checkbox"
                                    checked={Boolean(
                                        adSenseForm.data[field as keyof AdSenseSettings]
                                    )}
                                    onChange={(e) =>
                                        adSenseForm.setData(
                                            field as keyof AdSenseSettings,
                                            e.target.checked as never
                                        )
                                    }
                                    className="h-4 w-4 accent-[#28A745]"
                                />
                            </label>
                        ))}
                    </div>

                    <div>
                        <div className="text-xs font-medium text-zinc-700 mb-1.5">
                            Allowed Storefront Pages (When Visible Ads Enabled)
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {MAIN_PAGE_OPTIONS.map((page) => {
                                const checked = (adSenseForm.data.allowed_pages || []).includes(page.key);
                                return (
                                    <button
                                        key={page.key}
                                        type="button"
                                        onClick={() => toggleAllowedPage(page.key)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition ${
                                            checked
                                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                                : 'bg-white border-zinc-200 text-zinc-600'
                                        }`}
                                    >
                                        {page.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                            ['main_horizontal', 'Main Banner Slot ID'],
                            ['pdf_home_top', 'PDF Home Top Slot ID'],
                            ['pdf_home_bottom', 'PDF Home Bottom Slot ID'],
                            ['pdf_blog_horizontal', 'PDF Blog Slot ID'],
                            ['pdf_tool_footer', 'PDF Tool Footer Slot ID'],
                        ].map(([slotKey, slotLabel]) => (
                            <div key={slotKey}>
                                <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                                    {slotLabel}
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="Leave blank until approved"
                                    value={adSenseForm.data.slot_ids?.[slotKey] ?? ''}
                                    onChange={(e) =>
                                        adSenseForm.setData('slot_ids', {
                                            ...(adSenseForm.data.slot_ids || {}),
                                            [slotKey]: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs font-mono text-zinc-900"
                                />
                            </div>
                        ))}
                    </div>

                    <button
                        type="submit"
                        disabled={adSenseForm.processing}
                        className="px-6 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-sm font-semibold text-white"
                    >
                        Save AdSense Settings
                    </button>
                </form>
                </div>

                {/* Right Column: Google Drive + Admin 2FA */}
                <div className="lg:col-span-5 space-y-6">
                <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <span className="w-10 h-10 rounded-xl bg-emerald-50 text-[#28A745] flex items-center justify-center">
                                <HardDrive className="w-5 h-5" />
                            </span>
                            <div>
                                <h2 className="font-display font-bold text-base text-zinc-900">
                                    Google Drive Storage
                                </h2>
                                <p className="text-xs text-zinc-500">
                                    Deliver private product files directly from My Drive
                                </p>
                            </div>
                        </div>

                        <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                googleDrive.last_error || googleDrive.token_expired
                                    ? 'bg-rose-100 text-rose-800'
                                    : googleDrive.connected
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : googleDrive.configured
                                        ? 'bg-sky-100 text-sky-800'
                                        : 'bg-zinc-100 text-zinc-600'
                            }`}
                        >
                            {googleDrive.last_error || googleDrive.token_expired
                                ? 'Reconnect Required'
                                : googleDrive.connected
                                  ? 'Live & Connected'
                                  : googleDrive.configured
                                    ? 'Ready to Connect'
                                    : 'Not Configured'}
                        </span>
                    </div>

                    {googleDrive.last_error && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-900 flex items-start gap-2.5">
                            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <div className="space-y-1">
                                <div className="font-semibold">Connection Error</div>
                                <div className="leading-relaxed break-words">{googleDrive.last_error}</div>
                            </div>
                        </div>
                    )}

                    {googleDrive.connected ? (
                        <div
                            className={`rounded-xl border p-4 space-y-3 ${
                                googleDrive.last_error || googleDrive.token_expired
                                    ? 'bg-amber-50/70 border-amber-200'
                                    : 'bg-emerald-50 border-emerald-200'
                            }`}
                        >
                            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                                <CheckCircle2
                                    className={`w-4 h-4 ${
                                        googleDrive.last_error || googleDrive.token_expired
                                            ? 'text-amber-600'
                                            : 'text-[#28A745]'
                                    }`}
                                />
                                <span>
                                    Connected{googleDrive.email ? ` as ${googleDrive.email}` : ''}
                                </span>
                            </div>
                            <p className="text-xs text-zinc-700 leading-relaxed">
                                Upload product files directly into your Google Drive folder or pick
                                existing Drive files when adding or editing products. Buyers receive
                                authenticated, expiring streams without seeing your raw Drive link.
                            </p>
                            {!googleDrive.has_refresh_token && (
                                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                                    No offline refresh token saved. Click <strong>Reconnect Google Drive</strong> below
                                    to get a persistent Live token.
                                </div>
                            )}
                            {googleDrive.folder_id && (
                                <a
                                    href={`https://drive.google.com/drive/folders/${googleDrive.folder_id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#28A745] hover:underline"
                                >
                                    Open Target Google Drive Folder <ExternalLink className="w-3 h-3" />
                                </a>
                            )}
                            {googleDrive.can_upload === false && (
                                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                                    Connected with read-only access. Click <strong>Reconnect Google Drive</strong> below
                                    to grant full file upload permission to your Drive folder.
                                </div>
                            )}
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => router.post('/admin/google-drive/test', {}, { preserveScroll: true })}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                                >
                                    <RefreshCw className="w-3.5 h-3.5" /> Test Live Connection
                                </button>
                                {googleDrive.configured && (
                                    <a
                                        href="/admin/google-drive/connect"
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-zinc-300 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                                    >
                                        <HardDrive className="w-3.5 h-3.5" /> Reconnect
                                    </a>
                                )}
                                <button
                                    type="button"
                                    onClick={() => router.post('/admin/google-drive/disconnect')}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-rose-200 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                >
                                    <Link2Off className="w-3.5 h-3.5" /> Disconnect
                                </button>
                            </div>
                        </div>
                    ) : googleDrive.configured ? (
                        <div className="space-y-3">
                            <p className="text-xs text-zinc-600 leading-relaxed">
                                OAuth credentials are configured. Click below to authorize full Google Drive
                                upload and file delivery access (Live offline token).
                            </p>
                            <a
                                href="/admin/google-drive/connect"
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                            >
                                <HardDrive className="w-4 h-4" /> Connect Google Drive
                            </a>
                        </div>
                    ) : (
                        <div className="rounded-xl bg-[#F8F9FB] border border-zinc-200 p-4 space-y-2.5 text-xs text-zinc-600">
                            <div className="font-semibold text-zinc-900">
                                Setup Instructions (Google Cloud Console)
                            </div>
                            <ol className="list-decimal pl-4 space-y-1.5">
                                <li>Enable the <strong>Google Drive API</strong> in Google Cloud Console.</li>
                                <li>
                                    Create an <strong>OAuth 2.0 Client ID</strong> (Web application)
                                    with Authorized Redirect URI:
                                    <div className="mt-1 font-mono text-[11px] bg-white border border-zinc-200 rounded px-2 py-1 text-zinc-800 break-all">
                                        {googleDrive.redirect_uri}
                                    </div>
                                </li>
                                <li>
                                    Add <code className="font-mono">GOOGLE_DRIVE_CLIENT_ID</code> and{' '}
                                    <code className="font-mono">GOOGLE_DRIVE_CLIENT_SECRET</code> to{' '}
                                    <code className="font-mono">.env</code> (and optional{' '}
                                    <code className="font-mono">GOOGLE_DRIVE_FOLDER_ID</code>), then
                                    refresh this page to click <strong>Connect Google Drive</strong>.
                                </li>
                            </ol>
                        </div>
                    )}

                    {/* Production / Live Mode Guide */}
                    <div className="rounded-xl bg-[#F8F9FB] border border-zinc-200 p-4 space-y-2 text-xs text-zinc-600">
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-zinc-900">
                                Keep Google Drive in Live Mode (No 7-Day Expiry)
                            </span>
                            <a
                                href="https://console.cloud.google.com/apis/credentials/consent"
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#28A745] hover:underline shrink-0"
                            >
                                Open Console <ExternalLink className="w-3 h-3" />
                            </a>
                        </div>
                        <p className="leading-relaxed">
                            Google OAuth apps in <strong>Testing</strong> mode expire refresh tokens after{' '}
                            <strong>7 days</strong>. In Google Cloud Console &rarr;{' '}
                            <strong>Google Auth Platform / OAuth consent screen</strong> &rarr;{' '}
                            <strong>Audience</strong>, click <strong>Publish App</strong> so status becomes{' '}
                            <strong>In production (Live)</strong>, then click <strong>Reconnect</strong> above once.
                        </p>
                        <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                            <div className={googleDrive.client_id_configured ? 'text-emerald-700 font-medium' : 'text-zinc-500'}>
                                {googleDrive.client_id_configured ? '✓' : '○'} Client ID
                            </div>
                            <div className={googleDrive.client_secret_configured ? 'text-emerald-700 font-medium' : 'text-zinc-500'}>
                                {googleDrive.client_secret_configured ? '✓' : '○'} Client Secret
                            </div>
                            <div className={googleDrive.folder_configured ? 'text-emerald-700 font-medium' : 'text-zinc-500'}>
                                {googleDrive.folder_configured ? '✓' : '○'} Target Folder ID
                            </div>
                            <div className={googleDrive.has_refresh_token ? 'text-emerald-700 font-medium' : 'text-zinc-500'}>
                                {googleDrive.has_refresh_token ? '✓' : '○'} Offline Refresh Token
                            </div>
                        </div>
                    </div>
                </div>

                {/* Admin 2-Step Verification (Authenticator App) */}
                <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                            <span className="w-10 h-10 rounded-xl bg-emerald-50 text-[#28A745] flex items-center justify-center">
                                <ShieldCheck className="w-5 h-5" />
                            </span>
                            <div>
                                <h2 className="font-display font-bold text-base text-zinc-900">
                                    Admin 2-Step Verification
                                </h2>
                                <p className="text-xs text-zinc-500">
                                    Secure admin login with Google Authenticator or Authy
                                </p>
                            </div>
                        </div>

                        <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                twoFactor.enabled
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : twoFactor.pending
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-zinc-100 text-zinc-600'
                            }`}
                        >
                            {twoFactor.enabled ? 'Active' : twoFactor.pending ? 'Pending Scan' : 'Off'}
                        </span>
                    </div>

                    {twoFactor.enabled ? (
                        <div className="space-y-4">
                            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900">
                                Every admin login now requires a 6-digit code from your Authenticator app.
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <button
                                        type="button"
                                        onClick={() => setShowRecoveryCodes((v) => !v)}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800 hover:text-[#28A745]"
                                    >
                                        <KeyRound className="w-3.5 h-3.5" />
                                        {showRecoveryCodes ? 'Hide Recovery Codes' : 'Show Recovery Codes'}
                                    </button>
                                    {showRecoveryCodes && (
                                        <button
                                            type="button"
                                            onClick={copyRecoveryCodes}
                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#28A745] hover:underline"
                                        >
                                            <Copy className="w-3 h-3" />
                                            {copiedRecovery ? 'Copied!' : 'Copy all'}
                                        </button>
                                    )}
                                </div>

                                {showRecoveryCodes && (
                                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F8F9FB] border border-zinc-200 p-3 font-mono text-xs text-zinc-800">
                                        {twoFactor.recovery_codes.map((code) => (
                                            <div key={code} className="bg-white border border-zinc-200 rounded px-2 py-1 text-center">
                                                {code}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="pt-2 border-t border-zinc-200 space-y-2.5">
                                <label className="block text-[11px] font-medium text-zinc-600">
                                    Confirm your current password to regenerate recovery codes or disable 2FA:
                                </label>
                                <input
                                    type="password"
                                    value={passwordForm.data.current_password}
                                    onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                    placeholder="Current admin password"
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                                />
                                {errors.two_factor_password && (
                                    <p className="text-xs text-rose-600">{errors.two_factor_password}</p>
                                )}
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        disabled={passwordForm.processing || !passwordForm.data.current_password}
                                        onClick={handleRegenerateCodes}
                                        className="px-3.5 py-2 rounded-xl bg-white border border-zinc-300 hover:border-[#28A745] disabled:opacity-50 text-xs font-semibold text-zinc-800"
                                    >
                                        Regenerate Codes
                                    </button>
                                    <button
                                        type="button"
                                        disabled={passwordForm.processing || !passwordForm.data.current_password}
                                        onClick={handleDisableTwoFactor}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 disabled:opacity-50 text-xs font-semibold text-rose-700"
                                    >
                                        <ShieldOff className="w-3.5 h-3.5" /> Disable 2FA
                                    </button>
                                </div>
                            </div>
                        </div>
                    ) : twoFactor.pending && twoFactor.qr_svg ? (
                        <div className="space-y-4">
                            <p className="text-xs text-zinc-600">
                                1. Scan this QR code in <strong>Google Authenticator</strong> or{' '}
                                <strong>Authy</strong> (or enter the setup key manually).
                            </p>
                            <div className="inline-block rounded-xl bg-white border border-zinc-200 p-3">
                                <img
                                    src={`data:image/svg+xml;utf8,${encodeURIComponent(twoFactor.qr_svg)}`}
                                    alt="Admin Authenticator 2FA QR Code"
                                    className="w-48 h-48"
                                />
                            </div>
                            {twoFactor.secret && (
                                <div className="rounded-lg bg-[#F8F9FB] border border-zinc-200 px-3 py-2 text-[11px] font-mono text-zinc-800 break-all">
                                    Setup Key: {twoFactor.secret}
                                </div>
                            )}

                            <form onSubmit={handleConfirmTwoFactor} className="space-y-2.5">
                                <label className="block text-xs font-medium text-zinc-700">
                                    2. Enter the 6-digit code shown in your app to activate:
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        required
                                        maxLength={10}
                                        placeholder="123456"
                                        value={confirmTwoFactorForm.data.code}
                                        onChange={(e) => confirmTwoFactorForm.setData('code', e.target.value)}
                                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm font-mono tracking-widest text-zinc-900"
                                    />
                                    <button
                                        type="submit"
                                        disabled={confirmTwoFactorForm.processing}
                                        className="px-4 py-2 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white shrink-0"
                                    >
                                        Confirm
                                    </button>
                                </div>
                                {errors.two_factor_code && (
                                    <p className="text-xs text-rose-600">{errors.two_factor_code}</p>
                                )}
                            </form>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <p className="text-xs text-zinc-600 leading-relaxed">
                                Protect your Admin Dashboard with a 6-digit code from Google Authenticator,
                                Authy, or Microsoft Authenticator every time you sign in.
                            </p>
                            <button
                                type="button"
                                onClick={() => router.post('/admin/settings/two-factor/enable')}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-xs font-semibold text-white"
                            >
                                <ShieldCheck className="w-4 h-4" /> Enable Authenticator 2FA
                            </button>
                        </div>
                    )}
                </div>
                </div>
            </div>
        </AdminLayout>
    );
}
