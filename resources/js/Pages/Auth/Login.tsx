import React, { useCallback } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import TurnstileWidget from '@/Components/TurnstileWidget';
import StorefrontLayout from '@/Layouts/StorefrontLayout';

export default function Login({ redirect }: { redirect: string }) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: true,
        redirect,
        'cf-turnstile-response': '',
    });

    const handleTurnstile = useCallback(
        (token: string) => setData('cf-turnstile-response', token),
        [setData]
    );

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/login');
    };

    return (
        <StorefrontLayout>
            <Head title="Sign in" />
            <div className="max-w-md mx-auto px-4 py-16">
                <div className="rounded-3xl bg-[#F8F9FB] border border-zinc-200 p-6 sm:p-8 shadow-sm">
                    <h1 className="font-display font-bold text-2xl text-zinc-900">Sign in to Oltag Digital</h1>
                    <p className="text-sm text-zinc-600 mt-1">
                        Access your downloads, receipts, and wishlist.
                    </p>

                    <form onSubmit={submit} className="mt-6 space-y-4">
                        <div>
                            <label htmlFor="email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                Email address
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

                        <label className="flex items-center gap-2 text-xs text-zinc-600">
                            <input
                                type="checkbox"
                                checked={data.remember}
                                onChange={(e) => setData('remember', e.target.checked)}
                                className="rounded border-zinc-300 text-[#28A745]"
                            />
                            Keep me signed in
                        </label>

                        <TurnstileWidget onToken={handleTurnstile} />

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] disabled:opacity-50 text-sm font-semibold text-white transition-colors"
                        >
                            {processing ? 'Signing in...' : 'Sign in'}
                        </button>
                    </form>

                    <p className="mt-6 text-center text-xs text-zinc-600">
                        New to Oltag Digital?{' '}
                        <Link
                            href={`/register?redirect=${encodeURIComponent(redirect)}`}
                            className="text-[#28A745] hover:underline font-semibold"
                        >
                            Create an account
                        </Link>
                    </p>
                </div>
            </div>
        </StorefrontLayout>
    );
}
