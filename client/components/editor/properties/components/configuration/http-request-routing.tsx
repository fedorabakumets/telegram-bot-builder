/** @fileoverview Настройка одного или двух выходов одиночного HTTP-запроса. */
import type { Node } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { NextBlockSelect } from '../navigation/auto-transition-section';
import type { NodeWithSheet } from '../../utils/node-utils';

interface RoutingProps {
  /** Редактируемый HTTP-запрос. */
  source: Node;
  /** Узлы проекта и названия листов для выбора назначения. */
  targets: Pick<NodeWithSheet, 'node' | 'sheetName'>[];
  /** Обновляет только изменённые данные запроса. */
  onChange: (updates: Partial<Node['data']>) => void;
}

/**
 * Настраивает назначения и позволяет выключить ранее включённые раздельные выходы.
 * @param props - Запрос, узлы проекта и обработчик изменения.
 * @returns Настройки переходов или null для пакетной отправки.
 */
export function HttpRequestRouting({ source, targets, onChange }: RoutingProps) {
  const { httpRequestBatchEnabled, httpRequestRoutingMode, autoTransitionTo, httpRequestErrorTarget } = source.data;
  if (httpRequestBatchEnabled) return null;
  const split = httpRequestRoutingMode === 'success_error';
  return <section className="min-w-0 space-y-2 px-4 py-3">
    <h3 className="text-xs font-semibold text-foreground">Переходы</h3>
    {split && <Button type="button" variant="outline" size="sm"
      onClick={() => onChange({ httpRequestRoutingMode: 'after_request' })}>
      Вернуть общий выход «После запроса»
    </Button>}
    <NextBlockSelect selectedNode={source} getAllNodesFromAllSheets={targets} target={autoTransitionTo}
      label={split ? 'При успехе перейти к' : 'После запроса перейти к'}
      onChange={id => onChange({ autoTransitionTo: id, enableAutoTransition: Boolean(id) })} />
    {split && <NextBlockSelect selectedNode={source} getAllNodesFromAllSheets={targets} target={httpRequestErrorTarget}
      label="При ошибке перейти к" onChange={id => onChange({ httpRequestErrorTarget: id })} />}
  </section>;
}
