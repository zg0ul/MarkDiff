'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { getTabStorage } from '@/lib/tabStorage';
import MarkdownDiffViewer from './MarkdownDiffViewer';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/theme-toggle';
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
} from 'lucide-react';

const STORAGE_KEY = 'markdown_content';
const HISTORY_KEY = 'markdown_history';
const AUTO_SAVE_KEY = 'auto_save_enabled';
const MAX_HISTORY = 50;
const AUTO_SAVE_DELAY = 2000; // 2 seconds

interface HistoryEntry {
  content: string;
  timestamp: number;
}

export default function MarkdownEditor() {
  const [content, setContent] = useState('');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showPreview, setShowPreview] = useState(true);
  const [showDiff, setShowDiff] = useState(false);
  const [previousVersion, setPreviousVersion] = useState('');
  const [tabId, setTabId] = useState('');
  const [mounted, setMounted] = useState(false);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [lastSaved, setLastSaved] = useState<number | null>(null);
  const autoSaveTimerRef = useRef<NodeJS.Timeout>();

  // Initialize from tab-specific storage
  useEffect(() => {
    const storage = getTabStorage();
    setTabId(storage.getTabId());
    
    const savedContent = storage.get<string>(STORAGE_KEY, '# Welcome to Markdown Editor Pro\n\nStart typing your markdown here...\n\n## Features\n\n- 🌙 Dark mode support\n- 💾 Auto-save functionality\n- 📝 Tab-specific storage\n- 🔄 Version history\n- 📊 Diff viewer\n- ⚡ Real-time preview');
    const savedHistory = storage.get<HistoryEntry[]>(HISTORY_KEY, []);
    const savedAutoSave = storage.get<boolean>(AUTO_SAVE_KEY, true);
    
    setContent(savedContent || '');
    setHistory(savedHistory || []);
    setAutoSaveEnabled(savedAutoSave ?? true);
    setMounted(true);
  }, []);

  // Auto-save content with debounce
  useEffect(() => {
    if (!mounted || !autoSaveEnabled) return;

    // Clear existing timer
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }

    // Set new timer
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

  // Handle paste (useful for AI-edited content)
  const handlePaste = useCallback((e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pastedContent = e.clipboardData.getData('text');
    
    // Save current version to history before pasting
    if (content.trim() && content !== pastedContent) {
      saveToHistory();
    }
  }, [content, saveToHistory]);

  // Manual save to history
  const handleManualSave = useCallback(() => {
    saveToHistory();
    alert('Saved to history!');
  }, [saveToHistory]);

  // Restore from history
  const handleRestoreFromHistory = useCallback((index: number) => {
    if (history[index]) {
      setPreviousVersion(content);
      setContent(history[index].content);
      setShowDiff(true);
    }
  }, [history, content]);

  // Clear tab data
  const handleClear = useCallback(() => {
    if (confirm('Clear this tab\'s content? This cannot be undone.')) {
      const storage = getTabStorage();
      storage.clear();
      setContent('');
      setHistory([]);
    }
  }, []);

  // Format time ago
  const formatTimeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return 'just now';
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <FileText className="h-6 w-6 text-primary" />
                <h1 className="text-2xl font-bold">Markdown Editor Pro</h1>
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
              <div className="hidden md:flex items-center gap-2 mr-2 px-3 py-2 rounded-lg border bg-background">
                <Switch
                  id="auto-save"
                  checked={autoSaveEnabled}
                  onCheckedChange={setAutoSaveEnabled}
                />
                <Label htmlFor="auto-save" className="cursor-pointer text-sm">
                  Auto-save
                </Label>
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowPreview(!showPreview)}
                title={showPreview ? 'Hide Preview' : 'Show Preview'}
              >
                {showPreview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
                <Button
                  variant="outline"
                  size="icon"
                  onClick={handleShowDiff}
                  title="Show Changes"
                >
                  <GitCompare className="h-4 w-4" />
                </Button>
              )}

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

          {/* Mobile auto-save toggle */}
          <div className="md:hidden flex items-center gap-2 mt-3 px-3 py-2 rounded-lg border bg-background w-fit">
            <Switch
              id="auto-save-mobile"
              checked={autoSaveEnabled}
              onCheckedChange={setAutoSaveEnabled}
            />
            <Label htmlFor="auto-save-mobile" className="cursor-pointer text-sm">
              Auto-save {autoSaveEnabled && lastSaved && `(${formatTimeAgo(lastSaved)})`}
            </Label>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="container mx-auto p-4 md:p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
          {/* Editor */}
          <div className="rounded-lg border bg-card shadow-sm overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/40">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Editor</h2>
              </div>
              <span className="text-xs text-muted-foreground">
                {content.length} characters
              </span>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onPaste={handlePaste}
              className="flex-1 p-4 font-mono text-sm resize-none focus:outline-none bg-background min-h-[600px] border-0"
              placeholder="Start typing your markdown here..."
            />
          </div>

          {/* Preview */}
          {showPreview && (
            <div className="rounded-lg border bg-card shadow-sm overflow-hidden flex flex-col">
              <div className="flex items-center gap-2 px-4 py-3 border-b bg-muted/40">
                <Eye className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Preview</h2>
              </div>
              <div className="flex-1 p-4 prose prose-sm dark:prose-invert max-w-none overflow-auto min-h-[600px]">
                <ReactMarkdown>{content}</ReactMarkdown>
              </div>
            </div>
          )}
        </div>

        {/* History Panel */}
        {history.length > 0 && (
          <div className="mt-4 md:mt-6 rounded-lg border bg-card shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b bg-muted/40">
              <History className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold">
                Version History
              </h2>
              <span className="ml-auto text-xs text-muted-foreground">
                {history.length} {history.length === 1 ? 'version' : 'versions'}
              </span>
            </div>
            <div className="p-4">
              <div className="space-y-2 max-h-64 overflow-y-auto">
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
                        {entry.content.substring(0, 60)}...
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
        )}
      </div>

      {/* Diff Modal */}
      {showDiff && (
        <MarkdownDiffViewer
          oldValue={previousVersion}
          newValue={content}
          onClose={() => setShowDiff(false)}
        />
      )}
    </div>
  );
}
