<?php

use App\Http\Controllers\Admin\AdminBundleController;
use App\Http\Controllers\Admin\AdminCategoryController;
use App\Http\Controllers\Admin\AdminCollectionController;
use App\Http\Controllers\Admin\AdminCouponController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminOrderController;
use App\Http\Controllers\Admin\AdminProductController;
use App\Http\Controllers\Admin\AdminSecurityController;
use App\Http\Controllers\Admin\AdminSettingsController;
use App\Http\Controllers\Admin\AdminSubscriptionController;
use App\Http\Controllers\Admin\AdminTwoFactorController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\Admin\GoogleDriveController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\CustomerDashboardController;
use App\Http\Controllers\DownloadController;
use App\Http\Controllers\StorefrontController;
use App\Http\Controllers\SubscriptionController;
use App\Http\Controllers\WebhookController;
use App\Http\Controllers\WishlistController;
use Illuminate\Support\Facades\Route;

Route::get('/ads.txt', [StorefrontController::class, 'adsTxt'])->name('ads.txt');

// Storefront
Route::get('/', [StorefrontController::class, 'home'])->name('home');
Route::get('/explore', [StorefrontController::class, 'explore'])->name('explore');
Route::get('/audio', [StorefrontController::class, 'audio'])->name('audio');
Route::get('/audio/{product}/preview', [DownloadController::class, 'streamAudioPreview'])
    ->name('audio.preview');
Route::get('/audio/{product}/download/{file}', [DownloadController::class, 'downloadFreeAudio'])
    ->middleware('throttle:commerce')
    ->name('downloads.audio-free');
Route::get('/categories', [StorefrontController::class, 'categories'])->name('categories');
Route::get('/bundles', [StorefrontController::class, 'bundles'])->name('bundles');
Route::get('/bundles/{slug}', [StorefrontController::class, 'bundleShow'])->name('bundles.show');
Route::get('/products/{slug}', [StorefrontController::class, 'productShow'])->name('products.show');
Route::get('/pricing', [SubscriptionController::class, 'pricing'])->name('pricing');
Route::redirect('/subscriptions', '/pricing')->name('subscriptions.index');
Route::post('/products/{product}/download', [DownloadController::class, 'requestDownload'])
    ->middleware('throttle:commerce')
    ->name('products.download');
Route::get('/downloads/free/{product}/{file}', [DownloadController::class, 'download'])
    ->name('downloads.free-file');
Route::get('/support', [StorefrontController::class, 'support'])->name('support');
Route::get('/about', [StorefrontController::class, 'about'])->name('about');
Route::get('/privacy-policy', [StorefrontController::class, 'privacyPolicy'])->name('privacy-policy');
Route::get('/terms', [StorefrontController::class, 'terms'])->name('terms');
Route::get('/cookie-policy', [StorefrontController::class, 'cookiePolicy'])->name('cookie-policy');
Route::post('/support', [StorefrontController::class, 'submitSupportQuery'])
    ->middleware('throttle:10,1')
    ->name('support.submit');

// Authentication
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth');
    Route::get('/admin/login', [AuthController::class, 'showAdminLogin'])->name('admin.login');
    Route::post('/admin/login', [AuthController::class, 'adminLogin'])
        ->middleware('throttle:auth')
        ->name('admin.login.post');
    Route::get('/two-factor-challenge', [AuthController::class, 'showTwoFactorChallenge'])->name('two-factor.login');
    Route::post('/two-factor-challenge', [AuthController::class, 'verifyTwoFactorChallenge'])
        ->middleware('throttle:auth')
        ->name('two-factor.verify');
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth');
});
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth')->name('logout');

// Cart
Route::get('/cart', [CartController::class, 'index'])->name('cart.index');
Route::post('/cart/add', [CartController::class, 'add'])->middleware('throttle:commerce')->name('cart.add');
Route::delete('/cart/{cartItem}', [CartController::class, 'remove'])->name('cart.remove');
Route::post('/cart/apply-coupon', [CartController::class, 'applyCoupon'])->middleware('throttle:commerce')->name('cart.apply-coupon');

// Webhooks (CSRF-exempt in bootstrap/app.php, verified via HMAC signature)
Route::post('/webhooks/razorpay', [WebhookController::class, 'razorpay'])->name('webhooks.razorpay');

