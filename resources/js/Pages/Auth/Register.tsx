import React, { useCallback } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import TurnstileWidget from '@/Components/TurnstileWidget';
import StorefrontLayout from '@/Layouts/StorefrontLayout';

export default function Register({ redirect }: { redirect: string }) {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        password_confirmation: '',
        redirect,
        'cf-turnstile-response': '',
    });

    const handleTurnstile = useCallback(
        (token: string) => setData('cf-turnstile-response', token),
        [setData]
    );

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <StorefrontLayout>
            <Head title="Create Account" />
            <div className="max-w-md mx-auto px-4 py-14">
                <div className="rounded-3xl bg-[#F8F9FB] border border-zinc-200 p-6 sm:p-8 shadow-sm">
                    <h1 className="font-display font-bold text-2xl text-zinc-900">Create your account</h1>
                    <p className="text-sm text-zinc-600 mt-1">
                        Instant access to your purchased digital downloads and invoices.
                    </p>

                    <form onSubmit={submit} className="mt-6 space-y-4">
                        <div>
                            <label htmlFor="name" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                Full name
                            </label>
                            <input
                                id="name"
                                type="text"
                                required
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745]"
                            />
                            {errors.name && <p className="text-xs text-rose-600 mt-1">{errors.name}</p>}
                        </div>

                        <div>
                            <label htmlFor="email" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                Email address
                            </label>
                            <input
                                id="email"
                                type="email"
                                required
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745]"
                            />
                            {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
                        </div>

                        <div>
                            <label htmlFor="phone" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                Phone (optional, for Razorpay receipt)
                            </label>
                            <input
                                id="phone"
                                type="tel"
                                value={data.phone}
                                onChange={(e) => setData('phone', e.target.value)}
                                placeholder="+91 98765 43210"
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745]"
                            />
                            {errors.phone && <p className="text-xs text-rose-600 mt-1">{errors.phone}</p>}
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                Password (min 8 characters)
                            </label>
                            <input
                                id="password"
                                type="password"
                                required
                                minLength={8}
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745]"
                            />
                            {errors.password && <p className="text-xs text-rose-600 mt-1">{errors.password}</p>}
                        </div>

                        <div>
                            <label htmlFor="password_confirmation" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                Confirm password
                            </label>
                            <input
                                id="password_confirmation"
                                type="password"
                                required
                                value={data.password_confirmation}
                                onChange={(e) => setData('password_confirmation', e.target.value)}
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 focus:outline-none focus:border-[#28A745]"
                            />
                        </div>

                        <TurnstileWidget onToken={handleTurnstile} />

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] disabled:opacity-50 text-sm font-semibold text-white transition-colors"
                        >
                            {processing ? 'Creating account...' : 'Create Account'}
                        </button>
                    </form>

                    <p className="mt-6 text-center text-xs text-zinc-600">
                        Already have an account?{' '}
                        <Link
                            href={`/login?redirect=${encodeURIComponent(redirect)}`}
                            className="text-[#28A745] hover:underline font-semibold"
                        >
                            Sign in
                        </Link>
                    </p>
                </div>
            </div>
        </StorefrontLayout>
    );
}
