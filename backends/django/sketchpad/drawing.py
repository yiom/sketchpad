import json
import re

from django.utils.html import escape
from django.utils.safestring import mark_safe

MAX_BYTES = 1_000_000
MAX_SIDE = 100_000
COLOR = re.compile(
    r"#[0-9a-f]{3,8}|[a-z]{1,30}"
    r"|(?:rgb|hsl)a?\([a-z0-9_ .,%/+-]*\)|(?:hwb|lab|lch|oklab|oklch|color)\([a-z0-9_ .,%/+-]*\)",
    re.IGNORECASE | re.ASCII,
)
POINTS = re.compile(r"-?\d{1,7} -?\d{1,7} -?\d{1,7}(?: -?\d{1,7} -?\d{1,7} -?\d{1,7})*", re.ASCII)


class Drawing:
    """What a <sketch-pad> submits. Raises ValueError unless it really is one."""

    def __init__(self, value):
        self.json = str(value)
        try:
            if len(self.json.encode()) > MAX_BYTES:
                raise ValueError
            data = json.loads(self.json)
            valid = (
                isinstance(data, dict)
                and data.get("version") == 1
                and _is_side(data.get("width"))
                and _is_side(data.get("height"))
                and isinstance(data.get("strokes"), list)
                and all(_is_stroke(stroke) for stroke in data["strokes"])
            )
        except (ValueError, RecursionError):
            valid = False
        if not valid:
            raise ValueError("Not a drawing")
        self.width, self.height, self.strokes = data["width"], data["height"], data["strokes"]

    def __str__(self):
        return self.json

    def __eq__(self, other):
        return isinstance(other, Drawing) and other.json == self.json

    def __hash__(self):
        return hash(self.json)

    def __bool__(self):
        return bool(self.strokes)

    def __len__(self):
        # Lets Django's length validators treat a drawing like its text.
        return len(self.json)

    def svg(self, label="Drawing"):
        """An <svg> that needs no JavaScript: {{ sketch.drawing.svg }}"""
        paths = "".join(
            f'<path d="{_path(s["points"])}" stroke="{s["color"]}" stroke-width="{_round(s["size"] * 20)}"/>'
            for s in self.strokes
        )
        return mark_safe(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {_round(self.width * 20)} {_round(self.height * 20)}" '
            f'width="{_round(self.width)}" height="{_round(self.height)}" fill="none" stroke-linecap="round" '
            f'stroke-linejoin="round" role="img" aria-label="{escape(label)}">{paths}</svg>'
        )


def _is_side(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and 0 < value <= MAX_SIDE


def _is_stroke(stroke):
    return (
        isinstance(stroke, dict)
        and _is_side(stroke.get("size"))
        and isinstance(stroke.get("color"), str)
        and COLOR.fullmatch(stroke["color"]) is not None
        and isinstance(stroke.get("points"), str)
        and POINTS.fullmatch(stroke["points"]) is not None
    )


def _round(number):
    return int(number + 0.5)


def _path(packed):
    # In twentieths of a unit: midpoints between samples are then whole numbers.
    numbers = [int(n) for n in packed.split(" ")]
    x = y = 0
    points = []
    for i in range(0, len(numbers), 3):
        x += numbers[i]
        y += numbers[i + 1]
        points.append((x * 2, y * 2))
    curves = "".join(
        f"Q{ax} {ay} {(ax + bx) // 2} {(ay + by) // 2}" for (ax, ay), (bx, by) in zip(points[1:], points[2:])
    )
    return f"M{points[0][0]} {points[0][1]}{curves}L{points[-1][0]} {points[-1][1]}"
