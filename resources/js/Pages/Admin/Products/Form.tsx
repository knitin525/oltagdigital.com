import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import {
    Check,
    ChevronDown,
    ChevronRight,
    ChevronUp,
    ExternalLink,
    File as FileIcon,
    FileArchive,
    Folder,
    FolderOpen,
    FolderPlus,
    HardDrive,
    Image as ImageIcon,
    Lock,
    Music,
    RefreshCw,
    Search,
    Sparkles,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatBytes } from '@/lib/format';
import {
    analyzeAudioUploadAndBuildCover,
    isAudioFile,
    renderGeneratedAudioCover,
} from '@/lib/audioCoverGenerator';
import type { AssetTypeSchema } from '@/types';

interface CategoryOption {
    id: number;
    name: string;
}

interface ProductFileItem {
    id: number;
    display_name: string;
    original_name: string;
    storage_driver?: 'local' | 'google_drive';
    external_file_id?: string | null;
    size_bytes: number;
    version: string;
    is_active: boolean;
}

interface PreviewMediaItem {
    index: number;
    type: 'image' | 'audio' | 'video';
    path: string;
    url: string | null;
    label: string | null;
}

interface ProductData {
    id: number;
    category_id: number | null;
    title: string;
    slug: string;
    short_description: string;
    full_description: string;
    product_type: string;
    asset_type: string;
    file_format: string;
    downloadable_file_size_bytes: number;
    file_size_formatted: string;
    compatible_software: string;
    software_requirements: string;
    tags: string;
    metadata: Record<string, string | number | boolean>;
    is_free: boolean;
    access_type: 'free' | 'subscription';
    license_type: 'personal' | 'commercial' | 'extended' | 'custom';
    license_terms: string;
    thumbnail_url: string | null;
    thumbnail_source?: string | null;
    preview_type: 'gallery' | 'audio' | 'video' | 'website' | 'font' | '3d' | 'presentation';
    video_preview_url: string;
    preview_media: PreviewMediaItem[];
    status: 'draft' | 'scheduled' | 'published' | 'unpublished' | 'archived';
    scheduled_for: string | null;
    is_featured: boolean;
    version: string;
    has_sales: boolean;
    files: ProductFileItem[];
}

interface DriveFolder {
    id: string;
    name: string;
    modifiedTime?: string;
    webViewLink?: string;
}

interface DriveFileItem {
    id: string;
    name: string;
    mimeType?: string;
    size?: string | number;
    modifiedTime?: string;
    webViewLink?: string;
    parents?: string[];
}

interface DriveBreadcrumb {
    id: string;
    name: string;
}

interface AudioOption {
    id: number;
    title: string;
    file_format: string;
    access_type: string;
}

interface Props {
    product: ProductData | null;
    categories: CategoryOption[];
    audioOptions?: AudioOption[];
    assetSchema: AssetTypeSchema[];
    googleDriveConnected: boolean;
    googleDriveCanUpload: boolean;
    googleDriveFolders: DriveFolder[];
}

export default function ProductForm(props: Props) {
    return <ProductFormInner key={props.product?.id ?? 'new'} {...props} />;
}

