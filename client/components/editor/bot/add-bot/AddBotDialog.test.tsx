/** @fileoverview Проверка выбора способа подключения и изоляции формы юзербота между проектами. */
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { BotToken } from '@shared/schema';
import { AddBotDialog } from './AddBotDialog';

/** Параметры заменённой формы, которая не обращается в Telegram. */
interface TestFormProps {
  /** Проект подключения. */
  projectId: number;
  /** Авторизованный пользователь. */
  actorId: number | null;
  /** Завершение подключения. */
  onConnected: (accountId: number) => void;
  /** Закрытие формы. */
  onCancel: () => void;
}

vi.mock('./AddUserbot', () => ({
  /** Отображает переданные идентификаторы и имитирует ввод в неконтролируемое поле. */
  AddUserbot: ({ projectId, actorId, onConnected, onCancel }: TestFormProps) => (
    <section>
      <p>Проект {projectId}, пользователь {actorId}</p>
      <input aria-label="Черновик" />
      <button onClick={() => onConnected(51)}>Завершить подключение</button>
      <button onClick={onCancel}>Отмена</button>
    </section>
  ),
}));

const handleAddBot = vi.fn();
const onAccountConnected = vi.fn();
const projects = [{ id: 7, name: 'Первый' }, { id: 8, name: 'Второй' }];
const tokens = [{ id: 20, projectId: 8, name: 'Пример', token: 'тест' }] as BotToken[];

/**
 * Воспроизводит управляемые поля панели, включая повторное открытие того же диалога.
 * @returns Диалог и кнопка открытия
 */
function Fixture() {
  const [open, setOpen] = useState(true);
  const [project, setProject] = useState<number | null>(7);
  const [token, setToken] = useState('');
  return <>
    <button onClick={() => setOpen(true)}>Открыть</button>
    <AddBotDialog showAddBot={open} setShowAddBot={setOpen} projects={projects} actorId={42}
      projectForNewBot={project} setProjectForNewBot={setProject} allTokensFlat={tokens}
      newBotToken={token} setNewBotToken={setToken} isParsingBot={false} createBotMutation={{ isPending: false }}
      handleAddBot={handleAddBot} onAccountConnected={onAccountConnected} />
  </>;
}

/** Нажимает кнопку по доступному имени.
 * @param name - Подпись кнопки
 */
function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('позволяет добавить новый токен BotFather или выбрать существующий', () => {
  render(<Fixture />);
  expect(screen.getByTestId('button-add-bot')).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Токен бота'), { target: { value: 'пример' } });
  click('Добавить бота');
  click('Выбрать существующий');
  fireEvent.click(screen.getByTestId('token-option-20'));
  click('Добавить бота');
  expect(handleAddBot.mock.calls).toEqual([[null], [20]]);
  expect(onAccountConnected).not.toHaveBeenCalled();
});

it('меняет проект без переноса введённых данных и открывает подключённый аккаунт в нужном проекте', () => {
  render(<Fixture />);
  click('Юзербот');
  expect(screen.queryByLabelText('Токен бота')).toBeNull();
  expect(screen.queryByTestId('button-add-bot')).toBeNull();
  expect(screen.getByText('Проект 7, пользователь 42')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Черновик'), { target: { value: 'пример' } });
  fireEvent.change(screen.getByLabelText('Выберите проект'), { target: { value: '8' } });
  expect(screen.getByText('Проект 8, пользователь 42')).toBeInTheDocument();
  expect(screen.getByLabelText('Черновик')).toHaveValue('');
  click('Завершить подключение');
  expect(onAccountConnected.mock.calls).toEqual([[8, 51]]);
  expect(handleAddBot).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('очищает токен при переходе к юзерботу и сбрасывает выбор после отмены', () => {
  render(<Fixture />);
  fireEvent.change(screen.getByLabelText('Токен бота'), { target: { value: 'пример' } });
  click('Юзербот');
  click('Бот BotFather');
  expect(screen.getByLabelText('Токен бота')).toHaveValue('');
  click('Юзербот');
  click('Отмена');
  click('Открыть');
  expect(screen.getByLabelText('Выберите проект')).toHaveValue('');
  expect(screen.getByLabelText('Токен бота')).toBeDisabled();
  click('Юзербот');
  expect(screen.queryByLabelText('Черновик')).toBeNull();
  expect(handleAddBot).not.toHaveBeenCalled();
  expect(onAccountConnected).not.toHaveBeenCalled();
});
