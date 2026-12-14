import React from 'react';
import { Head, Link } from '@inertiajs/react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatDate } from '@/lib/format';

interface LogRow {
    id: number;
    user_name: string;
    user_email: string;
    product_title: string;
    product_slug: string | null;
    file_name: string;
    file_size_formatted: string;
    access_type: string;
    credits_deducted: number;
    ip_address: string | null;
    downloaded_at: string | null;
}

export default function Downloads({ logs }: { logs: { data: LogRow[] } }) {
    return (
        <AdminLayout title="Downloads & Activity">
            <Head title="Downloads & Activity" />

            <div className="space-y-6">
                <div>
                    <h1 className="font-display font-bold text-2xl text-zinc-900">
                        Downloads & Activity
                    </h1>
                    <p className="text-sm text-zinc-500">
                        Audit log of free and subscription-based asset downloads.
                    </p>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-[#F8F9FB] text-xs text-zinc-500 uppercase">
                            <tr>
                                <th className="px-4 py-3">User</th>
                                <th className="px-4 py-3">Asset</th>
                                <th className="px-4 py-3">File Size</th>
                                <th className="px-4 py-3">Access</th>
                                <th className="px-4 py-3">Credits</th>
                                <th className="px-4 py-3">Date</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                            {logs.data.map((log) => (
                                <tr key={log.id} className="hover:bg-zinc-50">
                                    <td className="px-4 py-3">
                                        <div className="font-medium text-zinc-900">{log.user_name}</div>
                                        <div className="text-xs text-zinc-500">{log.user_email}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        {log.product_slug ? (
                                            <Link
                                                href={`/products/${log.product_slug}`}
                                                className="font-medium text-[#28A745] hover:underline"
                                            >
                                                {log.product_title}
                                            </Link>
                                        ) : (
                                            <span className="font-medium text-zinc-800">{log.product_title}</span>
                                        )}
                                        <div className="text-xs text-zinc-500">{log.file_name}</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs font-mono text-zinc-700">
                                        {log.file_size_formatted}
                                    </td>
                                    <td className="px-4 py-3 text-xs capitalize">
                                        <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 font-semibold">
                                            {log.access_type}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-xs font-mono text-zinc-700">
                                        {log.credits_deducted}
                                    </td>
                                    <td className="px-4 py-3 text-xs text-zinc-500">
                                        {formatDate(log.downloaded_at)}
                                    </td>
                                </tr>
                            ))}
                            {logs.data.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-zinc-500">
                                        No download activity recorded yet.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AdminLayout>
    );
}
