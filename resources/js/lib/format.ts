export function formatInr(paise?: number | null): string {
    const value = Number(paise);
    if (!Number.isFinite(value) || value <= 0) return 'Free';
    const rupees = value / 100;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
        maximumFractionDigits: 2,
    }).format(rupees);
}

export function formatBytes(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return 'File size unavailable';
    if (bytes < 1024) return `${bytes} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let value = bytes / 1024;
    let i = 0;
    while (value >= 1024 && i < units.length - 1) {
        value /= 1024;
        i++;
    }
    const decimals = value >= 100 ? 0 : 1;
    return `${value.toFixed(decimals)} ${units[i]}`;
}

export function formatDate(iso?: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}
