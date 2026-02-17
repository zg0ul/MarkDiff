'use client';

import { useEffect, useState } from 'react';
import ReactDiffViewer, { DiffMethod } from 'react-diff-viewer-continued';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import { X, GitCompare } from 'lucide-react';

interface MarkdownDiffViewerProps {
  oldValue: string;
  newValue: string;
  onClose: () => void;
}

export default function MarkdownDiffViewer({
  oldValue,
  newValue,
  onClose,
}: MarkdownDiffViewerProps) {
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col border">
        <div className="flex items-center justify-between p-4 border-b bg-muted/40">
          <div className="flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-semibold">
              Version Comparison
            </h2>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-auto">
          <ReactDiffViewer
            oldValue={oldValue}
            newValue={newValue}
            splitView={true}
            compareMethod={DiffMethod.WORDS}
            leftTitle="Previous Version"
            rightTitle="Current Version"
            useDarkTheme={isDark}
            styles={{
              variables: {
                light: {
                  diffViewerBackground: '#fff',
                  diffViewerColor: '#212529',
                  addedBackground: '#e6ffed',
                  addedColor: '#24292e',
                  removedBackground: '#ffeef0',
                  removedColor: '#24292e',
                  wordAddedBackground: '#acf2bd',
                  wordRemovedBackground: '#fdb8c0',
                  addedGutterBackground: '#cdffd8',
                  removedGutterBackground: '#ffdce0',
                  gutterBackground: '#f7f7f7',
                  gutterBackgroundDark: '#f3f1f1',
                  highlightBackground: '#fffbdd',
                  highlightGutterBackground: '#fff5b1',
                },
                dark: {
                  diffViewerBackground: '#0f172a',
                  diffViewerColor: '#e2e8f0',
                  addedBackground: '#1e3a28',
                  addedColor: '#e2e8f0',
                  removedBackground: '#3c1f21',
                  removedColor: '#e2e8f0',
                  wordAddedBackground: '#2d5f3d',
                  wordRemovedBackground: '#6b2a2f',
                  addedGutterBackground: '#1a2f22',
                  removedGutterBackground: '#2f1a1c',
                  gutterBackground: '#1e293b',
                  gutterBackgroundDark: '#0f172a',
                  highlightBackground: '#374151',
                  highlightGutterBackground: '#4b5563',
                },
              },
              line: {
                padding: '10px 2px',
                fontSize: '14px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              },
            }}
          />
        </div>

        <div className="p-4 border-t bg-muted/40 flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={onClose}
          >
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
