/**
 * @fileoverview Компонент заголовка узла
 *
 * Отображает заголовок узла с иконкой типа, названием,
 * описанием, коротким ID узла и индикатором перетаскивания.
 */

import { Node } from '@/types/bot';
import { cn } from '@/utils/utils';
import { ContentManagementHeader } from './content-management-header';
import { UserManagementHeader } from './user-management-header';
import { AdminRightsHeaderSmall } from './admin-rights-header-small';
import { BroadcastHeader } from './broadcast-header';
import { ClientAuthHeader } from './client-auth-header';
import { GroupMessageTriggerHeader } from './group-message-trigger-header';
import { nodeIcons } from './node-icons';
import { nodeColors } from './node-colors';
import { getNodeName } from '../../shared/node-registry';

/**
 * Интерфейс свойств компонента NodeHeader
 *
 * @interface NodeHeaderProps
 * @property {Node} node - Узел с данными
 * @property {boolean} [onMove] - Есть ли возможность перемещения
 */
interface NodeHeaderProps {
  node: Node;
  onMove?: boolean;
}

/**
 * Компонент заголовка узла
 *
 * @component
 * @description Отображает заголовок узла со всей информацией
 *
 * @param {NodeHeaderProps} props - Свойства компонента
 * @param {Node} props.node - Узел с данными
 * @param {boolean} [props.onMove] - Есть ли возможность перемещения
 *
 * @returns {JSX.Element} Компонент заголовка узла
 */
