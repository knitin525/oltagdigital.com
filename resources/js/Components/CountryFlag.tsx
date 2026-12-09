import React from 'react';
import type { CurrencyCode } from '@/lib/currency';

export default function CountryFlag({
    code,
    className = 'w-5 h-5',
}: {
    code: CurrencyCode;
    className?: string;
}) {
    switch (code) {
        case 'INR':
            return (
                <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
                    <clipPath id="flag-in">
                        <circle cx="12" cy="12" r="12" />
                    </clipPath>
                    <g clipPath="url(#flag-in)">
                        <rect width="24" height="8" y="0" fill="#FF9933" />
                        <rect width="24" height="8" y="8" fill="#FFFFFF" />
                        <rect width="24" height="8" y="16" fill="#138808" />
                        <circle cx="12" cy="12" r="2.6" fill="none" stroke="#000080" strokeWidth="1.2" />
                    </g>
                </svg>
            );
        case 'USD':
            return (
                <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
                    <clipPath id="flag-us">
                        <circle cx="12" cy="12" r="12" />
                    </clipPath>
                    <g clipPath="url(#flag-us)">
                        <rect width="24" height="24" fill="#FFFFFF" />
                        <rect width="24" height="3.5" y="0" fill="#B22234" />
                        <rect width="24" height="3.5" y="7" fill="#B22234" />
                        <rect width="24" height="3.5" y="14" fill="#B22234" />
                        <rect width="24" height="3.5" y="21" fill="#B22234" />
                        <rect width="12" height="12" fill="#3C3B6E" />
                    </g>
                </svg>
            );
        case 'EUR':
            return (
                <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
                    <circle cx="12" cy="12" r="12" fill="#003399" />
                    <circle cx="12" cy="5.5" r="1" fill="#FFCC00" />
                    <circle cx="16.5" cy="7.5" r="1" fill="#FFCC00" />
                    <circle cx="18.5" cy="12" r="1" fill="#FFCC00" />
                    <circle cx="16.5" cy="16.5" r="1" fill="#FFCC00" />
                    <circle cx="12" cy="18.5" r="1" fill="#FFCC00" />
                    <circle cx="7.5" cy="16.5" r="1" fill="#FFCC00" />
                    <circle cx="5.5" cy="12" r="1" fill="#FFCC00" />
                    <circle cx="7.5" cy="7.5" r="1" fill="#FFCC00" />
                </svg>
            );
        case 'GBP':
            return (
                <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
                    <clipPath id="flag-gb">
                        <circle cx="12" cy="12" r="12" />
                    </clipPath>
                    <g clipPath="url(#flag-gb)">
                        <rect width="24" height="24" fill="#012169" />
                        <path d="M0 0L24 24M24 0L0 24" stroke="#FFFFFF" strokeWidth="4" />
                        <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2" />
                        <path d="M12 0V24M0 12H24" stroke="#FFFFFF" strokeWidth="6" />
                        <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.5" />
                    </g>
                </svg>
            );
        case 'AED':
            return (
                <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
                    <clipPath id="flag-ae">
                        <circle cx="12" cy="12" r="12" />
                    </clipPath>
                    <g clipPath="url(#flag-ae)">
                        <rect width="24" height="8" y="0" fill="#00732F" />
                        <rect width="24" height="8" y="8" fill="#FFFFFF" />
                        <rect width="24" height="8" y="16" fill="#000000" />
                        <rect width="7" height="24" x="0" fill="#FF0000" />
                    </g>
                </svg>
            );
        case 'AUD':
            return (
                <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
                    <circle cx="12" cy="12" r="12" fill="#00008B" />
                    <rect width="11" height="10" x="2" y="2" fill="#012169" />
                    <path d="M7.5 2V12M2 7H13" stroke="#FFFFFF" strokeWidth="2" />
                    <path d="M7.5 2V12M2 7H13" stroke="#C8102E" strokeWidth="1" />
                    <circle cx="18" cy="8" r="1.3" fill="#FFFFFF" />
                    <circle cx="16" cy="15" r="1.5" fill="#FFFFFF" />
                    <circle cx="19.5" cy="13" r="1" fill="#FFFFFF" />
                </svg>
            );
        case 'CAD':
            return (
                <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
                    <clipPath id="flag-ca">
                        <circle cx="12" cy="12" r="12" />
                    </clipPath>
                    <g clipPath="url(#flag-ca)">
                        <rect width="6" height="24" x="0" fill="#FF0000" />
                        <rect width="12" height="24" x="6" fill="#FFFFFF" />
                        <rect width="6" height="24" x="18" fill="#FF0000" />
                        <circle cx="12" cy="12" r="3" fill="#FF0000" />
                    </g>
                </svg>
            );
        case 'SGD':
            return (
                <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
                    <clipPath id="flag-sg">
                        <circle cx="12" cy="12" r="12" />
                    </clipPath>
                    <g clipPath="url(#flag-sg)">
                        <rect width="24" height="12" y="0" fill="#EF3340" />
                        <rect width="24" height="12" y="12" fill="#FFFFFF" />
                        <circle cx="8" cy="6.5" r="3" fill="#FFFFFF" />
                        <circle cx="9.2" cy="6.5" r="2.5" fill="#EF3340" />
                    </g>
                </svg>
            );
    }
}
