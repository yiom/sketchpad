module Sketchpad
  module FormHelper
    # sketch_pad_tag :drawing, width: 600, height: 360, pen_size: 5, required: true
    def sketch_pad_tag(name, value = nil, **options)
      options[:"pen-size"] = options.delete(:pen_size) if options.key?(:pen_size)
      content_tag("sketch-pad", nil, id: sanitize_to_id(name), name: name, value: value&.to_s.presence, **options)
    end
  end

  module FormBuilder
    # form.sketch_pad :drawing, required: true
    def sketch_pad(method, **options)
      value = options.delete(:value) { object&.public_send(method) }
      @template.sketch_pad_tag(field_name(method), value, id: field_id(method), **options)
    end
  end
end
