/**
 * @fileoverview Редактор аутентификации для HTTP запроса
 * @module components/editor/properties/components/configuration/http-auth-editor
 */
import { Node } from '@shared/schema';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { HttpVariableField } from '../common/http-variable-field';
import type { Variable } from '../../../inline-rich/types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Пропсы компонента редактора аутентификации */
interface HttpAuthEditorProps {
  /** Переменные, доступные в настройках аутентификации. */
  textVariables?: Variable[];
  /** Данные узла */
  data: Node['data'];
  /** Обработчик обновления данных */
  onUpdate: (updates: Partial<Node['data']>) => void;
}

/** Типы аутентификации с метками */
const AUTH_TYPES = [
  { value: 'none', label: 'Без аутентификации' },
  { value: 'bearer', label: 'Bearer Token' },
  { value: 'basic', label: 'Basic Auth' },
  { value: 'header', label: 'Header' },
  { value: 'query', label: 'Query Parameter' },
] as const;

/**
 * Компонент редактора аутентификации HTTP запроса
 * @param props - свойства компонента
 * @returns JSX элемент
 */
export function HttpAuthEditor({ data, onUpdate, textVariables }: HttpAuthEditorProps) {
  const authType = (data.httpRequestAuthType as string) || 'none';

  /**
   * Рисует поле аутентификации с подстановкой переменной.
   * @param field - Ключ текстового значения в настройках запроса.
   * @param label - Имя поля для кнопки выбора.
   * @param placeholder - Пример значения.
   * @param type - Режим отображения значения.
   * @returns Поле аутентификации с меню переменных.
   */
  const renderField = (field: `httpRequestAuth${'BearerToken' | 'BasicUsername' | 'BasicPassword' | 'HeaderName' | 'HeaderValue' | 'QueryName' | 'QueryValue'}`, label: string,
    placeholder: string, type = 'text') => {
    const value = data[field] ?? '';
    const change = (next: string) => onUpdate({ [field]: next });
    return <HttpVariableField label={label} value={value} variables={textVariables} onChange={change}>
      <Input type={type} aria-label={label} value={value} onChange={event => change(event.target.value)}
        placeholder={placeholder} className="h-7 text-xs font-mono" />
    </HttpVariableField>;
  };

  return (
    <div className="space-y-2">
      <Select
        value={authType}
        onValueChange={(v) => onUpdate({ httpRequestAuthType: v as Node['data']['httpRequestAuthType'] })}
      >
        <SelectTrigger className="h-8 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {AUTH_TYPES.map((t) => (
            <SelectItem key={t.value} value={t.value} className="text-xs">
              {t.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {authType === 'bearer' && (
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Токен</Label>
          {renderField('httpRequestAuthBearerToken', 'токена', 'Bearer токен')}
        </div>
      )}

      {authType === 'basic' && (
        <div className="space-y-1.5">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Логин</Label>
            {renderField('httpRequestAuthBasicUsername', 'логина', 'username')}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Пароль</Label>
            {renderField('httpRequestAuthBasicPassword', 'пароля', 'password', 'password')}
          </div>
        </div>
      )}

      {authType === 'header' && (
        <div className="space-y-1.5">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Имя заголовка</Label>
            {renderField('httpRequestAuthHeaderName', 'имени заголовка аутентификации', 'X-API-Key')}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Значение</Label>
            {renderField('httpRequestAuthHeaderValue', 'значения заголовка аутентификации', 'значение заголовка')}
          </div>
        </div>
      )}

      {authType === 'query' && (
        <div className="space-y-1.5">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Имя параметра</Label>
            {renderField('httpRequestAuthQueryName', 'имени параметра аутентификации', 'api_key')}
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Значение</Label>
            {renderField('httpRequestAuthQueryValue', 'значения параметра аутентификации', 'значение параметра')}
          </div>
        </div>
      )}
    </div>
  );
}
