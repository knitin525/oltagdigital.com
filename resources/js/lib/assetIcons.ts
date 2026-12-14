import {
    BookOpen,
    Box,
    Clapperboard,
    FileArchive,
    Film,
    FolderOpen,
    Globe,
    Image as ImageIcon,
    Layers,
    LayoutGrid,
    Music,
    Palette,
    PenTool,
    Presentation,
    SlidersHorizontal,
    Smartphone,
    Sparkles,
    Type,
    Volume2,
    Wand2,
    type LucideIcon,
} from 'lucide-react';

const EXACT_ICON_MAP: Record<string, LucideIcon> = {
    photo: ImageIcon,
    image: ImageIcon,
    vector: PenTool,
    'pen-tool': PenTool,
    illustration: Palette,
    palette: Palette,
    graphic_template: Layers,
    design_template: Layers,
    layers: Layers,
    video_footage: Film,
    film: Film,
    video_template: Clapperboard,
    clapperboard: Clapperboard,
    motion_graphics: Sparkles,
    sparkles: Sparkles,
    music: Music,
    sound_effect: Volume2,
    'volume-2': Volume2,
    presentation: Presentation,
    website_template: Globe,
    globe: Globe,
    ui_kit: LayoutGrid,
    'layout-grid': LayoutGrid,
    font: Type,
    type: Type,
    '3d_model': Box,
    box: Box,
    mockup: Smartphone,
    smartphone: Smartphone,
    photoshop_action: Wand2,
    'wand-2': Wand2,
    lightroom_preset: SlidersHorizontal,
    sliders: SlidersHorizontal,
    ebook: BookOpen,
    other: FileArchive,
    'file-archive': FileArchive,
};

/**
 * Resolves a Lucide icon for an asset type key, AssetSchemaService default_icon,
 * or category slug/name without falling back to generic folders for known types.
 */
export function getAssetIcon(keyOrSlug?: string | null): LucideIcon {
    const raw = (keyOrSlug ?? '').toLowerCase().trim();
    if (!raw) return FolderOpen;

    if (EXACT_ICON_MAP[raw]) {
        return EXACT_ICON_MAP[raw];
    }

    if (raw.includes('sound-effect') || raw.includes('sound_effect') || raw.includes('sfx')) {
        return Volume2;
    }
    if (raw.includes('music') || raw.includes('audio')) {
        return Music;
    }
    if (raw.includes('transition') || raw.includes('video-template') || raw.includes('after-effect')) {
        return Clapperboard;
    }
    if (raw.includes('motion')) {
        return Sparkles;
    }
    if (raw.includes('footage') || raw.includes('video')) {
        return Film;
    }
    if (raw.includes('presentation') || raw.includes('slide') || raw.includes('ppt')) {
        return Presentation;
    }
    if (raw.includes('website') || raw.includes('theme') || raw.includes('web')) {
        return Globe;
    }
    if (raw.includes('ui-kit') || raw.includes('ui_kit') || raw.includes('interface')) {
        return LayoutGrid;
    }
    if (raw.includes('vector') || raw.includes('svg') || raw.includes('icon')) {
        return PenTool;
    }
    if (raw.includes('illustration')) {
        return Palette;
    }
    if (raw.includes('mockup')) {
        return Smartphone;
    }
    if (raw.includes('action')) {
        return Wand2;
    }
    if (raw.includes('preset') || raw.includes('lut') || raw.includes('lightroom')) {
        return SlidersHorizontal;
    }
    if (raw.includes('design') || raw.includes('graphic')) {
        return Layers;
    }
    if (raw.includes('photo') || raw.includes('stock') || raw.includes('image')) {
        return ImageIcon;
    }
    if (raw.includes('font') || raw.includes('typography')) {
        return Type;
    }
    if (raw.includes('3d') || raw.includes('model')) {
        return Box;
    }
    if (raw.includes('ebook') || raw.includes('book') || raw.includes('guide')) {
        return BookOpen;
    }
    if (raw.includes('other')) {
        return FileArchive;
    }

    return FolderOpen;
}