// Authenticated Customer Routes
Route::middleware('auth')->group(function () {
    Route::get('/wishlist', [WishlistController::class, 'index'])->name('wishlist.index');
    Route::post('/wishlist/toggle', [WishlistController::class, 'toggle'])->name('wishlist.toggle');

    Route::get('/checkout', [CheckoutController::class, 'show'])->name('checkout.show');
    Route::post('/checkout/create-order', [CheckoutController::class, 'createOrder'])->middleware('throttle:commerce')->name('checkout.create-order');
    Route::post('/checkout/verify', [CheckoutController::class, 'verifyPayment'])->middleware('throttle:commerce')->name('checkout.verify');
    Route::post('/checkout/failed', [CheckoutController::class, 'markFailed'])->middleware('throttle:commerce')->name('checkout.failed');
    Route::post('/products/{product}/claim-free', [CheckoutController::class, 'claimFree'])->middleware('throttle:commerce')->name('products.claim-free');

    Route::get('/dashboard', [CustomerDashboardController::class, 'dashboard'])->name('customer.dashboard');
    Route::post('/subscriptions/create-order', [SubscriptionController::class, 'createOrder'])->middleware('throttle:commerce')->name('subscriptions.create-order');
    Route::post('/subscriptions/verify', [SubscriptionController::class, 'verifyPayment'])->middleware('throttle:commerce')->name('subscriptions.verify');
    Route::post('/subscriptions/cancel', [SubscriptionController::class, 'cancel'])->name('subscriptions.cancel');
    Route::redirect('/user', '/dashboard')->name('customer.user-alias');
    Route::redirect('/user/dashboard', '/dashboard')->name('customer.user-dashboard-alias');
    Route::get('/my-downloads', [CustomerDashboardController::class, 'index'])->name('customer.downloads');
    Route::post('/impersonation/stop', [AdminUserController::class, 'stopImpersonating'])->name('impersonation.stop');
    Route::get('/orders/{order:order_number}/receipt', [CustomerDashboardController::class, 'receipt'])->name('orders.receipt');
    Route::get('/orders/{order:order_number}/invoice.pdf', [CustomerDashboardController::class, 'invoicePdf'])->name('orders.invoice-pdf');

    // Signed private file download (works even if product was removed from storefront after purchase)
    Route::get('/downloads/{product}/{file}', [DownloadController::class, 'download'])
        ->withTrashed()
        ->name('downloads.file');
});