function ProductFormInner({
    product,
    categories,
    audioOptions = [],
    assetSchema,
    googleDriveConnected,
    googleDriveCanUpload,
    googleDriveFolders,
}: Props) {
    const isEdit = Boolean(product);
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [showManualThumb, setShowManualThumb] = useState(false);
    const [showDrivePicker, setShowDrivePicker] = useState(false);
    const [showDriveBrowser, setShowDriveBrowser] = useState(false);
    const [driveLoading, setDriveLoading] = useState(false);
    const [driveError, setDriveError] = useState<string | null>(null);
    const [driveSearch, setDriveSearch] = useState('');
    const [driveCurrentFolder, setDriveCurrentFolder] = useState<DriveBreadcrumb | null>(null);
    const [driveBreadcrumbs, setDriveBreadcrumbs] = useState<DriveBreadcrumb[]>([]);
    const [driveBrowserFolders, setDriveBrowserFolders] = useState<DriveFolder[]>([]);
    const [driveBrowserFiles, setDriveBrowserFiles] = useState<DriveFileItem[]>([]);
    const [selectedDrivePath, setSelectedDrivePath] = useState<string>('');
    const [selectedUploadFolderPath, setSelectedUploadFolderPath] = useState<string>('');
    const [showNewFolderInput, setShowNewFolderInput] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [creatingFolder, setCreatingFolder] = useState(false);
    const [fileInputKey, setFileInputKey] = useState(0);
    const [manualThumbChosen, setManualThumbChosen] = useState(false);
    const [thumbPreviewUrl, setThumbPreviewUrl] = useState<string | null>(null);
    const [audioPreviewLocalUrl, setAudioPreviewLocalUrl] = useState<string | null>(null);
    const [audioCoverBadge, setAudioCoverBadge] = useState<string | null>(null);
    const thumbObjectUrlRef = useRef<string | null>(null);
    const audioObjectUrlRef = useRef<string | null>(null);

    const { data, setData, transform, post, processing, errors } = useForm<{
        title: string;
        slug: string;
        category_id: string;
        asset_type: string;
        short_description: string;
        full_description: string;
        file_format: string;
        compatible_software: string;
        software_requirements: string;
        tags: string;
        metadata: Record<string, string | number | boolean>;
        related_audio_id: string;
        access_type: 'free' | 'subscription';
        license_type: 'personal' | 'commercial' | 'extended' | 'custom';
        license_terms: string;
        preview_type: string;
        video_preview_url: string;
        status: string;
        scheduled_for: string;
        is_featured: boolean;
        version: string;
        thumbnail: File | null;
        thumbnail_is_auto: boolean;
        preview_files: File[];
        download_files: File[];
        replace_existing_files: boolean;
        upload_to_google_drive: boolean;
        google_drive_folder_id: string;
        google_drive_file_input: string;
        google_drive_file_name: string;
    }>({
        title: product?.title ?? '',
        slug: product?.slug ?? '',
        category_id: product?.category_id ? String(product.category_id) : '',
        asset_type: product?.asset_type ?? 'graphic_template',
        short_description: product?.short_description ?? '',
        full_description: product?.full_description ?? '',
        file_format: product?.file_format ?? '',
        compatible_software: product?.compatible_software ?? '',
        software_requirements: product?.software_requirements ?? '',
        tags: product?.tags ?? '',
        metadata: product?.metadata ?? {},
        related_audio_id: product?.metadata?.related_audio_id
            ? String(product.metadata.related_audio_id)
            : '',
        access_type: product?.access_type ?? 'subscription',
        license_type: product?.license_type ?? 'commercial',
        license_terms: product?.license_terms ?? '',
        preview_type: product?.preview_type ?? 'gallery',
        video_preview_url: product?.video_preview_url ?? '',
        status: product?.status ?? 'draft',
        scheduled_for: product?.scheduled_for ?? '',
        is_featured: product?.is_featured ?? false,
        version: product?.version ?? '1.0.0',
        thumbnail: null,
        thumbnail_is_auto: false,
        preview_files: [],
        download_files: [],
        replace_existing_files: false,
        upload_to_google_drive: googleDriveCanUpload,
        google_drive_folder_id: '',
        google_drive_file_input: '',
        google_drive_file_name: '',
    });

    const currentSchema = useMemo(
        () => assetSchema.find((s) => s.key === data.asset_type) ?? assetSchema[0],
        [assetSchema, data.asset_type]
    );

    const detectedPendingBytes = useMemo(
        () => data.download_files.reduce((sum, f) => sum + (f.size || 0), 0),
        [data.download_files]
    );

    const existingBytes = product?.downloadable_file_size_bytes ?? 0;
    const totalDisplayedBytes = data.replace_existing_files
        ? detectedPendingBytes
        : existingBytes + detectedPendingBytes;

    const handleAssetTypeChange = (nextType: string) => {
        const schema = assetSchema.find((s) => s.key === nextType);
        setData((prev) => ({
            ...prev,
            asset_type: nextType,
            preview_type: schema?.preview_type ?? 'gallery',
        }));
    };

    useEffect(() => {
        return () => {
            if (thumbObjectUrlRef.current) {
                URL.revokeObjectURL(thumbObjectUrlRef.current);
            }
            if (audioObjectUrlRef.current) {
                URL.revokeObjectURL(audioObjectUrlRef.current);
            }
        };
    }, []);

    const fetchDriveBrowse = async (folderId?: string, queryText?: string) => {
        setDriveLoading(true);
        setDriveError(null);
        try {
            const params = new URLSearchParams();
            if (folderId !== undefined && folderId !== '') {
                params.set('folder_id', folderId);
            }
            if (queryText && queryText.trim() !== '') {
                params.set('q', queryText.trim());
            }
            const qs = params.toString();
            const res = await fetch(`/admin/google-drive/browse${qs ? `?${qs}` : ''}`, {
                headers: { Accept: 'application/json' },
            });
            const payload = await res.json();
            if (!res.ok) {
                throw new Error(payload?.message || 'Unable to load Google Drive folders.');
            }
            setDriveCurrentFolder(payload.currentFolder ?? null);
            setDriveBreadcrumbs(Array.isArray(payload.breadcrumbs) ? payload.breadcrumbs : []);
            setDriveBrowserFolders(Array.isArray(payload.folders) ? payload.folders : []);
            setDriveBrowserFiles(Array.isArray(payload.files) ? payload.files : []);
        } catch (err) {
            setDriveError(err instanceof Error ? err.message : 'Unable to browse Google Drive.');
        } finally {
            setDriveLoading(false);
        }
    };

    useEffect(() => {
        if (!showDriveBrowser) return;
        const timer = setTimeout(() => {
            fetchDriveBrowse(driveCurrentFolder?.id, driveSearch);
        }, driveSearch.trim() ? 300 : 0);
        return () => clearTimeout(timer);
    }, [showDriveBrowser, driveSearch]);

    const handleSelectDriveFile = (file: DriveFileItem) => {
        const ext = file.name.split('.').pop()?.toUpperCase() ?? '';
        const pathParts = driveSearch.trim()
            ? [file.name]
            : [...driveBreadcrumbs.map((b) => b.name), file.name];
        setSelectedDrivePath(pathParts.join(' / '));
        setData((prev) => ({
            ...prev,
            google_drive_file_input: file.id,
            google_drive_file_name: file.name,
            file_format: prev.file_format || (ext.length <= 8 ? ext : ''),
        }));
    };

    const handleUseCurrentFolderForUpload = () => {
        if (!driveCurrentFolder) return;
        const pathLabel = driveBreadcrumbs.map((b) => b.name).join(' / ') || driveCurrentFolder.name;
        setSelectedUploadFolderPath(pathLabel);
        setData('google_drive_folder_id', driveCurrentFolder.id);
    };

    const handleCreateSubfolder = async () => {
        const trimmed = newFolderName.trim();
        if (!trimmed || creatingFolder) return;
        setCreatingFolder(true);
        setDriveError(null);
        try {
            const csrf =
                document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
            const res = await fetch('/admin/google-drive/folders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
                body: JSON.stringify({
                    name: trimmed,
                    parent_id: driveCurrentFolder?.id || undefined,
                }),
            });
            const payload = await res.json();
            if (!res.ok) {
                throw new Error(payload?.message || 'Unable to create subfolder.');
            }
            setNewFolderName('');
            setShowNewFolderInput(false);
            await fetchDriveBrowse(driveCurrentFolder?.id, '');
        } catch (err) {
            setDriveError(err instanceof Error ? err.message : 'Unable to create subfolder.');
        } finally {
            setCreatingFolder(false);
        }
    };

    const setPreviewFromFile = (file: File | null) => {
        if (thumbObjectUrlRef.current) {
            URL.revokeObjectURL(thumbObjectUrlRef.current);
            thumbObjectUrlRef.current = null;
        }
        if (file) {
            const url = URL.createObjectURL(file);
            thumbObjectUrlRef.current = url;
            setThumbPreviewUrl(url);
        } else {
            setThumbPreviewUrl(null);
        }
    };

    const tryAutoCaptureVideoThumbnail = (files: File[]) => {
        if (manualThumbChosen || product?.thumbnail_url) {
            return;
        }
        const videoFile = files.find((f) => {
            const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
            return f.type.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v'].includes(ext);
        });
        if (!videoFile || typeof document === 'undefined') {
            return;
        }

        const videoUrl = URL.createObjectURL(videoFile);
        const video = document.createElement('video');
        video.preload = 'auto';
        video.muted = true;
        video.playsInline = true;
        video.src = videoUrl;

        let captured = false;
        const cleanup = () => {
            URL.revokeObjectURL(videoUrl);
            video.removeAttribute('src');
            video.load();
        };

        const captureFrame = () => {
            if (captured || video.videoWidth === 0 || video.videoHeight === 0) {
                cleanup();
                return;
            }
            captured = true;
            const maxW = 800;
            const maxH = 600;
            const ratio = Math.min(maxW / video.videoWidth, maxH / video.videoHeight, 1);
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(video.videoWidth * ratio));
            canvas.height = Math.max(1, Math.round(video.videoHeight * ratio));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                cleanup();
                return;
            }
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        const thumbFile = new File([blob], 'auto-video-first-scene.jpg', {
                            type: 'image/jpeg',
                        });
                        setData((prev) => ({
                            ...prev,
                            thumbnail: thumbFile,
                            thumbnail_is_auto: true,
                        }));
                        setPreviewFromFile(thumbFile);
                    }
                    cleanup();
                },
                'image/jpeg',
                0.86
            );
        };

        video.onloadedmetadata = () => {
            const targetTime =
                Number.isFinite(video.duration) && video.duration > 0.3
                    ? Math.min(0.2, video.duration * 0.1)
                    : 0;
            if (targetTime > 0) {
                video.currentTime = targetTime;
            } else {
                captureFrame();
            }
        };
        video.onseeked = captureFrame;
        video.onloadeddata = () => {
            if (!captured && video.currentTime === 0) {
                captureFrame();
            }
        };
        video.onerror = cleanup;
    };

    const youtubePreviewThumb = useMemo(() => {
        const raw = (data.video_preview_url || '').trim();
        if (!raw) return null;
        const match = raw.match(
            /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))([a-zA-Z0-9_-]{11})/
        );
        return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : null;
    }, [data.video_preview_url]);

    const tryAutoCaptureAudioAssets = async (files: File[]) => {
        const audioFile = files.find((f) => isAudioFile(f));
        if (!audioFile) {
            return;
        }

        if (audioObjectUrlRef.current) {
            URL.revokeObjectURL(audioObjectUrlRef.current);
            audioObjectUrlRef.current = null;
        }
        const localUrl = URL.createObjectURL(audioFile);
        audioObjectUrlRef.current = localUrl;
        setAudioPreviewLocalUrl(localUrl);

        const analysis = await analyzeAudioUploadAndBuildCover(
            audioFile,
            data.title,
            data.asset_type
        );

        setData((prev) => {
            const nextMeta = { ...prev.metadata };
            if (analysis.durationFormatted && !nextMeta.duration) {
                nextMeta.duration = analysis.durationFormatted;
            }
            if (analysis.audioFormat && !nextMeta.audio_format) {
                nextMeta.audio_format = analysis.audioFormat;
            }
            const shouldSetCover =
                analysis.coverFile && !manualThumbChosen && (!isEdit || !product?.thumbnail_url || prev.thumbnail_is_auto);

            return {
                ...prev,
                metadata: nextMeta,
                file_format: prev.file_format || analysis.audioFormat,
                ...(shouldSetCover
                    ? {
                          thumbnail: analysis.coverFile,
                          thumbnail_is_auto: true,
                      }
                    : {}),
            };
        });

        if (
            analysis.coverFile &&
            !manualThumbChosen &&
            (!isEdit || !product?.thumbnail_url || data.thumbnail_is_auto)
        ) {
            setPreviewFromFile(analysis.coverFile);
            setAudioCoverBadge(
                analysis.coverSource === 'embedded'
                    ? 'Auto-extracted embedded album art'
                    : 'Auto-generated waveform cover icon'
            );
        }
    };

    const handleRegenerateAudioCover = async () => {
        const generated = await renderGeneratedAudioCover({
            title: data.title || 'Audio Track',
            assetType: data.asset_type,
            fileFormat: data.file_format || 'AUDIO',
        });
        if (!generated) return;
        setManualThumbChosen(false);
        setData((prev) => ({
            ...prev,
            thumbnail: generated,
            thumbnail_is_auto: true,
        }));
        setPreviewFromFile(generated);
        setAudioCoverBadge('Auto-generated waveform cover icon');
    };

    const handleDownloadFilesSelected = (files: File[]) => {
        const extensions = Array.from(
            new Set(
                files
                    .map((f) => f.name.split('.').pop()?.toUpperCase() ?? '')
                    .filter(Boolean)
            )
        );
        setData((prev) => ({
            ...prev,
            download_files: files,
            file_format: prev.file_format || extensions.join(', '),
        }));
        tryAutoCaptureVideoThumbnail(files);
        void tryAutoCaptureAudioAssets(files);
    };

    const setMetaField = (key: string, value: string | number | boolean) => {
        setData('metadata', {
            ...data.metadata,
            [key]: value,
        });
    };

    const submitWithStatus = (overrideStatus?: string) => {
        const payloadStatus = overrideStatus ?? data.status;
        const url = isEdit ? `/admin/products/${product!.id}` : '/admin/products';
        transform((current) => ({
            ...current,
            status: payloadStatus,
            ...(isEdit ? { _method: 'PUT' } : {}),
        }));
        post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setData((prev) => ({
                    ...prev,
                    thumbnail: null,
                    thumbnail_is_auto: false,
                    preview_files: [],
                    download_files: [],
                    replace_existing_files: false,
                    google_drive_file_input: '',
                    google_drive_file_name: '',
                }));
                setManualThumbChosen(false);
                setPreviewFromFile(null);
                setAudioCoverBadge(null);
                if (audioObjectUrlRef.current) {
                    URL.revokeObjectURL(audioObjectUrlRef.current);
                    audioObjectUrlRef.current = null;
                }
                setAudioPreviewLocalUrl(null);
                setFileInputKey((k) => k + 1);
            },
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        submitWithStatus();
    };

    const isAudioType = data.asset_type === 'music' || data.asset_type === 'sound_effect';
    const isVideoType =
        data.asset_type === 'video_footage' ||
        data.asset_type === 'video_template' ||
        data.asset_type === 'motion_graphics';

    return (
        <AdminLayout title={isEdit ? `Edit: ${product?.title}` : 'Add New Asset'}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div>
                    <h1 className="font-display font-bold text-2xl text-zinc-900">
                        {isEdit ? 'Edit Digital Asset' : 'Add New Digital Asset'}
                    </h1>
                    <p className="text-sm text-zinc-500 mt-0.5">
                        Select asset type, upload your file, and publish. File size, format, and supported thumbnails are detected automatically.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    {isEdit && (
                        <a
                            href={`/products/${product!.slug}?preview=1`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 bg-white text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                        >
                            <ExternalLink className="w-4 h-4" />
                            Preview as Customer
                        </a>
                    )}
                    <Link
                        href="/admin/products"
                        className="px-3.5 py-2 rounded-xl border border-zinc-200 bg-white text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                        Manage Products
                    </Link>
                </div>
            </div>

            {Object.keys(errors).length > 0 && (
                <div className="mb-5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
                    <p className="font-semibold mb-1">Please fix the following:</p>
                    <ul className="list-disc list-inside space-y-0.5">
                        {Object.entries(errors).map(([k, msg]) => (
                            <li key={k}>{msg}</li>
                        ))}
                    </ul>
                </div>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* LEFT SECTION — 2 columns */}
                <div className="lg:col-span-2 space-y-5">
                    {/* 1. Product Type & Essential Details */}
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 sm:p-6 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-zinc-800 mb-1.5">
                                    Product Type *
                                </label>
                                <select
                                    value={data.asset_type}
                                    onChange={(e) => handleAssetTypeChange(e.target.value)}
                                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm bg-white focus:border-[#28A745] focus:ring-2 focus:ring-[#28A745]/20 outline-none"
                                >
                                    {assetSchema.map((schema) => (
                                        <option key={schema.key} value={schema.key}>
                                            {schema.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-zinc-800 mb-1.5">
                                    Category
                                </label>
                                <select
                                    value={data.category_id}
                                    onChange={(e) => setData('category_id', e.target.value)}
                                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm bg-white focus:border-[#28A745] focus:ring-2 focus:ring-[#28A745]/20 outline-none"
                                >
                                    <option value="">Uncategorized</option>
                                    {categories.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                            {cat.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-zinc-800 mb-1.5">
                                Product Title *
                            </label>
                            <input
                                type="text"
                                required
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                placeholder="e.g. Plastic Transitions Pack"
                                className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm focus:border-[#28A745] focus:ring-2 focus:ring-[#28A745]/20 outline-none"
                            />
                        </div>
                    </div>

                    {/* 2. Original Downloadable File Upload */}
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 sm:p-6 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="font-display font-bold text-base text-zinc-900">
                                    Original Downloadable File
                                </h2>
                                <p className="text-xs text-zinc-500">
                                    Accepted: {currentSchema?.accepted_extensions.map((e) => e.toUpperCase()).join(', ')}
                                </p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#28A745] text-xs font-semibold">
                                <FileArchive className="w-3.5 h-3.5" />
                                {totalDisplayedBytes > 0 ? formatBytes(totalDisplayedBytes) : 'No file yet'}
                            </span>
                        </div>

                        <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-zinc-300 hover:border-[#28A745] bg-zinc-50/70 p-6 cursor-pointer transition-colors text-center">
                            <Upload className="w-7 h-7 text-[#28A745] mb-2" />
                            <span className="text-sm font-semibold text-zinc-800">
                                Click to select downloadable asset file(s)
                            </span>
                            <span className="text-xs text-zinc-500 mt-1">
                                File size and format are automatically detected on upload
                            </span>
                            <input
                                key={`download-${fileInputKey}`}
                                type="file"
                                multiple
                                className="hidden"
                                onChange={(e) =>
                                    handleDownloadFilesSelected(Array.from(e.target.files ?? []))
                                }
                            />
                        </label>

                        {data.download_files.length > 0 && (
                            <div className="space-y-1.5">
                                {data.download_files.map((f, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs"
                                    >
                                        <span className="font-medium text-zinc-800 truncate">{f.name}</span>
                                        <span className="font-mono text-[#28A745] font-semibold shrink-0 ml-2">
                                            {formatBytes(f.size)}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}

                        {isEdit && product && product.files.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-zinc-100">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-zinc-600 uppercase tracking-wide">
                                        Current Stored Files
                                    </span>
                                    <label className="inline-flex items-center gap-1.5 text-xs text-zinc-600">
                                        <input
                                            type="checkbox"
                                            checked={data.replace_existing_files}
                                            onChange={(e) =>
                                                setData('replace_existing_files', e.target.checked)
                                            }
                                        />
                                        Replace existing files on save
                                    </label>
                                </div>
                                {product.files.map((f) => (
                                    <div
                                        key={f.id}
                                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            <HardDrive className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                            <span className="truncate font-medium text-zinc-800">
                                                {f.display_name}
                                            </span>
                                            <span className="text-zinc-500 font-mono shrink-0">
                                                {formatBytes(f.size_bytes)}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.delete(
                                                    `/admin/products/${product.id}/files/${f.id}`,
                                                    { preserveScroll: true }
                                                )
                                            }
                                            className="p-1 text-zinc-400 hover:text-rose-600"
                                            title="Remove file"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {googleDriveConnected && (
                            <div className="pt-2 border-t border-zinc-100">
                                <button
                                    type="button"
                                    onClick={() => setShowDrivePicker(!showDrivePicker)}
                                    className="text-xs font-semibold text-[#28A745] hover:underline"
                                >
                                    {showDrivePicker ? 'Hide Google Drive Options' : '+ Link or Upload to Google Drive'}
                                </button>
                                {showDrivePicker && (
                                    <div className="mt-3 space-y-3 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                                        {googleDriveCanUpload && (
                                            <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
                                                <input
                                                    type="checkbox"
                                                    checked={data.upload_to_google_drive}
                                                    onChange={(e) =>
                                                        setData('upload_to_google_drive', e.target.checked)
                                                    }
                                                />
                                                Upload new files directly to Google Drive
                                            </label>
                                        )}

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                                                    Upload Target Folder
                                                </label>
                                                <select
                                                    value={data.google_drive_folder_id}
                                                    onChange={(e) => {
                                                        setData('google_drive_folder_id', e.target.value);
                                                        setSelectedUploadFolderPath('');
                                                    }}
                                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs bg-white"
                                                >
                                                    <option value="">Auto-select Drive folder</option>
                                                    {selectedUploadFolderPath &&
                                                        data.google_drive_folder_id &&
                                                        !googleDriveFolders.some(
                                                            (f) => f.id === data.google_drive_folder_id
                                                        ) && (
                                                            <option value={data.google_drive_folder_id}>
                                                                {selectedUploadFolderPath}
                                                            </option>
                                                        )}
                                                    {googleDriveFolders.map((folder) => (
                                                        <option key={folder.id} value={folder.id}>
                                                            {folder.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="block text-[11px] font-semibold text-zinc-600 mb-1">
                                                    Link Existing Drive File (ID / URL or Pick Below)
                                                </label>
                                                <input
                                                    type="text"
                                                    value={data.google_drive_file_input}
                                                    onChange={(e) => {
                                                        setData((prev) => ({
                                                            ...prev,
                                                            google_drive_file_input: e.target.value,
                                                            google_drive_file_name: '',
                                                        }));
                                                        setSelectedDrivePath('');
                                                    }}
                                                    placeholder="Paste File ID / URL or pick from Drive browser"
                                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs bg-white"
                                                />
                                            </div>
                                        </div>

                                        {(data.google_drive_file_input || selectedDrivePath) && (
                                            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <Check className="w-3.5 h-3.5 text-[#28A745] shrink-0" />
                                                    <span className="font-medium text-zinc-800 truncate">
                                                        {selectedDrivePath ||
                                                            data.google_drive_file_name ||
                                                            data.google_drive_file_input}
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setData((prev) => ({
                                                            ...prev,
                                                            google_drive_file_input: '',
                                                            google_drive_file_name: '',
                                                        }));
                                                        setSelectedDrivePath('');
                                                    }}
                                                    className="text-zinc-500 hover:text-rose-600 shrink-0"
                                                    title="Clear selected Drive file"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        )}

                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const next = !showDriveBrowser;
                                                    setShowDriveBrowser(next);
                                                    if (next && driveBreadcrumbs.length === 0) {
                                                        fetchDriveBrowse();
                                                    }
                                                }}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-300 hover:border-[#28A745] text-xs font-semibold text-zinc-800 transition-colors"
                                            >
                                                <FolderOpen className="w-3.5 h-3.5 text-[#28A745]" />
                                                {showDriveBrowser
                                                    ? 'Close Drive Folder Browser'
                                                    : 'Browse Drive Folders & Subfolders'}
                                            </button>
                                            <span className="text-[11px] text-zinc-500">
                                                Navigate folders/subfolders to select a target file or upload path
                                            </span>
                                        </div>

                                        {showDriveBrowser && (
                                            <div className="rounded-xl bg-white border border-zinc-200 overflow-hidden">
                                                {/* Browser Header: Breadcrumbs & Actions */}
                                                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-zinc-50 border-b border-zinc-200">
                                                    <div className="flex items-center flex-wrap gap-1 text-xs min-w-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setDriveSearch('');
                                                                fetchDriveBrowse('root', '');
                                                            }}
                                                            className="px-2 py-0.5 rounded hover:bg-zinc-200/70 font-medium text-zinc-600"
                                                            title="Browse entire My Drive"
                                                        >
                                                            My Drive
                                                        </button>
                                                        {driveBreadcrumbs.map((crumb, idx) => (
                                                            <React.Fragment key={crumb.id}>
                                                                <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setDriveSearch('');
                                                                        fetchDriveBrowse(crumb.id, '');
                                                                    }}
                                                                    className={`px-2 py-0.5 rounded truncate max-w-[160px] ${
                                                                        idx === driveBreadcrumbs.length - 1
                                                                            ? 'bg-emerald-50 text-[#28A745] font-semibold'
                                                                            : 'hover:bg-zinc-200/70 text-zinc-700 font-medium'
                                                                    }`}
                                                                >
                                                                    {crumb.name}
                                                                </button>
                                                            </React.Fragment>
                                                        ))}
                                                    </div>

                                                    <div className="flex items-center gap-1.5">
                                                        {driveCurrentFolder && (
                                                            <button
                                                                type="button"
                                                                onClick={handleUseCurrentFolderForUpload}
                                                                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#28A745] text-[11px] font-semibold border border-emerald-200"
                                                            >
                                                                Use This Folder for Upload
                                                            </button>
                                                        )}
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowNewFolderInput(!showNewFolderInput)}
                                                            className="p-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-100 text-zinc-600"
                                                            title="Create subfolder here"
                                                        >
                                                            <FolderPlus className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                fetchDriveBrowse(driveCurrentFolder?.id, driveSearch)
                                                            }
                                                            className="p-1.5 rounded-lg border border-zinc-200 hover:bg-zinc-100 text-zinc-600"
                                                            title="Refresh folder"
                                                        >
                                                            <RefreshCw
                                                                className={`w-3.5 h-3.5 ${driveLoading ? 'animate-spin' : ''}`}
                                                            />
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Search + Optional New Subfolder Bar */}
                                                <div className="p-2.5 border-b border-zinc-100 space-y-2">
                                                    <div className="relative">
                                                        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                                        <input
                                                            type="text"
                                                            value={driveSearch}
                                                            onChange={(e) => setDriveSearch(e.target.value)}
                                                            placeholder="Search files or folders across Drive..."
                                                            className="w-full rounded-lg border border-zinc-200 pl-8 pr-7 py-1.5 text-xs focus:border-[#28A745] outline-none"
                                                        />
                                                        {driveSearch && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setDriveSearch('')}
                                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
                                                            >
                                                                <X className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </div>

                                                    {showNewFolderInput && (
                                                        <div className="flex items-center gap-2">
                                                            <input
                                                                type="text"
                                                                value={newFolderName}
                                                                onChange={(e) => setNewFolderName(e.target.value)}
                                                                placeholder="New subfolder name..."
                                                                className="flex-1 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                                                            />
                                                            <button
                                                                type="button"
                                                                disabled={creatingFolder || !newFolderName.trim()}
                                                                onClick={handleCreateSubfolder}
                                                                className="px-3 py-1.5 rounded-lg bg-[#28A745] text-white text-xs font-semibold disabled:opacity-50"
                                                            >
                                                                {creatingFolder ? 'Creating...' : 'Create'}
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>

                                                {driveError && (
                                                    <div className="px-3 py-2 bg-rose-50 text-rose-700 text-xs border-b border-rose-100">
                                                        {driveError}
                                                    </div>
                                                )}

                                                {/* Browser Contents: Subfolders + Files */}
                                                <div className="max-h-72 overflow-y-auto divide-y divide-zinc-100">
                                                    {driveLoading ? (
                                                        <div className="p-6 text-center text-xs text-zinc-500">
                                                            Loading Google Drive items...
                                                        </div>
                                                    ) : (
                                                        <>
                                                            {driveBrowserFolders.map((folder) => (
                                                                <button
                                                                    key={folder.id}
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setDriveSearch('');
                                                                        fetchDriveBrowse(folder.id, '');
                                                                    }}
                                                                    className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-zinc-50 transition-colors"
                                                                >
                                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                                        <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                                                                        <span className="text-xs font-medium text-zinc-800 truncate">
                                                                            {folder.name}
                                                                        </span>
                                                                    </div>
                                                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 shrink-0">
                                                                        Open
                                                                        <ChevronRight className="w-3.5 h-3.5" />
                                                                    </span>
                                                                </button>
                                                            ))}

                                                            {driveBrowserFiles.map((file) => {
                                                                const isSelected = data.google_drive_file_input === file.id;
                                                                const sizeNum = Number(file.size ?? 0);
                                                                return (
                                                                    <div
                                                                        key={file.id}
                                                                        className={`flex items-center justify-between gap-2 px-3 py-2 text-xs ${
                                                                            isSelected ? 'bg-emerald-50/70' : 'hover:bg-zinc-50'
                                                                        }`}
                                                                    >
                                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                                            <FileIcon className="w-4 h-4 text-blue-500 shrink-0" />
                                                                            <div className="min-w-0">
                                                                                <div className="font-medium text-zinc-800 truncate">
                                                                                    {file.name}
                                                                                </div>
                                                                                <div className="text-[11px] text-zinc-400">
                                                                                    {sizeNum > 0 ? formatBytes(sizeNum) : 'Drive File'}
                                                                                    {file.mimeType ? ` · ${file.mimeType}` : ''}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleSelectDriveFile(file)}
                                                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition-colors ${
                                                                                isSelected
                                                                                    ? 'bg-[#28A745] text-white'
                                                                                    : 'bg-zinc-100 hover:bg-[#28A745] text-zinc-700 hover:text-white'
                                                                            }`}
                                                                        >
                                                                            {isSelected ? 'Selected' : 'Select File'}
                                                                        </button>
                                                                    </div>
                                                                );
                                                            })}

                                                            {driveBrowserFolders.length === 0 &&
                                                                driveBrowserFiles.length === 0 && (
                                                                    <div className="p-6 text-center text-xs text-zinc-500">
                                                                        No folders or files found in this location.
                                                                    </div>
                                                                )}
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* 3. Smart Thumbnail & Preview */}
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 sm:p-6 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <h2 className="font-display font-bold text-base text-zinc-900">
                                    {isAudioType ? 'Track Cover Icon & Preview' : 'Thumbnail & Preview'}{' '}
                                    <span className="text-xs font-normal text-zinc-400">(Optional)</span>
                                </h2>
                                <p className="text-xs text-zinc-500">
                                    {isAudioType
                                        ? 'Auto-updates cover icon from embedded artwork or audio waveform when you upload an audio file.'
                                        : isVideoType
                                          ? 'Optional — automatically captures the video’s first scene when no custom thumbnail is uploaded.'
                                          : currentSchema?.auto_thumbnail
                                            ? 'Automatically generated from your uploaded asset when supported.'
                                            : 'Optional preview thumbnail for this asset type.'}
                                </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                                {isAudioType && (
                                    <button
                                        type="button"
                                        onClick={() => void handleRegenerateAudioCover()}
                                        className="text-xs font-semibold text-zinc-600 hover:text-[#28A745] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                        <RefreshCw className="w-3 h-3" />
                                        Auto Cover
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setShowManualThumb(!showManualThumb)}
                                    className="text-xs font-semibold text-[#28A745] hover:underline cursor-pointer"
                                >
                                    {showManualThumb ? 'Hide Upload' : 'Manual Override'}
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center gap-4">
                            <div
                                className={`${
                                    isAudioType ? 'w-20 h-20 rounded-2xl' : 'w-28 h-20 rounded-xl'
                                } bg-zinc-100 border border-zinc-200 overflow-hidden flex items-center justify-center shrink-0`}
                            >
                                {thumbPreviewUrl || product?.thumbnail_url || youtubePreviewThumb ? (
                                    <img
                                        src={
                                            thumbPreviewUrl ||
                                            product?.thumbnail_url ||
                                            youtubePreviewThumb ||
                                            ''
                                        }
                                        alt={data.title || 'Preview'}
                                        className="w-full h-full object-cover"
                                    />
                                ) : isAudioType ? (
                                    <Music className="w-7 h-7 text-[#28A745]" />
                                ) : (
                                    <ImageIcon className="w-7 h-7 text-zinc-400" />
                                )}
                            </div>
                            <div className="text-xs text-zinc-600 space-y-1 min-w-0 flex-1">
                                {(data.thumbnail_is_auto || product?.thumbnail_source) && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-[#28A745] font-medium">
                                        <Sparkles className="w-3 h-3" />
                                        {data.thumbnail_is_auto
                                            ? audioCoverBadge ||
                                              (isAudioType
                                                  ? 'Auto-generated audio cover icon'
                                                  : 'Auto-captured first video scene')
                                            : `Source: ${product!.thumbnail_source!.replace(/_/g, ' ')}`}
                                    </span>
                                )}
                                <p>
                                    {thumbPreviewUrl || product?.thumbnail_url || youtubePreviewThumb
                                        ? 'Profile / cover icon ready.'
                                        : isAudioType
                                          ? 'Cover icon & duration auto-update as soon as you pick an audio file.'
                                          : isVideoType
                                            ? 'First scene will be captured automatically from your video.'
                                            : 'Will auto-generate on save when supported.'}
                                </p>
                                {(audioPreviewLocalUrl ||
                                    product?.preview_media?.find((m) => m.type === 'audio')?.url) &&
                                    isAudioType && (
                                        <audio
                                            controls
                                            preload="metadata"
                                            src={
                                                audioPreviewLocalUrl ||
                                                product?.preview_media?.find((m) => m.type === 'audio')
                                                    ?.url ||
                                                undefined
                                            }
                                            className="w-full h-9 mt-2"
                                        />
                                    )}
                            </div>
                        </div>

                        {(showManualThumb || !currentSchema?.auto_thumbnail) && (
                            <div className="pt-2">
                                <input
                                    key={`thumb-${fileInputKey}`}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) => {
                                        const picked = e.target.files?.[0] ?? null;
                                        setManualThumbChosen(Boolean(picked));
                                        setData((prev) => ({
                                            ...prev,
                                            thumbnail: picked,
                                            thumbnail_is_auto: false,
                                        }));
                                        setPreviewFromFile(picked);
                                    }}
                                    className="block w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-zinc-100 file:text-zinc-700 hover:file:bg-zinc-200"
                                />
                            </div>
                        )}
                    </div>

                    {/* 4. Conditional Asset-Specific Fields */}
                    {currentSchema && currentSchema.fields.length > 0 && (
                        <div className="rounded-2xl bg-white border border-zinc-200 p-5 sm:p-6 space-y-4">
                            <h2 className="font-display font-bold text-base text-zinc-900">
                                {currentSchema.label} Details
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {currentSchema.fields.map((field) => (
                                    <div key={field.key}>
                                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                            {field.label}
                                        </label>
                                        {field.type === 'select' ? (
                                            <select
                                                value={String(data.metadata[field.key] ?? '')}
                                                onChange={(e) =>
                                                    setMetaField(field.key, e.target.value)
                                                }
                                                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm bg-white"
                                            >
                                                <option value="">Select...</option>
                                                {(field.options ?? []).map((opt) => (
                                                    <option key={opt} value={opt}>
                                                        {opt}
                                                    </option>
                                                ))}
                                            </select>
                                        ) : field.type === 'boolean' ? (
                                            <label className="inline-flex items-center gap-2 text-sm text-zinc-700 pt-1.5">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(data.metadata[field.key])}
                                                    onChange={(e) =>
                                                        setMetaField(field.key, e.target.checked)
                                                    }
                                                />
                                                Yes
                                            </label>
                                        ) : (
                                            <input
                                                type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text'}
                                                value={String(data.metadata[field.key] ?? '')}
                                                onChange={(e) =>
                                                    setMetaField(field.key, e.target.value)
                                                }
                                                placeholder={field.placeholder ?? ''}
                                                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                            />
                                        )}
                                    </div>
                                ))}

                                {isVideoType && (
                                    <>
                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                                Preview Video URL (YouTube or direct HTTPS .mp4)
                                            </label>
                                            <input
                                                type="url"
                                                value={data.video_preview_url}
                                                onChange={(e) =>
                                                    setData('video_preview_url', e.target.value)
                                                }
                                                placeholder="https://www.youtube.com/watch?v=... or https://.../preview.mp4"
                                                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                            />
                                        </div>

                                        <div className="sm:col-span-2">
                                            <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                                Related / Featured Audio Track (Optional)
                                            </label>
                                            <select
                                                value={data.related_audio_id}
                                                onChange={(e) =>
                                                    setData('related_audio_id', e.target.value)
                                                }
                                                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm bg-white"
                                            >
                                                <option value="">
                                                    Auto-suggest matching audio track
                                                </option>
                                                {audioOptions.map((audio) => (
                                                    <option key={audio.id} value={audio.id}>
                                                        {audio.title} ({audio.file_format} ·{' '}
                                                        {audio.access_type === 'free'
                                                            ? 'Free'
                                                            : 'Subscription'}
                                                        )
                                                    </option>
                                                ))}
                                            </select>
                                            <p className="text-[11px] text-zinc-500 mt-1">
                                                Shown at the bottom-right of the video page so visitors can preview and download the matching music/SFX directly.
                                            </p>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* 5. Collapsed Advanced Settings */}
                    <div className="rounded-2xl bg-white border border-zinc-200 overflow-hidden">
                        <button
                            type="button"
                            onClick={() => setShowAdvanced(!showAdvanced)}
                            className="w-full flex items-center justify-between px-5 sm:px-6 py-4 text-left hover:bg-zinc-50 transition-colors"
                        >
                            <div>
                                <span className="font-display font-bold text-sm text-zinc-900">
                                    Advanced Settings
                                </span>
                                <span className="block text-xs text-zinc-500">
                                    Optional slug, descriptions, tags, version, and additional preview gallery
                                </span>
                            </div>
                            {showAdvanced ? (
                                <ChevronUp className="w-4 h-4 text-zinc-500" />
                            ) : (
                                <ChevronDown className="w-4 h-4 text-zinc-500" />
                            )}
                        </button>

                        {showAdvanced && (
                            <div className="p-5 sm:p-6 pt-2 border-t border-zinc-100 space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                            URL Slug (auto-generated if blank)
                                        </label>
                                        <input
                                            type="text"
                                            value={data.slug}
                                            onChange={(e) => setData('slug', e.target.value)}
                                            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                            File Format (auto-detected if blank)
                                        </label>
                                        <input
                                            type="text"
                                            value={data.file_format}
                                            onChange={(e) => setData('file_format', e.target.value)}
                                            placeholder="e.g. AEP, MP4, PSD"
                                            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                        Short Description (optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={data.short_description}
                                        onChange={(e) =>
                                            setData('short_description', e.target.value)
                                        }
                                        className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                        Full Description (optional)
                                    </label>
                                    <textarea
                                        rows={3}
                                        value={data.full_description}
                                        onChange={(e) =>
                                            setData('full_description', e.target.value)
                                        }
                                        className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                            Tags (comma-separated)
                                        </label>
                                        <input
                                            type="text"
                                            value={data.tags}
                                            onChange={(e) => setData('tags', e.target.value)}
                                            placeholder="minimal, transition, modern"
                                            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                            Version
                                        </label>
                                        <input
                                            type="text"
                                            value={data.version}
                                            onChange={(e) => setData('version', e.target.value)}
                                            className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                        Additional Preview Media (Images / Audio / Video)
                                    </label>
                                    <input
                                        key={`preview-${fileInputKey}`}
                                        type="file"
                                        multiple
                                        accept="image/*,audio/*,video/*"
                                        onChange={(e) => {
                                            const files = Array.from(e.target.files ?? []);
                                            setData('preview_files', files);
                                            tryAutoCaptureVideoThumbnail(files);
                                            void tryAutoCaptureAudioAssets(files);
                                        }}
                                        className="block w-full text-xs text-zinc-600"
                                    />
                                </div>

                                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700">
                                    <input
                                        type="checkbox"
                                        checked={data.is_featured}
                                        onChange={(e) => setData('is_featured', e.target.checked)}
                                    />
                                    Feature on Homepage
                                </label>
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT SECTION — PRODUCT ACCESS & PUBLISHING */}
                <div className="space-y-5">
                    {/* PRODUCT ACCESS (Replaces Pricing INR) */}
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-3">
                        <div className="flex items-center justify-between">
                            <h2 className="font-display font-bold text-sm uppercase tracking-wider text-zinc-900">
                                Product Access
                            </h2>
                            <Lock className="w-4 h-4 text-[#28A745]" />
                        </div>

                        <div className="space-y-2.5">
                            <label
                                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                                    data.access_type === 'subscription'
                                        ? 'border-[#28A745] bg-emerald-50/60'
                                        : 'border-zinc-200 hover:bg-zinc-50'
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="access_type"
                                    checked={data.access_type === 'subscription'}
                                    onChange={() => setData('access_type', 'subscription')}
                                    className="mt-1 accent-[#28A745]"
                                />
                                <div>
                                    <div className="text-sm font-semibold text-zinc-900">
                                        Subscription Required
                                    </div>
                                    <div className="text-xs text-zinc-500">
                                        Subscribers download using their plan credits.
                                    </div>
                                </div>
                            </label>

                            <label
                                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                                    data.access_type === 'free'
                                        ? 'border-[#28A745] bg-emerald-50/60'
                                        : 'border-zinc-200 hover:bg-zinc-50'
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="access_type"
                                    checked={data.access_type === 'free'}
                                    onChange={() => setData('access_type', 'free')}
                                    className="mt-1 accent-[#28A745]"
                                />
                                <div>
                                    <div className="text-sm font-semibold text-zinc-900">
                                        Free Download
                                    </div>
                                    <div className="text-xs text-zinc-500">
                                        Available to all visitors without consuming paid credits.
                                    </div>
                                </div>
                            </label>
                        </div>
                    </div>

                    {/* PUBLISHING */}
                    <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-4">
                        <h2 className="font-display font-bold text-sm uppercase tracking-wider text-zinc-900">
                            Publishing
                        </h2>

                        <div>
                            <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                Status
                            </label>
                            <select
                                value={data.status}
                                onChange={(e) => setData('status', e.target.value)}
                                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm bg-white"
                            >
                                <option value="draft">Draft</option>
                                <option value="published">Published</option>
                                <option value="scheduled">Scheduled</option>
                                <option value="unpublished">Unpublished</option>
                                <option value="archived">Archived</option>
                            </select>
                        </div>

                        {data.status === 'scheduled' && (
                            <div>
                                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                                    Schedule Date
                                </label>
                                <input
                                    type="datetime-local"
                                    value={data.scheduled_for}
                                    onChange={(e) => setData('scheduled_for', e.target.value)}
                                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm"
                                />
                            </div>
                        )}

                        <div className="space-y-2 pt-1">
                            <button
                                type="button"
                                disabled={processing}
                                onClick={() => submitWithStatus(isEdit ? data.status : 'draft')}
                                className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors disabled:opacity-50"
                            >
                                {isEdit ? 'Save Changes' : 'Save Draft'}
                            </button>

                            <button
                                type="button"
                                disabled={processing}
                                onClick={() => submitWithStatus('published')}
                                className="w-full py-2.5 px-4 rounded-xl bg-[#28A745] hover:bg-[#218838] text-white text-sm font-semibold transition-colors disabled:opacity-50"
                            >
                                Publish Product
                            </button>
                        </div>
                    </div>
                </div>
            </form>
        </AdminLayout>
    );
}
