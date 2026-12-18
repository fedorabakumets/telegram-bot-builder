/** @fileoverview Проверки восстановления устаревших модулей без цикла перезагрузок. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installChunkLoadRecovery, isChunkLoadError, recoverChunkLoad } from './chunk-load-recovery';

/** Ошибка импорта удалённого после пересборки файла профиля. */
const staleProfile = new TypeError('Failed to fetch dynamically imported module: /assets/profile-old.js');

describe('Восстановление файлов сборки', () => {
  /** Перезагрузка заменяется наблюдаемой функцией без изменения документа теста. */
  const reload = vi.fn();
  beforeEach(() => {
    sessionStorage.clear();
    reload.mockClear();
    vi.stubGlobal('window', Object.assign(new EventTarget(), { location: { reload } }));
  });
  afterEach(() => vi.unstubAllGlobals());

  /** Повторный отказ того же файла показывает ручное восстановление вместо цикла. */
  it('обновляет устаревший профиль только один раз', () => {
    expect(recoverChunkLoad(staleProfile)).toBe(true);
    expect(recoverChunkLoad(staleProfile)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  /** Ошибки соседних модулей одной загрузки тоже не вызывают каскад обновлений. */
  it('ограничивает последовательность разных ошибок', () => {
    recoverChunkLoad(staleProfile);
    expect(recoverChunkLoad(new Error('Unable to preload CSS for /assets/profile.css'))).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  /** Обычное исключение должно попасть в границу ошибок без обновления страницы. */
  it('не обновляет страницу при ошибке выполнения', () => {
    expect(recoverChunkLoad(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
  });

  /** Запрет хранилища не мешает показать пользователю запасной интерфейс. */
  it('отказывает безопасно при недоступном sessionStorage', () => {
    vi.stubGlobal('sessionStorage', { getItem: () => { throw new Error('Недоступно'); } });
    expect(recoverChunkLoad(staleProfile)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  /** Vite получает подтверждение только когда перезагрузка действительно запускается. */
  it('обрабатывает и отключает событие предварительной загрузки', () => {
    const dispose = installChunkLoadRecovery();
    const event = Object.assign(new Event('vite:preloadError', { cancelable: true }), { payload: staleProfile });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    dispose();
    window.dispatchEvent(new Event('vite:preloadError'));
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
