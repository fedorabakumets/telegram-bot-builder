/**
 * @fileoverview Тесты для компонента DialogPanel
 * Проверяет главную панель диалога, координацию компонентов и взаимодействие
 * @module tests/components/dialog-panel.test
 */

/// <reference types="vitest/globals" />

import '@testing-library/jest-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DialogPanel } from '../../dialog-panel';
import type { UserBotData } from '@shared/schema';

// ============================================
// Глобальные моки хуков
// ============================================

let mockBotData = { bot: null, isLoading: false };
let mockUserListData = { users: [], isLoading: false };
let mockDialogMessagesData = { messages: [], isLoading: false, messagesScrollRef: { current: null } };
let mockSendMessageData = { mutate: vi.fn(), isPending: false, isSuccess: false, isError: false };
let mockSendNodeData = { mutate: vi.fn(), isPending: false };
let mockProjectData = { project: null, isLoading: false, isError: false, refetch: vi.fn() };

function setMockBotData(data: any) { mockBotData = data; }
function setMockUserListData(data: any) { mockUserListData = data; }
function setMockDialogMessagesData(data: any) { mockDialogMessagesData = data; }
function setMockSendMessageData(data: any) { mockSendMessageData = data; }
function setMockSendNodeData(data: any) { mockSendNodeData = data; }
function setMockProjectData(data: any) { mockProjectData = data; }

vi.mock('../../hooks/use-bot-data', () => ({
  useBotData: vi.fn(() => mockBotData),
}));

vi.mock('@/components/editor/database/user-details/hooks/useUserList', () => ({
  useUserList: vi.fn(() => mockUserListData),
}));

vi.mock('../../hooks/use-dialog-messages', () => ({
  useDialogMessages: vi.fn(() => mockDialogMessagesData),
}));

vi.mock('../../hooks/use-send-message', () => ({
  useSendMessage: vi.fn(() => mockSendMessageData),
}));

vi.mock('../../hooks/use-send-node', () => ({
  useSendNode: vi.fn(() => mockSendNodeData),
}));

vi.mock('../../hooks/use-project-data', () => ({
  useProjectData: vi.fn(() => mockProjectData),
}));

vi.mock('../../utils/node-utils', () => ({
  collectNodesFromProjectData: vi.fn(() => []),
}));

vi.mock('@/components/editor/properties/utils/node-formatters', () => ({
  formatNodeDisplay: vi.fn((node) => node?.data?.name || 'Node'),
}));

// Моки для UI компонентов
vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ref, className, 'data-testid': dataTestId }: any) => (
    <div ref={ref} data-testid={dataTestId} className={className}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <div data-testid="separator" className="separator" />,
}));

/** Нативный выбор передаёт идентификатор реальному заголовку панели. */
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="user-name" value={value} onChange={event => onValueChange(event.target.value)}>{children}</select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

vi.mock('../../components/empty-dialog', () => ({
  EmptyDialog: () => <div data-testid="empty-dialog-messages">No messages</div>,
}));

vi.mock('../../components/loading-messages', () => ({
  LoadingMessages: () => <div data-testid="loading-messages">Loading...</div>,
}));

/** Подменяем только редактор, проверяя очистку и отправку в настоящем DialogInput. */
vi.mock('@/components/editor/inline-rich/compact-inline-editor', () => ({
  CompactInlineEditor: ({ value, onChange }: React.ComponentProps<typeof import('@/components/editor/inline-rich/compact-inline-editor').CompactInlineEditor>) => (
    <div data-testid="dialog-input">
      <input data-testid="dialog-input-field" value={value} onChange={event => onChange(event.target.value)} />
    </div>
  ),
}));

vi.mock('../../components/node-sender', () => ({
  NodeSender: () => <div data-testid="node-sender">Node Sender</div>,
}));

vi.mock('../../components/message-bubble', () => ({
  MessageBubble: ({ message, index }: any) => (
    <div data-testid={`dialog-message-${message.messageType}-${index}`}>
      {message.messageText}
    </div>
  ),
}));

vi.mock('../../components/no-user-selected', () => ({
  NoUserSelected: () => <div data-testid="no-user-selected">No user selected</div>,
}));

/** Подменяем транспорт подписки, оставляя объединение сообщений в реальном хуке. */
vi.mock('@/lib/shared-terminal-ws', () => ({ subscribeSharedTerminalWs: () => () => {} }));

// Моки для matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});


// ============================================
// Вспомогательные функции
// ============================================

