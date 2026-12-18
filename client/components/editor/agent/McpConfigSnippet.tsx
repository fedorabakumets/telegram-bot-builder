/**
 * @fileoverview Готовый сниппет конфигурации MCP с подставленным токеном
 * @module editor/agent/McpConfigSnippet
 */

import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  buildCodexToml,
  buildRemoteConfig,
  buildStdioConfig,
} from "./buildMcpConfigSnippets";

/** Свойства сниппета конфигурации MCP */
export interface McpConfigSnippetProps {
  /** Полный секрет токена для подстановки */
  token: string;
}

/** Варианты подключения с именами файлов и генераторами конфигурации. */
const snippetTabs = [
  { id: "remote", label: "Remote URL", file: "mcp.json", build: buildRemoteConfig },
  { id: "stdio", label: "Stdio", file: "mcp.json", build: buildStdioConfig },
  { id: "codex", label: "Codex", file: "~/.codex/config.toml", build: buildCodexToml },
];

/**
 * Блок с готовым конфигом MCP, горизонтальной прокруткой и кнопкой копирования.
 * @param props - Свойства компонента
 * @returns JSX элемент
 */
export function McpConfigSnippet({ token }: McpConfigSnippetProps) {
  const { toast } = useToast();

  /**
   * Копирует конфигурацию выбранной вкладки в буфер обмена.
   * @param config - Готовый текст конфигурации
   * @returns Завершение операции копирования
   */
  const handleCopy = async (config: string) => {
    await navigator.clipboard.writeText(config);
    toast({ title: "Скопировано", description: "Конфиг MCP в буфере обмена" });
  };

  return (
    <Tabs defaultValue="remote" className="min-w-0 space-y-2">
      <h3 className="text-sm font-medium">Подключение по MCP</h3>
      <TabsList aria-label="Способ подключения" className="grid w-full grid-cols-3 gap-1">
        {snippetTabs.map(({ id, label }) => (
          <TabsTrigger key={id} value={id} className="px-1 text-xs sm:text-sm">
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {snippetTabs.map(({ id, file, build }) => {
        const config = build(token);
        return (
          <TabsContent key={id} value={id} className="min-w-0 space-y-2">
            <div className="rounded-lg border bg-muted/40">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b px-3 py-1.5">
                <code className="break-all font-mono text-xs text-muted-foreground">{file}</code>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto h-8 gap-1.5 px-2 text-xs"
                  onClick={() => handleCopy(config)}
                >
                  <Copy aria-hidden="true" />
                  Копировать конфиг
                </Button>
              </div>
              <pre
                tabIndex={0}
                aria-label="Конфигурация MCP"
                className="max-w-full overflow-x-auto overflow-y-hidden rounded-b-lg p-3 font-mono text-xs leading-4 [scrollbar-width:thin] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
              >
                <code>{config}</code>
              </pre>
            </div>
            {id === "remote" && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                В Cursor и Claude используйте удалённый URL. Для Claude Code добавьте{" "}
                <code>"type": "http"</code> рядом с <code>url</code>.
              </p>
            )}
            {id === "stdio" && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Укажите в <code>cwd</code> путь к локальной копии репозитория.
              </p>
            )}
            {id === "codex" && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Укажите полный токен в переменной окружения <code className="break-all">MCP_AGENT_TOKEN</code>.
              </p>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
