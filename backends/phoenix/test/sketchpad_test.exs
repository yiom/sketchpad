defmodule SketchpadTest do
  use ExUnit.Case, async: true
  import Phoenix.LiveViewTest, only: [rendered_to_string: 1]
  import Phoenix.Component
  import Sketchpad
  alias Sketchpad.Drawing

  @fixtures __DIR__ |> Path.join("../../fixtures.json") |> File.read!() |> JSON.decode!()

  test "accepts and renders" do
    for %{"json" => json, "svg" => svg} <- @fixtures["valid"] do
      assert {:ok, drawing} = Drawing.parse(json)
      assert Drawing.to_svg(drawing) == svg
      assert to_string(drawing) == json
    end
  end

  test "rejects" do
    for json <- @fixtures["invalid"] ++ [nil, 7, <<255>>] do
      assert Drawing.parse(json) == :error, inspect(json)
    end
  end

  test "casts, dumps and loads" do
    json = hd(@fixtures["valid"])["json"]
    assert {:ok, drawing} = Drawing.cast(json)
    assert Drawing.dump(drawing) == {:ok, json}
    assert Drawing.load(json) == {:ok, drawing}
    assert Drawing.cast("") == {:ok, nil}
    assert Drawing.cast("nope") == {:error, message: "is not a drawing"}
  end

  test "components" do
    json = hd(@fixtures["valid"])["json"]
    assigns = %{form: to_form(%{"drawing" => json}, as: :post)}
    html = rendered_to_string(~H"<.sketch_pad field={@form[:drawing]} pen_size={5} required />")
    assert html =~ ~s(id="post_drawing" name="post[drawing]" value="{&quot;version&quot;:1)
    assert html =~ ~s(pen-size="5")
    assert html =~ "required"

    assigns = %{json: json}

    assert rendered_to_string(~H|<.drawing value={@json} label={"\"><b>"} />|) =~
             ~s(aria-label="&quot;&gt;&lt;b&gt;")

    assert rendered_to_string(~H|<.drawing value="nope" />|) == ""
    assert rendered_to_string(~H|<.drawing value={nil} />|) == ""
  end
end