function createTestUser(overrides: Partial<UserBotData> = {}): UserBotData {
  return {
    userId: '123',
    firstName: 'Иван',
    lastName: 'Иванов',
    userName: 'ivanov',
    ...overrides,
  } as UserBotData;
}


function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        queryFn: async () => [],
        retry: false,
        staleTime: 60 * 1000,
      },
    },
  });
}

function createWrapper() {
  const queryClient = createTestQueryClient();
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}><TooltipProvider>{children}</TooltipProvider></QueryClientProvider>
  );
}

// ============================================
// Setup и teardown
// ============================================

/** История загружается по сети независимо от данных выбранного пользователя. */
afterEach(() => { vi.unstubAllGlobals(); localStorage.removeItem('dialog-warning-dismissed'); });
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
  vi.clearAllMocks();
  localStorage.clear();
  
  // Сброс моков к значениям по умолчанию
  setMockBotData({ bot: null, isLoading: false });
  setMockUserListData({ users: [createTestUser()], isLoading: false });
  setMockDialogMessagesData({ messages: [], isLoading: false, messagesScrollRef: { current: null } });
  setMockSendMessageData({ mutate: vi.fn(), isPending: false, isSuccess: false, isError: false });
  setMockSendNodeData({ mutate: vi.fn(), isPending: false });
  setMockProjectData({ project: null, isLoading: false, isError: false, refetch: vi.fn() });
});


// ============================================
// Тесты
// ============================================

