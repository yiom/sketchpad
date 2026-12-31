Gem::Specification.new do |spec|
  spec.name = "sketchpad"
  spec.version = "2.0.0.alpha"
  spec.summary = "A drawing field for Rails forms"
  spec.authors = ["YIOM"]
  spec.homepage = "https://github.com/yiom/sketchpad"
  spec.license = "MIT"
  spec.required_ruby_version = ">= 3.2"
  spec.files = Dir["{app,config,lib}/**/*"]
  spec.add_dependency "railties", ">= 8.0"
  spec.add_dependency "actionview", ">= 8.0"
  spec.add_dependency "activemodel", ">= 8.0"
end
