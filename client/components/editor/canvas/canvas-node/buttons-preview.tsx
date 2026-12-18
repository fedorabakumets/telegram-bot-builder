/** @fileoverview Предпросмотр кнопок и портов клавиатуры на холсте. */
import type { PortStartEvent } from './port-start-event';
import { useMemo } from 'react';
import { Node } from '@/types/bot';
import { ButtonsPreviewHeader } from './buttons-preview-header';
import { InlineButton } from './inline-button';
import { ReplyButton } from './reply-button';
import { OptionButton } from './option-button';
import { DoneButton } from './done-button';
import { KeyboardGrid } from '../keyboard-grid';
import { OutputPort } from './output-port';
import { PortType } from './port-colors';
import { getDynamicButtonsSummary, normalizeDynamicButtonsConfig } from '@/components/editor/properties/utils/dynamic-buttons';
import { resolveKeyboardPreviewParams } from '../utils/resolve-keyboard-preview-buttons';
import { isInvoicePayKeyboard, findPayButtonOnKeyboard } from '@/components/editor/properties/utils/invoice-pay-connection';

interface ButtonsPreviewProps {
  /** Узел с настройками клавиатуры */
  node: Node;
  /** Узлы проекта для проверки связи с оплатой */
  allNodes?: Node[];
  /** Обработчик начала соединения порта */
  onPortMouseDown?: (e: PortStartEvent, portType: PortType, buttonId?: string, portCenter?: { x: number; y: number }) => void;
  /** Является ли узел источником соединения */
  isConnectionSource?: boolean;
  /** Обработчик регистрации положения порта кнопки */
  onButtonPortMount?: (buttonId: string, offset: { x: number; y: number }) => void;
}

/**
 * Показывает клавиатуру узла и доступные порты соединений.
 * @param props - Свойства предпросмотра
 * @returns Предпросмотр клавиатуры или null
 */
export function ButtonsPreview({ node, allNodes, onPortMouseDown, isConnectionSource, onButtonPortMount }: ButtonsPreviewProps) {
  const previewParams = useMemo(() => resolveKeyboardPreviewParams(node), [node]);
  /**
   * Порт у pay нужен на keyboard с кнопкой оплаты, привязанной к счёту.
   * Без порта offset не регистрируется → стрелка button-goto не рисуется.
   */
  const showPayPort = useMemo(() => {
    if (node.type !== 'keyboard') return false;
    if (!findPayButtonOnKeyboard(node)) return false;
    if (!allNodes?.length) return true;
    return isInvoicePayKeyboard(node, allNodes);
  }, [allNodes, node]);

  if (!previewParams) {
    return null;
  }

  const {
    previewButtons,
    effectiveKeyboardType,
    keyboardLayout: previewKeyboardLayout,
    defaultColumns: previewDefaultColumns,
  } = previewParams;

  const staticButtons = node.data.buttons || [];
  const enableDynamicButtons = (node.data as any).enableDynamicButtons ?? false;
  const dynamicButtons = enableDynamicButtons
    ? normalizeDynamicButtonsConfig((node.data as any).dynamicButtons)
    : null;

  const hasOptionButtons = staticButtons.some((button: any) => button.action === 'selection');
  const isMultiSelect = !enableDynamicButtons && hasOptionButtons && (node.data as any).allowMultipleSelection;
  const selectionSymbols = {
    checkmarkSymbol: (node.data as any).checkmarkSymbol,
    radioSelectedSymbol: (node.data as any).radioSelectedSymbol,
    radioUnselectedSymbol: (node.data as any).radioUnselectedSymbol,
  };

  const dynamicSummary = enableDynamicButtons ? getDynamicButtonsSummary(dynamicButtons) : '';

  /**
   * Нужен ли выходной порт у кнопки (goto или pay у счёта)
   * @param button - Кнопка
   * @returns true если показывать порт
   */
  const hasButtonPort = (button: { action?: string }) =>
    button.action === 'goto' || (button.action === 'pay' && showPayPort);

  return (
    <div className="space-y-3 mb-1">
      <ButtonsPreviewHeader
        isMultiSelect={isMultiSelect}
        keyboardType={effectiveKeyboardType}
        isDynamicMode={enableDynamicButtons}
        dynamicSummary={dynamicSummary}
        shuffleButtons={node.data.shuffleButtons || false}
      />

      {enableDynamicButtons && dynamicButtons && (
        <div className="rounded-md border border-blue-200/50 bg-blue-50/50 px-2 py-1 text-xs text-blue-700 dark:border-blue-800/50 dark:bg-blue-950/30 dark:text-blue-300">
          <span className="font-medium">&#9889;</span> {dynamicButtons.sourceVariable || 'response'}
          {dynamicButtons.arrayPath ? `.${dynamicButtons.arrayPath}` : ''} ({dynamicButtons.columns} cols)
        </div>
      )}

      {effectiveKeyboardType === 'inline' ? (
        <KeyboardGrid
          buttons={previewButtons}
          keyboardLayout={previewKeyboardLayout}
          defaultColumns={previewDefaultColumns}
          keyboardType={effectiveKeyboardType}
          buttonClassName=""
          renderButton={(button: any) => {
            if (button.action === 'complete') return <DoneButton button={button} />;
            if (button.action === 'selection') return <OptionButton button={button} symbols={selectionSymbols} />;
            return (
              <div className="relative">
                <InlineButton button={button} allNodes={allNodes} />
                {hasButtonPort(button) && (
                  <OutputPort portType="button-goto" buttonId={button.id} onPortMouseDown={onPortMouseDown} isActive={isConnectionSource} onMount={onButtonPortMount} />
                )}
              </div>
            );
          }}
        />
      ) : (
        <KeyboardGrid
          buttons={previewButtons}
          keyboardLayout={previewKeyboardLayout}
          defaultColumns={previewDefaultColumns}
          keyboardType={effectiveKeyboardType}
          buttonClassName=""
          renderButton={(button: any) => (
            <div className="relative">
              <ReplyButton button={button} allNodes={allNodes} />
              {button.action === 'goto' && (
                <OutputPort portType="button-goto" buttonId={button.id} onPortMouseDown={onPortMouseDown} isActive={isConnectionSource} onMount={onButtonPortMount} />
              )}
            </div>
          )}
        />
      )}
    </div>
  );
}
