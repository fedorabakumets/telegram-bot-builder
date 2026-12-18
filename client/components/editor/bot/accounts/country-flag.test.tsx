/** @fileoverview Проверка сопоставления названий стран Telegram с локальными SVG-флагами. */
import { expect, it } from 'vitest';
import { resolveCountryCode } from './country-flag';

it.each([['Estonia', 'ee'], ['France', 'fr'], ['NL', 'nl'], ['Нидерланды', 'nl'],
  ['Amsterdam, The Netherlands', 'nl'], ['Russia', 'ru'], ['Unknown', undefined], ['', undefined]])(
  'сопоставляет страну %s без подстановки флага для неизвестного значения', (country, expected) => {
    expect(resolveCountryCode(country)).toBe(expected);
  },
);
