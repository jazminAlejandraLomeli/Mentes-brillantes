<?php

namespace App\Support;

/**
 * Teléfonos de WhatsApp con lada de país.
 *
 * Cómo se guardan en la base de datos:
 *   - México: solo los 10 dígitos, sin +52  → "3781220818"
 *     (así estaban todos antes de existir el selector de lada).
 *   - Otros países: "+" + lada + número      → "+13105551234"
 *
 * La lista de ladas también vive en resources/js/components/ui/phone-input.tsx:
 * si agregas un país aquí, agrégalo allá.
 */
class PhoneNumber
{
    public const MEXICO = '52';

    /**
     * Lada => [nombre, dígitos del número sin la lada].
     *
     * @var array<string, array{name: string, digits: int}>
     */
    public const COUNTRIES = [
        '52' => ['name' => 'México', 'digits' => 10],
        '1' => ['name' => 'Estados Unidos / Canadá', 'digits' => 10],
        '502' => ['name' => 'Guatemala', 'digits' => 8],
        '503' => ['name' => 'El Salvador', 'digits' => 8],
        '504' => ['name' => 'Honduras', 'digits' => 8],
        '57' => ['name' => 'Colombia', 'digits' => 10],
        '34' => ['name' => 'España', 'digits' => 9],
    ];

    /**
     * Deja el teléfono en el formato en que se guarda, o null si no es válido.
     * Acepta cómo lo escriba la gente:
     *
     *   "378 122 0818"        → "3781220818"
     *   "+52 (378) 122-0818"  → "3781220818"
     *   "+52 1 378 122 0818"  → "3781220818"  (formato viejo con 1)
     *   "+1 (310) 555-1234"   → "+13105551234"
     *   "12345"               → null
     *
     * Sin "+" se toma como número de México.
     */
    public static function normalize(?string $phone): ?string
    {
        $parts = self::parse($phone);

        return $parts === null ? null : self::compose($parts['country'], $parts['number']);
    }

    /**
     * Separa lada y número. null si no es válido.
     *
     * @return array{country: string, number: string}|null
     */
    public static function parse(?string $phone): ?array
    {
        $raw = trim((string) $phone);
        $digits = preg_replace('/\D+/', '', $raw) ?? '';
        $country = self::MEXICO;

        if (str_starts_with($raw, '+')) {
            $country = self::countryOf($digits);
            if ($country === null) {
                return null;
            }
            // México se deja con su 52 para que abajo también quite el "1" viejo (+52 1 …)
            if ($country !== self::MEXICO) {
                $digits = substr($digits, strlen($country));
            }
        }

        if ($country === self::MEXICO) {
            // Lo que pegan de los contactos: 52XXXXXXXXXX o 521XXXXXXXXXX
            if (strlen($digits) === 13 && str_starts_with($digits, '521')) {
                $digits = substr($digits, 3);
            } elseif (strlen($digits) === 12 && str_starts_with($digits, '52')) {
                $digits = substr($digits, 2);
            }
        }

        return strlen($digits) === self::COUNTRIES[$country]['digits']
            ? ['country' => $country, 'number' => $digits]
            : null;
    }

    /**
     * Para mostrar: "3781220818" → "378 122 0818", "+13105551234" → "+1 310 555 1234".
     */
    public static function format(?string $phone): string
    {
        $parts = self::parse($phone);

        if ($parts === null) {
            return (string) $phone;
        }

        $number = $parts['number'];
        $grouped = strlen($number) === 10
            ? substr($number, 0, 3).' '.substr($number, 3, 3).' '.substr($number, 6)
            : trim(chunk_split($number, strlen($number) === 8 ? 4 : 3, ' '));

        return $parts['country'] === self::MEXICO ? $grouped : '+'.$parts['country'].' '.$grouped;
    }

    /**
     * Para el enlace de WhatsApp: solo dígitos y con lada de país.
     */
    public static function forWhatsApp(string $phone): string
    {
        $parts = self::parse($phone);

        return $parts !== null ? $parts['country'].$parts['number'] : (preg_replace('/\D+/', '', $phone) ?? '');
    }

    /**
     * Mensaje de error cuando el número no cuadra con la lada elegida.
     */
    public static function errorMessage(?string $phone): string
    {
        $raw = trim((string) $phone);
        $country = str_starts_with($raw, '+') ? self::countryOf(preg_replace('/\D+/', '', $raw) ?? '') : self::MEXICO;

        if ($country === null) {
            return 'Elige la lada del país del WhatsApp.';
        }

        if ($country === self::MEXICO) {
            return 'El WhatsApp debe tener 10 dígitos, por ejemplo 378 122 0818.';
        }

        $country = self::COUNTRIES[$country];

        return "Un WhatsApp de {$country['name']} debe tener {$country['digits']} dígitos (sin la lada).";
    }

    private static function compose(string $country, string $number): string
    {
        return $country === self::MEXICO ? $number : '+'.$country.$number;
    }

    /** La lada más larga que coincida al inicio ("502…" es Guatemala, no México). */
    private static function countryOf(string $digits): ?string
    {
        $codes = array_map('strval', array_keys(self::COUNTRIES));
        usort($codes, fn (string $a, string $b) => strlen($b) <=> strlen($a));

        foreach ($codes as $code) {
            if (str_starts_with($digits, $code)) {
                return $code;
            }
        }

        return null;
    }
}
