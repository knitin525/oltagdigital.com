<?php

namespace App\Services;

class VideoPreviewService
{
    /**
     * Validate and normalize an externally hosted video preview URL.
     *
     * Accepts only HTTPS YouTube links (watch, youtu.be, Shorts, embed) or
     * direct HTTPS .mp4 URLs (preserving query parameters). Rejects HTML/iframes.
     */
    public static function validateAndNormalize(?string $input): ?string
    {
        if ($input === null) {
            return null;
        }

        $trimmed = trim($input);
        if ($trimmed === '') {
            return null;
        }

        if (preg_match('/[<>]|<iframe/i', $trimmed)) {
            return null;
        }

        if (filter_var($trimmed, FILTER_VALIDATE_URL) === false) {
            return null;
        }

        $parts = parse_url($trimmed);
        if (! is_array($parts)) {
            return null;
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));

        if ($scheme !== 'https' || $host === '') {
            return null;
        }

        if (self::extractYouTubeId($trimmed) !== null) {
            return $trimmed;
        }

        $path = strtolower((string) ($parts['path'] ?? ''));
        if ($path !== '' && str_ends_with($path, '.mp4')) {
            return $trimmed;
        }

        return null;
    }

    /**
     * Extract an 11-character YouTube video ID from recognized HTTPS YouTube URLs.
     */
    public static function extractYouTubeId(string $url): ?string
    {
        $parts = parse_url(trim($url));
        if (! is_array($parts)) {
            return null;
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));
        if ($scheme !== 'https' || $host === '') {
            return null;
        }

        $path = trim((string) ($parts['path'] ?? ''), '/');

        if ($host === 'youtu.be' || $host === 'www.youtu.be') {
            $segment = explode('/', $path)[0] ?? '';

            return self::isValidYouTubeId($segment) ? $segment : null;
        }

        $allowedHosts = [
            'youtube.com',
            'www.youtube.com',
            'm.youtube.com',
            'music.youtube.com',
            'youtube-nocookie.com',
            'www.youtube-nocookie.com',
        ];

        if (! in_array($host, $allowedHosts, true)) {
            return null;
        }

        if ($path === 'watch' || $path === '') {
            parse_str((string) ($parts['query'] ?? ''), $query);
            $v = is_string($query['v'] ?? null) ? $query['v'] : '';

            return self::isValidYouTubeId($v) ? $v : null;
        }

        if (preg_match('#^(?:shorts|embed|live|v)/([a-zA-Z0-9_-]{11})(?:/|$)#', $path, $matches)) {
            return $matches[1];
        }

        return null;
    }

    /**
     * Build a safe, structured payload for the frontend player from a stored URL.
     *
     * @return array{provider: 'youtube'|'mp4', video_id?: string, embed_url?: string, src?: string}|null
     */
    public static function toFrontendPayload(?string $url): ?array
    {
        $normalized = self::validateAndNormalize($url);
        if ($normalized === null) {
            return null;
        }

        $youtubeId = self::extractYouTubeId($normalized);
        if ($youtubeId !== null) {
            return [
                'provider' => 'youtube',
                'video_id' => $youtubeId,
                'embed_url' => "https://www.youtube.com/embed/{$youtubeId}?autoplay=1&rel=0&playsinline=1&enablejsapi=1",
            ];
        }

        return [
            'provider' => 'mp4',
            'src' => $normalized,
        ];
    }

    private static function isValidYouTubeId(string $id): bool
    {
        return (bool) preg_match('/^[a-zA-Z0-9_-]{11}$/', $id);
    }
}
