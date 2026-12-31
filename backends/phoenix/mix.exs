defmodule Sketchpad.MixProject do
  use Mix.Project

  def project do
    [
      app: :sketchpad,
      version: "1.0.0-alpha.0",
      elixir: "~> 1.18",
      deps: deps(),
      description: "A drawing field for Phoenix and LiveView forms",
      package: [
        licenses: ["MIT"],
        links: %{"GitHub" => "https://github.com/yiom/sketchpad"},
        files: ~w(lib priv/static mix.exs package.json)
      ]
    ]
  end

  def application, do: [extra_applications: [:logger]]

  defp deps do
    [
      {:phoenix_live_view, "~> 1.1"},
      {:ecto, "~> 3.12", optional: true}
    ]
  end
end
