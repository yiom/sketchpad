<?php

namespace Yiom\Sketchpad;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\ServiceProvider;

class SketchpadServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        $this->loadViewsFrom(__DIR__.'/../resources/views', 'sketchpad');

        // <x-sketch-pad name="drawing" required />
        Blade::component('sketchpad::sketch-pad', 'sketch-pad');

        // @sketchpadScripts, unless the app bundles the npm package itself.
        Blade::directive('sketchpadScripts', fn () => '<script type="module" src="<?php echo e(asset(\'vendor/sketchpad/sketch-pad.js\')); ?>"></script>');

        // The laravel-assets tag is republished whenever the package is updated.
        $this->publishes([
            __DIR__.'/../resources/dist' => public_path('vendor/sketchpad'),
        ], ['sketchpad', 'laravel-assets']);
    }
}
