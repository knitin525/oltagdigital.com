<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'razorpay' => [
        'key' => env('RAZORPAY_KEY_ID', ''),
        'secret' => env('RAZORPAY_KEY_SECRET', ''),
        'webhook_secret' => env('RAZORPAY_WEBHOOK_SECRET', ''),
        'test_mode' => (bool) env('RAZORPAY_TEST_MODE', true),
        'simulator_enabled' => (bool) env('RAZORPAY_SIMULATOR_ENABLED', true),
    ],

    'google_drive' => [
        'client_id' => trim((string) env('GOOGLE_DRIVE_CLIENT_ID', '')),
        'client_secret' => trim((string) env('GOOGLE_DRIVE_CLIENT_SECRET', '')),
        'redirect_uri' => rtrim((string) (env('GOOGLE_DRIVE_REDIRECT_URI') ?: rtrim((string) env('APP_URL', 'http://127.0.0.1:8080'), '/').'/admin/google-drive/callback'), '/'),
        'folder_id' => trim((string) env('GOOGLE_DRIVE_FOLDER_ID', '')),
    ],

    'turnstile' => [
        'site_key' => env('TURNSTILE_SITE_KEY', ''),
        'secret_key' => env('TURNSTILE_SECRET_KEY', ''),
    ],

    'adsense' => [
        'publisher_id' => env('ADSENSE_PUBLISHER_ID', 'ca-pub-9067808309837795'),
        'verification_enabled' => filter_var(env('ADSENSE_VERIFICATION_ENABLED', true), FILTER_VALIDATE_BOOL),
        'ads_enabled' => filter_var(env('ADSENSE_ADS_ENABLED', false), FILTER_VALIDATE_BOOL),
        'auto_ads_enabled' => filter_var(env('ADSENSE_AUTO_ADS_ENABLED', false), FILTER_VALIDATE_BOOL),
        'emergency_disable' => filter_var(env('ADSENSE_EMERGENCY_DISABLE', false), FILTER_VALIDATE_BOOL),
    ],

];
