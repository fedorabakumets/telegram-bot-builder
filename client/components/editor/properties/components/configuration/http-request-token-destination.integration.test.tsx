/** @fileoverview Сквозная проверка назначения переменной для запоминания значения token из пути HTTP-ноды. */
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { openUrlForm } from './http-request-url.test-fixture';

const address = 'https://telegram.test/bot{token}/{method}?token=query-value';
const action = 'Сохранить в переменную';
const editAction = 'Изменить переменную';
afterEach(() => { cleanup(); vi.clearAllMocks(); });

/** Находит текущую секцию пути после сохранения или переключения между нодами. */
const pathRegion = () => screen.getByRole('region', { name: 'Параметры пути' });
/** Возвращает методы поиска внутри полей пути. */
const fields = () => within(pathRegion());
/** Возвращает редактируемое имя переменной назначения. */
const destination = () => fields().getByRole('textbox', { name: 'Имя переменной' });

/**
 * Раскрывает настоящее меню стрелки конкретного поля.
 * @param button - Кнопка выбора переменной строки пути или query.
 * @returns Меню выбора источника и действий.
 */
async function openMenu(button: HTMLElement) {
  fireEvent.keyDown(button, { key: 'Enter' });
  return screen.findByRole('menu');
}

/**
 * Открывает первое действие меню токена и сверяет назначение перед редактированием.
 * @param current - Уже сохранённое имя без фигурных скобок.
 */
async function editDestination(current = '') {
  const menu = await openMenu(fields().getByRole('button', { name: 'Выбрать переменную для token' }));
  const items = within(menu);
  const edit = items.getByRole('menuitem', { name: current ? editAction : action });
  expect(edit).toBe(items.getAllByRole('menuitem')[0]);
  if (current) expect(within(edit).getByText('{' + current + '}')).toBeVisible();
  fireEvent.click(edit);
}

/**
 * Явно сохраняет новое название переменной назначения.
 * @param name - Имя без фигурных скобок.
 */
function saveName(name: string) {
  fireEvent.change(destination(), { target: { value: name } });
  fireEvent.click(fields().getByRole('button', { name: 'Сохранить' }));
}

it('показывает действие только в меню token пути, в том числе при одноимённом query-параметре', async () => {
  openUrlForm({ httpRequestUrl: address }, false);
  const path = pathRegion();
  const tokenButtons = screen.getAllByRole('button', { name: 'Выбрать переменную для token' });
  expect(tokenButtons).toHaveLength(2);
  const queryToken = tokenButtons.find(button => !path.contains(button))!;
  for (const button of [fields().getByRole('button', { name: 'Выбрать переменную для method' }), queryToken]) {
    const menu = await openMenu(button);
    expect(within(menu).queryByRole('menuitem', { name: action })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: editAction })).toBeNull();
    fireEvent.keyDown(menu, { key: 'Escape' });
  }
  await editDestination();
  expect(destination()).toHaveValue('');
  expect(fetch).not.toHaveBeenCalled();
});

it('сохраняет и переименовывает назначение независимо от ручного ввода token и выбора переменной-источника', async () => {
  const form = openUrlForm({ httpRequestUrl: address }, false, [
    { name: 'credentials.bot_token', nodeId: 'credentials', nodeType: 'user-input' },
  ]);
  await editDestination();
  saveName('saved_token');
  expect(form.data().httpRequestPathTokenVariable).toBe('saved_token');
  fireEvent.change(fields().getByRole('textbox', { name: 'token' }), { target: { value: '001:DEMO' } });
  expect(form.data().httpRequestPathTokenVariable).toBe('saved_token');
  const menu = await openMenu(fields().getByRole('button', { name: 'Выбрать переменную для token' }));
  fireEvent.click(within(menu).getByRole('menuitem', { name: /\{credentials\.bot_token\}/ }));
  form.reopen();
  expect(fields().getByRole('textbox', { name: 'token' })).toHaveValue('{credentials.bot_token}');
  expect(form.data().httpRequestPathTokenVariable).toBe('saved_token');
  await editDestination('saved_token');
  expect(destination()).toHaveValue('saved_token');
  fireEvent.change(destination(), { target: { value: 'draft_name' } });
  fireEvent.click(fields().getByRole('button', { name: 'Отмена' }));
  expect(form.data().httpRequestPathTokenVariable).toBe('saved_token');
  await editDestination('saved_token');
  expect(destination()).toHaveValue('saved_token');
  saveName('next_token');
  expect(form.data().httpRequestPathTokenVariable).toBe('next_token');
  expect(form.url().value).toContain('/bot{credentials.bot_token}/');
  expect(form.pairs()).toEqual([['token', 'query-value']]);
  await editDestination('next_token');
  fireEvent.click(fields().getByRole('button', { name: 'Отключить' }));
  form.reopen();
  expect(form.data().httpRequestPathTokenVariable).toBe('');
  expect(fields().getByRole('textbox', { name: 'token' })).toHaveValue('{credentials.bot_token}');
  await editDestination();
  expect(destination()).toHaveValue('');
  expect(fetch).not.toHaveBeenCalled();
});

it('каждая нода хранит своё назначение при переключении в одной открытой панели', async () => {
  const form = openUrlForm({ httpRequestUrl: address }, false);
  await editDestination();
  saveName('first_token');
  form.selectNode('next', { httpRequestUrl: address });
  await editDestination();
  expect(destination()).toHaveValue('');
  saveName('second_token');
  form.selectNode('existing');
  await editDestination('first_token');
  expect(destination()).toHaveValue('first_token');
  fireEvent.click(fields().getByRole('button', { name: 'Отключить' }));
  expect(form.data().httpRequestPathTokenVariable).toBe('');
  form.selectNode('next');
  form.reopen();
  expect(form.data().httpRequestPathTokenVariable).toBe('second_token');
  await editDestination('second_token');
  expect(destination()).toHaveValue('second_token');
  expect(fetch).not.toHaveBeenCalled();
});
