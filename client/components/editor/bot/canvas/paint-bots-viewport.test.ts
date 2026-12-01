/** @fileoverview Проверка согласованности сетки и камеры без измерений раскладки DOM. */
import { describe, expect, it, vi } from 'vitest';
import { paintBotsViewport } from './paint-bots-viewport';

describe('кадр камеры ботов', () => {
  it('обновляет слой и сетку без измерения размеров', () => {
    const root = document.createElement('div');
    const content = document.createElement('div');
    content.setAttribute('data-bots-content', '');
    root.append(content);
    const measure = vi.spyOn(root, 'getBoundingClientRect');
    paintBotsViewport(root, { x: 14.4, y: -7.6 }, 58);
    expect(content.style.transform).toBe('translate3d(14px, -8px, 0) scale(0.58)');
    expect(content.style.transition).toBe('none');
    expect(root.style.backgroundSize).toBe('11.6px 11.6px');
    expect(root.style.backgroundPosition).toBe('14.4px -7.6px');
    expect(measure).not.toHaveBeenCalled();
  });
});
