<?php

namespace Yiom\Sketchpad\Tests;

use PHPUnit\Framework\TestCase;
use Yiom\Sketchpad\Drawing;

class DrawingTest extends TestCase
{
    private static function fixtures(): array
    {
        return json_decode(file_get_contents(getenv('SKETCHPAD_FIXTURES') ?: __DIR__.'/../../fixtures.json'), true);
    }

    public function test_accepts_and_renders(): void
    {
        foreach (self::fixtures()['valid'] as ['json' => $json, 'svg' => $svg]) {
            $drawing = Drawing::from($json);
            $this->assertSame($svg, $drawing->svg()->toHtml());
            $this->assertSame($json, (string) $drawing);
        }
    }

    public function test_rejects(): void
    {
        foreach ([...self::fixtures()['invalid'], null, 7, [], "\xff"] as $json) {
            $this->assertNull(Drawing::tryFrom($json), var_export($json, true));
        }
    }

    public function test_accepts_a_very_long_stroke(): void
    {
        $points = rtrim(str_repeat('12 -3 8 ', 60_000));
        $json = json_encode(['version' => 1, 'width' => 400, 'height' => 300, 'strokes' => [['color' => '#000', 'size' => 4, 'points' => $points]]]);
        $this->assertNotNull(Drawing::tryFrom($json));
    }

    public function test_escapes_the_label(): void
    {
        $svg = Drawing::from(self::fixtures()['valid'][0]['json'])->svg('"><b>')->toHtml();
        $this->assertStringContainsString('aria-label="&quot;&gt;&lt;b&gt;"', $svg);
    }
}
