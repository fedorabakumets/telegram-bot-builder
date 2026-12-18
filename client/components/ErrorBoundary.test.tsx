/** @fileoverview Проверяет сохранение экрана приложения при сбое перехода и ленивой загрузки. */
import { lazy, Suspense, type ComponentType } from 'react';
import { Link, Route, Router, Switch } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ErrorBoundary from './ErrorBoundary';
import { recoverChunkLoad } from '@/lib/chunk-load-recovery';

vi.mock('@/lib/chunk-load-recovery', () => ({ recoverChunkLoad: vi.fn() }));

/** Подавляет стандартный вывод ожидаемой ошибки рендера в среде jsdom. */
const preventExpectedError = (event: ErrorEvent) => event.preventDefault();

beforeEach(() => {
  window.addEventListener('error', preventExpectedError);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { window.removeEventListener('error', preventExpectedError); cleanup(); vi.restoreAllMocks(); vi.mocked(recoverChunkLoad).mockReset(); });

/**
 * Создаёт переход из редактора к странице, модуль которой не загрузился.
 * @param error - Ошибка загрузки профиля.
 * @returns Интерфейс перехода и способ завершить загрузку отказом.
 */
function editorToProfile(error: Error) {
  let rejectImport!: (error: Error) => void;
  const Profile = lazy(() => new Promise<{ /** Загружаемая страница профиля. */ default: ComponentType }>((_, reject) => {
    rejectImport = reject;
  }));
  const { hook } = memoryLocation({ path: '/editor/69' });
  render(<ErrorBoundary><Router hook={hook}><Suspense fallback={<p>Загрузка профиля</p>}>
    <Switch>
      <Route path="/profile" component={Profile} />
      <Route path="/editor/:id"><Link href="/profile">Мой профиль</Link></Route>
    </Switch>
  </Suspense></Router></ErrorBoundary>);
  fireEvent.click(screen.getByRole('link', { name: 'Мой профиль' }));
  return () => act(async () => { rejectImport(error); });
}

describe('Граница ошибок приложения', () => {
  /** Ошибка ленивой страницы не превращает переход в пустой корень приложения. */
  it('показывает доступное восстановление при отказе загрузки профиля', async () => {
    const error = new TypeError('Failed to fetch dynamically imported module: /assets/profile-old.js');
    vi.mocked(recoverChunkLoad).mockReturnValue(false);
    await editorToProfile(error)();
    expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось открыть интерфейс');
    expect(screen.getByRole('button', { name: 'Обновить страницу' })).toBeVisible();
    expect(screen.queryByText(error.message)).not.toBeInTheDocument();
    expect(recoverChunkLoad).toHaveBeenCalledExactlyOnceWith(error);
  });

  /** Автоматическое восстановление вызывается после ошибки, а не во время рендера. */
  it('показывает статус после принятого автоматического восстановления', async () => {
    const error = new Error('Loading chunk profile failed');
    vi.mocked(recoverChunkLoad).mockReturnValue(true);
    await editorToProfile(error)();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Обновляем интерфейс'));
    expect(recoverChunkLoad).toHaveBeenCalledExactlyOnceWith(error);
  });

  /** Обычное исключение компонента сохраняет понятный экран без подробностей реализации. */
  it('перехватывает обычную ошибку рендера', async () => {
    const error = new Error('Секретные технические сведения');
    vi.mocked(recoverChunkLoad).mockReturnValue(false);
    /** Имитирует исключение в компоненте пользовательского интерфейса. */
    function Broken(): never { throw error; }
    render(<ErrorBoundary><Broken /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось открыть интерфейс');
    expect(screen.queryByText(error.message)).not.toBeInTheDocument();
    expect(recoverChunkLoad).toHaveBeenCalledExactlyOnceWith(error);
  });
});
