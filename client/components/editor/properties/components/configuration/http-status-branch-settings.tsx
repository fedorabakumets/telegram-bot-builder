/** @fileoverview Настройка переменной HTTP-статуса и создание или открытие связанного условия. */
import { useId } from 'react';
import type { Node } from '@shared/schema';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HttpOutputVariableField } from '../common/http-output-variable-field';
import type { Variable } from '../../../inline-rich/types';
import { findHttpStatusCondition } from '@/components/editor/api-collections/http-status-branch';

/** Обычный HTTP-запрос, список узлов активного листа и состояние справки OpenAPI. */
interface HttpStatusBranchSettingsProps {
  /** Переменные сценария, доступные для записи HTTP-кода. */
  textVariables?: Variable[];
  /** Текущий черновик ноды, включая ещё не применённые в графе изменения. */
  source: Node;
  /** Ноды текущего и соседних листов для проверки действующего перехода. */
  allNodes: readonly Node[];
  /** Ключи ответов из описания выбранной операции. */
  statuses?: readonly string[];
  /** Справка ещё загружается для ноды коллекции. */
  loading: boolean;
  /** У коллекционной операции нет доступной справки. */
  guideUnavailable: boolean;
  /** Меняет введённое вручную имя переменной. */
  onVariableChange: (value: string) => void;
  /** Действие редактора графа, доступное при наличии прав на изменение проекта. */
  onHttpStatusBranch?: (source: Node, statuses: readonly string[]) => void;
}

/**
 * Показывает ручной ввод и команду ветвления по коду ответа одиночного запроса.
 * @param props - Черновик HTTP-ноды, справка и обработчики редактора.
 * @returns Настройки статуса или null для пакетного режима.
 */
export function HttpStatusBranchSettings({ source, allNodes, statuses, loading, guideUnavailable, textVariables,
    onVariableChange, onHttpStatusBranch }: HttpStatusBranchSettingsProps) {
  const id = useId();
  if (source.data.httpRequestBatchEnabled) return null;
  const linked = onHttpStatusBranch && findHttpStatusCondition(source, allNodes);
  const waiting = !linked && loading;
  return <section className="min-w-0 space-y-2 px-4 py-3">
    <Label htmlFor={id} className="block text-xs font-semibold text-foreground">HTTP-код ответа сохранить в (необязательно)</Label>
    <HttpOutputVariableField label="HTTP-кода ответа" variables={textVariables} onSelect={onVariableChange}>
      <Input id={id} placeholder="status_code" value={source.data.httpRequestStatusVariable ?? ''}
        onChange={event => onVariableChange(event.currentTarget.value)} className="h-7 w-full min-w-0 font-mono text-xs" />
    </HttpOutputVariableField>
    {onHttpStatusBranch && <>
      <Button type="button" variant="outline" size="sm" disabled={waiting} aria-describedby={waiting ? id + '-loading' : undefined}
        className="h-auto min-h-8 max-w-full whitespace-normal px-2 py-1 text-left text-xs"
        onClick={() => onHttpStatusBranch(source, statuses ?? [])}>
        {linked ? 'Открыть условие по коду' : 'Разветвить по коду ответа'}
      </Button>
      {!linked && source.data.httpRequestRoutingMode === 'success_error' &&
        <p className="text-xs text-muted-foreground">Условие будет подключено к выходу «Ошибка».</p>}
      {waiting && <p id={id + '-loading'} role="status" className="text-xs text-muted-foreground">Загружаем коды ответов из коллекции…</p>}
      {!linked && guideUnavailable && <p className="text-xs text-muted-foreground">Без описания операции будут созданы ветки «200», «0 — Нет ответа от API» и «Иначе».</p>}
      {!linked && !loading && !guideUnavailable && source.data.httpCollectionOperation && !statuses?.length &&
        <p className="text-xs text-muted-foreground">В описании операции нет кодов ответа. Будут созданы ветки «200», «0 — Нет ответа от API» и «Иначе».</p>}
    </>}
  </section>;
}
