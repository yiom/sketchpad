require "minitest/autorun"
require "sketchpad/drawing"

class DrawingTest < Minitest::Test
  FIXTURES = JSON.parse(File.read(File.expand_path("../../fixtures.json", __dir__)))

  def test_accepts_and_renders
    FIXTURES["valid"].each do |fixture|
      drawing = Sketchpad::Drawing.new(fixture["json"])
      assert drawing.valid?, fixture["json"]
      assert_equal fixture["svg"], drawing.to_svg
      assert_equal fixture["json"], drawing.to_s
    end
  end

  def test_rejects
    FIXTURES["invalid"].each do |json|
      drawing = Sketchpad::Drawing.new(json)
      refute drawing.valid?, json
      assert_raises(Sketchpad::Drawing::Invalid) { drawing.to_svg }
    end
    refute Sketchpad::Drawing.new("\xff").valid?
  end

  def test_escapes_the_label
    svg = Sketchpad::Drawing.new(FIXTURES["valid"].first["json"]).to_svg(label: %("><b>))
    assert_includes svg, %(aria-label="&quot;&gt;&lt;b&gt;")
  end
end