export function NodeHeader({ node, onMove }: NodeHeaderProps) {
  /** Единая сетка карточки коллекции включает собственный заголовок и строки запроса. */
  if (node.type === 'http_request' && node.data.httpCollectionOperation) return null;
  // Рендер заголовка в зависимости от типа узла
  const renderTitle = () => {
    switch (node.type) {
      case 'start':
      case 'command':
      case 'message':
        return 'Сообщение';
      case 'keyboard':
        return 'Клавиатура';
      case 'input':
        return 'Сохранить ответ';
      case 'sticker':
        return 'Стикер';
      case 'voice':
        return 'Голосовое сообщение';
      case 'animation':
        return 'GIF анимация';
      case 'location':
        return 'Геолокация';
      case 'contact':
        return 'Контакт';
      case 'pin_message':
      case 'unpin_message':
      case 'delete_message':
      case 'forward_message':
      case 'create_forum_topic':
        return <ContentManagementHeader node={node} type={node.type} />;
      case 'ban_user':
      case 'unban_user':
      case 'mute_user':
      case 'unmute_user':
      case 'kick_user':
      case 'promote_user':
      case 'demote_user':
        return <UserManagementHeader node={node} type={node.type} />;
      case 'admin_rights':
        return <AdminRightsHeaderSmall node={node} />;
      case 'broadcast':
        return <BroadcastHeader />;
      case 'client_auth':
        return <ClientAuthHeader />;
      case 'media':
        return (
          <span className="font-semibold text-fuchsia-700 dark:text-fuchsia-300">
            Медиафайл
          </span>
        );
      case 'command_trigger':
        return (
          <span className="font-semibold text-yellow-700 dark:text-yellow-300">
            ⚡ {node.data?.command || '/start'}
          </span>
        );
      case 'text_trigger':
        return (
          <span className="font-semibold text-blue-700 dark:text-blue-300">
            Текстовый триггер
          </span>
        );
      case 'group_message_trigger':
        return <GroupMessageTriggerHeader node={node} />;
      /** Заголовок триггера входа/выхода участника */
      case 'member_trigger' as any:
        return (
          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
            👥 {getNodeName('member_trigger')}
          </span>
        );
      /** Заголовок узла ответа на callback_query */
      case 'answer_callback_query' as any:
        return (
          <span className="font-semibold text-purple-700 dark:text-purple-300">
            🔔 Уведомление кнопки
          </span>
        );
      /** Заголовок узла редактирования сообщения */
      case 'edit_message' as any:
        return (
          <span className="font-semibold text-blue-700 dark:text-blue-300">
            {getNodeName('edit_message')}
          </span>
        );
      /** Заголовок узла установки переменных */
      case 'set_variable' as any:
        return (
          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
            {getNodeName('set_variable')}
          </span>
        );
      /** Заголовок триггера обновления управляемого бота */
      case 'managed_bot_updated_trigger' as any:
        return (
          <span className="font-semibold text-indigo-700 dark:text-indigo-300">
            🤖 {getNodeName('managed_bot_updated_trigger')}
          </span>
        );
      /** Заголовок триггера успешной оплаты */
      case 'successful_payment_trigger' as any:
        return (
          <span className="font-semibold text-yellow-700 dark:text-yellow-300">
            {getNodeName('successful_payment_trigger')}
          </span>
        );
      case 'http_request':
        return (
          <span className="font-semibold text-cyan-700 dark:text-cyan-300">
            {getNodeName('http_request')}
          </span>
        );
      /** Заголовок узла PostgreSQL */
      case 'psql_query' as any:
        return (
          <span className="font-semibold text-violet-700 dark:text-violet-300">
            {getNodeName('psql_query')}
          </span>
        );
      /** Заголовок узла цикла */
      case 'loop' as any:
        return (
          <span className="font-semibold text-violet-700 dark:text-violet-300">
            🔄 {getNodeName('loop')}
          </span>
        );
      /** Заголовок узла таблицы */
      case 'bot_table' as any:
        return (
          <span className="font-semibold text-amber-700 dark:text-amber-300">
            {getNodeName('bot_table')}
          </span>
        );
      /** Заголовок узла задержки */
      case 'delay' as any:
        return (
          <span className="font-semibold text-amber-700 dark:text-amber-300">
            {getNodeName('delay')}
          </span>
        );
      /** Заголовок узла Python-кода */
      case 'code' as any:
        return (
          <span className="font-semibold text-indigo-700 dark:text-indigo-300">
            {getNodeName('code')}
          </span>
        );
      /** Заголовок узла счёта в звёздах */
      case 'send_invoice' as any:
        return (
          <span className="font-semibold text-yellow-700 dark:text-yellow-300">
            {getNodeName('send_invoice')}
          </span>
        );
      case 'create_invoice_link' as any:
        return (
          <span className="font-semibold text-yellow-700 dark:text-yellow-300">
            {getNodeName('create_invoice_link')}
          </span>
        );
      /** Заголовок узла возврата звёзд */
      case 'refund_stars' as any:
        return (
          <span className="font-semibold text-yellow-700 dark:text-yellow-300">
            {getNodeName('refund_stars')}
          </span>
        );
      /** Заголовок управления подпиской Stars */
      case 'edit_star_subscription' as any:
        return (
          <span className="font-semibold text-yellow-700 dark:text-yellow-300">
            {getNodeName('edit_star_subscription')}
          </span>
        );
      /** Заголовок баланса звёзд бота */
      case 'get_star_balance' as any:
        return (
          <span className="font-semibold text-yellow-700 dark:text-yellow-300">
            {getNodeName('get_star_balance')}
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex items-start mb-6 relative">
      <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center mr-4 shadow-sm relative", nodeColors[node.type] ?? nodeColors.message)}>
        <i className={cn(nodeIcons[node.type] ?? nodeIcons.message, "text-lg")}></i>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-gray-800 dark:text-gray-200 text-base flex items-center truncate">
            {renderTitle()}
          </h3>
          {onMove && (
            <div className="ml-2 opacity-40 hover:opacity-70 transition-colors duration-200 cursor-grab">
              <i className="fas fa-grip-vertical text-xs text-gray-400 dark:text-gray-500"></i>
            </div>
          )}
        </div>
        {node.data.description && (
          <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
            {node.data.description}
          </p>
        )}

      </div>
    </div>
  );
}
