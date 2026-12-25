/** @fileoverview Тестовые снимки аудитории для переключения периода и анализа групп. */
import type { AnalyticsV2Snapshot } from '@shared/analytics/v2';

/** Создаёт реалистичный снимок восстановленной истории с независимыми сообщениями. */
export function snapshot(options: {
  /** Подтверждённые новые люди. */ confirmed?: number;
  /** Люди с первой сохранённой, но не доказанной исходной датой. */ restored?: number;
  /** Полнота первых дат в выбранном окне. */ status?: 'complete' | 'partial' | 'unavailable';
  /** Есть ли восстановимые события в этом окне. */ events?: boolean;
  /** Аудитория за всё время независимо от выбранного периода. */ total?: number;
} = {}): AnalyticsV2Snapshot {
  const { confirmed = 0, restored = 260, status = 'partial', events = true, total = 260 + confirmed } = options;
  const empty = { incoming: 0, incoming_to_bot: 0, outgoing: 0, callbacks: 0, historical_callbacks: 0 };
  const chat_scopes = { private: { ...empty }, group: { ...empty } };
  return { schema_version: 2, project_id: 12, token_id: 9, revision: '5', as_of: '2026-11-02T00:00:00Z',
    range: { from: '2026-10-01T00:00:00Z', to: '2026-11-01T00:00:00Z', timezone: 'Europe/Moscow', step_ms: 86400000, period: '30d' },
    coverage: { status, from: null, legacy_unknown_users: status === 'complete' ? 0 : 260, bots: [], description: 'Ранняя история восстановлена по сохранённым действиям.' },
    current: { audience: { new_users: confirmed, restored_users: restored, first_history_status: status, total_users: total, active_users: 260 + confirmed, returning_users: 0, unknown_first_users: status === 'complete' ? 0 : 260 },
      messages: { total: 81000, incoming: 81000, incoming_to_bot: 0, outgoing: 0, callbacks: 0, historical_callbacks: 0, chat_scopes, system: 0 }, groups: { active_groups: 0, participants: 0, directed_actions: 0 } },
    previous: null, points: events ? [{ date: '2026-10-20T00:00:00Z', new_users: confirmed, restored_users: restored, active_users: 260 + confirmed, returning_users: 0, incoming: 81000, incoming_to_bot: 0, outgoing: 0, callbacks: 0, historical_callbacks: 0, chat_scopes, system: 0, groups_active: 0, group_participants: 0, group_directed_actions: 0 }] : [],
    leaders: { users: [], groups: [], groups_observed: [] }, sources: [], previous_sources: null, source_points: [], buttons: [], availability: { available: 0, blocked: 0, deleted: 0, checked_at: null },
    composition: { premium: 0, regular: 0, unknown: 260, languages: [] }, next_recompute_at: null };
}
