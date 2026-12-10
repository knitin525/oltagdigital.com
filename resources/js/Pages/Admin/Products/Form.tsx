import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Eye, ExternalLink, FileArchive, FolderPlus, HardDrive, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import AdminLayout from '@/Layouts/AdminLayout';
import { formatBytes } from '@/lib/format';

interface ExistingProduct {
    id: number;
    category_id: number | null;
    title: string;
    slug: string;
    short_description: string;
    full_description: string;
    product_type: string;
    file_format: string;
    compatible_software: string;
    software_requirements: string;
    tags: string;
    price_inr: string;
    sale_price_inr: string;
    is_free: boolean;
    license_type: 'personal' | 'commercial' | 'extended' | 'custom';
    license_terms: string;
    thumbnail_url: string | null;
    preview_type: 'gallery' | 'audio' | 'video';
    video_preview_url?: string | null;
    live_preview_url?: string | null;
    preview_media: { index: number; type: string; url: string | null; label?: string | null }[];
    status: 'draft' | 'scheduled' | 'published' | 'unpublished' | 'archived';
    scheduled_for: string | null;
    is_featured: boolean;
    version: string;
    has_sales: boolean;
    files: {
        id: number;
        display_name: string;
        storage_driver?: string;
        external_file_id?: string | null;
        size_bytes: number;
        version: string;
        is_active: boolean;
    }[];
}

interface DriveFileItem {
    id: string;
    name: string;
    mimeType?: string;
    size?: string;
    folderName?: string | null;
}

interface DriveFolderItem {
    id: string;
    name: string;
}

interface ProductFormProps {
    product: ExistingProduct | null;
    categories: { id: number; name: string }[];
    googleDriveConnected?: boolean;
    googleDriveCanUpload?: boolean;
    googleDriveFolders?: DriveFolderItem[];
}

export default function ProductForm(props: ProductFormProps) {
    return <ProductFormInner key={props.product?.id ?? 'new'} {...props} />;
}

