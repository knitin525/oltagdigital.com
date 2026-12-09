import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import StorefrontLayout from '@/Layouts/StorefrontLayout';
import type { SharedProps } from '@/types';

interface PolicySection {
    heading: string;
    body: string[];
}

export default function Policy({
    slug,
    title,
    subtitle,
    sections,
}: {
    slug: string;
    title: string;
    subtitle: string;
    sections: PolicySection[];
}) {
    const { support } = usePage<SharedProps>().props;
    const contactEmail = support?.support_email || 'olltagdigital@gmail.com';

    return (
        <StorefrontLayout>
            <Head title={`${title} — Oltag Digital`} />
            <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link
                            href="/support"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#28A745] hover:underline mb-3"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" /> Back to Support &amp; Licences
                        </Link>
                        <h1 className="font-display font-extrabold text-3xl text-zinc-900">{title}</h1>
                        <p className="text-sm text-zinc-600 mt-1">{subtitle}</p>
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                        <ShieldCheck className="w-4 h-4 text-[#28A745]" /> Oltag Digital
                    </div>
                </div>

                <article className="rounded-2xl bg-white border border-zinc-200 shadow-sm p-6 sm:p-8 space-y-6">
                    {sections.map((section) => (
                        <section key={section.heading} className="space-y-2">
                            <h2 className="font-display font-bold text-lg text-zinc-900">
                                {section.heading}
                            </h2>
                            {section.body.map((paragraph, idx) => (
                                <p key={idx} className="text-sm text-zinc-600 leading-relaxed">
                                    {paragraph.replace('{{SUPPORT_EMAIL}}', contactEmail)}
                                </p>
                            ))}
                        </section>
                    ))}
                </article>

                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-zinc-500 pt-2">
                    {[
                        ['about', '/about', 'About Us'],
                        ['privacy-policy', '/privacy-policy', 'Privacy Policy'],
                        ['terms', '/terms', 'Terms & Conditions'],
                        ['cookie-policy', '/cookie-policy', 'Cookie Policy'],
                    ].map(([key, href, label]) => (
                        <Link
                            key={key}
                            href={href}
                            className={
                                slug === key
                                    ? 'text-[#28A745] font-semibold'
                                    : 'hover:text-zinc-900 transition-colors'
                            }
                        >
                            {label}
                        </Link>
                    ))}
                    <Link href="/support" className="hover:text-zinc-900 transition-colors">
                        Contact Support
                    </Link>
                </div>
            </div>
        </StorefrontLayout>
    );
}
