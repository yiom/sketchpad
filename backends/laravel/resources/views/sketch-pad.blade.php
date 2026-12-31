@props(['name' => null, 'value' => null, 'penSize' => null])
@php
    // posts[0][drawing] is posts.0.drawing in the old input.
    $key = $name === null ? null : str_replace(['[', ']'], ['.', ''], $name);
    $value = (string) ($key === null ? $value : old($key, $value));
@endphp
<sketch-pad {{ $attributes->merge(['id' => $key === null ? null : str_replace('.', '_', $key), 'name' => $name, 'value' => $value === '' ? null : $value, 'pen-size' => $penSize]) }}></sketch-pad>
