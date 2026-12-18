/**
 * @fileoverview Поля импорта папки Telegram Desktop в живой форме аккаунта.
 */
import type { InputHTMLAttributes } from 'react';
import { Input } from '@/components/ui/input';

/** Высота и рамка как у соседних полей Input. */
const folderClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm file:border-0 file:bg-transparent file:text-sm';
/** Атрибуты выбора каталога, которых нет в типах React. */
const directoryAttributes = { webkitdirectory: '', directory: '' } as InputHTMLAttributes<HTMLInputElement>;

/**
 * Оставляет выбор каталога в DOM, если React не прокинул нестандартные атрибуты.
 * @param node - Поле файла.
 */
function exposeDirectoryPicker(node: HTMLInputElement | null) {
  if (!node) return;
  node.setAttribute('webkitdirectory', '');
  node.setAttribute('directory', '');
  node.multiple = true;
}

/**
 * Поля папки tdata и локального пароля Desktop без API ID и API Hash.
 * @returns Поля импорта каталога.
 */
export function AccountTdataFields() {
  return (
    <div className="space-y-2">
      <label className="block space-y-1 text-xs">
        Папка tdata
        <input
          ref={exposeDirectoryPicker}
          name="tdataFolder"
          type="file"
          className={folderClass}
          required
          multiple
          {...directoryAttributes}
        />
      </label>
      <label className="block space-y-1 text-xs">
        Локальный пароль
        <Input name="tdataPasscode" type="password" autoComplete="off" />
      </label>
      <p className="text-xs text-muted-foreground">Если в Telegram Desktop пароль не задан, оставьте пустым.</p>
      <p className="text-xs leading-5 text-muted-foreground">
        Закройте Telegram Desktop и выберите папку tdata. Загружаются только key_datas и файлы сессии, без кэша и переписок. Это та же сессия, что в Desktop: не держите его открытым одновременно, Telegram может завершить одну из копий.
      </p>
    </div>
  );
}
