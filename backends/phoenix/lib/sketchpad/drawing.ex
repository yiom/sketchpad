defmodule Sketchpad.Drawing do
  @moduledoc """
  What a `<sketch-pad>` submits, checked. Nothing from a browser is trusted, so
  `parse/1` only accepts what the element itself would have sent.

  It is also an Ecto type, kept as text:

      field :drawing, Sketchpad.Drawing
  """

  @enforce_keys [:json, :width, :height, :strokes]
  defstruct @enforce_keys

  @type t :: %__MODULE__{json: String.t(), width: number, height: number, strokes: [map]}

  @max_bytes 1_000_000
  @max_side 100_000

  defp color do
    ~r/\A(?:#[0-9a-f]{3,8}|[a-z]{1,30}|(?:rgb|hsl)a?\([\w .,%\/+-]*\)|(?:hwb|lab|lch|oklab|oklch|color)\([\w .,%\/+-]*\))\z/i
  end

  defguardp is_side(value) when is_number(value) and value > 0 and value <= @max_side

  @spec parse(term) :: {:ok, t} | :error
  def parse(json) when is_binary(json) and byte_size(json) <= @max_bytes do
    with {:ok, %{"version" => 1, "width" => width, "height" => height, "strokes" => strokes}} <-
           JSON.decode(json),
         true <- is_side(width) and is_side(height) and is_list(strokes),
         {:ok, strokes} <- parse_strokes(strokes, color(), []) do
      {:ok, %__MODULE__{json: json, width: width, height: height, strokes: strokes}}
    else
      _ -> :error
    end
  end

  def parse(_), do: :error

  @doc "An `<svg>` that needs no JavaScript, for pages, emails and PDFs."
  def to_svg(%__MODULE__{} = drawing, options \\ []) do
    {:safe, label} = Phoenix.HTML.html_escape(Keyword.get(options, :label, "Drawing"))

    IO.iodata_to_binary([
      ~s(<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 #{round(drawing.width * 20)} #{round(drawing.height * 20)}" ),
      ~s(width="#{round(drawing.width)}" height="#{round(drawing.height)}" fill="none" stroke-linecap="round" ),
      ~s(stroke-linejoin="round" role="img" aria-label="),
      label,
      ~s(">),
      for %{color: color, size: size, points: points} <- drawing.strokes do
        ~s(<path d="#{path(points)}" stroke="#{color}" stroke-width="#{round(size * 20)}"/>)
      end,
      "</svg>"
    ])
  end

  defp parse_strokes(
         [%{"color" => color, "size" => size, "points" => points} | rest],
         format,
         done
       )
       when is_binary(color) and is_side(size) and is_binary(points) do
    with true <- Regex.match?(format, color),
         {:ok, points} <- parse_points(String.split(points, " "), 0, 0, []) do
      parse_strokes(rest, format, [%{color: color, size: size, points: points} | done])
    else
      _ -> :error
    end
  end

  defp parse_strokes([], _format, done), do: {:ok, Enum.reverse(done)}
  defp parse_strokes(_, _format, _done), do: :error

  # In twentieths of a unit: midpoints between samples are then whole numbers.
  defp parse_points([dx, dy, time | rest], x, y, done) do
    with {:ok, dx} <- integer(dx), {:ok, dy} <- integer(dy), {:ok, _} <- integer(time) do
      {x, y} = {x + dx * 2, y + dy * 2}
      parse_points(rest, x, y, [{x, y} | done])
    end
  end

  defp parse_points([], _x, _y, [_ | _] = done), do: {:ok, Enum.reverse(done)}
  defp parse_points(_, _x, _y, _done), do: :error

  defp integer("+" <> _), do: :error

  defp integer(text) when byte_size(text) <= 8 do
    case Integer.parse(text) do
      {number, ""} when abs(number) <= 9_999_999 -> {:ok, number}
      _ -> :error
    end
  end

  defp integer(_), do: :error

  defp path([{x, y} | rest]), do: IO.iodata_to_binary(["M#{x} #{y}" | curves(rest, {x, y})])

  defp curves([{ax, ay} | [{bx, by} | _] = rest], _) do
    ["Q#{ax} #{ay} #{div(ax + bx, 2)} #{div(ay + by, 2)}" | curves(rest, nil)]
  end

  defp curves([{x, y}], _), do: ["L#{x} #{y}"]
  defp curves([], {x, y}), do: ["L#{x} #{y}"]

  if Code.ensure_loaded?(Ecto.Type) do
    use Ecto.Type

    @impl true
    def type, do: :string

    @impl true
    def cast(nil), do: {:ok, nil}
    def cast(""), do: {:ok, nil}
    def cast(%__MODULE__{} = drawing), do: {:ok, drawing}

    def cast(json) do
      with :error <- parse(json), do: {:error, message: "is not a drawing"}
    end

    @impl true
    def load(json), do: parse(json)

    @impl true
    def dump(%__MODULE__{json: json}), do: {:ok, json}
    def dump(_), do: :error
  end
end

defimpl String.Chars, for: Sketchpad.Drawing do
  def to_string(drawing), do: drawing.json
end

defimpl Phoenix.HTML.Safe, for: Sketchpad.Drawing do
  def to_iodata(drawing), do: Phoenix.HTML.Engine.html_escape(drawing.json)
end
