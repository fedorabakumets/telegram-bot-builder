/** @fileoverview Проверка выбора действия после нажатия динамической кнопки в редакторе. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { normalizeDynamicButtonsConfig } from '../../utils/dynamic-buttons';
import { DynamicButtonsSection } from './dynamic-buttons-section';

afterEach(cleanup);

it('оставляет кнопки по умолчанию и меняет действие без потери настроек массива', async () => {
  const onChange = vi.fn();
  const config = normalizeDynamicButtonsConfig({
    sourceVariable: 'bookings', arrayPath: 'rows', textTemplate: '{date}', callbackTemplate: 'book_{id}', columns: 3,
  });
  const view = render(<DynamicButtonsSection config={config} textVariables={[]} onChange={onChange} />);
  const trigger = screen.getByText('Оставить без изменений').closest('button')!;
  expect(onChange).not.toHaveBeenCalled();
  const scroll = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = vi.fn();
  try {
    for (const [afterClick, name] of [
      ['hide_button', 'Скрыть только нажатую кнопку'],
      ['hide_keyboard', 'Скрыть всю клавиатуру'],
      ['keep', 'Оставить без изменений'],
    ] as const) {
      fireEvent.keyDown(trigger, { key: 'Enter' });
      const option = await screen.findByRole('option', { name });
      fireEvent.keyDown(option, { key: 'Enter' });
      expect(onChange).toHaveBeenLastCalledWith({ ...config, afterClick });
      view.rerender(<DynamicButtonsSection config={onChange.mock.lastCall![0]} textVariables={[]} onChange={onChange} />);
      expect(trigger.textContent).toContain(name);
    }
  } finally {
    Element.prototype.scrollIntoView = scroll;
  }
});
