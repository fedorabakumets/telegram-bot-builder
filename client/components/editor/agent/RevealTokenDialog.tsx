/**
 * @fileoverview Диалог показа созданного токена агента (один раз)
 *
 * Показывает полный секрет токена с копированием и предупреждением,
 * а также готовый сниппет настройки MCP. При закрытии токен теряется.
 *
 * @module editor/agent/RevealTokenDialog
 */

import { CheckCircle2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { McpConfigSnippet } from "./McpConfigSnippet";

/** Свойства диалога показа токена */
export interface RevealTokenDialogProps {
  /** Полный секрет токена (null — диалог закрыт) */
  token: string | null;
  /** Обработчик закрытия диалога */
  onClose: () => void;
}

/**
 * Диалог одноразового показа секрета токена с общей вертикальной прокруткой на низких экранах.
 * @param props - Свойства компонента
 * @returns JSX элемент
 */
export function RevealTokenDialog({ token, onClose }: RevealTokenDialogProps) {
  const { toast } = useToast();

  /**
   * Копирует токен в буфер обмена.
   * @returns Завершение операции копирования
   */
  const handleCopy = async () => {
    if (!token) return;
    await navigator.clipboard.writeText(token);
    toast({ title: "Скопировано", description: "Токен в буфере обмена" });
  };

  return (
    <Dialog open={!!token} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] gap-3 overflow-x-hidden rounded-xl [scrollbar-color:color-mix(in_srgb,var(--muted-foreground)_60%,transparent)_transparent] [scrollbar-width:thin] sm:max-w-[37rem] sm:p-5">
        <DialogHeader className="flex-row items-start gap-3 space-y-0 pr-6 text-left">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <DialogTitle className="text-xl leading-tight">Токен создан</DialogTitle>
            <DialogDescription>
              Скопируйте токен сейчас. После закрытия окна он больше не отобразится.
            </DialogDescription>
          </div>
        </DialogHeader>

        <section className="space-y-2" aria-label="Токен доступа">
          <p className="text-sm font-medium">Токен доступа</p>
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2 pl-3">
            <code className="min-w-0 flex-1 select-all break-all font-mono text-xs sm:text-sm">
              {token}
            </code>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-9 shrink-0 px-0 sm:w-auto sm:px-3"
              onClick={handleCopy}
              aria-label="Копировать токен"
              title="Копировать токен"
            >
              <Copy aria-hidden="true" />
              <span className="hidden sm:inline">Копировать</span>
            </Button>
          </div>
        </section>

        {token && <McpConfigSnippet token={token} />}

        <DialogFooter className="border-t pt-3">
          <Button type="button" className="sm:min-w-24" onClick={onClose}>Готово</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
