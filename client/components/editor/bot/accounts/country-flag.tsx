/** @fileoverview Единые SVG-флаги для кодов стран и названий из метаданных Telegram. */
import countries from 'flag-icons/country.json';
import 'flag-icons/css/flag-icons.min.css';

/** Нормализует название страны для сопоставления. @param value - Название страны. @returns Нормализованный текст. */
function normalize(value: string) { return value.trim().toLocaleLowerCase().replace(/^the\s+/, '').replace(/\s+/g, ' '); }

/** Справочник содержит только страны с двухбуквенным кодом ISO. */
const codes = new Map<string, string>();
for (const country of countries) {
  if (!country.iso || !/^[a-z]{2}$/.test(country.code)) continue;
  codes.set(country.code, country.code);
  codes.set(normalize(country.name), country.code);
  for (const language of ['en', 'ru']) {
    try {
      const name = new Intl.DisplayNames([language], { type: 'region' }).of(country.code.toUpperCase());
      if (name) codes.set(normalize(name), country.code);
    } catch { /* Основное название из справочника остаётся доступным. */ }
  }
}
for (const [name, code] of Object.entries({ usa: 'us', uk: 'gb', russia: 'ru', 'south korea': 'kr', 'north korea': 'kp' })) codes.set(name, code);

/**
 * Определяет код по точному названию страны либо части адреса после запятой.
 * @param value - Код страны, название или местоположение Telegram.
 * @returns Код SVG-флага либо отсутствие достоверного соответствия.
 */
export function resolveCountryCode(value: string): string | undefined {
  return codes.get(normalize(value)) ?? value.split(',').reverse().map(part => codes.get(normalize(part))).find(Boolean);
}

/**
 * Показывает флаг из локального набора, не зависящий от поддержки эмодзи.
 * @param props - Код или название страны.
 * @returns Декоративный флаг либо отсутствие элемента для неизвестной страны.
 */
export function CountryFlag({ country }: { /** Код или название страны. */ country: string }) {
  const code = resolveCountryCode(country);
  return code ? <span aria-hidden="true" className={`fi fi-${code} shrink-0 rounded-sm text-base leading-none shadow-sm`} /> : null;
}
