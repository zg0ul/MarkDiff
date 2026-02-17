# Markdown Editor with Tab-Specific Storage and Diff

A powerful Next.js markdown editor that solves two critical issues:
1. **Tab-specific storage** - Each browser tab maintains its own content
2. **Diff functionality** - Visual comparison of changes made to markdown

## Features

### 1. Tab-Specific Storage ✅

**Problem**: Traditional markdown editors use `localStorage` which is shared across all tabs, causing confusion when editing different documents in multiple tabs.

**Solution**: This editor uses a hybrid approach:
- Each tab gets a **unique ID** stored in `sessionStorage` (tab-specific)
- Content is stored in `localStorage` with the tab ID as a prefix
- Each tab maintains completely independent content
- Automatic cleanup of old tabs (24-hour inactivity)

**How it works**:
```
Tab 1: tab_abc123_markdown_content
Tab 2: tab_def456_markdown_content
Tab 3: tab_ghi789_markdown_content
```

### 2. Diff Viewer ✅

**Problem**: When AI tools edit your markdown, it's hard to see exactly what changed.

**Solution**: Built-in diff viewer that shows:
- Side-by-side comparison of old vs new content
- Word-level highlighting of changes
- Visual indicators for additions (green) and deletions (red)
- Clean, readable interface

**When to use**:
- After AI edits your markdown
- Before accepting changes from any source
- Comparing versions from history
- Understanding what changed in a paste operation

### Additional Features

- **Live Preview**: Real-time markdown rendering
- **History**: Automatic versioning with timestamps
- **Manual Save**: Create snapshots before major changes
- **Paste Detection**: Automatically saves current version when pasting
- **Restore & Diff**: Compare any historical version with current

## Getting Started

### Installation

```bash
# Install dependencies
npm install

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Usage

1. **Multiple Tabs**: 
   - Open multiple tabs of the editor
   - Each tab will show a different tab ID in the header
   - Edit different content in each tab independently

2. **Show Diff**:
   - Make changes to your markdown
   - Click "Save to History" to create a checkpoint
   - Make more changes
   - Click "Show Changes" to see the diff

3. **AI Workflow**:
   - Write your markdown
   - Click "Save to History"
   - Paste AI-edited version
   - Click "Show Changes" to review differences
   - Accept or restore previous version

4. **History Management**:
   - View all saved versions in the history panel
   - Click "Restore & Diff" on any version
   - See exactly what changed

## Technical Architecture

### Tab Storage (`src/lib/tabStorage.ts`)

```typescript
class TabStorage {
  - Generates unique ID per tab (UUID v4)
  - Stores tab ID in sessionStorage (tab-specific)
  - Prefixes localStorage keys with tab ID
  - Automatic cleanup of old tabs
  - Provides tab isolation
}
```

**Key Methods**:
- `set(key, value)`: Save data for this tab
- `get(key, defaultValue)`: Retrieve tab-specific data
- `clear()`: Remove all data for this tab
- `getTabId()`: Get current tab's unique ID

### Diff Viewer (`src/components/MarkdownDiffViewer.tsx`)

Uses `react-diff-viewer-continued` for:
- Split-view comparison
- Word-level diffing
- Syntax highlighting
- Customizable styling

### Editor Component (`src/components/MarkdownEditor.tsx`)

Features:
- Real-time markdown editing
- Live preview with `react-markdown`
- History tracking (up to 50 versions)
- Automatic save to tab storage
- Paste detection for version control

## Use Cases

### 1. Multi-Document Editing
Open multiple tabs to work on different markdown files simultaneously without confusion.

### 2. AI-Assisted Writing
- Draft in the editor
- Ask AI to improve/edit
- Paste AI's version
- Review changes with diff viewer
- Keep or reject changes

### 3. Version Control
Track changes over time with automatic history and easy restoration.

### 4. Collaborative Review
Share the diff view to show others exactly what changed in a document.

## Configuration

### Adjusting History Limit

In `src/components/MarkdownEditor.tsx`:
```typescript
const MAX_HISTORY = 50; // Change this value
```

### Cleanup Timing

In `src/lib/tabStorage.ts`:
```typescript
const maxAge = 24 * 60 * 60 * 1000; // 24 hours in milliseconds
```

## Dependencies

- **Next.js 15**: React framework
- **Tailwind CSS**: Styling
- **react-markdown**: Markdown rendering
- **react-diff-viewer-continued**: Diff visualization
- **uuid**: Tab ID generation
- **TypeScript**: Type safety

## Browser Compatibility

Requires browsers with support for:
- `localStorage`
- `sessionStorage`
- ES6+

Tested on:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Limitations

1. **Storage**: Browser localStorage limits (typically 5-10MB)
2. **History**: Limited to 50 versions to prevent storage bloat
3. **Cleanup**: Old tabs auto-deleted after 24 hours of inactivity

## Future Enhancements

- [ ] Export history as JSON
- [ ] Import/export markdown files
- [ ] Cloud sync across devices
- [ ] Collaborative editing
- [ ] Syntax highlighting in editor
- [ ] Custom themes
- [ ] Keyboard shortcuts
- [ ] Search and replace

## License

MIT

## Contributing

Contributions welcome! Areas for improvement:
- Additional diff viewing modes (inline, unified)
- Better mobile support
- Accessibility improvements
- Performance optimizations for large documents
