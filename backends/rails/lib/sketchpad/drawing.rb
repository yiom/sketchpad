require "json"
require "active_support/core_ext/string/output_safety"

module Sketchpad
  # What a <sketch-pad> submits. It comes from the browser, so nothing in it is
  # trusted: check valid? before keeping it. Rendering an invalid one raises.
  class Drawing
    Invalid = Class.new(StandardError)

    MAX_BYTES = 1_000_000
    MAX_SIDE = 100_000
    COLOR = /\A(?:#\h{3,8}|[a-z]{1,30}|(?:rgb|hsl)a?\([\w .,%\/+-]*\)|(?:hwb|lab|lch|oklab|oklch|color)\([\w .,%\/+-]*\))\z/i
    POINTS = /\A-?\d{1,7} -?\d{1,7} -?\d{1,7}(?: -?\d{1,7} -?\d{1,7} -?\d{1,7})*\z/

    def initialize(json)
      @json = json.to_s
    end

    def valid?
      !data.nil?
    end

    def strokes
      data ? data["strokes"] : []
    end

    def empty?
      strokes.empty?
    end

    # The JSON, exactly as submitted.
    def to_s = @json
    def as_json(*) = @json
    def ==(other) = other.is_a?(Drawing) && other.to_s == to_s
    alias eql? ==
    def hash = @json.hash

    # An <svg> that needs no JavaScript, for pages, emails and PDFs.
    def to_svg(label: "Drawing")
      raise Invalid, "not a drawing" unless valid?

      width, height = data.values_at("width", "height")
      paths = strokes.map do |stroke|
        %(<path d="#{path(stroke["points"])}" stroke="#{stroke["color"]}" stroke-width="#{(stroke["size"] * 20).round}"/>)
      end
      %(<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 #{(width * 20).round} #{(height * 20).round}" ) \
        .concat(%(width="#{width.round}" height="#{height.round}" fill="none" stroke-linecap="round" stroke-linejoin="round" )) \
        .concat(%(role="img" aria-label="#{ERB::Util.html_escape(label)}">#{paths.join}</svg>)).html_safe
    end

    private

    def data
      return @data if defined?(@data)

      @data = parse
    end

    def parse
      return if @json.bytesize > MAX_BYTES

      data = JSON.parse(@json, max_nesting: 5)
      data if data.is_a?(Hash) && data["version"] == 1 && side?(data["width"]) && side?(data["height"]) &&
        data["strokes"].is_a?(Array) && data["strokes"].all? { |stroke| stroke?(stroke) }
    rescue JSON::ParserError, EncodingError
      nil
    end

    def side?(value) = value.is_a?(Numeric) && value.positive? && value <= MAX_SIDE

    def stroke?(stroke)
      stroke.is_a?(Hash) && side?(stroke["size"]) &&
        stroke["color"].is_a?(String) && stroke["color"].match?(COLOR) &&
        stroke["points"].is_a?(String) && stroke["points"].match?(POINTS)
    end

    # In twentieths of a unit: midpoints between samples are then whole numbers.
    def path(packed)
      x = y = 0
      points = packed.split.map(&:to_i).each_slice(3).map { |dx, dy, _| [(x += dx) * 2, (y += dy) * 2] }
      curves = points[1..].each_cons(2).map { |(ax, ay), (bx, by)| "Q#{ax} #{ay} #{(ax + bx) / 2} #{(ay + by) / 2}" }
      "M#{points.first.join(" ")}#{curves.join}L#{points.last.join(" ")}"
    end
  end
end
