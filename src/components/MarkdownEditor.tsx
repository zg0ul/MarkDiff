"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import dart from "highlight.js/lib/languages/dart";
import kotlin from "highlight.js/lib/languages/kotlin";
import swift from "highlight.js/lib/languages/swift";
import rust from "highlight.js/lib/languages/rust";
import go from "highlight.js/lib/languages/go";
import CodeMirror from "@uiw/react-codemirror";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView } from "@codemirror/view";
import { useTheme } from "next-themes";
import { getTabStorage } from "@/lib/tabStorage";
import MarkdownDiffViewer from "./MarkdownDiffViewer";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Eye,
  EyeOff,
  Save,
  History,
  GitCompare,
  Trash2,
  FileText,
  Clock,
  RotateCcw,
  X,
  Link2,
  Link2Off,
  FolderOpen,
} from "lucide-react";

const STORAGE_KEY = "markdown_content";
const HISTORY_KEY = "markdown_history";
const AUTO_SAVE_KEY = "auto_save_enabled";
const SCROLL_SYNC_KEY = "scroll_sync_enabled";
const MAX_HISTORY = 50;
const AUTO_SAVE_DELAY = 2000;

interface HistoryEntry {
  content: string;
  timestamp: number;
}

interface RecoverableSession {
  tabId: string;
  content: string;
  lastAccess: number;
}

// Font size extension
const fontSizeTheme = EditorView.theme({
  ".cm-content": {
    fontSize: "15px",
    lineHeight: "1.6",
  },
  ".cm-gutters": {
    fontSize: "14px",
  },
});

// Light theme for CodeMirror
const lightTheme = EditorView.theme({
  "&": {
    backgroundColor: "transparent",
  },
  ".cm-gutters": {
    backgroundColor: "transparent",
    border: "none",
  },
  ".cm-content": {
    caretColor: "hsl(222.2 84% 4.9%)",
  },
  "&.cm-focused .cm-cursor": {
    borderLeftColor: "hsl(222.2 84% 4.9%)",
  },
  ".cm-activeLine": {
    backgroundColor: "hsl(210 40% 96.1% / 0.5)",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "hsl(210 40% 96.1% / 0.5)",
  },
});