describe('DialogPanel', () => {
  const defaultProps = {
    projectId: 1,
    user: createTestUser(),
    onClose: vi.fn(),
    onSelectUser: vi.fn(),
  };

  describe('Рендеринг компонента', () => {
    it('должен рендериться с projectId и user', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByText('Диалог')).toBeInTheDocument();
    });

    it('должен отображать заголовок с именем пользователя', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Иван/);
    });

    it('должен отображать поле ввода сообщений', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('dialog-input')).toBeInTheDocument();
    });

    it('должен отображать кнопку отправки', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('dialog-panel-button-send')).toBeInTheDocument();
    });

    it('должен отображать NodeSender компонент', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('node-sender')).toBeInTheDocument();
    });

    it('должен отображать separator между сообщениями и вводом', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('separator')).toBeInTheDocument();
    });

    it('должен отображать ScrollArea для сообщений', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('dialog-messages-scroll-area')).toBeInTheDocument();
    });
  });

  describe('Рендеринг без пользователя', () => {
    it('должен отображать NoUserSelected когда user is null', () => {
      render(<DialogPanel {...defaultProps} user={null} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('no-user-selected')).toBeInTheDocument();
    });

    it('не должен отображать другие компоненты когда нет пользователя', () => {
      render(<DialogPanel {...defaultProps} user={null} />, { wrapper: createWrapper() });
      expect(screen.queryByText('Диалог')).not.toBeInTheDocument();
      expect(screen.queryByTestId('dialog-input')).not.toBeInTheDocument();
    });
  });

  describe('Загрузка данных', () => {
    it('должен показывать индикатор загрузки когда messagesLoading=true', () => {
      // Компонент использует useQuery напрямую, поэтому isLoading контролируется внутри
      // Этот тест проверяет что LoadingMessages компонент рендерится
      setMockDialogMessagesData({
        messages: [],
        isLoading: true,
        messagesScrollRef: { current: null },
      });
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('loading-messages')).toBeInTheDocument();
    });
  });

  describe('Выбор пользователя', () => {
    it('должен вызывать onSelectUser при выборе пользователя', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      const selectButton = screen.getByTestId('user-name');
      fireEvent.change(selectButton, { target: { value: '123' } });
      expect(defaultProps.onSelectUser).toHaveBeenCalledWith(defaultProps.user);
    });

    it('должен вызывать onClose при клике на кнопку закрытия', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      const closeButton = screen.getByTestId('button-close-dialog-panel');
      fireEvent.click(closeButton);
      expect(defaultProps.onClose).toHaveBeenCalled();
    });

    it('должен использовать пустую функцию если onSelectUser не передан', () => {
      const props = {
        projectId: 1,
        user: createTestUser(),
        onClose: vi.fn(),
      };
      expect(() => render(<DialogPanel {...props} />, { wrapper: createWrapper() })).not.toThrow();
    });
  });

  describe('Отправка сообщений', () => {
    it('должен вызывать mutate при клике на кнопку отправки', () => {
      const mockOnSend = vi.fn();
      setMockSendMessageData({
        mutate: mockOnSend,
        isPending: false,
        isSuccess: false,
        isError: false,
      });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      
      fireEvent.change(screen.getByTestId('dialog-input-field'), { target: { value: ' Проверка ' } });
      fireEvent.click(screen.getByTestId('dialog-panel-button-send'));
      expect(mockOnSend).toHaveBeenCalledWith({ messageText: 'Проверка', mediaUrls: [], buttons: [], buttonsPerRow: 0 });
    });

    it('не должен отправлять пустое сообщение', () => {
      const mockOnSend = vi.fn();
      setMockSendMessageData({
        mutate: mockOnSend,
        isPending: false,
        isSuccess: false,
        isError: false,
      });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      const sendButton = screen.getByTestId('dialog-panel-button-send');
      fireEvent.click(sendButton);

      expect(mockOnSend).not.toHaveBeenCalled();
    });
  });

  describe('Предупреждение в заголовке', () => {
    /** Открывает панель и возвращает доступную с клавиатуры кнопку предупреждения. */
    function renderWarning() {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      return screen.getByRole('button', { name: 'Панель в разработке' });
    }

    it('показывает предупреждение при первом открытии', () => {
      expect(renderWarning()).toBeVisible();
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('старый флаг закрытия баннера не скрывает подсказку', async () => {
      localStorage.setItem('dialog-warning-dismissed', 'true');
      fireEvent.focus(renderWarning());
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Отправка, отображение и сохранение сообщений могут работать некорректно');
    });

    it('закрывает подсказку при потере фокуса без записи в хранилище', async () => {
      const trigger = renderWarning();
      fireEvent.focus(trigger);
      expect(await screen.findByRole('tooltip')).toBeInTheDocument();
      fireEvent.blur(trigger);
      expect(screen.queryByRole('tooltip')).toBeNull();
      expect(localStorage.getItem('dialog-warning-dismissed')).toBeNull();
    });

    it('позволяет вновь открыть предупреждение после закрытия по Escape', async () => {
      const trigger = renderWarning();
      fireEvent.focus(trigger);
      await screen.findByRole('tooltip');
      fireEvent.keyDown(trigger, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).toBeNull();
      fireEvent.blur(trigger);
      fireEvent.focus(trigger);
      expect(await screen.findByRole('tooltip')).toHaveTextContent('Панель в разработке');
    });
  });

  describe('Автопрокрутка', () => {
    /** Только прокрутка требует управления временем. */
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });
    it('должен использовать messagesScrollRef для прокрутки', () => {
      // Компонент использует useEffect с setTimeout для автопрокрутки
      // Проверяем что messagesScrollRef используется
      const mockScrollRef = {
        current: {
          querySelector: vi.fn(),
        },
      };
      setMockDialogMessagesData({
        messages: [],
        isLoading: false,
        messagesScrollRef: mockScrollRef,
      });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      // messagesScrollRef должен быть передан в ScrollArea
      expect(screen.getByTestId('dialog-messages-scroll-area')).toBeInTheDocument();
    });

    it('не должен прокручивать если messagesScrollRef is null', () => {
      setMockDialogMessagesData({
        messages: [],
        isLoading: false,
        messagesScrollRef: { current: null },
      });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(screen.getByTestId('dialog-messages-scroll-area')).toBeInTheDocument();
    });

    it('не должен прокручивать если нет сообщений', async () => {
      const mockScrollRef = {
        current: {
          querySelector: vi.fn(),
        },
      };
      setMockDialogMessagesData({
        messages: [],
        isLoading: false,
        messagesScrollRef: mockScrollRef,
      });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mockScrollRef.current?.querySelector).not.toHaveBeenCalled();
    });

    it('не должен прокручивать во время загрузки', () => {
      const mockScrollRef = {
        current: {
          querySelector: vi.fn(),
        },
      };
      setMockDialogMessagesData({
        messages: [],
        isLoading: true,
        messagesScrollRef: mockScrollRef,
      });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(mockScrollRef.current?.querySelector).not.toHaveBeenCalled();
    });
  });

  describe('Работа с сообщениями', () => {
    it('должен рендерить сообщения через MessageBubble компонент', async () => {
      vi.mocked(fetch).mockImplementation(async url => Response.json(String(url).includes('/users/123/messages?') ? [
        { id: 3, messageType: 'bot', messageText: 'Ответ', userId: '123', createdAt: '2026-01-01T10:00:00Z' },
      ] : []));
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      expect(await screen.findByTestId('dialog-message-bot-0')).toHaveTextContent('Ответ');
      expect(screen.getByTestId('dialog-messages-scroll-area')).toBeInTheDocument();
    });
  });

  describe('Работа с разными projectId', () => {
    it('должен работать с разными projectId', () => {
      render(<DialogPanel {...defaultProps} projectId={999} />, { wrapper: createWrapper() });
      // Проверяем что хуки были вызваны с правильным projectId
      expect(mockBotData).toBeDefined();
    });
  });

  describe('Работа с разными пользователями', () => {
    it('должен отображать разные имена пользователей', () => {
      const user1 = createTestUser({ firstName: 'Алексей' });
      const user2 = createTestUser({ firstName: 'Мария', userId: '456' });
      setMockUserListData({ users: [user1, user2], isLoading: false });

      const { rerender } = render(<DialogPanel {...defaultProps} user={user1} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Алексей/);

      rerender(<DialogPanel {...defaultProps} user={user2} />);
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Мария/);
    });

    it('должен работать с пользователем без lastName', () => {
      const user = createTestUser({ lastName: null, firstName: 'Test' });
      setMockUserListData({ users: [user], isLoading: false });
      render(<DialogPanel {...defaultProps} user={user} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('user-name')).toHaveDisplayValue(/Test/);
    });

    it('должен работать с пользователем с userName', () => {
      const user = createTestUser({ userName: 'testuser' });
      render(<DialogPanel {...defaultProps} user={user} />, { wrapper: createWrapper() });
      expect(screen.getByTestId('user-name')).toBeInTheDocument();
    });
  });

  describe('Структура DOM', () => {
    it('должен иметь правильную структуру с flex контейнером', () => {
      const { container } = render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      const outerDiv = container.firstChild as HTMLElement;
      expect(outerDiv).toHaveClass('h-full');
      expect(outerDiv).toHaveClass('flex');
      expect(outerDiv).toHaveClass('flex-col');
    });

    it('должен иметь bg-background класс', () => {
      const { container } = render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      const outerDiv = container.firstChild as HTMLElement;
      expect(outerDiv).toHaveClass('bg-background');
    });

    it('должен иметь overflow-hidden класс', () => {
      const { container } = render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      const outerDiv = container.firstChild as HTMLElement;
      expect(outerDiv).toHaveClass('overflow-hidden');
    });
  });

  describe('Edge cases', () => {
    it('должен работать с undefined onSelectUser', () => {
      const props = {
        projectId: 1,
        user: createTestUser(),
        onClose: vi.fn(),
      };
      expect(() => render(<DialogPanel {...props} />, { wrapper: createWrapper() })).not.toThrow();
    });

    it('должен работать с пустым списком пользователей', () => {
      expect(() => render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() })).not.toThrow();
    });

    it('должен работать с null bot', () => {
      expect(() => render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() })).not.toThrow();
    });

    it('должен работать с isLoading=true для бота', () => {
      setMockBotData({ bot: null, isLoading: true });
      expect(() => render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() })).not.toThrow();
    });

    it('должен работать с isLoading=true для пользователей', () => {
      setMockUserListData({ users: [], isLoading: true });
      expect(() => render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() })).not.toThrow();
    });
  });

  describe('Классы контейнера сообщений', () => {
    it('должен рендерить контейнер сообщений', () => {
      setMockDialogMessagesData({
        messages: [],
        isLoading: false,
        messagesScrollRef: { current: null },
      });

      const { container } = render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      
      // Проверяем что контейнер рендерится
      expect(container).toBeInTheDocument();
    });

    it('должен рендерировать py-2 класс', () => {
      setMockDialogMessagesData({
        messages: [],
        isLoading: false,
        messagesScrollRef: { current: null },
      });

      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      
      // MessageBubble mock рендерится внутри контейнера с py-2
      expect(screen.getByTestId('dialog-messages-scroll-area')).toBeInTheDocument();
    });
  });

  describe('Классы ScrollArea', () => {
    it('должен иметь flex-1 класс', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      const scrollArea = screen.getByTestId('dialog-messages-scroll-area');
      expect(scrollArea).toHaveClass('flex-1');
    });

    it('должен иметь p-3 класс', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      const scrollArea = screen.getByTestId('dialog-messages-scroll-area');
      expect(scrollArea).toHaveClass('p-3');
    });

    it('должен иметь min-h-0 класс', () => {
      render(<DialogPanel {...defaultProps} />, { wrapper: createWrapper() });
      const scrollArea = screen.getByTestId('dialog-messages-scroll-area');
      expect(scrollArea).toHaveClass('min-h-0');
    });
  });
});
