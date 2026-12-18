/** @fileoverview Копирование полного номера из заголовка карточки аккаунта. */
import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyTextToClipboard } from '@/utils/copy-text';

/**
 * Показывает кнопку только для полного номера, оставляя маску обычным текстом.
 * @param props - Значение из заголовка.
 * @returns Номер с результатом копирования или исходная подпись.
 */
export function AccountPhone({ phone }: {
  /** Телефон или текст при отсутствии номера. */ phone: string;
}) {
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 2000);
    return () => window.clearTimeout(timer);
  }, [message]);
  if (!/^\+?\d{7,15}$/.test(phone)) return <>{phone}</>;

  /** Копирует отображаемый номер без дополнительного запроса к серверу. */
  async function copy() {
    setMessage(await copyTextToClipboard(phone) ? 'Скопировано' : 'Не удалось скопировать');
  }
  const Icon = message === 'Скопировано' ? Check : Copy;
  return <button type="button" className="inline-flex max-w-full items-center gap-1 align-middle hover:text-foreground"
    title="Скопировать номер телефона" onClick={copy}>
    <span className="sr-only">Скопировать номер телефона </span>
    <bdi className="select-text">{phone}</bdi>
    <Icon className="size-3 shrink-0" aria-hidden="true" />
    <span aria-live="polite" className="truncate">{message}</span>
  </button>;
}