// Admin Dashboard
Route::middleware(['auth', 'admin', 'throttle:admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', [AdminDashboardController::class, 'index'])->name('dashboard');

    Route::get('/products', [AdminProductController::class, 'index'])->name('products.index');
    Route::get('/products/create', [AdminProductController::class, 'create'])->name('products.create');
    Route::post('/products', [AdminProductController::class, 'store'])->name('products.store');
    Route::get('/products/{product}/edit', [AdminProductController::class, 'edit'])->name('products.edit');
    Route::match(['put', 'post'], '/products/{product}', [AdminProductController::class, 'update'])->name('products.update');
    Route::post('/products/{product}/duplicate', [AdminProductController::class, 'duplicate'])->name('products.duplicate');
    Route::post('/products/{id}/status', [AdminProductController::class, 'updateStatus'])->name('products.status');
    Route::delete('/products/{product}', [AdminProductController::class, 'destroy'])->name('products.destroy');
    Route::delete('/products/{product}/files/{file}', [AdminProductController::class, 'deleteFile'])->name('products.files.destroy');
    Route::delete('/products/{product}/preview/{index}', [AdminProductController::class, 'deletePreviewMedia'])->name('products.preview.destroy');

    Route::get('/categories', [AdminCategoryController::class, 'index'])->name('categories.index');
    Route::post('/categories', [AdminCategoryController::class, 'store'])->name('categories.store');
    Route::put('/categories/{category}', [AdminCategoryController::class, 'update'])->name('categories.update');
    Route::delete('/categories/{category}', [AdminCategoryController::class, 'destroy'])->name('categories.destroy');

    Route::get('/bundles', [AdminBundleController::class, 'index'])->name('bundles.index');
    Route::post('/bundles', [AdminBundleController::class, 'store'])->name('bundles.store');
    Route::put('/bundles/{bundle}', [AdminBundleController::class, 'update'])->name('bundles.update');
    Route::delete('/bundles/{bundle}', [AdminBundleController::class, 'destroy'])->name('bundles.destroy');

    Route::get('/coupons', [AdminCouponController::class, 'index'])->name('coupons.index');
    Route::post('/coupons', [AdminCouponController::class, 'store'])->name('coupons.store');
    Route::put('/coupons/{coupon}', [AdminCouponController::class, 'update'])->name('coupons.update');
    Route::delete('/coupons/{coupon}', [AdminCouponController::class, 'destroy'])->name('coupons.destroy');

    Route::get('/collections', [AdminCollectionController::class, 'index'])->name('collections.index');
    Route::post('/collections', [AdminCollectionController::class, 'store'])->name('collections.store');
    Route::put('/collections/{collection}', [AdminCollectionController::class, 'update'])->name('collections.update');
    Route::delete('/collections/{collection}', [AdminCollectionController::class, 'destroy'])->name('collections.destroy');

    Route::get('/orders', [AdminOrderController::class, 'index'])->name('orders.index');
    Route::post('/orders/{order}/status', [AdminOrderController::class, 'updateStatus'])->name('orders.status');

    Route::get('/subscription-plans', [AdminSubscriptionController::class, 'plans'])->name('subscription-plans.index');
    Route::post('/subscription-plans', [AdminSubscriptionController::class, 'storePlan'])->name('subscription-plans.store');
    Route::put('/subscription-plans/{plan}', [AdminSubscriptionController::class, 'updatePlan'])->name('subscription-plans.update');
    Route::post('/subscription-plans/{plan}/toggle', [AdminSubscriptionController::class, 'togglePlanStatus'])->name('subscription-plans.toggle');
    Route::delete('/subscription-plans/{plan}', [AdminSubscriptionController::class, 'destroyPlan'])->name('subscription-plans.destroy');
    Route::get('/subscribers', [AdminSubscriptionController::class, 'subscribers'])->name('subscribers.index');
    Route::get('/downloads', [AdminSubscriptionController::class, 'downloads'])->name('downloads.index');

    Route::get('/users', [AdminUserController::class, 'index'])->name('users.index');
    Route::get('/users/{user}', [AdminUserController::class, 'show'])->name('users.show');
    Route::post('/users/{user}/impersonate', [AdminUserController::class, 'impersonate'])->name('users.impersonate');

    Route::get('/security', [AdminSecurityController::class, 'index'])->name('security.index');

    Route::get('/settings', [AdminSettingsController::class, 'index'])->name('settings.index');
    Route::post('/settings', [AdminSettingsController::class, 'update'])->name('settings.update');
    Route::post('/settings/adsense', [AdminSettingsController::class, 'updateAdSense'])->name('settings.adsense.update');
    Route::post('/settings/two-factor/enable', [AdminTwoFactorController::class, 'enable'])->name('two-factor.enable');
    Route::post('/settings/two-factor/confirm', [AdminTwoFactorController::class, 'confirm'])->name('two-factor.confirm');
    Route::post('/settings/two-factor/recovery-codes', [AdminTwoFactorController::class, 'regenerateRecoveryCodes'])->name('two-factor.recovery-codes');
    Route::post('/settings/two-factor/disable', [AdminTwoFactorController::class, 'disable'])->name('two-factor.disable');

    Route::get('/google-drive/connect', [GoogleDriveController::class, 'connect'])->name('google-drive.connect');
    Route::get('/google-drive/callback', [GoogleDriveController::class, 'callback'])->name('google-drive.callback');
    Route::post('/google-drive/disconnect', [GoogleDriveController::class, 'disconnect'])->name('google-drive.disconnect');
    Route::post('/google-drive/test', [GoogleDriveController::class, 'testConnection'])->name('google-drive.test');
    Route::get('/google-drive/browse', [GoogleDriveController::class, 'browse'])->name('google-drive.browse');
    Route::get('/google-drive/files', [GoogleDriveController::class, 'listFiles'])->name('google-drive.files');
    Route::get('/google-drive/folders', [GoogleDriveController::class, 'listFolders'])->name('google-drive.folders');
    Route::post('/google-drive/folders', [GoogleDriveController::class, 'createFolder'])->name('google-drive.folders.store');
});
