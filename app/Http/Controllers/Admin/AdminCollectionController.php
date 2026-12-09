<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\HomepageCollection;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminCollectionController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Collections/Index', [
            'collections' => HomepageCollection::query()
                ->with('products:id,title')
                ->orderBy('sort_order')
                ->get()
                ->map(fn (HomepageCollection $c) => [
                    'id' => $c->id,
                    'title' => $c->title,
                    'slug' => $c->slug,
                    'subtitle' => $c->subtitle,
                    'sort_order' => $c->sort_order,
                    'is_active' => $c->is_active,
                    'product_ids' => $c->products->pluck('id')->all(),
                    'products' => $c->products->map(fn ($p) => ['id' => $p->id, 'title' => $p->title])->all(),
                ]),
            'products' => Product::query()->published()->orderBy('title')->get(['id', 'title']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:120', 'unique:homepage_collections,slug'],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
            'product_ids' => ['nullable', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
        ]);

        $collection = HomepageCollection::create([
            'title' => $validated['title'],
            'slug' => $validated['slug'] ? Str::slug($validated['slug']) : Str::slug($validated['title']),
            'subtitle' => $validated['subtitle'] ?? null,
            'sort_order' => $validated['sort_order'] ?? 0,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        $sync = [];
        foreach (($validated['product_ids'] ?? []) as $idx => $id) {
            $sync[$id] = ['sort_order' => $idx];
        }
        $collection->products()->sync($sync);

        return back()->with('success', 'Homepage collection created.');
    }

    public function update(Request $request, HomepageCollection $collection): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'slug' => ['required', 'string', 'max:120', Rule::unique('homepage_collections', 'slug')->ignore($collection->id)],
            'subtitle' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['boolean'],
            'product_ids' => ['nullable', 'array'],
            'product_ids.*' => ['integer', 'exists:products,id'],
        ]);

        $collection->update([
            'title' => $validated['title'],
            'slug' => Str::slug($validated['slug']),
            'subtitle' => $validated['subtitle'] ?? null,
            'sort_order' => $validated['sort_order'] ?? 0,
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        $sync = [];
        foreach (($validated['product_ids'] ?? []) as $idx => $id) {
            $sync[$id] = ['sort_order' => $idx];
        }
        $collection->products()->sync($sync);

        return back()->with('success', 'Homepage collection updated.');
    }

    public function destroy(HomepageCollection $collection): RedirectResponse
    {
        $collection->delete();

        return back()->with('success', 'Collection deleted.');
    }
}
