/** @fileoverview Проверка точного показа и передачи полного URL при двустороннем редактировании. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { HttpRequestUrlField } from './http-request-url-field';

it('показывает фактический URL и сохраняет курсор и незавершённый ввод при обратной проекции', () => {
  const onChange = vi.fn();
  const start = 'https://{account}:test-pass@api.test/bot123456:example/status?key=test-key&token={token}';
  const { rerender } = render(<HttpRequestUrlField value={start} onChange={onChange} />);
  const field = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'URL запроса' });
  expect(field).toHaveValue(start);
  act(() => field.focus());
  expect(field).toHaveValue(start);
  for (const suffix of ['&', '&filter=', '&filter=%', '&filter=%2', '&filter=%20&']) {
    fireEvent.change(field, { target: { value: start + suffix } });
    expect(onChange).toHaveBeenLastCalledWith(start + suffix);
    field.setSelectionRange(10, 10);
    rerender(<HttpRequestUrlField value={start + '&filter=normal'} onChange={onChange} />);
    expect(field).toHaveValue(start + suffix);
    expect(field.selectionStart).toBe(10);
  }
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(field).not.toHaveFocus();
  expect(field).toHaveValue(start + '&filter=normal');
  rerender(<HttpRequestUrlField value={start + '&filter=next'} onChange={onChange} />);
  expect(field).toHaveValue(start + '&filter=next');
  expect(onChange).toHaveBeenCalledTimes(5);
});

it('мягко переносит длинный адрес и обрабатывает вставленный перенос строки как однострочное поле', () => {
  const onChange = vi.fn();
  render(<HttpRequestUrlField value="" onChange={onChange} />);
  const field = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'URL запроса' });
  expect(field.tagName).toBe('TEXTAREA');
  expect(field).toHaveAttribute('wrap', 'soft');
  expect(field).toHaveAttribute('placeholder', 'https://api.example.com/endpoint');
  act(() => field.focus());
  fireEvent.change(field, { target: { value: 'https://a.test/p\n?x=%0A&y=' } });
  expect(onChange).toHaveBeenLastCalledWith('https://a.test/p?x=%0A&y=');
});
