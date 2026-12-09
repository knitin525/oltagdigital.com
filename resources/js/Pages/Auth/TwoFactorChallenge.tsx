import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';

export default function TwoFactorChallenge() {
    const [useRecovery, setUseRecovery] = useState(false);
    const { data, setData, post, processing, errors, clearErrors } = useForm({
        code: '',
        recovery_code: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/two-factor-challenge');
    };

    const toggleMode = () => {
        clearErrors();
        setData(useRecovery ? { code: '', recovery_code: '' } : { code: '', recovery_code: '' });
        setUseRecovery((prev) => !prev);
    };

    return (
        <StorefrontLayout>
            <Head title="2-Step Verification" />
            <div className="max-w-md mx-auto px-4 py-16">
                <div className="rounded-3xl bg-[#F8F9FB] border border-zinc-200 p-6 sm:p-8 shadow-sm">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-[#28A745] flex items-center justify-center mb-4">
                        <ShieldCheck className="w-6 h-6" />
                    </div>
                    <h1 className="font-display font-bold text-2xl text-zinc-900">
                        2-Step Verification
                    </h1>
                    <p className="text-sm text-zinc-600 mt-1">
                        {useRecovery
                            ? 'Enter one of your 8-character recovery codes to access the Admin Dashboard.'
                            : 'Open Google Authenticator or Authy and enter the 6-digit verification code.'}
                    </p>

                    <form onSubmit={submit} className="mt-6 space-y-4">
                        {!useRecovery ? (
                            <div>
                                <label
                                    htmlFor="code"
                                    className="block text-xs font-medium text-zinc-700 mb-1.5"
                                >
                                    6-Digit Authenticator Code
                                </label>
                                <input
                                    id="code"
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    autoFocus
                                    required
                                    maxLength={10}
                                    placeholder="123456"
                                    value={data.code}
                                    onChange={(e) => setData('code', e.target.value)}
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-base font-mono tracking-widest text-zinc-900 focus:outline-none focus:border-[#28A745]"
                                />
                            </div>
                        ) : (
                            <div>
                                <label
                                    htmlFor="recovery_code"
                                    className="block text-xs font-medium text-zinc-700 mb-1.5"
                                >
                                    Recovery Code
                                </label>
                                <input
                                    id="recovery_code"
                                    type="text"
                                    autoComplete="off"
                                    autoFocus
                                    required
                                    placeholder="ABCD-EFGH"
                                    value={data.recovery_code}
                                    onChange={(e) => setData('recovery_code', e.target.value)}
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider text-zinc-900 focus:outline-none focus:border-[#28A745]"
                                />
                            </div>
                        )}

                        {errors.code && <p className="text-xs text-rose-600">{errors.code}</p>}

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] disabled:opacity-50 text-sm font-semibold text-white transition-colors"
                        >
                            {processing ? 'Verifying...' : 'Verify & Continue'}
                        </button>
                    </form>

                    <div className="mt-5 flex items-center justify-between text-xs">
                        <button
                            type="button"
                            onClick={toggleMode}
                            className="inline-flex items-center gap-1.5 font-semibold text-[#28A745] hover:underline"
                        >
                            <KeyRound className="w-3.5 h-3.5" />
                            {useRecovery ? 'Use authenticator code instead' : 'Use a recovery code'}
                        </button>
                        <Link href="/login" className="text-zinc-500 hover:text-zinc-800">
                            Back to Sign in
                        </Link>
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
