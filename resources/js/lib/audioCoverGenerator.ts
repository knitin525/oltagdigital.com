export interface AudioAnalysisResult {
    coverFile: File | null;
    coverSource: 'embedded' | 'generated';
    durationFormatted: string | null;
    durationSeconds: number | null;
    audioFormat: string;
}

const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'webm']);

export function isAudioFile(file: File): boolean {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    return file.type.startsWith('audio/') || AUDIO_EXTS.has(ext);
}

function formatClock(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = Math.round(seconds % 60);
    if (secs === 60) {
        return `${mins + 1}:00`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function hashTitle(input: string): number {
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function syncSafeInt(bytes: Uint8Array, offset: number): number {
    return (
        ((bytes[offset] & 0x7f) << 21) |
        ((bytes[offset + 1] & 0x7f) << 14) |
        ((bytes[offset + 2] & 0x7f) << 7) |
        (bytes[offset + 3] & 0x7f)
    );
}

function uint32BE(bytes: Uint8Array, offset: number): number {
    return (
        ((bytes[offset] << 24) >>> 0) +
        (bytes[offset + 1] << 16) +
        (bytes[offset + 2] << 8) +
        bytes[offset + 3]
    );
}

function extractMp3EmbeddedArt(bytes: Uint8Array): { blob: Blob; ext: string } | null {
    if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
        return null;
    }
    const version = bytes[3];
    if (version < 3 || version > 4) return null;

    const tagSize = syncSafeInt(bytes, 6);
    const limit = Math.min(bytes.length, 10 + tagSize);
    let offset = 10;

    // Skip extended header if present (bit 6 of flags)
    if ((bytes[5] & 0x40) !== 0 && offset + 4 <= limit) {
        const extSize = version === 4 ? syncSafeInt(bytes, offset) : uint32BE(bytes, offset);
        offset += version === 4 ? extSize : extSize + 4;
    }

    while (offset + 10 <= limit) {
        const id = String.fromCharCode(
            bytes[offset],
            bytes[offset + 1],
            bytes[offset + 2],
            bytes[offset + 3]
        );
        if (!/^[A-Z0-9]{4}$/.test(id)) break;

        const frameSize =
            version === 4 ? syncSafeInt(bytes, offset + 4) : uint32BE(bytes, offset + 4);
        offset += 10;
        if (frameSize <= 0 || offset + frameSize > limit) break;

        if (id === 'APIC') {
            const frame = bytes.subarray(offset, offset + frameSize);
            const encoding = frame[0];
            let pos = 1;
            let mime = '';
            while (pos < frame.length && frame[pos] !== 0) {
                mime += String.fromCharCode(frame[pos]);
                pos++;
            }
            pos += 2; // skip NUL + picture type byte

            if (encoding === 1 || encoding === 2) {
                while (pos + 1 < frame.length) {
                    if (frame[pos] === 0 && frame[pos + 1] === 0) {
                        pos += 2;
                        break;
                    }
                    pos += 2;
                }
            } else {
                while (pos < frame.length && frame[pos] !== 0) {
                    pos++;
                }
                pos++;
            }

            if (pos < frame.length - 64) {
                const imgBytes = frame.slice(pos);
                const lower = mime.toLowerCase();
                const normalizedMime = lower.includes('png')
                    ? 'image/png'
                    : lower.includes('webp')
                      ? 'image/webp'
                      : 'image/jpeg';
                const ext =
                    normalizedMime === 'image/png'
                        ? 'png'
                        : normalizedMime === 'image/webp'
                          ? 'webp'
                          : 'jpg';
                return { blob: new Blob([imgBytes], { type: normalizedMime }), ext };
            }
        }

        offset += frameSize;
    }

    return null;
}

function extractMp4CoverArt(bytes: Uint8Array): { blob: Blob; ext: string } | null {
    // Scan top-level metadata bytes for 'covr' atom containing 'data' sub-atom
    for (let i = 0; i + 24 < bytes.length; i++) {
        if (
            bytes[i] === 0x63 &&
            bytes[i + 1] === 0x6f &&
            bytes[i + 2] === 0x76 &&
            bytes[i + 3] === 0x72
        ) {
            if (i < 4) continue;
            const covrSize = uint32BE(bytes, i - 4);
            const covrEnd = Math.min(bytes.length, i - 4 + covrSize);
            let p = i + 4;
            while (p + 16 < covrEnd) {
                const atomSize = uint32BE(bytes, p);
                const type = String.fromCharCode(
                    bytes[p + 4],
                    bytes[p + 5],
                    bytes[p + 6],
                    bytes[p + 7]
                );
                if (atomSize < 16 || p + atomSize > covrEnd) break;
                if (type === 'data') {
                    const typeFlag = uint32BE(bytes, p + 8);
                    const imgBytes = bytes.slice(p + 16, p + atomSize);
                    if (imgBytes.length > 64) {
                        const isPng = typeFlag === 14;
                        const mime = isPng ? 'image/png' : 'image/jpeg';
                        return { blob: new Blob([imgBytes], { type: mime }), ext: isPng ? 'png' : 'jpg' };
                    }
                }
                p += atomSize;
            }
        }
    }
    return null;
}

async function tryExtractEmbeddedArtwork(file: File): Promise<File | null> {
    try {
        const slice = file.slice(0, Math.min(file.size, 4 * 1024 * 1024));
        const buffer = await slice.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

        let art: { blob: Blob; ext: string } | null = null;
        if (ext === 'mp3' || (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33)) {
            art = extractMp3EmbeddedArt(bytes);
        } else if (ext === 'm4a' || ext === 'mp4' || ext === 'aac') {
            art = extractMp4CoverArt(bytes);
        }

        if (!art) return null;
        return new File([art.blob], `auto-audio-embedded.${art.ext}`, { type: art.blob.type });
    } catch {
        return null;
    }
}

async function probeDurationAndPeaks(
    file: File
): Promise<{ durationSeconds: number | null; peaks: number[] | null }> {
    const objectUrl = URL.createObjectURL(file);
    let durationSeconds: number | null = null;

    try {
        durationSeconds = await new Promise<number | null>((resolve) => {
            const audio = document.createElement('audio');
            audio.preload = 'metadata';
            const timer = window.setTimeout(() => resolve(null), 2500);
            audio.onloadedmetadata = () => {
                window.clearTimeout(timer);
                resolve(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : null);
            };
            audio.onerror = () => {
                window.clearTimeout(timer);
                resolve(null);
            };
            audio.src = objectUrl;
        });

        let peaks: number[] | null = null;
        if (file.size <= 35 * 1024 * 1024) {
            const AudioCtx =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
            if (AudioCtx) {
                const ctx = new AudioCtx();
                try {
                    const arr = await file.arrayBuffer();
                    const decoded = await ctx.decodeAudioData(arr);
                    if (!durationSeconds && Number.isFinite(decoded.duration) && decoded.duration > 0) {
                        durationSeconds = decoded.duration;
                    }
                    const ch = decoded.getChannelData(0);
                    const count = 24;
                    const step = Math.max(1, Math.floor(ch.length / count));
                    const raw: number[] = [];
                    for (let i = 0; i < count; i++) {
                        let max = 0;
                        const end = Math.min(ch.length, (i + 1) * step);
                        for (let j = i * step; j < end; j++) {
                            const abs = Math.abs(ch[j]);
                            if (abs > max) max = abs;
                        }
                        raw.push(max);
                    }
                    const gMax = Math.max(0.05, ...raw);
                    peaks = raw.map((v) => Math.max(0.18, Math.min(1, v / gMax)));
                } catch {
                    // Fallback to deterministic waveform bars
                } finally {
                    await ctx.close().catch(() => {});
                }
            }
        }

        return { durationSeconds, peaks };
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

export async function renderGeneratedAudioCover(options: {
    title: string;
    assetType: string;
    fileFormat?: string;
    peaks?: number[] | null;
}): Promise<File | null> {
    if (typeof document === 'undefined') return null;

    const size = 600;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const isSfx = options.assetType === 'sound_effect';
    const palettes = isSfx
        ? [
              ['#064E3B', '#10B981', '#6EE7B7'],
              ['#0F172A', '#0284C7', '#7DD3FC'],
              ['#1E293B', '#28A745', '#86EFAC'],
              ['#1E1B4B', '#0891B2', '#67E8F9'],
          ]
        : [
              ['#1E1B4B', '#7C3AED', '#F472B6'],
              ['#064E3B', '#28A745', '#FDE047'],
              ['#0F172A', '#2563EB', '#38BDF8'],
              ['#4C1D95', '#EC4899', '#FDBA74'],
              ['#134E4A', '#0D9488', '#5EEAD4'],
          ];

    const seed = hashTitle(`${options.title || 'Track'}|${options.assetType}`);
    const pal = palettes[seed % palettes.length];

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, pal[0]);
    grad.addColorStop(0.55, pal[1]);
    grad.addColorStop(1, pal[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Studio light orbs
    const rad = ctx.createRadialGradient(160, 140, 20, 160, 140, 320);
    rad.addColorStop(0, 'rgba(255,255,255,0.28)');
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.beginPath();
    ctx.arc(495, 115, 115, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.arc(110, 505, 145, 0, Math.PI * 2);
    ctx.fill();

    // Top-left pill badge (AUDIO or SFX)
    const pillLabel = isSfx ? 'SFX' : (options.fileFormat || 'AUDIO').slice(0, 8);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.roundRect(44, 44, 128, 44, 22);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillLabel, 108, 67);

    // Center symmetric waveform
    const count = 24;
    const bars =
        options.peaks && options.peaks.length >= count
            ? options.peaks.slice(0, count)
            : Array.from({ length: count }, (_, i) => {
                  const v = Math.abs(Math.sin((i + 1) * 0.65 + (seed % 97)));
                  const env = 0.45 + 0.55 * Math.sin((i / (count - 1)) * Math.PI);
                  return Math.max(0.18, Math.min(1, v * env));
              });

    const totalW = 480;
    const startX = (size - totalW) / 2;
    const barGap = 8;
    const barW = (totalW - barGap * (count - 1)) / count;
    const maxBarH = 190;

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    bars.forEach((norm, idx) => {
        const h = Math.max(24, Math.round(norm * maxBarH));
        const x = startX + idx * (barW + barGap);
        const y = size / 2 - h / 2 + 16;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, h, barW / 2);
        ctx.fill();
    });

    // Subtle track title footer inside artwork
    const cleanTitle = (options.title || (isSfx ? 'Sound Effect' : 'Music Track')).trim();
    if (cleanTitle) {
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '700 26px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        const displayTitle = cleanTitle.length > 26 ? `${cleanTitle.slice(0, 24)}…` : cleanTitle;
        ctx.fillText(displayTitle, size / 2, size - 68);
    }

    const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
    );
    if (!blob) return null;

    return new File([blob], 'auto-audio-cover.jpg', { type: 'image/jpeg' });
}

export async function analyzeAudioUploadAndBuildCover(
    file: File,
    title: string,
    assetType: string
): Promise<AudioAnalysisResult> {
    const ext = file.name.split('.').pop()?.toUpperCase() ?? 'AUDIO';
    const [{ durationSeconds, peaks }, embedded] = await Promise.all([
        probeDurationAndPeaks(file),
        tryExtractEmbeddedArtwork(file),
    ]);

    const durationFormatted =
        durationSeconds && durationSeconds > 0 ? formatClock(durationSeconds) : null;

    if (embedded) {
        return {
            coverFile: embedded,
            coverSource: 'embedded',
            durationFormatted,
            durationSeconds,
            audioFormat: ext,
        };
    }

    const fallbackTitle = title.trim() || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    const generated = await renderGeneratedAudioCover({
        title: fallbackTitle,
        assetType,
        fileFormat: ext,
        peaks,
    });

    return {
        coverFile: generated,
        coverSource: 'generated',
        durationFormatted,
        durationSeconds,
        audioFormat: ext,
    };
}
