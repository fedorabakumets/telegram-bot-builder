/** @fileoverview Проверка реальных измерительных копий внутри наблюдаемого контейнера действий шапки. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useWorkspaceHeaderSpace } from './use-workspace-header-space';

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('не измеряет сам себя бесконечно, когда переключатель вида находится внутри группы действий', async () => {
  const frames = new Map<number, FrameRequestCallback>();
  let sequence = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++sequence, callback); return sequence; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class {
    /** Размеры в этом тесте неизменны; проверяются только настоящие DOM-мутации. */
    observe() {}
    /** Отключает фиктивное наблюдение. */
    disconnect() {}
  });
  const measure = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 80 } as DOMRect);
  /** Повторяет вложенность TabHeader: переключатель вида находится внутри наблюдаемых действий. */
  function Header() {
    const ref = useWorkspaceHeaderSpace("[role='group']", '.workspace-header-tab-tools');
    return <div ref={ref} className="workspace-adaptive-header">
      <div className="workspace-tab-heading">
        <div><div>Боты</div></div>
        <div className="workspace-header-tab-tools">
          <div role="group"><button>Холст</button></div>
          <div className="workspace-tab-actions"><button><span>Обновить</span></button></div>
        </div>
      </div>
    </div>;
  }
  const { getByRole } = render(<Header />);
  /** Даёт MutationObserver доставить вставки и удаления, произведённые naturalWidth. */
  await act(async () => { await Promise.resolve(); });
  const initial = measure.mock.calls.length;
  expect(initial).toBeGreaterThan(0);
  expect(frames.size).toBe(0);
  getByRole('button', { name: 'Холст' }).textContent = 'Длинное новое название';
  await act(async () => { await Promise.resolve(); });
  expect(frames.size).toBe(1);
  await act(async () => {
    const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback(0));
    await Promise.resolve();
  });
  expect(measure.mock.calls.length).toBeGreaterThan(initial);
  expect(frames.size).toBe(0);
});
