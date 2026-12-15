export interface User {
    id: number;
    name: string;
    email: string;
    role: 'admin' | 'customer';
    phone?: string | null;
}

export interface Category {
    id: number;
    name: string;
    slug: string;
    description?: string | null;
    icon?: string | null;
    sort_order?: number;
    is_active?: boolean;
    products_count?: number;
}

export interface VideoPreviewData {
    provider: 'youtube' | 'mp4';
    video_id?: string;
    embed_url?: string;
    src?: string;
}

export interface ProductCardData {
    id: number;
    title: string;
    slug: string;
    short_description: string;
    product_type: string;
    asset_type: string;
    asset_type_label: string;
    file_format: string;
    file_size_bytes: number;
    file_size_formatted: string;
    files_count?: number;
    duration?: string | null;
    genre_mood?: string | null;
    bpm?: string | null;
    is_free: boolean;
    access_type: 'free' | 'subscription';
    is_featured?: boolean;
    is_demo?: boolean;
    preview_type?: 'gallery' | 'audio' | 'video' | 'website' | 'font' | '3d' | 'presentation';
    video_preview?: VideoPreviewData | null;
    live_preview_url?: string | null;
    audio_preview_url?: string | null;
    tags?: string[];
    is_owned?: boolean;
    download_url?: string | null;
    thumbnail_url: string | null;
    category: {
        id: number;
        name: string;
        slug: string;
    } | null;
}

export interface SubscriptionPlanSummary {
    id: number;
    name: string;
    slug: string;
    billing_interval: 'monthly' | 'yearly' | 'lifetime' | 'free';
    download_limit: number;
    daily_download_limit?: number;
    quota_reset_interval: 'monthly' | 'yearly' | 'never';
    billing_price_paise: number;
}

export interface SubscriptionQuotaSummary {
    has_active_subscription: boolean;
    status: 'active' | 'cancelled' | 'expired' | 'none';
    subscription_id?: number;
    plan: SubscriptionPlanSummary | null;
    downloads_used: number;
    download_limit: number;
    downloads_remaining: number | null;
    daily_download_limit?: number;
    daily_downloads_used?: number;
    daily_downloads_remaining?: number | null;
    is_daily_exhausted?: boolean;
    reset_date: string | null;
    ends_at: string | null;
    is_exhausted: boolean;
}

export interface AssetFieldSchema {
    key: string;
    label: string;
    type: 'text' | 'number' | 'select' | 'boolean' | 'url';
    options?: string[];
    placeholder?: string;
}

export interface AssetTypeSchema {
    key: string;
    label: string;
    preview_type: 'gallery' | 'audio' | 'video' | 'website' | 'font' | '3d' | 'presentation';
    auto_thumbnail: boolean;
    default_icon: string;
    accepted_extensions: string[];
    fields: AssetFieldSchema[];
}

export interface BundleCardData {
    id: number;
    title: string;
    slug: string;
    short_description: string;
    price_paise: number;
    sale_price_paise: number | null;
    effective_price_paise: number;
    combined_value_paise: number;
    is_featured: boolean;
    is_demo?: boolean;
    thumbnail_url: string | null;
    products_count: number;
    included_products: {
        id: number;
        title: string;
        slug: string;
        file_format: string;
        thumbnail_url: string | null;
    }[];
}

export interface SharedProps {
    auth: {
        user: User | null;
    };
    impersonating?: boolean;
    cartCount: number;
    wishlistProductIds: number[];
    subscriptionQuota?: SubscriptionQuotaSummary | null;
    support: {
        support_email?: string;
        support_phone?: string;
        support_whatsapp?: string;
        support_hours?: string;
        announcement_text?: string;
        refund_policy_summary?: string;
    };
    razorpay: {
        testMode: boolean;
        configured: boolean;
        simulatorEnabled: boolean;
    };
    turnstileSiteKey?: string | null;
    flash: {
        success?: string | null;
        error?: string | null;
        info?: string | null;
    };
    [key: string]: unknown;
}
