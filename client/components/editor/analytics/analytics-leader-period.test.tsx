/** @fileoverview Синхронизация подсказок рейтингов при смене общего календаря аналитики. */
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { snapshot } from './analytics-arrival-snapshot.fixture';
import { AnalyticsUserLeaders } from './analytics-report-leaders';

/** Уточняет интервал без второй подписи даты в компактной карточке. */
it('обновляет даты и часовой пояс в подсказке рейтинга после переключения периода', () => {
  const first = snapshot();
  const view = render(<AnalyticsUserLeaders snapshot={first} />);
  const heading = screen.getByRole('heading', { name: 'Топ-5 пользователей' });
  expect(heading).toHaveAttribute('title', expect.stringMatching(/1 окт\. 2026.*1 нояб\. 2026.*Europe\/Moscow/));
  const next = snapshot();
  next.range = { ...first.range, from: '2026-11-01T22:00:00Z', to: '2026-11-02T22:00:00Z', timezone: 'Asia/Omsk' };
  view.rerender(<AnalyticsUserLeaders snapshot={next} />);
  expect(heading).toHaveAttribute('title', expect.stringMatching(/2 нояб\. 2026.*3 нояб\. 2026.*Asia\/Omsk/));
  expect(heading).not.toHaveTextContent('Asia/Omsk');
});
