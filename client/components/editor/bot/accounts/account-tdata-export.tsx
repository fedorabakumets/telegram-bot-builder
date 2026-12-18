/** @fileoverview Преобразование сохранённой сессии в формат tdata Telegram Desktop. */
import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Преобразует сохранённую сессию в tdata по нажатию иконки в строке подключения.
 * @param props - Адрес карточки аккаунта
 * @returns Строка экспорта tdata
 */
export function AccountTdataExport({ url }: { /** Адрес карточки. */ url: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  /** Запрашивает бинарный архив и освобождает временный адрес после скачивания. */
  async function download() {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(url + '/export-tdata', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: '' }), cache: 'no-store',
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || 'Не удалось преобразовать сессию в tdata. Проверьте личный вход владельца.');
      }
      const href = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      try {
        link.href = href;
        link.download = 'tdata.zip';
        document.body.append(link);
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(href), 1000);
      }
      setMessage('Сессия преобразована в tdata. Архив готов к скачиванию.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось преобразовать сессию в tdata');
    } finally { setBusy(false); }
  }
  return <div className="p-2">
    <div className="flex items-center gap-1">
      <span className="mr-auto pl-1 text-sm">Telegram Desktop (tdata)</span>
      <Button type="button" size="icon" variant="ghost" className="size-8" disabled={busy} onClick={download}
        title="Скачать сессию в формате tdata" aria-label="Скачать сессию в формате tdata" aria-busy={busy}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
      </Button>
    </div>
    {message && <p role="status" className="text-xs">{message}</p>}
  </div>;
}
