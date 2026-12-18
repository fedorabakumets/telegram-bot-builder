/** @fileoverview Заголовок с выбором подключения через BotFather или Telegram-аккаунт. */
import { Bot, UserRound } from 'lucide-react';
import { DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

/** Свойства переключателя типа подключения. */
interface AddBotDialogHeaderProps {
  /** Выбрана авторизация пользовательского аккаунта. */
  userbot: boolean;
  /** Токен уже проверяется или сохраняется. */
  disabled: boolean;
  /** Меняет способ подключения и сбрасывает предыдущую форму. */
  onChange: (userbot: boolean) => void;
}

/**
 * Объясняет, где будет доступен подключённый бот или аккаунт.
 * @param props - Текущий режим и обработчик выбора
 * @returns Заголовок окна с двумя вариантами подключения
 */
export function AddBotDialogHeader({ userbot, disabled, onChange }: AddBotDialogHeaderProps) {
  return (
    <DialogHeader className="space-y-3 text-left">
      <DialogTitle className="pr-8 text-xl font-semibold">Подключить бота</DialogTitle>
      <div role="group" aria-label="Тип подключения" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
        {[false, true].map(personal => {
          const Icon = personal ? UserRound : Bot;
          return (
            <button type="button" key={String(personal)} aria-pressed={personal === userbot} disabled={disabled}
              onClick={() => { if (personal !== userbot) onChange(personal); }}
              className="flex min-h-10 items-center justify-center gap-1 rounded-md px-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm sm:gap-2 sm:text-sm">
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {personal ? 'Юзербот' : 'Бот BotFather'}
            </button>
          );
        })}
      </div>
      <DialogDescription className="text-sm">
        {userbot ? 'После входа аккаунт появится на общем холсте рядом с ботами проекта.'
          : 'Используйте токен от @BotFather или выберите существующего бота.'}
      </DialogDescription>
    </DialogHeader>
  );
}
