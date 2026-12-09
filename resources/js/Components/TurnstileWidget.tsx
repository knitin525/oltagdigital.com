import React, { useEffect, useRef } from 'react';
import { usePage } from '@inertiajs/react';
import type { SharedProps } from '@/types';

declare global {
    interface Window {
        turnstile?: {
            render: (el: HTMLElement, opts: Record<string, unknown>) => string;
            remove: (id: string) => void;
        };
    }
}

export default function TurnstileWidget({ onToken }: { onToken: (token: string) => void }) {
    const { turnstileSiteKey } = usePage<SharedProps>().props;
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!turnstileSiteKey || !containerRef.current) return;

        let widgetId: string | null = null;
        const renderWidget = () => {
            if (window.turnstile && containerRef.current && !widgetId) {
                widgetId = window.turnstile.render(containerRef.current, {
                    sitekey: turnstileSiteKey,
                    callback: (token: string) => onToken(token),
                    'expired-callback': () => onToken(''),
                });
            }
        };

        if (window.turnstile) {
            renderWidget();
        } else {
            const existing = document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]');
            if (!existing) {
                const script = document.createElement('script');
                script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
                script.async = true;
                script.defer = true;
                script.onload = renderWidget;
                document.head.appendChild(script);
            } else {
                existing.addEventListener('load', renderWidget);
            }
        }

        return () => {
            if (widgetId && window.turnstile) {
                window.turnstile.remove(widgetId);
            }
        };
    }, [turnstileSiteKey, onToken]);

    if (!turnstileSiteKey) return null;

    return <div ref={containerRef} className="my-1" />;
}
