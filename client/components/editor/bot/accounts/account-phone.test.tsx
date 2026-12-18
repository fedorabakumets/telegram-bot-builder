/** @fileoverview Проверка копирования номера и отображения маски. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { copyTextToClipboard } from '@/utils/copy-text';
import { AccountPhone } from './account-phone';

vi.mock('@/utils/copy-text', () => ({ copyTextToClipboard: vi.fn() }));
afterEach(cleanup);

it.each([true, false])('копирует номер с плюсом и показывает результат %s', async ok => {
  vi.mocked(copyTextToClipboard).mockResolvedValueOnce(ok);
  render(<AccountPhone phone="+12345678901" />);
  fireEvent.click(screen.getByRole('button'));
  expect(copyTextToClipboard).toHaveBeenCalledWith('+12345678901');
  expect(await screen.findByText(ok ? 'Скопировано' : 'Не удалось скопировать')).toBeVisible();
});

it('не предлагает копировать маску', () => {
  render(<AccountPhone phone="•••• 40" />);
  expect(screen.queryByRole('button')).toBeNull();
});