function ProductFormInner({
    product,
    categories,
    googleDriveConnected = false,
    googleDriveCanUpload = false,
    googleDriveFolders = [],
}: ProductFormProps) {
    const isEdit = Boolean(product);
    const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
    const [driveFolders, setDriveFolders] = useState<DriveFolderItem[]>(googleDriveFolders);
    const [newFolderName, setNewFolderName] = useState('');
    const [creatingFolder, setCreatingFolder] = useState(false);
    const [loadingFolders, setLoadingFolders] = useState(false);
    const [folderMessage, setFolderMessage] = useState<string | null>(null);
    const [loadingDrive, setLoadingDrive] = useState(false);
    const [driveError, setDriveError] = useState<string | null>(null);
    const [fileInputKey, setFileInputKey] = useState(0);

    const { data, setData, post, processing, progress, errors } = useForm<{
        _method?: string;
        category_id: string | number;
        title: string;
        slug: string;
        short_description: string;
        full_description: string;
        product_type: string;
        file_format: string;
        compatible_software: string;
        software_requirements: string;
        tags: string;
        price_inr: string;
        sale_price_inr: string;
        is_free: boolean;
        license_type: 'personal' | 'commercial' | 'extended' | 'custom';
        license_terms: string;
        preview_type: 'gallery' | 'audio' | 'video';
        video_preview_url: string;
        live_preview_url: string;
        status: 'draft' | 'scheduled' | 'published' | 'unpublished' | 'archived';
        scheduled_for: string;
        is_featured: boolean;
        version: string;
        replace_existing_files: boolean;
        thumbnail: File | null;
        preview_files: File[];
        download_files: File[];
        upload_to_google_drive: boolean;
        google_drive_folder_id: string;
        google_drive_file_input: string;
        google_drive_file_name: string;
    }>({
        ...(isEdit ? { _method: 'PUT' } : {}),
        category_id: product?.category_id ?? '',
        title: product?.title ?? '',
        slug: product?.slug ?? '',
        short_description: product?.short_description ?? '',
        full_description: product?.full_description ?? '',
        product_type: product?.product_type ?? 'design_template',
        file_format: product?.file_format ?? 'PSD, PNG',
        compatible_software: product?.compatible_software ?? '',
        software_requirements: product?.software_requirements ?? '',
        tags: product?.tags ?? '',
        price_inr: product?.price_inr ?? '499',
        sale_price_inr: product?.sale_price_inr ?? '',
        is_free: product?.is_free ?? false,
        license_type: product?.license_type ?? 'commercial',
        license_terms: product?.license_terms ?? '',
        preview_type: product?.preview_type ?? 'gallery',
        video_preview_url: product?.video_preview_url ?? '',
        live_preview_url: product?.live_preview_url ?? '',
        status: product?.status ?? 'draft',
        scheduled_for: product?.scheduled_for ?? '',
        is_featured: product?.is_featured ?? false,
        version: product?.version ?? '1.0.0',
        replace_existing_files: false,
        thumbnail: null,
        preview_files: [],
        download_files: [],
        upload_to_google_drive: googleDriveConnected,
        google_drive_folder_id: '',
        google_drive_file_input: '',
        google_drive_file_name: '',
    });
    const isAudio = data.product_type === 'audio_pack';
    const isWebTemplate = data.product_type === 'website_template';

    const loadDriveFolders = async () => {
        setLoadingFolders(true);
        setFolderMessage(null);
        try {
            const res = await fetch('/admin/google-drive/folders', {
                headers: { Accept: 'application/json' },
            });
            const json = await res.json();
            if (res.ok) {
                setDriveFolders(json.folders || []);
            } else {
                setFolderMessage(json.message || 'Could not load Drive folders.');
            }
        } catch {
            setFolderMessage('Could not reach Google Drive.');
        } finally {
            setLoadingFolders(false);
        }
    };

    const createDriveFolder = async () => {
        const trimmed = newFolderName.trim();
        if (!trimmed) {
            return;
        }
        setCreatingFolder(true);
        setFolderMessage(null);
        try {
            const csrfToken =
                (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            const res = await fetch('/admin/google-drive/folders', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                },
                body: JSON.stringify({ name: trimmed }),
            });
            const json = await res.json();
            if (!res.ok) {
                setFolderMessage(json.message || 'Unable to create Google Drive folder.');
            } else {
                setDriveFolders(json.folders || []);
                if (json.folder?.id) {
                    setData('google_drive_folder_id', json.folder.id);
                }
                setNewFolderName('');
                setFolderMessage(`Folder "${json.folder?.name || trimmed}" ready & selected.`);
            }
        } catch {
            setFolderMessage('Could not create folder on Google Drive.');
        } finally {
            setCreatingFolder(false);
        }
    };

    const loadDriveFiles = async () => {
        setLoadingDrive(true);
        setDriveError(null);
        try {
            const res = await fetch('/admin/google-drive/files', {
                headers: { Accept: 'application/json' },
            });
            const json = await res.json();
            if (!res.ok) {
                setDriveError(json.message || 'Unable to load Google Drive files.');
            } else {
                setDriveFiles(json.files || []);
            }
        } catch {
            setDriveError('Could not reach Google Drive.');
        } finally {
            setLoadingDrive(false);
        }
    };

    const submit = (e: React.FormEvent, overrideStatus?: ExistingProduct['status']) => {
        e.preventDefault();
        if (overrideStatus) {
            data.status = overrideStatus;
        }
        const url = isEdit ? `/admin/products/${product!.id}` : '/admin/products';
        post(url, {
            forceFormData: true,
            onSuccess: () => {
                setData((prev) => ({
                    ...prev,
                    thumbnail: null,
                    preview_files: [],
                    download_files: [],
                    replace_existing_files: false,
                    google_drive_file_input: '',
                    google_drive_file_name: '',
                }));
                setFileInputKey((k) => k + 1);
            },
        });
    };

    const errorList = Object.entries(errors);

    return (
        <AdminLayout title={isEdit ? `Edit: ${product!.title}` : 'Add New Product'}>
            <Head title={isEdit ? `Edit ${product!.title}` : 'Add Product'} />

            <form onSubmit={(e) => submit(e)} className="space-y-8">
                {errorList.length > 0 && (
                    <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 space-y-1">
                        <div className="font-semibold">Please fix the following before saving:</div>
                        <ul className="list-disc pl-5 text-xs space-y-0.5">
                            {errorList.map(([field, msg]) => (
                                <li key={field}>{msg}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {progress && (
                    <div className="rounded-xl bg-white border border-emerald-200 p-4">
                        <div className="flex justify-between text-xs text-[#28A745] font-semibold mb-1.5">
                            <span>Uploading files...</span>
                            <span>{progress.percentage}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
                            <div
                                className="h-full bg-[#28A745] transition-all"
                                style={{ width: `${progress.percentage}%` }}
                            />
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-8 space-y-6">
                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                            <h2 className="font-display font-bold text-lg text-zinc-900">Product Details</h2>

                            <div>
                                <label htmlFor="title" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                    Title *
                                </label>
                                <input
                                    id="title"
                                    type="text"
                                    required
                                    value={data.title}
                                    onChange={(e) => setData('title', e.target.value)}
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="slug" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                        URL Slug (auto-generated if blank)
                                    </label>
                                    <input
                                        id="slug"
                                        type="text"
                                        value={data.slug}
                                        onChange={(e) => setData('slug', e.target.value)}
                                        className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 font-mono"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="category_id" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                        Category
                                    </label>
                                    <select
                                        id="category_id"
                                        value={data.category_id}
                                        onChange={(e) => setData('category_id', e.target.value)}
                                        className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                    >
                                        <option value="">Uncategorized</option>
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="short_description" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                    Short Description *
                                </label>
                                <input
                                    id="short_description"
                                    type="text"
                                    required
                                    maxLength={500}
                                    value={data.short_description}
                                    onChange={(e) => setData('short_description', e.target.value)}
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                            </div>

                            <div>
                                <label htmlFor="full_description" className="block text-xs font-medium text-zinc-700 mb-1.5">
                                    Full Description *
                                </label>
                                <textarea
                                    id="full_description"
                                    required
                                    rows={6}
                                    value={data.full_description}
                                    onChange={(e) => setData('full_description', e.target.value)}
                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                />
                            </div>
                        </div>

                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h2 className="font-display font-bold text-lg text-zinc-900">
                                    {isAudio ? 'Audio Format & Tags' : isWebTemplate ? 'Theme Format, Tech Stack & Tags' : 'Format, Software & Tags'}
                                </h2>
                                {isAudio && (
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-[#28A745] text-[11px] font-semibold">
                                        Simplified Audio Mode
                                    </span>
                                )}
                                {isWebTemplate && (
                                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-[#28A745] text-[11px] font-semibold">
                                        Website Template &amp; Theme
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                        Product Type
                                    </label>
                                    <select
                                        value={data.product_type}
                                        onChange={(e) => {
                                            const nextType = e.target.value;
                                            setData((prev) => ({
                                                ...prev,
                                                product_type: nextType,
                                                preview_type:
                                                    nextType === 'audio_pack'
                                                        ? 'audio'
                                                        : nextType === 'website_template'
                                                          ? 'gallery'
                                                          : prev.preview_type,
                                                is_free: nextType === 'audio_pack' ? true : prev.is_free,
                                                price_inr: nextType === 'audio_pack' ? '0' : prev.price_inr,
                                                sale_price_inr: nextType === 'audio_pack' ? '' : prev.sale_price_inr,
                                                file_format:
                                                    nextType === 'audio_pack' &&
                                                    (prev.file_format === 'PSD, PNG' || prev.file_format === 'HTML, CSS, JS' || prev.file_format.trim() === '')
                                                        ? 'MP3, WAV'
                                                        : nextType === 'website_template' &&
                                                            (prev.file_format === 'PSD, PNG' || prev.file_format === 'MP3, WAV' || prev.file_format.trim() === '')
                                                          ? 'HTML, CSS, JS'
                                                          : prev.file_format,
                                                video_preview_url: nextType === 'audio_pack' ? '' : prev.video_preview_url,
                                                live_preview_url: nextType === 'audio_pack' ? '' : prev.live_preview_url,
                                            }));
                                        }}
                                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900"
                                    >
                                        <option value="design_template">Design Template</option>
                                        <option value="website_template">Website Template &amp; Theme</option>
                                        <option value="psd">PSD Mockup / File</option>
                                        <option value="vector">Vector Graphic</option>
                                        <option value="video_template">Video Template</option>
                                        <option value="audio_pack">Audio / Sound Effect</option>
                                        <option value="preset">Preset / LUT</option>
                                        <option value="ebook">E-Book / Guide</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                        File Format *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={data.file_format}
                                        onChange={(e) => setData('file_format', e.target.value)}
                                        placeholder={isAudio ? 'MP3, WAV' : isWebTemplate ? 'HTML, CSS, JS' : 'SVG, AI, EPS'}
                                        className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                    />
                                    {(isAudio || isWebTemplate) && (
                                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                                            {(isAudio
                                                ? ['MP3', 'WAV', 'MP3, WAV', 'OGG']
                                                : ['HTML, CSS, JS', 'React, Tailwind', 'Laravel', 'Next.js', 'WordPress']
                                            ).map((fmt) => (
                                                <button
                                                    key={fmt}
                                                    type="button"
                                                    onClick={() => setData('file_format', fmt)}
                                                    className={`px-2 py-0.5 rounded text-[11px] font-medium border cursor-pointer ${
                                                        data.file_format === fmt
                                                            ? 'bg-[#28A745] border-[#28A745] text-white'
                                                            : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                                                    }`}
                                                >
                                                    {fmt}
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                        Version
                                    </label>
                                    <input
                                        type="text"
                                        value={data.version}
                                        onChange={(e) => setData('version', e.target.value)}
                                        className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                    />
                                </div>
                            </div>

                            {isAudio ? (
                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                        Audio Tags (comma-separated, shown as filter chips)
                                    </label>
                                    <input
                                        type="text"
                                        value={data.tags}
                                        onChange={(e) => setData('tags', e.target.value)}
                                        placeholder="sfx, music, guitar, cinematic, loop"
                                        className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                    />
                                </div>
                            ) : (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                                Compatible Software (comma-separated)
                                            </label>
                                            <input
                                                type="text"
                                                value={data.compatible_software}
                                                onChange={(e) => setData('compatible_software', e.target.value)}
                                                placeholder={isWebTemplate ? 'HTML5, Tailwind CSS, React, Laravel' : 'Adobe Illustrator, Figma'}
                                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                                Tags (comma-separated)
                                            </label>
                                            <input
                                                type="text"
                                                value={data.tags}
                                                onChange={(e) => setData('tags', e.target.value)}
                                                placeholder="minimal, branding, social"
                                                className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                            Software Requirements Note
                                        </label>
                                        <input
                                            type="text"
                                            value={data.software_requirements}
                                            onChange={(e) => setData('software_requirements', e.target.value)}
                                            placeholder="Requires Adobe Photoshop CC 2020 or newer."
                                            className="w-full rounded-xl bg-white border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900"
                                        />
                                    </div>
                                </>
                            )}
                        </div>

                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-5">
                            <h2 className="font-display font-bold text-lg text-zinc-900">
                                {isAudio ? 'Audio Files & Cover Art' : 'Previews & Private Downloadable Files'}
                            </h2>

                            <div className={`grid grid-cols-1 ${isAudio ? '' : 'sm:grid-cols-2'} gap-4`}>
                                <div>
                                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                        {isAudio ? 'Cover Image (Optional)' : 'Thumbnail Image (Public)'}
                                    </label>
                                    <input
                                        key={`thumb-${fileInputKey}`}
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) => setData('thumbnail', e.target.files?.[0] ?? null)}
                                        className="block w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:text-zinc-900"
                                    />
                                    {product?.thumbnail_url && (
                                        <img
                                            src={product.thumbnail_url}
                                            alt="Current thumbnail"
                                            className="mt-2 h-20 rounded-lg object-cover border border-zinc-200"
                                        />
                                    )}
                                </div>

                                {!isAudio && (
                                    <div>
                                        <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                            Primary Preview Type
                                        </label>
                                        <select
                                            value={data.preview_type}
                                            onChange={(e) =>
                                                setData('preview_type', e.target.value as ExistingProduct['preview_type'])
                                            }
                                            className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900"
                                        >
                                            <option value="gallery">Image Gallery</option>
                                            <option value="audio">Audio Sample Player</option>
                                            <option value="video">Video Preview Player</option>
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                                    {isAudio
                                        ? 'Audio Sample Preview (MP3 / WAV / OGG — plays in waveform list)'
                                        : 'Upload Preview Media (Images, MP3/WAV audio samples, or MP4 video)'}
                                </label>
                                <input
                                    key={`preview-${fileInputKey}`}
                                    type="file"
                                    multiple={!isAudio}
                                    accept={isAudio ? 'audio/*,.mp3,.wav,.ogg' : 'image/*,audio/*,video/*'}
                                    onChange={(e) => setData('preview_files', Array.from(e.target.files || []))}
                                    className="block w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-zinc-100 file:text-zinc-900"
                                />
                                {product && product.preview_media.length > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {product.preview_media.map((m) => (
                                            <div
                                                key={m.index}
                                                className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-100 border border-zinc-200 text-xs text-zinc-800"
                                            >
                                                <span className="truncate max-w-[160px]">{m.label || m.type}</span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        router.delete(`/admin/products/${product.id}/preview/${m.index}`, {
                                                            preserveScroll: true,
                                                        })
                                                    }
                                                    className="text-rose-600 hover:text-rose-500"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {!isAudio && (
                                <div className={`space-y-4 ${isWebTemplate ? 'rounded-xl bg-emerald-50/40 border border-emerald-200/80 p-4' : ''}`}>
                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-1.5">
                                            <label
                                                htmlFor="live_preview_url"
                                                className="block text-xs font-semibold text-zinc-800"
                                            >
                                                Live Preview URL {isWebTemplate ? '(Recommended for Website Themes)' : '(Optional)'}
                                            </label>
                                            <div className="flex items-center gap-3">
                                                {data.live_preview_url && /^https?:\/\//i.test(data.live_preview_url.trim()) && (
                                                    <a
                                                        href={data.live_preview_url.trim()}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#28A745] hover:underline"
                                                    >
                                                        Test link <ExternalLink className="w-3 h-3" />
                                                    </a>
                                                )}
                                                {data.live_preview_url && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setData('live_preview_url', '')}
                                                        className="text-[11px] font-medium text-rose-600 hover:text-rose-500"
                                                    >
                                                        Clear
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                        <input
                                            id="live_preview_url"
                                            type="url"
                                            value={data.live_preview_url}
                                            onChange={(e) => setData('live_preview_url', e.target.value)}
                                            placeholder="https://demo.oltagdigital.com/template-preview"
                                            className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400"
                                        />
                                        <p className="mt-1 text-[11px] text-zinc-500">
                                            Adds a &ldquo;Live Preview&rdquo; button on the product card and detail page that opens your live demo site in a new tab.
                                        </p>
                                        {errors.live_preview_url && (
                                            <p className="mt-1 text-xs text-rose-600">{errors.live_preview_url}</p>
                                        )}
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between gap-2 mb-1.5">
                                            <label
                                                htmlFor="video_preview_url"
                                                className="block text-xs font-medium text-zinc-700"
                                            >
                                                Video Preview URL (Optional)
                                            </label>
                                            {data.video_preview_url && (
                                                <button
                                                    type="button"
                                                    onClick={() => setData('video_preview_url', '')}
                                                    className="text-[11px] font-medium text-rose-600 hover:text-rose-500"
                                                >
                                                    Remove preview URL
                                                </button>
                                            )}
                                        </div>
                                        <input
                                            id="video_preview_url"
                                            type="url"
                                            value={data.video_preview_url}
                                            onChange={(e) => setData('video_preview_url', e.target.value)}
                                            placeholder="https://www.youtube.com/watch?v=... or https://cdn.example.com/preview.mp4"
                                            className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400"
                                        />
                                        <p className="mt-1 text-[11px] text-zinc-500">
                                            Public preview only (separate from paid download files). Accepts HTTPS YouTube links (watch, youtu.be, Shorts) or direct HTTPS .mp4 URLs. Streamed directly from the external provider.
                                        </p>
                                        {errors.video_preview_url && (
                                            <p className="mt-1 text-xs text-rose-600">{errors.video_preview_url}</p>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="pt-4 border-t border-zinc-200 space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                                        <UploadCloud className="w-4 h-4 text-[#28A745]" />
                                        {isAudio
                                            ? 'Downloadable Audio File (MP3 / WAV / ZIP)'
                                            : 'Private Downloadable Files (Stored Securely)'}
                                    </label>
                                    {isEdit && (
                                        <label className="flex items-center gap-2 text-xs text-zinc-700">
                                            <input
                                                type="checkbox"
                                                checked={data.replace_existing_files}
                                                onChange={(e) => setData('replace_existing_files', e.target.checked)}
                                                className="rounded border-zinc-300"
                                            />
                                            Replace previous version files
                                        </label>
                                    )}
                                </div>
                                <input
                                    key={`download-${fileInputKey}`}
                                    type="file"
                                    multiple={!isAudio}
                                    accept={isAudio ? 'audio/*,.mp3,.wav,.ogg,.flac,.aac,.zip' : undefined}
                                    onChange={(e) => setData('download_files', Array.from(e.target.files || []))}
                                    className="block w-full text-xs text-zinc-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#28A745] file:text-white"
                                />
                                {googleDriveConnected && (
                                    <div className="space-y-3 rounded-xl bg-emerald-50/50 border border-emerald-200/80 p-3.5">
                                        <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-800">
                                            <input
                                                type="checkbox"
                                                checked={data.upload_to_google_drive}
                                                onChange={(e) =>
                                                    setData('upload_to_google_drive', e.target.checked)
                                                }
                                                className="rounded border-zinc-300"
                                            />
                                            <span>
                                                Auto-upload selected files to Google Drive (`oltag assets`) — zero Hostinger disk storage used
                                            </span>
                                        </label>

                                        {!isAudio && data.upload_to_google_drive && (
                                            <div className="space-y-2.5 pt-1">
                                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                                                    <div className="sm:col-span-6">
                                                        <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                                            Target Google Drive Folder
                                                        </label>
                                                        <div className="flex items-center gap-1.5">
                                                            <select
                                                                value={data.google_drive_folder_id}
                                                                onChange={(e) =>
                                                                    setData('google_drive_folder_id', e.target.value)
                                                                }
                                                                className="w-full rounded-lg bg-white border border-zinc-300 px-2.5 py-2 text-xs text-zinc-900"
                                                            >
                                                                <option value="">
                                                                    Auto-select by file type / category (Music, Video, etc.)
                                                                </option>
                                                                {driveFolders.map((folder) => (
                                                                    <option key={folder.id} value={folder.id}>
                                                                        {folder.name}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                            <button
                                                                type="button"
                                                                onClick={loadDriveFolders}
                                                                disabled={loadingFolders}
                                                                title="Refresh Drive folders"
                                                                className="p-2 rounded-lg bg-white border border-zinc-300 hover:border-[#28A745] text-zinc-700 shrink-0"
                                                            >
                                                                <RefreshCw
                                                                    className={`w-3.5 h-3.5 ${
                                                                        loadingFolders ? 'animate-spin' : ''
                                                                    }`}
                                                                />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="sm:col-span-6">
                                                        <label className="block text-[11px] font-medium text-zinc-700 mb-1">
                                                            Or Create New Folder in Drive
                                                        </label>
                                                        <div className="flex items-center gap-1.5">
                                                            <input
                                                                type="text"
                                                                value={newFolderName}
                                                                onChange={(e) => setNewFolderName(e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') {
                                                                        e.preventDefault();
                                                                        createDriveFolder();
                                                                    }
                                                                }}
                                                                placeholder="e.g. 3D Models, LUTs, Reels"
                                                                className="w-full rounded-lg bg-white border border-zinc-300 px-2.5 py-2 text-xs text-zinc-900"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={createDriveFolder}
                                                                disabled={creatingFolder || !newFolderName.trim()}
                                                                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#28A745] hover:bg-[#218838] disabled:opacity-50 text-xs font-semibold text-white shrink-0"
                                                            >
                                                                <FolderPlus className="w-3.5 h-3.5" />
                                                                {creatingFolder ? 'Creating...' : 'Create'}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>

                                                {folderMessage && (
                                                    <p className="text-[11px] font-medium text-[#218838]">
                                                        {folderMessage}
                                                    </p>
                                                )}

                                                {!googleDriveCanUpload && (
                                                    <p className="text-[11px] text-amber-700">
                                                        If upload fails due to read-only access,{' '}
                                                        <Link
                                                            href="/admin/settings"
                                                            className="font-semibold underline"
                                                        >
                                                            reconnect Google Drive in Settings
                                                        </Link>{' '}
                                                        once to enable Drive uploads.
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {!isAudio && (
                                <div className="rounded-xl bg-[#F8F9FB] border border-zinc-200 p-4 space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                                                <HardDrive className="w-4 h-4 text-[#28A745]" />
                                                <span>Or Attach from Google Drive (Best for Heavy Files)</span>
                                            </div>
                                            <p className="text-[11px] text-zinc-500 mt-0.5">
                                                Upload large files (100MB–2GB+) directly in Google Drive, then select or paste the Drive link here — streamed directly to buyers with zero server storage.
                                            </p>
                                        </div>
                                        {googleDriveConnected ? (
                                            <button
                                                type="button"
                                                onClick={loadDriveFiles}
                                                disabled={loadingDrive}
                                                className="px-3 py-1.5 rounded-lg bg-white border border-zinc-300 hover:border-[#28A745] text-xs font-semibold text-zinc-800"
                                            >
                                                {loadingDrive ? 'Loading Drive...' : 'Browse My Drive'}
                                            </button>
                                        ) : (
                                            <Link
                                                href="/admin/settings"
                                                className="text-[11px] font-semibold text-[#28A745] hover:underline"
                                            >
                                                Connect Google Drive in Settings →
                                            </Link>
                                        )}
                                    </div>

                                    {driveError && (
                                        <p className="text-xs text-rose-600">{driveError}</p>
                                    )}

                                    {driveFiles.length > 0 && (
                                        <div className="max-h-40 overflow-y-auto divide-y divide-zinc-200 rounded-lg bg-white border border-zinc-200">
                                            {driveFiles.map((df) => (
                                                <button
                                                    key={df.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setData('google_drive_file_input', df.id);
                                                        setData('google_drive_file_name', df.name);
                                                    }}
                                                    className="w-full px-3 py-2 text-left text-xs hover:bg-emerald-50 flex items-center justify-between gap-2"
                                                >
                                                    <span className="truncate font-medium text-zinc-900">
                                                        {df.name}
                                                        {df.folderName && (
                                                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 text-zinc-600 font-normal">
                                                                {df.folderName}
                                                            </span>
                                                        )}
                                                    </span>
                                                    <span className="text-[11px] text-[#28A745] font-semibold shrink-0">
                                                        Select
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <input
                                            type="text"
                                            value={data.google_drive_file_input}
                                            onChange={(e) => setData('google_drive_file_input', e.target.value)}
                                            placeholder="Paste Google Drive File URL or File ID"
                                            className="w-full rounded-lg bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                                        />
                                        <input
                                            type="text"
                                            value={data.google_drive_file_name}
                                            onChange={(e) => setData('google_drive_file_name', e.target.value)}
                                            placeholder="Display filename (e.g. pack-v1.zip)"
                                            className="w-full rounded-lg bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                                        />
                                    </div>
                                </div>
                                )}

                                {product && product.files.length > 0 && (
                                    <div className="divide-y divide-zinc-200 rounded-xl bg-[#F8F9FB] border border-zinc-200">
                                        {product.files.map((f) => (
                                            <div
                                                key={f.id}
                                                className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                                            >
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <FileArchive className="w-4 h-4 text-[#28A745] shrink-0" />
                                                    <span className="truncate text-zinc-900">{f.display_name}</span>
                                                    {f.storage_driver === 'google_drive' && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                                                            Google Drive
                                                        </span>
                                                    )}
                                                    {!f.is_active && (
                                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-600">
                                                            Old version
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-3 shrink-0">
                                                    <span className="text-zinc-500">
                                                        v{f.version} • {formatBytes(f.size_bytes)}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            router.delete(`/admin/products/${product.id}/files/${f.id}`, {
                                                                preserveScroll: true,
                                                            })
                                                        }
                                                        className="text-zinc-400 hover:text-rose-600"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-4 space-y-6">
                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                            <h2 className="font-display font-bold text-base text-zinc-900">Pricing (INR)</h2>

                            {isAudio ? (
                                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-[#218838]">
                                    Free Audio Download (₹0) — all audio assets are free with instant 1-click download.
                                </div>
                            ) : (
                                <>
                                    <label className="flex items-center gap-2 text-xs text-zinc-700">
                                        <input
                                            type="checkbox"
                                            checked={data.is_free}
                                            onChange={(e) => setData('is_free', e.target.checked)}
                                            className="rounded border-zinc-300 text-[#28A745]"
                                        />
                                        Offer as a Free Sample
                                    </label>

                                    {!data.is_free && (
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-xs font-medium text-zinc-700 mb-1">
                                                    Price (₹ INR) *
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    required
                                                    value={data.price_inr}
                                                    onChange={(e) => setData('price_inr', e.target.value)}
                                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-medium text-zinc-700 mb-1">
                                                    Sale Price (₹)
                                                </label>
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    min="0"
                                                    value={data.sale_price_inr}
                                                    onChange={(e) => setData('sale_price_inr', e.target.value)}
                                                    className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                                                />
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                            <h2 className="font-display font-bold text-base text-zinc-900">Licence</h2>
                            <select
                                value={data.license_type}
                                onChange={(e) =>
                                    setData('license_type', e.target.value as ExistingProduct['license_type'])
                                }
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900"
                            >
                                <option value="personal">Personal Licence</option>
                                <option value="commercial">Commercial Licence</option>
                                <option value="extended">Extended Commercial</option>
                                <option value="custom">Custom Terms</option>
                            </select>
                            <textarea
                                rows={3}
                                value={data.license_terms}
                                onChange={(e) => setData('license_terms', e.target.value)}
                                placeholder="Describe what buyers are allowed to do..."
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                            />
                        </div>

                        <div className="rounded-2xl bg-white border border-zinc-200 p-6 space-y-4">
                            <h2 className="font-display font-bold text-base text-zinc-900">Publishing</h2>

                            <select
                                value={data.status}
                                onChange={(e) =>
                                    setData('status', e.target.value as ExistingProduct['status'])
                                }
                                className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900"
                            >
                                <option value="draft">Draft</option>
                                <option value="published">Published (Live)</option>
                                <option value="scheduled">Scheduled</option>
                                <option value="unpublished">Unpublished</option>
                                <option value="archived">Archived</option>
                            </select>

                            {data.status === 'scheduled' && (
                                <div>
                                    <label className="block text-xs text-zinc-600 mb-1">Publish At</label>
                                    <input
                                        type="datetime-local"
                                        value={data.scheduled_for}
                                        onChange={(e) => setData('scheduled_for', e.target.value)}
                                        className="w-full rounded-xl bg-white border border-zinc-300 px-3 py-2 text-xs text-zinc-900"
                                    />
                                </div>
                            )}

                            <label className="flex items-center gap-2 text-xs text-zinc-700">
                                <input
                                    type="checkbox"
                                    checked={data.is_featured}
                                    onChange={(e) => setData('is_featured', e.target.checked)}
                                    className="rounded border-zinc-300 text-[#28A745]"
                                />
                                Feature on Homepage
                            </label>

                            <div className="space-y-2.5 pt-2">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="w-full py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-sm font-semibold text-white"
                                >
                                    {processing ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Product'}
                                </button>

                                {data.status !== 'published' && (
                                    <button
                                        type="button"
                                        disabled={processing}
                                        onClick={(e) => submit(e, 'published')}
                                        className="w-full py-2.5 rounded-xl bg-[#28A745] hover:bg-[#218838] text-xs font-semibold text-white"
                                    >
                                        Publish Immediately
                                    </button>
                                )}

                                {isEdit && (
                                    <Link
                                        href={`/products/${product!.slug}?preview=1`}
                                        className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-xs font-semibold text-zinc-900 inline-flex items-center justify-center gap-1.5"
                                    >
                                        <Eye className="w-3.5 h-3.5" /> Preview as Customer
                                    </Link>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </form>
        </AdminLayout>
    );
}