export default function MarkdownEditor() {
  const [content, setContent] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showPreview, setShowPreview] = useState(true);
  const [showDiff, setShowDiff] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoverableSessions, setRecoverableSessions] = useState<RecoverableSession[]>([]);
  const [previousVersion, setPreviousVersion] = useState("");
  const [tabId, setTabId] = useState("");
  const [mounted, setMounted] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [scrollSyncEnabled, setScrollSyncEnabled] = useState(true);
  const [lastSaved, setLastSaved] = useState<number | null>(null);
  const autoSaveTimerRef = useRef<NodeJS.Timeout>();
  const editorRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const isEditorScrolling = useRef(false);
  const isPreviewScrolling = useRef(false);
  const { resolvedTheme } = useTheme();

  // Initialize from tab-specific storage
  useEffect(() => {
    const storage = getTabStorage();
    setTabId(storage.getTabId());

    const savedContent = storage.get<string>(
      STORAGE_KEY,
      "# Welcome to Markdown Editor Pro\n\nStart typing your markdown here...\n\n## Features\n\n- Dark mode support\n- Auto-save functionality\n- Tab-specific storage\n- Version history\n- Diff viewer\n- Real-time preview\n\n## Code Example\n\n```javascript\nfunction greet(name) {\n  console.log(`Hello, ${name}!`);\n}\n\ngreet('World');\n```\n\n## Inline Code\n\nYou can use `inline code` with backticks.\n\n**Bold text** and *italic text* are also supported.",
    );
    const savedHistory = storage.get<HistoryEntry[]>(HISTORY_KEY, []);
    const savedAutoSave = storage.get<boolean>(AUTO_SAVE_KEY, true);
    const savedScrollSync = storage.get<boolean>(SCROLL_SYNC_KEY, true);

    setContent(savedContent || "");
    setHistory(savedHistory || []);
    setAutoSaveEnabled(savedAutoSave ?? true);
    setScrollSyncEnabled(savedScrollSync ?? true);
    setMounted(true);
  }, []);

  // Auto-save content with debounce
  useEffect(() => {
    if (!mounted || !autoSaveEnabled) return;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    autoSaveTimerRef.current = setTimeout(() => {
      const storage = getTabStorage();
      storage.set(STORAGE_KEY, content);
      setLastSaved(Date.now());
    }, AUTO_SAVE_DELAY);

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [content, mounted, autoSaveEnabled]);

  // Save to storage immediately when auto-save is disabled
  useEffect(() => {
    if (!mounted) return;

    const storage = getTabStorage();
    if (!autoSaveEnabled) {
      storage.set(STORAGE_KEY, content);
    }
  }, [content, mounted, autoSaveEnabled]);

  // Save auto-save preference
  useEffect(() => {
    if (!mounted) return;

    const storage = getTabStorage();
    storage.set(AUTO_SAVE_KEY, autoSaveEnabled);
  }, [autoSaveEnabled, mounted]);

  // Save scroll sync preference
  useEffect(() => {
    if (!mounted) return;

    const storage = getTabStorage();
    storage.set(SCROLL_SYNC_KEY, scrollSyncEnabled);
  }, [scrollSyncEnabled, mounted]);

  // Scroll sync handler for editor
  const handleEditorScroll = useCallback(() => {
    if (!scrollSyncEnabled || isPreviewScrolling.current) return;

    const editorElement = editorRef.current?.querySelector(".cm-scroller");
    const previewElement = previewRef.current;

    if (!editorElement || !previewElement) return;

    isEditorScrolling.current = true;

    const editorScrollPercentage =
      editorElement.scrollTop /
      (editorElement.scrollHeight - editorElement.clientHeight);
    const previewScrollPosition =
      editorScrollPercentage *
      (previewElement.scrollHeight - previewElement.clientHeight);

    previewElement.scrollTop = previewScrollPosition;

    setTimeout(() => {
      isEditorScrolling.current = false;
    }, 50);
  }, [scrollSyncEnabled]);

  // Scroll sync handler for preview
  const handlePreviewScroll = useCallback(() => {
    if (!scrollSyncEnabled || isEditorScrolling.current) return;

    const editorElement = editorRef.current?.querySelector(".cm-scroller");
    const previewElement = previewRef.current;

    if (!editorElement || !previewElement) return;

    isPreviewScrolling.current = true;

    const previewScrollPercentage =
      previewElement.scrollTop /
      (previewElement.scrollHeight - previewElement.clientHeight);
    const editorScrollPosition =
      previewScrollPercentage *
      (editorElement.scrollHeight - editorElement.clientHeight);

    editorElement.scrollTop = editorScrollPosition;

    setTimeout(() => {
      isPreviewScrolling.current = false;
    }, 50);
  }, [scrollSyncEnabled]);

  // Setup scroll listeners with delay to wait for CodeMirror to mount
  useEffect(() => {
    if (!mounted || !showPreview) return;

    // Use a small delay to ensure CodeMirror is fully rendered
    const timeoutId = setTimeout(() => {
      const editorElement = editorRef.current?.querySelector(".cm-scroller");
      const previewElement = previewRef.current;

      if (editorElement) {
        editorElement.addEventListener("scroll", handleEditorScroll);
      }
      if (previewElement) {
        previewElement.addEventListener("scroll", handlePreviewScroll);
      }
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      const editorElement = editorRef.current?.querySelector(".cm-scroller");
      const previewElement = previewRef.current;

      if (editorElement) {
        editorElement.removeEventListener("scroll", handleEditorScroll);
      }
      if (previewElement) {
        previewElement.removeEventListener("scroll", handlePreviewScroll);
      }
    };
  }, [handleEditorScroll, handlePreviewScroll, mounted, showPreview]);

  // Save to history
  const saveToHistory = useCallback(() => {
    if (!content.trim()) return;

    const newEntry: HistoryEntry = {
      content,
      timestamp: Date.now(),
    };

    const storage = getTabStorage();
    const updatedHistory = [newEntry, ...history].slice(0, MAX_HISTORY);

    setHistory(updatedHistory);
    storage.set(HISTORY_KEY, updatedHistory);
  }, [content, history]);

  // Compare with previous version
  const handleShowDiff = useCallback(() => {
    if (history.length > 0) {
      setPreviousVersion(history[0].content);
      setShowDiff(true);
    }
  }, [history]);

  // Manual save to history
  const handleManualSave = useCallback(() => {
    saveToHistory();
    alert("Saved to history!");
  }, [saveToHistory]);

  // Restore from history
  const handleRestoreFromHistory = useCallback(
    (index: number) => {
      if (history[index]) {
        setPreviousVersion(content);
        setContent(history[index].content);
        setShowHistory(false);
        setShowDiff(true);
      }
    },
    [history, content],
  );

  // Clear tab data
  const handleClear = useCallback(() => {
    if (confirm("Clear this tab's content? This cannot be undone.")) {
      const storage = getTabStorage();
      storage.clear();
      setContent("");
      setHistory([]);
    }
  }, []);

  // Find recoverable sessions from localStorage
  const findRecoverableSessions = useCallback(() => {
    const sessions: RecoverableSession[] = [];
    const currentTabId = getTabStorage().getTabId();
    const keys = Object.keys(localStorage);
    const tabContentMap = new Map<string, { content: string; lastAccess: number }>();

    keys.forEach(key => {
      const match = key.match(/^tab_([^_]+)_markdown_content$/);
      if (match) {
        const sessionTabId = match[1];
        if (sessionTabId !== currentTabId) {
          const content = localStorage.getItem(key);
          const lastAccessKey = `${key}_lastAccess`;
          const lastAccess = parseInt(localStorage.getItem(lastAccessKey) || '0');

          if (content) {
            try {
              const parsedContent = JSON.parse(content);
              if (parsedContent && typeof parsedContent === 'string' && parsedContent.trim()) {
                tabContentMap.set(sessionTabId, { content: parsedContent, lastAccess });
              }
            } catch {
              // Skip invalid entries
            }
          }
        }
      }
    });

    tabContentMap.forEach((value, sessionTabId) => {
      sessions.push({
        tabId: sessionTabId,
        content: value.content,
        lastAccess: value.lastAccess,
      });
    });

    // Sort by most recent first
    sessions.sort((a, b) => b.lastAccess - a.lastAccess);
    return sessions;
  }, []);

  // Open recovery modal
  const handleShowRecovery = useCallback(() => {
    const sessions = findRecoverableSessions();
    setRecoverableSessions(sessions);
    setShowRecovery(true);
  }, [findRecoverableSessions]);

  // Recover content from a session
  const handleRecoverSession = useCallback((session: RecoverableSession) => {
    setPreviousVersion(content);
    setContent(session.content);
    setShowRecovery(false);
    setShowDiff(true);
  }, [content]);

  // Format time ago
  const formatTimeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return "just now";
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <img src="/logo.png" alt="MarkDiff Logo" className="h-6 w-6" />
                <h1 className="text-2xl font-bold">MarkDiff</h1>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
                <span className="px-2 py-1 rounded-md bg-muted">
                  Tab: {tabId.substring(0, 8)}
                </span>
                {lastSaved && autoSaveEnabled && (
                  <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                    <Clock className="h-3 w-3" />
                    Saved {formatTimeAgo(lastSaved)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Settings toggles */}
              <div className="hidden lg:flex items-center gap-4 mr-2 px-3 py-2 rounded-lg border bg-background">
                <div className="flex items-center gap-2">
                  <Switch
                    id="auto-save"
                    checked={autoSaveEnabled}
                    onCheckedChange={setAutoSaveEnabled}
                  />
                  <Label htmlFor="auto-save" className="cursor-pointer text-sm">
                    Auto-save
                  </Label>
                </div>
                <div className="w-px h-4 bg-border" />
                <div className="flex items-center gap-2">
                  <Switch
                    id="scroll-sync"
                    checked={scrollSyncEnabled}
                    onCheckedChange={setScrollSyncEnabled}
                  />
                  <Label
                    htmlFor="scroll-sync"
                    className="cursor-pointer text-sm"
                  >
                    Scroll sync
                  </Label>
                </div>
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={() => setScrollSyncEnabled(!scrollSyncEnabled)}
                title={
                  scrollSyncEnabled
                    ? "Disable Scroll Sync"
                    : "Enable Scroll Sync"
                }
                className="lg:hidden"
              >
                {scrollSyncEnabled ? (
                  <Link2 className="h-4 w-4" />
                ) : (
                  <Link2Off className="h-4 w-4" />
                )}
              </Button>

              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowPreview(!showPreview)}
                title={showPreview ? "Hide Preview" : "Show Preview"}
              >
                {showPreview ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </Button>

              <Button
                variant="outline"
                size="icon"
                onClick={handleManualSave}
                title="Save to History"
              >
                <Save className="h-4 w-4" />
              </Button>

              {history.length > 0 && (
                <>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setShowHistory(true)}
                    title="Version History"
                  >
                    <History className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleShowDiff}
                    title="Show Changes"
                  >
                    <GitCompare className="h-4 w-4" />
                  </Button>
                </>
              )}

              <Button
                variant="outline"
                size="icon"
                onClick={handleShowRecovery}
                title="Recover Previous Session"
              >
                <FolderOpen className="h-4 w-4" />
              </Button>

              <Button
                variant="outline"
                size="icon"
                onClick={handleClear}
                title="Clear Tab"
              >
                <Trash2 className="h-4 w-4" />
              </Button>

              <ThemeToggle />
            </div>
          </div>

          {/* Mobile toggles */}
          <div className="lg:hidden flex items-center gap-4 mt-3 px-3 py-2 rounded-lg border bg-background w-fit">
            <div className="flex items-center gap-2">
              <Switch
                id="auto-save-mobile"
                checked={autoSaveEnabled}
                onCheckedChange={setAutoSaveEnabled}
              />
              <Label
                htmlFor="auto-save-mobile"
                className="cursor-pointer text-sm"
              >
                Auto-save
              </Label>
            </div>
            {lastSaved && autoSaveEnabled && (
              <span className="text-xs text-green-600 dark:text-green-400">
                ({formatTimeAgo(lastSaved)})
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col p-4 md:p-6 min-h-0">
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 min-h-0">
          {/* Editor */}
          <div
            ref={editorRef}
            className="rounded-lg border bg-card shadow-sm overflow-hidden flex flex-col min-h-0"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/40 flex-shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Editor</h2>
              </div>
              <span className="text-xs text-muted-foreground">
                {content.length} characters
              </span>
            </div>
            <CodeMirror
              value={content}
              onChange={(value) => setContent(value)}
              extensions={[
                markdown({ base: markdownLanguage, codeLanguages: languages }),
                EditorView.lineWrapping,
                fontSizeTheme,
              ]}
              theme={isDark ? oneDark : lightTheme}
              className="flex-1 overflow-hidden [&_.cm-editor]:h-full [&_.cm-scroller]:!overflow-auto"
              basicSetup={{
                lineNumbers: true,
                highlightActiveLineGutter: true,
                highlightActiveLine: true,
                foldGutter: true,
                dropCursor: true,
                allowMultipleSelections: true,
                indentOnInput: true,
                bracketMatching: true,
                closeBrackets: true,
                autocompletion: true,
                rectangularSelection: true,
                crosshairCursor: false,
                highlightSelectionMatches: true,
              }}
            />
          </div>

          {/* Preview */}
          {showPreview && (
            <div className="rounded-lg border bg-card shadow-sm overflow-hidden flex flex-col min-h-0">
              <div className="flex items-center gap-2 px-4 py-3 border-b bg-muted/40 flex-shrink-0">
                <Eye className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Preview</h2>
                {scrollSyncEnabled && (
                  <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
                    <Link2 className="h-3 w-3" />
                    Synced
                  </span>
                )}
              </div>
              <div
                ref={previewRef}
                className="flex-1 p-4 md:p-6 prose prose-base dark:prose-invert max-w-none overflow-auto"
              >
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[
                    [
                      rehypeHighlight,
                      {
                        detect: true,
                        ignoreMissing: true,
                        languages: { dart, kotlin, swift, rust, go },
                      },
                    ],
                  ]}
                >
                  {content}
                </ReactMarkdown>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* History Modal */}
      {showHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowHistory(false)}
          />
          <div className="relative w-full max-w-2xl max-h-[80vh] rounded-lg border bg-card shadow-lg overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/40">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Version History</h2>
                <span className="text-xs text-muted-foreground">
                  ({history.length}{" "}
                  {history.length === 1 ? "version" : "versions"})
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowHistory(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <div className="space-y-2">
                {history.map((entry, index) => (
                  <div
                    key={entry.timestamp}
                    className="flex items-center justify-between p-3 rounded-lg border bg-background hover:bg-accent/50 transition-colors group"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                        <p className="text-sm font-medium">
                          {new Date(entry.timestamp).toLocaleString()}
                        </p>
                      </div>
                      <p className="text-xs text-muted-foreground truncate mt-1">
                        {entry.content.substring(0, 80)}...
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRestoreFromHistory(index)}
                      className="ml-3 flex-shrink-0"
                    >
                      <RotateCcw className="h-3 w-3 mr-1" />
                      Restore
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Diff Modal */}
      {showDiff && (
        <MarkdownDiffViewer
          oldValue={previousVersion}
          newValue={content}
          onClose={() => setShowDiff(false)}
        />
      )}

      {/* Recovery Modal */}
      {showRecovery && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowRecovery(false)}
          />
          <div className="relative w-full max-w-2xl max-h-[80vh] rounded-lg border bg-card shadow-lg overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/40">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Recover Previous Session</h2>
                <span className="text-xs text-muted-foreground">
                  ({recoverableSessions.length}{" "}
                  {recoverableSessions.length === 1 ? "session" : "sessions"} found)
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowRecovery(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {recoverableSessions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FolderOpen className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No previous sessions found</p>
                  <p className="text-xs mt-1">Sessions are kept for 24 hours after last use</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {recoverableSessions.map((session) => (
                    <div
                      key={session.tabId}
                      className="flex items-center justify-between p-3 rounded-lg border bg-background hover:bg-accent/50 transition-colors group"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Clock className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                          <p className="text-sm font-medium">
                            {session.lastAccess > 0
                              ? new Date(session.lastAccess).toLocaleString()
                              : "Unknown date"}
                          </p>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mt-1">
                          {session.content.substring(0, 100)}...
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {session.content.length} characters
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleRecoverSession(session)}
                        className="ml-3 flex-shrink-0"
                      >
                        <RotateCcw className="h-3 w-3 mr-1" />
                        Recover
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
