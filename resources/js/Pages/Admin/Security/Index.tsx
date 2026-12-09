import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Lock, ShieldAlert, ShieldCheck } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatDate } from '@/lib/format';

interface SecurityEventRow {
    id: number;
    event_type: string;
    severity: string;
    ip_address: string | null;
    path: string | null;
    user_email: string | null;
    details: Record<string, unknown> | null;
    created_at: string | null;
}

interface PostureProps {
    admin_2fa_enabled: boolean;
    app_debug: boolean;
    session_http_only: boolean;
    turnstile_enabled: boolean;
    razorpay_live: boolean;
    razorpay_webhook_configured: boolean;
    google_drive_connected: boolean;
    google_drive_upload_scope: boolean;
    blocked_probes_24h: number;
    failed_logins_24h: number;
}

const severityFilters = [
    { key: '', label: 'All Events' },
    { key: 'critical', label: 'Critical' },
    { key: 'warning', label: 'Warnings' },
    { key: 'info', label: 'Info' },
];

export default function AdminSecurityIndex({
    events,
    severityFilter,
    posture,
}: {
    events: SecurityEventRow[];
    severityFilter: string;
    posture: PostureProps;
}) {
    const checks = [
        {
            label: 'Admin 2FA (Authenticator App)',
            ok: posture.admin_2fa_enabled,
            note: posture.admin_2fa_enabled ? 'Active on your admin account' : 'Enable in Support & Settings',
        },
        {
            label: 'Production Debug Mode Off',
            ok: !posture.app_debug,
            note: posture.app_debug ? 'APP_DEBUG=true (should be false in production)' : 'APP_DEBUG=false',
        },
        {
            label: 'HttpOnly Session Cookies',
            ok: posture.session_http_only,
            note: 'Prevents JavaScript from reading session cookies',
        },
        {
            label: 'Razorpay HMAC Webhook Secret',
            ok: posture.razorpay_webhook_configured,
            note: posture.razorpay_webhook_configured ? 'Signed webhook verification active' : 'Missing webhook secret',
        },
        {
            label: 'Google Drive Scoped Access',
            ok: posture.google_drive_connected && posture.google_drive_upload_scope,
            note: posture.google_drive_connected ? 'OAuth tokens stored server-side' : 'Not connected',
        },
        {
            label: 'Cloudflare Turnstile Bot Check',
            ok: posture.turnstile_enabled,
            note: posture.turnstile_enabled ? 'Active on auth & support forms' : 'Optional: add TURNSTILE keys in .env',
        },
    ];

    return (
        <AdminLayout title="Security & Audit Console">
            <Head title="Security & Logs" />

            <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs text-zinc-500">
                            <span>Admin 2FA Status</span>
                            <ShieldCheck className="w-4 h-4 text-[#28A745]" />
                        </div>
                        <div className="font-display font-extrabold text-xl text-zinc-900 mt-2">
                            {posture.admin_2fa_enabled ? 'Active' : 'Action Needed'}
                        </div>
                        <Link href="/admin/settings" className="text-xs text-[#28A745] font-semibold hover:underline">
                            Manage 2FA →
                        </Link>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs text-zinc-500">
                            <span>Blocked Probes (24h)</span>
                            <ShieldAlert className="w-4 h-4 text-amber-600" />
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {posture.blocked_probes_24h}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">Scanner, traversal &amp; AI bot blocks</div>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs text-zinc-500">
                            <span>Failed Logins (24h)</span>
                            <Lock className="w-4 h-4 text-rose-600" />
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {posture.failed_logins_24h}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">Rate-limited brute-force attempts</div>
                    </div>

                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 shadow-xs">
                        <div className="flex items-center justify-between text-xs text-zinc-500">
                            <span>Recorded Events</span>
                            <CheckCircle2 className="w-4 h-4 text-[#28A745]" />
                        </div>
                        <div className="font-display font-extrabold text-2xl text-zinc-900 mt-2">
                            {events.length}
                        </div>
                        <div className="text-xs text-zinc-500 mt-1">Latest audit trail entries</div>
                    </div>
                </div>

                {/* Security Posture Checklist */}
                <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4 shadow-xs">
                    <h2 className="font-display font-bold text-base text-zinc-900">
                        Security Posture &amp; Hardening Controls
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {checks.map((item) => (
                            <div
                                key={item.label}
                                className={`rounded-xl border p-3.5 text-xs ${
                                    item.ok
                                        ? 'bg-emerald-50/50 border-emerald-200'
                                        : 'bg-amber-50/70 border-amber-200'
                                }`}
                            >
                                <div className="flex items-center gap-2 font-semibold text-zinc-900">
                                    {item.ok ? (
                                        <CheckCircle2 className="w-4 h-4 text-[#28A745] shrink-0" />
                                    ) : (
                                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                    )}
                                    <span>{item.label}</span>
                                </div>
                                <p className="text-zinc-600 mt-1 pl-6">{item.note}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Security Audit Log */}
                <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-display font-bold text-base text-zinc-900">
                            Security &amp; Admin Activity Logs
                        </h2>
                        <div className="flex flex-wrap gap-2">
                            {severityFilters.map((f) => (
                                <button
                                    key={f.key || 'all'}
                                    type="button"
                                    onClick={() =>
                                        router.get(
                                            '/admin/security',
                                            f.key ? { severity: f.key } : {},
                                            { preserveState: true, replace: true }
                                        )
                                    }
                                    className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                                        severityFilter === f.key
                                            ? 'bg-[#28A745] text-white'
                                            : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                                    }`}
                                >
                                    {f.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {events.length === 0 ? (
                        <p className="text-xs text-zinc-500">No security events recorded yet.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#F8F9FB] text-zinc-500 uppercase">
                                    <tr>
                                        <th className="px-3 py-2.5">Event</th>
                                        <th className="px-3 py-2.5">Severity</th>
                                        <th className="px-3 py-2.5">Account</th>
                                        <th className="px-3 py-2.5">IP / Path</th>
                                        <th className="px-3 py-2.5">Details</th>
                                        <th className="px-3 py-2.5 text-right">Time</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-100">
                                    {events.map((ev) => (
                                        <tr key={ev.id}>
                                            <td className="px-3 py-2.5 font-mono font-semibold text-zinc-900">
                                                {ev.event_type}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                                        ev.severity === 'critical'
                                                            ? 'bg-rose-100 text-rose-800'
                                                            : ev.severity === 'warning'
                                                              ? 'bg-amber-100 text-amber-800'
                                                              : 'bg-zinc-100 text-zinc-700'
                                                    }`}
                                                >
                                                    {ev.severity}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-zinc-700">
                                                {ev.user_email || '—'}
                                            </td>
                                            <td className="px-3 py-2.5 font-mono text-zinc-500">
                                                {ev.ip_address || '—'} {ev.path ? `• ${ev.path}` : ''}
                                            </td>
                                            <td className="px-3 py-2.5 font-mono text-[11px] text-zinc-500 max-w-xs truncate">
                                                {ev.details ? JSON.stringify(ev.details) : '—'}
                                            </td>
                                            <td className="px-3 py-2.5 text-right text-zinc-500 shrink-0">
                                                {formatDate(ev.created_at)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
