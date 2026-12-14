<?php

namespace App\Jobs;

use App\Models\Product;
use App\Services\ThumbnailGeneratorService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ProcessProductMediaJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public int $productId,
        public bool $forceThumbnail = false
    ) {}

    public function handle(ThumbnailGeneratorService $generator): void
    {
        $product = Product::query()->with('activeFiles')->find($this->productId);
        if (! $product) {
            return;
        }

        $generator->processProduct($product, $this->forceThumbnail);
    }
}
