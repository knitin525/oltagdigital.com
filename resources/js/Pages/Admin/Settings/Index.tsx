import React from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { CheckCircle2, HardDrive, Link2Off } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';

export default function AdminSettingsIndex({
    settings,
    googleDrive,
}: {
    settings: {
        support_email: string;
        support_phone: string;
        support_whatsapp: string;
        support_hours: string;
        announcement_text: string;
        refund_policy_summary: string;
    };
    googleDrive: {
        configured: boolean;
        connected: boolean;
        can_upload?: boolean;
        email: string | null;
        redirect_uri: string;
        folder_id: string | null;
    };
}) {
    const form = useForm(settings);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/admin/settings');
    };

    return (
        <AdminLayout title="Support & Store Settings">
            <Head title="Support & Settings" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <form
                    onSubmit={submit}
                    className="lg:col-span-7 rounded-2xl bg-white border border-zinc-200 p-6 space-y-4"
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

                {/* Google Drive Integration Panel */}
                <div className="lg:col-span-5 rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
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
                                googleDrive.connected
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-zinc-100 text-zinc-600'
                            }`}
                        >
                            {googleDrive.connected ? 'Connected' : 'Not Connected'}
                        </span>
                    </div>

                    {googleDrive.connected ? (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-3">
                            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                                <CheckCircle2 className="w-4 h-4 text-[#28A745]" />
                                <span>
                                    Connected{googleDrive.email ? ` as ${googleDrive.email}` : ''}
                                </span>
                            </div>
                            <p className="text-xs text-emerald-800">
                                You can upload product files directly into your Google Drive folder
                                or pick existing Drive files when adding or editing products. Buyers
                                receive authenticated, expiring streams without seeing your raw Drive link.
                            </p>
                            {googleDrive.folder_id && (
                                <a
                                    href={`https://drive.google.com/drive/folders/${googleDrive.folder_id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-block text-xs font-semibold text-[#28A745] hover:underline"
                                >
                                    Open Target Google Drive Folder →
                                </a>
                            )}
                            {googleDrive.can_upload === false && (
                                <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                                    Connected with read-only access. Click <strong>Disconnect Drive</strong> below
                                    and reconnect once to grant file upload permission to your Drive folder.
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => router.post('/admin/google-drive/disconnect')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
                            >
                                <Link2Off className="w-3.5 h-3.5" /> Disconnect Drive
                            </button>
                        </div>
                    ) : googleDrive.configured ? (
                        <div className="space-y-3">
                            <p className="text-xs text-zinc-600 leading-relaxed">
                                OAuth credentials are configured. Click below to authorize read-only
                                access to your Google Drive files.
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
                </div>
            </div>
        </AdminLayout>
    );
}
