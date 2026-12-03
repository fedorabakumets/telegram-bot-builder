/** @fileoverview Подписи и два независимых выхода одиночного HTTP-запроса на холсте. */
import type { ComponentProps, ReactNode } from 'react';
import { OutputPort } from './output-port';
import { HTTP_ROUTE_LABELS } from './http-routing-connections';

/** Обработчики соединений и состояние уровня детализации карточки. */
interface HttpRoutingPortsProps {
  /** В обзорном режиме отображаются только подписи и статичные маркеры. */
  overview: boolean;
  /** Обработчик перетаскивания проводника из карточки. */
  onPortMouseDown?: ComponentProps<typeof OutputPort>['onPortMouseDown'];
  /** Публикует координаты обоих выходов в системе холста. */
  onMount?: ComponentProps<typeof OutputPort>['onMount'];
  /** Быстрое раскрытие кодов ответа у выхода ошибки выбранного запроса. */
  errorAction?: ReactNode;
}

/** Описывает подпись, цвет и ключ геометрии каждого исхода. */
const outcomes = [
  { id: 'http_success', ...HTTP_ROUTE_LABELS.http_success, type: 'auto-transition',
    text: 'text-green-700 dark:text-green-400' },
  { id: 'http_error', ...HTTP_ROUTE_LABELS.http_error, type: 'button-goto',
    text: 'text-red-700 dark:text-red-400' },
] as const;

/**
 * Помещает оба исхода на правый край карточки. Успех использует обычный переход, ошибка — отдельную связь.
 * @param props - Детализация холста, действия и измерение координат.
 * @returns Постоянные подписи и два выходных порта или их обзорные маркеры.
 */
export function HttpRoutingPorts({ overview, onPortMouseDown, onMount, errorAction }: HttpRoutingPortsProps) {
  return <>
    <div aria-hidden="true" className="h-14" />
    <div className="absolute inset-x-0 bottom-0 border-t border-border/70 pb-1">
      {outcomes.map(outcome => <div key={outcome.id}
        className={`relative flex h-6 items-center justify-end pr-4 text-xs font-medium ${outcome.text}`}>
        {outcome.label}
        {overview
          ? <span aria-hidden="true" className="pointer-events-none absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-white"
              style={{ backgroundColor: outcome.color, boxShadow: `0 0 0 1px ${outcome.color}` }} />
          : <OutputPort portType={outcome.type} layoutId={outcome.id} label={outcome.label} visualColor={outcome.color}
              buttonId={outcome.type === 'button-goto' ? outcome.id : undefined}
              onPortMouseDown={onPortMouseDown} onMount={onMount} />}
        {outcome.type === 'button-goto' && errorAction}
      </div>)}
    </div>
  </>;
}
