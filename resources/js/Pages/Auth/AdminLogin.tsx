import React, { useCallback } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import TurnstileWidget from '@/Components/TurnstileWidget';
import StorefrontLayout from '@/Layouts/StorefrontLayout';

export default function AdminLogin() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: true,
        'cf-turnstile-response': '',
    });

    const handleTurnstile = useCallback(
        (token: string) => setData('cf-turnstile-response', token),
        [setData]
    );

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/login');
    };

    return (
        <StorefrontLayout>
            <Head title="Admin Portal Sign In" />
            <div className="max-w-md mx-auto px-4 py-16">
                <div className="rounded-3xl bg-[#F8F9FB] border border-zinc-200 p-6 sm:p-8 shadow-sm">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold uppercase tracking-wider mb-3">
                        <ShieldCheck className="w-3.5 h-3.5" /> Admin Only
                    </div>
                    <h1 className="font-display font-bold text-2xl text-zinc-900">
                        Admin Portal Sign In
                    </h1>
                    <p className="text-sm text-zinc-600 mt-1">
                        Only store administrator accounts are permitted to access the Admin Dashboard.
                    </p>

                    <form onSubmit={submit} className="mt-6 space-y-4">
                        <div>
                            <label htmlFor="email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                Admin Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                required
                                autoComplete="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745]"
                            />
                            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                Password
                            </label>
                            <input
                                id="password"
                                type="password"
                                required
                                autoComplete="current-password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745]"
                            />
                            {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password}</p>}
                        </div>

                        <TurnstileWidget onToken={handleTurnstile} />

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-sm font-semibold text-white transition-colors"
                        >
                            {processing ? 'Verifying...' : 'Sign in to Admin'}
                        </button>
                    </form>

                    <p className="mt-6 text-center text-xs text-zinc-600">
                        Looking for your customer downloads &amp; orders?{' '}
                        <Link href="/login" className="text-[#28A745] hover:underline font-semibold">
                            Customer Sign In
                        </Link>
                    </p>
                </div>
            </div>
        </StorefrontLayout>
    );
}
