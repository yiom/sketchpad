require "active_model"

module Sketchpad
  # attribute :drawing, :sketchpad
  class Type < ActiveModel::Type::Value
    def type = :sketchpad
    def serialize(value) = value&.to_s

    private

    def cast_value(value)
      return value if value.is_a?(Drawing)

      Drawing.new(value) if value.present?
    end
  end
end

# validates :drawing, sketchpad: true
class SketchpadValidator < ActiveModel::EachValidator
  def validate_each(record, attribute, value)
    record.errors.add(attribute, :invalid) unless value.nil? || (value.is_a?(Sketchpad::Drawing) && value.valid?)
  end
end
