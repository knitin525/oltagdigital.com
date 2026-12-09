import React, { useCallback } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Clock, Mail, MessageCircle, Phone, Send, ShieldQuestion } from 'lucide-react';
import TurnstileWidget from '@/Components/TurnstileWidget';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import type { SharedProps } from '@/types';

export default function Support() {
    const { auth, support } = usePage<SharedProps>().props;
    const form = useForm({
        name: auth?.user?.name || '',
        email: auth?.user?.email || '',
        phone: '',
        order_number: '',
        subject: '',
        message: '',
        'cf-turnstile-response': '',
    });

    const handleTurnstile = useCallback(
        (token: string) => form.setData('cf-turnstile-response', token),
        [form]
    );

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post('/support', {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('phone', 'order_number', 'subject', 'message');
            },
        });
    };

    return (
        <StorefrontLayout>
            <Head title="Support & Licences" />
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
                <div>
                    <h1 className="font-display font-extrabold text-3xl text-zinc-900">Customer Support</h1>
                    <p className="text-sm text-zinc-600 mt-1">
                        Questions about downloads, Razorpay payments, or commercial licences? Reach out
                        anytime.
                    </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-5 flex items-start gap-3.5">
                        <Mail className="w-5 h-5 text-[#28A745] shrink-0 mt-0.5" />
                        <div>
                            <div className="font-semibold text-sm text-zinc-900">Email Support</div>
                            <div className="text-sm text-zinc-600 mt-0.5">
                                {support?.support_email || 'support@oltagdigital.in'}
                            </div>
                        </div>
                    </div>
                    <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-5 flex items-start gap-3.5">
                        <MessageCircle className="w-5 h-5 text-[#28A745] shrink-0 mt-0.5" />
                        <div>
                            <div className="font-semibold text-sm text-zinc-900">WhatsApp</div>
                            <div className="text-sm text-zinc-600 mt-0.5">
                                {support?.support_whatsapp || '+91 98765 43210'}
                            </div>
                        </div>
                    </div>
                    <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-5 flex items-start gap-3.5">
                        <Phone className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <div className="font-semibold text-sm text-zinc-900">Phone</div>
                            <div className="text-sm text-zinc-600 mt-0.5">
                                {support?.support_phone || '+91 98765 43210'}
                            </div>
                        </div>
                    </div>
                    <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-5 flex items-start gap-3.5">
                        <Clock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <div className="font-semibold text-sm text-zinc-900">Support Hours</div>
                            <div className="text-sm text-zinc-600 mt-0.5">
                                {support?.support_hours || 'Mon–Sat, 10:00 AM – 7:00 PM IST'}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl bg-white border border-zinc-200 shadow-sm p-6 sm:p-8 space-y-5">
                    <div>
                        <h2 className="font-display font-bold text-xl text-zinc-900">
                            Send Us a Query
                        </h2>
                        <p className="text-xs text-zinc-500 mt-1">
                            Have a question about an order, invoice, or licence? Submit your query
                            below and our team will receive an instant email alert at{' '}
                            <span className="font-medium text-zinc-700">
                                {support?.support_email || 'olltagdigital@gmail.com'}
                            </span>
                            .
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1">
                                    Your Name *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    placeholder="Nitin Kumar"
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                                {form.errors.name && (
                                    <p className="text-xs text-rose-600 mt-1">{form.errors.name}</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1">
                                    Email Address *
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    placeholder="you@example.com"
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                                {form.errors.email && (
                                    <p className="text-xs text-rose-600 mt-1">{form.errors.email}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1">
                                    Phone / WhatsApp (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={form.data.phone}
                                    onChange={(e) => form.setData('phone', e.target.value)}
                                    placeholder="+91 98765 43210"
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1">
                                    Order Number (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={form.data.order_number}
                                    onChange={(e) => form.setData('order_number', e.target.value)}
                                    placeholder="OLT-20261209-XXXXXX"
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-zinc-700 mb-1">
                                Subject *
                            </label>
                            <input
                                type="text"
                                required
                                value={form.data.subject}
                                onChange={(e) => form.setData('subject', e.target.value)}
                                placeholder="Need help with my download or invoice"
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                            />
                            {form.errors.subject && (
                                <p className="text-xs text-rose-600 mt-1">{form.errors.subject}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-zinc-700 mb-1">
                                Message *
                            </label>
                            <textarea
                                required
                                rows={4}
                                value={form.data.message}
                                onChange={(e) => form.setData('message', e.target.value)}
                                placeholder="Describe your question or issue..."
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                            />
                            {form.errors.message && (
                                <p className="text-xs text-rose-600 mt-1">{form.errors.message}</p>
                            )}
                        </div>

                        <TurnstileWidget onToken={handleTurnstile} />

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] disabled:opacity-60 text-sm font-semibold text-white cursor-pointer"
                        >
                            <Send className="w-4 h-4" />
                            {form.processing ? 'Sending...' : 'Send Query'}
                        </button>
                    </form>
                </div>

                <div className="rounded-2xl bg-[#F8F9FB] border border-zinc-200 p-6 space-y-5">
                    <h2 className="font-display font-bold text-xl text-zinc-900 flex items-center gap-2">
                        <ShieldQuestion className="w-5 h-5 text-[#28A745]" /> Frequently Asked Questions
                    </h2>

                    <div className="space-y-4 text-sm">
                        <div>
                            <h3 className="font-semibold text-zinc-900">
                                I paid, where is my download?
                            </h3>
                            <p className="text-zinc-600 mt-1">
                                Sign in with the email you used at checkout and visit{' '}
                                <Link href="/my-downloads" className="text-[#28A745] font-semibold underline">
                                    My Downloads
                                </Link>
                                . Even if you closed the payment tab early, our verified payment webhook
                                unlocks your files automatically.
                            </p>
                        </div>

                        <div>
                            <h3 className="font-semibold text-zinc-900">
                                My download link expired — what should I do?
                            </h3>
                            <p className="text-zinc-600 mt-1">
                                Download links are time-limited for security. Simply refresh your My
                                Downloads page to generate a fresh 30-minute download link anytime.
                            </p>
                        </div>

                        <div>
                            <h3 className="font-semibold text-zinc-900">Refund Policy</h3>
                            <p className="text-zinc-600 mt-1">
                                {support?.refund_policy_summary}
                            </p>
                        </div>
                    </div>

                    <div className="pt-3 border-t border-zinc-200 flex flex-wrap gap-4 text-xs font-medium text-zinc-600">
                        <Link href="/about" className="hover:text-[#28A745] underline">
                            About Us
                        </Link>
                        <Link href="/privacy-policy" className="hover:text-[#28A745] underline">
                            Privacy Policy
                        </Link>
                        <Link href="/terms" className="hover:text-[#28A745] underline">
                            Terms &amp; Conditions
                        </Link>
                        <Link href="/cookie-policy" className="hover:text-[#28A745] underline">
                            Cookie Policy
                        </Link>
                    </div>
                </div>
            </div>
        </StorefrontLayout>
    );
}
