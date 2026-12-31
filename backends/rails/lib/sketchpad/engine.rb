require "rails/engine"

module Sketchpad
  class Engine < ::Rails::Engine
    initializer "sketchpad.assets" do |app|
      app.config.assets.precompile += ["sketch-pad.js"] if app.config.respond_to?(:assets)
    end

    initializer "sketchpad.importmap", before: "importmap" do |app|
      app.config.importmap.paths << root.join("config/importmap.rb") if app.config.respond_to?(:importmap)
    end

    initializer "sketchpad.helpers" do
      ActiveSupport.on_load(:action_view) { include FormHelper }
      ActiveSupport.on_load(:action_view) { ActionView::Helpers::FormBuilder.include FormBuilder }
      ActiveModel::Type.register(:sketchpad, Type)
      ActiveSupport.on_load(:active_record) { ActiveRecord::Type.register(:sketchpad, Type) }
    end
  end
end
