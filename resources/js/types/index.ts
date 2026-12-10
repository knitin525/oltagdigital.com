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
    file_format: string;
    price_paise: number;
    sale_price_paise: number | null;
    effective_price_paise: number;
    is_free: boolean;
    is_featured?: boolean;
    is_demo?: boolean;
    preview_type?: 'gallery' | 'audio' | 'video';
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
