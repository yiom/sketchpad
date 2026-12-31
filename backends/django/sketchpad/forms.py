from django import forms
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _

from .drawing import Drawing


class SketchPadInput(forms.Widget):
    """SketchPadInput(attrs={"width": 600, "height": 360, "pen-size": 5})"""

    template_name = "sketchpad/input.html"

    class Media:
        js = [forms.Script("sketchpad/sketch-pad.js", type="module")]

    def format_value(self, value):
        return str(value) if value else None


class SketchPadField(forms.Field):
    """A form field whose cleaned value is a Drawing, or None when left empty."""

    widget = SketchPadInput
    default_error_messages = {"invalid": _("This is not a drawing.")}

    def to_python(self, value):
        if value in self.empty_values or isinstance(value, Drawing):
            return value or None
        try:
            return Drawing(value) or None
        except ValueError:
            raise ValidationError(self.error_messages["invalid"], code="invalid")

    def has_changed(self, initial, data):
        return str(initial or "") != str(data or "")
