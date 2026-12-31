defmodule Sketchpad do
  @moduledoc """
  A drawing field for Phoenix forms, in LiveViews and ordinary pages alike.

      import Sketchpad

      <.sketch_pad field={@form[:drawing]} width={600} height={360} required />
      <.drawing value={@post.drawing} />
  """
  use Phoenix.Component

  alias Sketchpad.Drawing

  attr :field, Phoenix.HTML.FormField, default: nil, doc: "for example `@form[:drawing]`"
  attr :id, :any, default: nil
  attr :name, :any, default: nil
  attr :value, :any, default: nil
  attr :width, :any, default: 400
  attr :height, :any, default: 300
  attr :color, :string, default: nil
  attr :pen_size, :any, default: nil
  attr :rest, :global, include: ~w(required readonly disabled form)

  @doc "Renders a `<sketch-pad>`."
  def sketch_pad(%{field: %Phoenix.HTML.FormField{} = field} = assigns) do
    assigns
    |> assign(field: nil, id: assigns.id || field.id, name: assigns.name || field.name)
    |> assign(value: assigns.value || field.value)
    |> sketch_pad()
  end

  # The element would add tabindex itself; LiveView would then take it away.
  def sketch_pad(assigns) do
    assigns = assign(assigns, id: assigns.id || assigns.name, value: to_string(assigns.value))

    ~H"""
    <sketch-pad
      id={@id}
      name={@name}
      value={@value}
      width={@width}
      height={@height}
      color={@color}
      pen-size={@pen_size}
      tabindex="0"
      phx-hook="SketchPad"
      {@rest}
    >
    </sketch-pad>
    """
  end

  attr :value, :any, required: true, doc: "a `Sketchpad.Drawing`, or its JSON"
  attr :label, :string, default: "Drawing"

  @doc "Renders a drawing as an `<svg>` that needs no JavaScript. Renders nothing if there is none."
  def drawing(assigns) do
    ~H"{svg(@value, @label)}"
  end

  defp svg(%Drawing{} = drawing, label),
    do: Phoenix.HTML.raw(Drawing.to_svg(drawing, label: label))

  defp svg(json, label) when is_binary(json) do
    case Drawing.parse(json) do
      {:ok, drawing} -> svg(drawing, label)
      :error -> nil
    end
  end

  defp svg(nil, _label), do: nil
end
