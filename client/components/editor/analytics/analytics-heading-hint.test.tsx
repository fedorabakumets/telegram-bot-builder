/** @fileoverview Проверка доступных названий заголовков с пояснением и без него. */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AnalyticsHeadingHint } from './analytics-heading-hint';

/** Невидимая строка справки не должна склеиваться с названием отчёта. */
it('сохраняет точное имя заголовка при замене отчёта', () => {
  const view = render(<h3><AnalyticsHeadingHint label="Новые пользователи" /></h3>);
  expect(screen.getByRole('heading', { name: 'Новые пользователи' })).toBeVisible();
  expect(screen.getByText(/Люди с первым сохранённым обращением/)).toBeInTheDocument();
  view.rerender(<h3><AnalyticsHeadingHint label="Собственный отчёт" /></h3>);
  expect(screen.getByRole('heading', { name: 'Собственный отчёт' })).toBeVisible();
  expect(screen.queryByText(/Люди с первым сохранённым обращением/)).not.toBeInTheDocument();
});
