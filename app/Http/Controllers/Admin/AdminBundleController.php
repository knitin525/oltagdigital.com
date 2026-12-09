<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Bundle;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminBundleController extends Controller
{
    public function index(): Response
    {
        $bundles = Bundle::query()
            ->with('products:id,title,price_paise,sale_price_paise,is_free')
            ->latest()
            ->get()
            ->map(fn (Bundle $b) => [
                'id' => $b->id,
                'title' => $b->title,
                'slug' => $b->slug,
                'short_description' => $b->short_description,
                'full_description' => $b->full_description,
                'price_inr' => number_format($b->price_paise / 100, 2, '.', ''),
                'sale_price_inr' => $b->sale_price_paise !== null
                    ? number_format($b->sale_price_paise / 100, 2, '.', '')
                    : '',
                'effective_price_paise' => $b->effectivePricePaise(),
                'combined_value_paise' => $b->combinedProductsValuePaise(),
                'license_type' => $b->license_type,
                'license_terms' => $b->license_terms,
                'status' => $b->status,
                'is_featured' => $b->is_featured,
                'sales_count' => $b->sales_count,
                'thumbnail_url' => $b->thumbnail_path ? '/storage/'.ltrim($b->thumbnail_path, '/') : null,
                'product_ids' => $b->products->pluck('id')->all(),
                'products' => $b->products->map(fn ($p) => ['id' => $p->id, 'title' => $p->title])->all(),
            ]);

        $products = Product::query()
            ->orderBy('title')
            ->get(['id', 'title', 'status', 'price_paise', 'sale_price_paise', 'is_free']);

        return Inertia::render('Admin/Bundles/Index', [
            'bundles' => $bundles,
            'products' => $products,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'unique:bundles,slug'],
            'short_description' => ['required', 'string', 'max:500'],
            'full_description' => ['required', 'string'],
            'price_inr' => ['required', 'numeric', 'min:0'],
            'sale_price_inr' => ['nullable', 'numeric', 'min:0'],
            'license_type' => ['required', 'in:personal,commercial,extended,custom'],
            'license_terms' => ['nullable', 'string', 'max:4000'],
            'status' => ['required', 'in:draft,published,archived'],
            'is_featured' => ['boolean'],
            'product_ids' => ['required', 'array', 'min:1'],
            'product_ids.*' => ['integer', 'exists:products,id'],
            'thumbnail' => ['nullable', 'image', 'max:102400'],
        ]);

        $thumbnailPath = $request->hasFile('thumbnail')
            ? $request->file('thumbnail')->store('previews/bundles', 'public')
            : null;

        $bundle = Bundle::create([
            'title' => $validated['title'],
            'slug' => $this->uniqueSlug($validated['slug'] ?: $validated['title']),
            'short_description' => $validated['short_description'],
            'full_description' => $validated['full_description'],
            'thumbnail_path' => $thumbnailPath,
            'price_paise' => (int) round(((float) $validated['price_inr']) * 100),
            'sale_price_paise' => ! empty($validated['sale_price_inr'])
                ? (int) round(((float) $validated['sale_price_inr']) * 100)
                : null,
            'license_type' => $validated['license_type'],
            'license_terms' => $validated['license_terms'] ?? null,
            'status' => $validated['status'],
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
        ]);

        $syncData = [];
        foreach ($validated['product_ids'] as $idx => $productId) {
            $syncData[$productId] = ['sort_order' => $idx];
        }
        $bundle->products()->sync($syncData);

        return back()->with('success', 'Bundle created.');
    }

    public function update(Request $request, Bundle $bundle): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', Rule::unique('bundles', 'slug')->ignore($bundle->id)],
            'short_description' => ['required', 'string', 'max:500'],
            'full_description' => ['required', 'string'],
            'price_inr' => ['required', 'numeric', 'min:0'],
            'sale_price_inr' => ['nullable', 'numeric', 'min:0'],
            'license_type' => ['required', 'in:personal,commercial,extended,custom'],
            'license_terms' => ['nullable', 'string', 'max:4000'],
            'status' => ['required', 'in:draft,published,archived'],
            'is_featured' => ['boolean'],
            'product_ids' => ['required', 'array', 'min:1'],
            'product_ids.*' => ['integer', 'exists:products,id'],
            'thumbnail' => ['nullable', 'image', 'max:102400'],
        ]);

        $thumbnailPath = $request->hasFile('thumbnail')
            ? $request->file('thumbnail')->store('previews/bundles', 'public')
            : $bundle->thumbnail_path;

        $bundle->update([
            'title' => $validated['title'],
            'slug' => $this->uniqueSlug($validated['slug'] ?: $validated['title'], $bundle->id),
            'short_description' => $validated['short_description'],
            'full_description' => $validated['full_description'],
            'thumbnail_path' => $thumbnailPath,
            'price_paise' => (int) round(((float) $validated['price_inr']) * 100),
            'sale_price_paise' => ! empty($validated['sale_price_inr'])
                ? (int) round(((float) $validated['sale_price_inr']) * 100)
                : null,
            'license_type' => $validated['license_type'],
            'license_terms' => $validated['license_terms'] ?? null,
            'status' => $validated['status'],
            'is_featured' => (bool) ($validated['is_featured'] ?? false),
        ]);

        $syncData = [];
        foreach ($validated['product_ids'] as $idx => $productId) {
            $syncData[$productId] = ['sort_order' => $idx];
        }
        $bundle->products()->sync($syncData);

        return back()->with('success', 'Bundle updated.');
    }

    public function destroy(Bundle $bundle): RedirectResponse
    {
        if ($bundle->sales_count > 0) {
            $bundle->update(['status' => 'archived', 'is_featured' => false]);
            $bundle->delete();
            return back()->with('info', 'Bundle archived. Existing buyers retain their product entitlements.');
        }

        $bundle->forceDelete();
        return back()->with('success', 'Bundle deleted.');
    }

    private function uniqueSlug(string $source, ?int $ignoreId = null): string
    {
        $base = Str::slug($source) ?: 'bundle';
        $slug = $base;
        $counter = 2;

        while (Bundle::withTrashed()
            ->where('slug', $slug)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists()) {
            $slug = $base.'-'.$counter++;
        }

        return $slug;
    }
}
