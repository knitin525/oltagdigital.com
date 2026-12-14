import { useEffect, useState } from 'react';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'AUD' | 'CAD' | 'SGD';

export interface CurrencyOption {
    code: CurrencyCode;
    label: string;
    country: string;
    symbol: string;
    locale: string;
    rateFromInr: number; // 1 INR = X currency
}

export const CURRENCIES: CurrencyOption[] = [
    { code: 'INR', label: 'INR (₹)', country: 'India', symbol: '₹', locale: 'en-IN', rateFromInr: 1 },
    { code: 'USD', label: 'USD ($)', country: 'United States', symbol: '$', locale: 'en-US', rateFromInr: 0.0118 },
    { code: 'EUR', label: 'EUR (€)', country: 'Europe', symbol: '€', locale: 'de-DE', rateFromInr: 0.0110 },
    { code: 'GBP', label: 'GBP (£)', country: 'United Kingdom', symbol: '£', locale: 'en-GB', rateFromInr: 0.0093 },
    { code: 'AED', label: 'AED', country: 'UAE', symbol: 'AED ', locale: 'en-AE', rateFromInr: 0.0434 },
    { code: 'AUD', label: 'AUD (A$)', country: 'Australia', symbol: 'A$', locale: 'en-AU', rateFromInr: 0.0182 },
    { code: 'CAD', label: 'CAD (C$)', country: 'Canada', symbol: 'C$', locale: 'en-CA', rateFromInr: 0.0165 },
    { code: 'SGD', label: 'SGD (S$)', country: 'Singapore', symbol: 'S$', locale: 'en-SG', rateFromInr: 0.0158 },
];

const STORAGE_KEY = 'oltag_currency';
const EVENT_NAME = 'oltag:currency-changed';

export function getSavedCurrency(): CurrencyCode {
    if (typeof window === 'undefined') return 'INR';
    const saved = window.localStorage.getItem(STORAGE_KEY) as CurrencyCode | null;
    if (saved && CURRENCIES.some((c) => c.code === saved)) {
        return saved;
    }
    return 'INR';
}

export function setSavedCurrency(code: CurrencyCode): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY, code);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: code }));
}

export function formatConvertedPrice(paise?: number | null, currencyCode: CurrencyCode = 'INR'): string {
    const value = Number(paise);
    if (!Number.isFinite(value) || value <= 0) return 'Free';

    const opt = CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[0];
    const inrAmount = value / 100;
    const converted = inrAmount * opt.rateFromInr;

    if (opt.code === 'INR') {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: converted % 1 === 0 ? 0 : 2,
            maximumFractionDigits: 2,
        }).format(converted);
    }

    return new Intl.NumberFormat(opt.locale, {
        style: 'currency',
        currency: opt.code,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(converted);
}

export function useCurrency() {
    const [currency, setCurrencyState] = useState<CurrencyCode>(() => getSavedCurrency());

    useEffect(() => {
        const handler = (e: Event) => {
            const custom = e as CustomEvent<CurrencyCode>;
            if (custom.detail) {
                setCurrencyState(custom.detail);
            } else {
                setCurrencyState(getSavedCurrency());
            }
        };
        window.addEventListener(EVENT_NAME, handler);
        window.addEventListener('storage', handler);
        return () => {
            window.removeEventListener(EVENT_NAME, handler);
            window.removeEventListener('storage', handler);
        };
    }, []);

    const changeCurrency = (code: CurrencyCode) => {
        setSavedCurrency(code);
        setCurrencyState(code);
    };

    const formatPrice = (paise?: number | null) => formatConvertedPrice(paise, currency);

    return { currency, changeCurrency, formatPrice };
}
