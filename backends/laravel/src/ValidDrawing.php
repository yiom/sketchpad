<?php

namespace Yiom\Sketchpad;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/** $request->validate(['drawing' => ['required', new ValidDrawing]]) */
class ValidDrawing implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! $value instanceof Drawing && Drawing::tryFrom($value) === null) {
            $fail('The :attribute field must be a drawing.');
        }
    }
}
