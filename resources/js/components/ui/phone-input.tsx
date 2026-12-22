import { cn } from '@/lib/utils';
import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';

/**
 * Ladas disponibles. La misma lista vive en app/Support/PhoneNumber.php:
 * si agregas un país aquí, agrégalo allá.
 */
export const PHONE_COUNTRIES = [
    { code: '52', flag: '🇲🇽', name: 'México', digits: 10 },
    { code: '1', flag: '🇺🇸', name: 'Estados Unidos / Canadá', digits: 10 },
    { code: '502', flag: '🇬🇹', name: 'Guatemala', digits: 8 },
    { code: '503', flag: '🇸🇻', name: 'El Salvador', digits: 8 },
    { code: '504', flag: '🇭🇳', name: 'Honduras', digits: 8 },
    { code: '57', flag: '🇨🇴', name: 'Colombia', digits: 10 },
    { code: '34', flag: '🇪🇸', name: 'España', digits: 9 },
] as const;

type Country = (typeof PHONE_COUNTRIES)[number];

const MEXICO = PHONE_COUNTRIES[0];
// La lada más larga primero: "+502…" es Guatemala, no México
const BY_LENGTH = [...PHONE_COUNTRIES].sort((a, b) => b.code.length - a.code.length);

/**
 * Separa lo guardado en lada + número:
 *   "3781220818"   → México, "3781220818"   (sin "+" siempre es México)
 *   "+13105551234" → EE.UU.,  "3105551234"
 */
export function parsePhone(value: string): { country: Country; number: string } {
    const raw = value.trim();
    let digits = raw.replace(/\D+/g, '');
    let country: Country = MEXICO;

    if (raw.startsWith('+')) {
        const match = BY_LENGTH.find((c) => digits.startsWith(c.code));
        if (match) {
            country = match;
            // México se deja con su 52 para que abajo también quite el "1" viejo (+52 1 …)
            if (match.code !== MEXICO.code) digits = digits.slice(match.code.length);
        }
    }

    if (country.code === MEXICO.code) {
        // Lo que pegan de los contactos: 52XXXXXXXXXX o 521XXXXXXXXXX
        if (digits.length === 13 && digits.startsWith('521')) digits = digits.slice(3);
        else if (digits.length === 12 && digits.startsWith('52')) digits = digits.slice(2);
    }

    return { country, number: digits.slice(0, country.digits) };
}

/** México se guarda con sus 10 dígitos; otro país como "+lada" + número. */
function composePhone(country: Country, number: string): string {
    if (number === '') return '';
    return country.code === MEXICO.code ? number : `+${country.code}${number}`;
}

/** "3781220818" → "378 122 0818" (también a medias mientras se escribe). */
function groupDigits(number: string, total: number): string {
    const sizes = total === 10 ? [3, 3, 4] : total === 8 ? [4, 4] : [3, 3, 3];
    const groups: string[] = [];
    let start = 0;
    for (const size of sizes) {
        if (start >= number.length) break;
        groups.push(number.slice(start, start + size));
        start += size;
    }
    return groups.join(' ');
}

interface PhoneInputProps {
    id?: string;
    /** Lo que se guarda: "3781220818" (México) o "+13105551234" (otro país) */
    value: string;
    onChange: (value: string) => void;
    invalid?: boolean;
    autoFocus?: boolean;
}

/**
 * Campo de WhatsApp con selector de lada.
 * Solo deja escribir números, hasta los dígitos del país elegido,
 * y los acomoda como "378 122 0818" mientras escribes.
 * Si pegan "+52 1 378 122 0818" o "+1 310 555 1234", lo acomoda solo.
 */
export function PhoneInput({ id, value, onChange, invalid, autoFocus }: PhoneInputProps) {
    const parsed = parsePhone(value);
    // Si el campo está vacío, recordamos la lada elegida para cuando empiecen a escribir
    const [pickedCode, setPickedCode] = useState<string>(parsed.country.code);
    const country = value ? parsed.country : (PHONE_COUNTRIES.find((c) => c.code === pickedCode) ?? MEXICO);
    const number = parsed.number;
    const complete = number.length === country.digits;

    const changeCountry = (code: string) => {
        const next = PHONE_COUNTRIES.find((c) => c.code === code) ?? MEXICO;
        setPickedCode(next.code);
        onChange(composePhone(next, number.slice(0, next.digits)));
    };

    const changeNumber = (typed: string) => {
        // Si pegan un número con "+lada", respetamos esa lada
        if (typed.trim().startsWith('+')) {
            const pasted = parsePhone(typed);
            setPickedCode(pasted.country.code);
            onChange(composePhone(pasted.country, pasted.number));
            return;
        }
        const digits = country.code === MEXICO.code ? parsePhone(typed).number : typed.replace(/\D+/g, '').slice(0, country.digits);
        onChange(composePhone(country, digits));
    };

    return (
        <div className="grid gap-1">
            <div
                className={cn(
                    'border-input focus-within:border-ring focus-within:ring-ring/50 flex h-9 items-center overflow-hidden rounded-md border shadow-xs focus-within:ring-[3px]',
                    invalid && 'border-destructive',
                )}
            >
                {/* El select es invisible encima de la etiqueta corta "🇲🇽 +52" */}
                <label className="bg-muted text-muted-foreground hover:bg-muted/70 relative flex h-full shrink-0 cursor-pointer items-center gap-1 border-r pr-2 pl-3 text-sm font-medium select-none">
                    <span aria-hidden>
                        {country.flag} +{country.code}
                    </span>
                    <ChevronDown className="size-3.5 opacity-60" aria-hidden />
                    <select
                        aria-label="Lada del país"
                        value={country.code}
                        onChange={(e) => changeCountry(e.target.value)}
                        className="absolute inset-0 cursor-pointer opacity-0"
                    >
                        {PHONE_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                                {c.flag} {c.name} (+{c.code})
                            </option>
                        ))}
                    </select>
                </label>
                <input
                    id={id}
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    autoFocus={autoFocus}
                    aria-invalid={invalid || undefined}
                    placeholder={country.code === MEXICO.code ? '378 122 0818' : groupDigits('0'.repeat(country.digits), country.digits)}
                    value={groupDigits(number, country.digits)}
                    onChange={(e) => changeNumber(e.target.value)}
                    onKeyDown={(e) => {
                        // Bloquea letras y símbolos (deja borrar, moverse y atajos; pegar "+1 …" sí funciona)
                        if (e.key.length === 1 && !/\d/.test(e.key) && !e.ctrlKey && !e.metaKey) e.preventDefault();
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent px-3 text-base tracking-wide outline-none md:text-sm"
                />
                {complete && <Check className="mr-3 size-4 shrink-0 text-emerald-600" aria-label="Número completo" />}
            </div>
            <p className={cn('text-xs', complete ? 'text-emerald-600' : 'text-muted-foreground')}>
                {complete ? 'Número completo' : `${number.length}/${country.digits} dígitos`}
            </p>
        </div>
    );
}
