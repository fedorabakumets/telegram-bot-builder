/** @fileoverview Проверка открытия свойств из меню на телефоне и компьютере. */
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getIsMobile } from '@/components/editor/header/hooks/use-mobile';
import { useNodePropertiesAction } from './use-node-properties-action';

vi.mock('@/components/editor/header/hooks/use-mobile', () => ({ getIsMobile: vi.fn() }));

describe('Явное открытие свойств узла', () => {
  it('открывает мобильный экран и при повторном выборе того же узла', () => {
    vi.mocked(getIsMobile).mockReturnValue(true);
    const onNodeSelect = vi.fn(); const onOpenMobileProperties = vi.fn(); const onToggleProperties = vi.fn();
    const { result } = renderHook(() => useNodePropertiesAction({
      onNodeSelect, onOpenMobileProperties, onToggleProperties, propertiesVisible: false,
    }));
    act(() => { result.current('message-1'); result.current('message-1'); });
    expect(onNodeSelect).toHaveBeenNthCalledWith(1, 'message-1');
    expect(onOpenMobileProperties).toHaveBeenCalledTimes(2);
    expect(onToggleProperties).not.toHaveBeenCalled();
  });

  it('на компьютере открывает закрытую панель и не закрывает уже открытую', () => {
    vi.mocked(getIsMobile).mockReturnValue(false);
    const onNodeSelect = vi.fn(); const onOpenMobileProperties = vi.fn(); const onToggleProperties = vi.fn();
    const { result, rerender } = renderHook(({ visible }) => useNodePropertiesAction({
      onNodeSelect, onOpenMobileProperties, onToggleProperties, propertiesVisible: visible,
    }), { initialProps: { visible: false } });
    act(() => result.current('message-2'));
    expect(onToggleProperties).toHaveBeenCalledTimes(1);
    rerender({ visible: true });
    act(() => result.current('message-3'));
    expect(onNodeSelect).toHaveBeenLastCalledWith('message-3');
    expect(onToggleProperties).toHaveBeenCalledTimes(1);
    expect(onOpenMobileProperties).not.toHaveBeenCalled();
  });
});
