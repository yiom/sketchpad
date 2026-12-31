<?php

namespace Yiom\Sketchpad;

use Illuminate\Contracts\Database\Eloquent\Castable;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Support\HtmlString;
use InvalidArgumentException;
use JsonSerializable;
use Stringable;

/**
 * What a <sketch-pad> submits, checked. Nothing from a browser is trusted, so
 * this only accepts what the element itself would have sent.
 *
 *     protected function casts(): array { return ['drawing' => Drawing::class]; }
 */
final class Drawing implements Castable, JsonSerializable, Stringable
{
    private const MAX_BYTES = 1_000_000;

    private const MAX_SIDE = 100_000;

    private const COLOR = '~\A(?:#[0-9a-f]{3,8}|[a-z]{1,30}|(?:rgb|hsl)a?\([\w .,%/+-]*\)|(?:hwb|lab|lch|oklab|oklch|color)\([\w .,%/+-]*\))\z~i';

    private function __construct(
        private readonly string $json,
        public readonly int|float $width,
        public readonly int|float $height,
        public readonly array $strokes,
    ) {}

    /** The drawing, or null if it is not one. */
    public static function tryFrom(mixed $json): ?self
    {
        if (! is_string($json) || strlen($json) > self::MAX_BYTES) {
            return null;
        }

        // Objects stay objects, so that {} and [] cannot be confused.
        $data = json_decode($json, depth: 6);
        if (! is_object($data) || ($data->version ?? null) !== 1
            || ! self::isSide($data->width ?? null) || ! self::isSide($data->height ?? null)
            || ! is_array($data->strokes ?? null)) {
            return null;
        }
        foreach ($data->strokes as $stroke) {
            if (! self::isStroke($stroke)) {
                return null;
            }
        }

        return new self($json, $data->width, $data->height, $data->strokes);
    }

    public static function from(mixed $json): self
    {
        return self::tryFrom($json) ?? throw new InvalidArgumentException('Not a drawing.');
    }

    /** An <svg> that needs no JavaScript: {{ $post->drawing->svg() }} */
    public function svg(string $label = 'Drawing'): Htmlable
    {
        $paths = '';
        foreach ($this->strokes as $stroke) {
            $paths .= sprintf('<path d="%s" stroke="%s" stroke-width="%d"/>', self::path($stroke->points), $stroke->color, round($stroke->size * 20));
        }

        return new HtmlString(sprintf(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d" fill="none" '.
            'stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="%s">%s</svg>',
            round($this->width * 20), round($this->height * 20), round($this->width), round($this->height), e($label), $paths,
        ));
    }

    public function __toString(): string
    {
        return $this->json;
    }

    public function jsonSerialize(): string
    {
        return $this->json;
    }

    public static function castUsing(array $arguments): CastsAttributes
    {
        return new class implements CastsAttributes
        {
            public function get($model, string $key, mixed $value, array $attributes): ?Drawing
            {
                return Drawing::tryFrom($value);
            }

            public function set($model, string $key, mixed $value, array $attributes): ?string
            {
                return $value === null || $value === '' ? null : (string) ($value instanceof Drawing ? $value : Drawing::from($value));
            }
        };
    }

    private static function isSide(mixed $value): bool
    {
        return (is_int($value) || is_float($value)) && $value > 0 && $value <= self::MAX_SIDE;
    }

    private static function isStroke(mixed $stroke): bool
    {
        return is_object($stroke) && self::isSide($stroke->size ?? null)
            && is_string($stroke->color ?? null) && preg_match(self::COLOR, $stroke->color) === 1
            && is_string($stroke->points ?? null) && self::isPoints($stroke->points);
    }

    private static function isPoints(string $points): bool
    {
        // Possessive, so that a long stroke cannot exhaust the regex engine.
        return preg_match('~\A-?\d{1,7} -?\d{1,7} -?\d{1,7}(?: -?\d{1,7} -?\d{1,7} -?\d{1,7})*+\z~', $points) === 1;
    }

    private static function path(string $packed): string
    {
        // In twentieths of a unit: midpoints between samples are then whole numbers.
        $numbers = array_map(intval(...), explode(' ', $packed));
        $points = [];
        for ($i = $x = $y = 0; $i < count($numbers); $i += 3) {
            $points[] = [$x += $numbers[$i] * 2, $y += $numbers[$i + 1] * 2];
        }

        $last = count($points) - 1;
        $path = "M{$points[0][0]} {$points[0][1]}";
        for ($i = 1; $i < $last; $i++) {
            [[$ax, $ay], [$bx, $by]] = [$points[$i], $points[$i + 1]];
            $path .= "Q$ax $ay ".intdiv($ax + $bx, 2).' '.intdiv($ay + $by, 2);
        }

        return $path."L{$points[$last][0]} {$points[$last][1]}";
    }
}
