/** @fileoverview Подписи веток условия с пояснениями HTTP-кодов из описания API. */
import type { OperationTemplate } from '@shared/api-collections/types';
import type { ConditionBranch } from '@shared/types/condition-node';
import { getSelectedLabel } from '../../properties/components/condition/ConditionBranchItem';
import { httpBranchResponseHint } from '../../api-collections/http-status-branch-guide';

/** Источники текста одной ветки. */
interface ConditionBranchLabelProps {
  /** Оператор сравнения и его значение из условия. */
  branch: ConditionBranch;
  /** Переменная, по которой ветвится условие. */
  variable: string;
  /** Описание операции, которая записывает HTTP-статус. */
  guide?: OperationTemplate | null;
}

/**
 * Показывает пояснение рядом с кодом или штатную подпись оператора для прочих веток.
 * @param props - Ветка условия и доступная справка.
 * @returns Текст ветки с местом под порт у правого края.
 */
export function ConditionBranchLabel({ branch, variable, guide }: ConditionBranchLabelProps) {
  const hint = httpBranchResponseHint(branch, guide);
  if (hint) return <span className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-2 pr-3 leading-5">
    <span className={branch.operator === 'else' ? 'text-sm font-medium' : 'font-mono text-sm font-semibold'}>{hint.code}</span>
    <span className="whitespace-pre-line text-sm text-foreground [overflow-wrap:anywhere]">{hint.code === '0' && '— '}{hint.description}</span>
  </span>;
  if (branch.operator === 'else') return <span className="font-medium">Иначе</span>;
  const label = getSelectedLabel(branch.operator, variable, branch.value ?? '', branch.value2, branch.subscriptionMode);
  return <span className="font-medium break-words pr-4">{label || branch.label}</span>;
}
