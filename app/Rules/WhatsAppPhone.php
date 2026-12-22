<?php

namespace App\Rules;

use App\Support\PhoneNumber;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * WhatsApp con lada: sin "+" se toma como México (10 dígitos);
 * con "+lada" el número debe tener los dígitos de ese país.
 */
class WhatsAppPhone implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $phone = is_scalar($value) ? (string) $value : null;

        if (PhoneNumber::normalize($phone) === null) {
            $fail(PhoneNumber::errorMessage($phone));
        }
    }
}
