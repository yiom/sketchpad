from django.core.exceptions import ValidationError
from django.db import models

from .drawing import Drawing
from .forms import SketchPadField, SketchPadInput


class DrawingField(models.TextField):
    """Stores a drawing as text. Works in ModelForms and the admin as it is."""

    def from_db_value(self, value, expression, connection):
        return Drawing(value) if value else None

    def to_python(self, value):
        if value is None or isinstance(value, Drawing):
            return value
        try:
            return Drawing(value) if value else None
        except ValueError:
            raise ValidationError("This is not a drawing.", code="invalid")

    def get_prep_value(self, value):
        return str(value) if value else (None if self.null else "")

    def value_to_string(self, obj):
        return str(self.value_from_object(obj) or "")

    def formfield(self, **kwargs):
        # The admin asks for a textarea; a drawing needs a pad.
        widget = kwargs.get("widget")
        if not issubclass(widget if isinstance(widget, type) else type(widget), SketchPadInput):
            kwargs.pop("widget", None)
        return models.Field.formfield(self, **{"form_class": SketchPadField, **kwargs})
