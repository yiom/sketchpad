import json
import pathlib
import unittest

from sketchpad.drawing import Drawing

FIXTURES = json.loads((pathlib.Path(__file__).parents[2] / "fixtures.json").read_text())


class DrawingTest(unittest.TestCase):
    def test_accepts_and_renders(self):
        for fixture in FIXTURES["valid"]:
            drawing = Drawing(fixture["json"])
            self.assertEqual(drawing.svg(), fixture["svg"])
            self.assertEqual(str(drawing), fixture["json"])

    def test_rejects(self):
        for value in [*FIXTURES["invalid"], "[" * 100_000, "\ud800"]:
            with self.assertRaises(ValueError, msg=value[:80]):
                Drawing(value)

    def test_escapes_the_label(self):
        self.assertIn('aria-label="&quot;&gt;&lt;b&gt;"', Drawing(FIXTURES["valid"][0]["json"]).svg(label='"><b>'))


if __name__ == "__main__":
    unittest.main()
