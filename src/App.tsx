import { useCallback, useEffect, useState, useRef } from 'react';
import { useEditorState } from './editor/hooks/useEditorState';
import EditorToolbar from './editor/EditorToolbar';
import TreePanel from './editor/TreePanel';
import EditorCanvas from './editor/EditorCanvas';
import PropertyPanel from './editor/PropertyPanel';
import { parseRNSource } from './parser/parse-jsx';
import { setConstantMap } from './parser/extract-component-tree';
import { resolveAllStyles } from './resolver/style-resolver';
import { generateModifiedSource } from './codegen/jsx-writer';

const DEFAULT_SCREEN = '/Users/jasonvega/ISN/isn-mobile-app/src/screens/LogIn.tsx';
const HOME_SCREEN = '/Users/jasonvega/ISN/isn-mobile-app/src/screens/HomeScreen/index.tsx';
const HOME_SCREEN_VISUAL_INSTANCE =
  '/Users/jasonvega/ISN/isn-mobile-app/src/screens/HomeScreen/HomeScreenVisualInstance.tsx';

function useToast() {
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type });
    timerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  return { toast, show };
}

interface DiffLine {
  lineNumber: number;
  before: string;
  after: string;
  changed: boolean;
}

function createScopedStyleDiff(
  beforeSource: string,
  afterSource: string,
  changedLineNumbers: number[],
): DiffLine[] {
  const beforeLines = beforeSource.split('\n');
  const afterLines = afterSource.split('\n');
  const uniqueLineNumbers = [...new Set(changedLineNumbers)]
    .filter(line => line > 0)
    .sort((a, b) => a - b);

  return uniqueLineNumbers.map(lineNumber => {
    const before = beforeLines[lineNumber - 1] ?? '';
    const after = afterLines[lineNumber - 1] ?? '';
    return {
      lineNumber,
      before,
      after,
      changed: true,
    };
  });
}

function getInlineChangeParts(before: string, after: string) {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) {
    start++;
  }

  let beforeEnd = before.length - 1;
  let afterEnd = after.length - 1;
  while (
    beforeEnd >= start &&
    afterEnd >= start &&
    before[beforeEnd] === after[afterEnd]
  ) {
    beforeEnd--;
    afterEnd--;
  }

  return {
    beforePrefix: before.slice(0, start),
    beforeChange: before.slice(start, beforeEnd + 1),
    beforeSuffix: before.slice(beforeEnd + 1),
    afterPrefix: after.slice(0, start),
    afterChange: after.slice(start, afterEnd + 1),
    afterSuffix: after.slice(afterEnd + 1),
  };
}

function InlineDiffText({ row, side }: { row: DiffLine; side: 'before' | 'after' }) {
  const parts = getInlineChangeParts(row.before, row.after);
  const isBefore = side === 'before';
  const prefix = isBefore ? parts.beforePrefix : parts.afterPrefix;
  const change = isBefore ? parts.beforeChange : parts.afterChange;
  const suffix = isBefore ? parts.beforeSuffix : parts.afterSuffix;

  return (
    <>
      {prefix}
      <span
        style={{
          background: isBefore ? '#D1242F' : '#1A7F37',
          color: '#FFFFFF',
          borderRadius: 3,
          padding: '1px 3px',
          boxShadow: isBefore
            ? '0 0 0 1px rgba(255, 255, 255, 0.22)'
            : '0 0 0 1px rgba(255, 255, 255, 0.2)',
        }}
      >
        {change || ' '}
      </span>
      {suffix}
    </>
  );
}

function App() {
  const {
    irDocument, selectedId, hoveredId,
    loadDocument, setSelectedId, setHoveredId, updateNodeStyle,
    undo, redo, getSelectedNode, canUndo, canRedo,
  } = useEditorState();

  const [exportOutput, setExportOutput] = useState<string | null>(null);
  const [diffRows, setDiffRows] = useState<DiffLine[] | null>(null);
  const [currentFilePath, setCurrentFilePath] = useState<string | null>(null);
  const lastWrittenSourceRef = useRef<string | null>(null);
  const loadedSourceRef = useRef<string | null>(null);
  const { toast, show: showToast } = useToast();

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        if (e.shiftKey) redo();
        else undo();
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo]);

  const loadSource = useCallback(
    (source: string, filename: string, constants?: Record<string, string>) => {
      try {
        if (constants) {
          setConstantMap(new Map(Object.entries(constants)));
        }
        const doc = parseRNSource(source, filename);
        resolveAllStyles(doc);
        lastWrittenSourceRef.current = source;
        loadedSourceRef.current = source;
        loadDocument(doc);
        setExportOutput(null);
      } catch (err) {
        console.error('Parse error:', err);
        alert(`Failed to parse ${filename}: ${err}`);
      }
    },
    [loadDocument]
  );

  const loadFileFromAPI = useCallback(
    (filePath: string, filename?: string) => {
      const effectiveFilePath =
        filePath === HOME_SCREEN ? HOME_SCREEN_VISUAL_INSTANCE : filePath;
      const effectiveFilename =
        filePath === HOME_SCREEN ? 'HomeScreenVisualInstance.tsx' : filename;

      fetch(`/api/file?path=${encodeURIComponent(effectiveFilePath)}`)
        .then(r => r.json())
        .then(data => {
          if (data.error) {
            alert(data.error);
          } else {
            const fname = effectiveFilename || effectiveFilePath.split('/').pop() || effectiveFilePath;
            setCurrentFilePath(effectiveFilePath);
            loadSource(data.content, fname, data.constants);
          }
        })
        .catch(err => alert(`API error: ${err}`));
    },
    [loadSource]
  );

  const handleSelectFile = useCallback(
    (filePath: string, filename: string) => {
      loadFileFromAPI(filePath, filename);
    },
    [loadFileFromAPI]
  );

  const writeCurrentDocument = useCallback((successMessage: string, failurePrefix: string) => {
    if (!irDocument) return;
    if (!currentFilePath) {
      showToast('No local app file is selected to update.', 'error');
      return;
    }

    const output = generateModifiedSource(irDocument);
    console.log('[Write]', currentFilePath, output.diffs.length, output.summary);

    fetch('/api/file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: currentFilePath, content: output.modifiedSource }),
    })
      .then(r => r.json())
      .then(data => {
        if (data.error) showToast(`${failurePrefix}: ${data.error}`, 'error');
        else {
          lastWrittenSourceRef.current = output.modifiedSource;
          showToast(successMessage);
        }
      })
      .catch(err => showToast(`${failurePrefix}: ${err}`, 'error'));
  }, [irDocument, currentFilePath, showToast]);

  // Stage writes the in-memory visual edits to the local app file so Metro can hot reload it.
  const handleExport = useCallback(() => {
    writeCurrentDocument('Staged to app file — hot-reloading…', 'Stage failed');
  }, [writeCurrentDocument]);

  const handleReviewDiff = useCallback(() => {
    if (!irDocument) {
      showToast('No document is loaded to diff.', 'error');
      return;
    }

    const output = generateModifiedSource(irDocument);
    const beforeSource = loadedSourceRef.current ?? lastWrittenSourceRef.current ?? irDocument.sourceCode;
    const changedLineNumbers = output.diffs.map(diff => diff.sourceLocation.startLine);
    setDiffRows(createScopedStyleDiff(beforeSource, output.modifiedSource, changedLineNumbers));
  }, [irDocument, showToast]);

  // Auto-load LogIn.tsx on first mount
  useEffect(() => {
    loadFileFromAPI(DEFAULT_SCREEN);
  }, [loadFileFromAPI]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <EditorToolbar
        currentFilePath={currentFilePath}
        onSelectFile={handleSelectFile}
        onExport={handleExport}
        onReviewDiff={handleReviewDiff}
        onUndo={undo}
        onRedo={redo}
        canUndo={canUndo}
        canRedo={canRedo}
        filename={irDocument?.sourceFile || null}
      />

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <TreePanel
          root={irDocument?.root || null}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />

        <EditorCanvas
          irDocument={irDocument}
          currentFilePath={currentFilePath}
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelect={setSelectedId}
          onHover={setHoveredId}
        />

        <PropertyPanel
          node={getSelectedNode}
          onStyleChange={updateNodeStyle}
        />
      </div>

      {diffRows && (
        <div
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(16, 24, 40, 0.45)',
            backdropFilter: 'blur(2px)',
            display: 'flex',
            alignItems: 'center', justifyContent: 'center', zIndex: 9999,
            padding: 24,
          }}
          onClick={() => setDiffRows(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--color-bg)',
              borderRadius: 'var(--radius-xl)',
              width: 'min(1180px, 100%)',
              maxHeight: '85vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'var(--shadow-lg)',
              border: '1px solid var(--color-border)',
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="diff-title"
          >
            <header
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '14px 20px',
                borderBottom: '1px solid var(--color-border)',
              }}
            >
              <div>
                <h3
                  id="diff-title"
                  style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--color-text)' }}
                >
                  Session Changes
                </h3>
                <div style={{ marginTop: 3, fontSize: 12, color: 'var(--color-text-subtle)' }}>
                  {diffRows.some(row => row.changed)
                    ? 'Only lines for visual style edits are shown. Generator formatting noise is hidden.'
                    : 'No visual style edit lines to show.'}
                </div>
              </div>
              <button
                type="button"
                className="ed-btn ed-btn--ghost ed-btn--icon"
                onClick={() => setDiffRows(null)}
                aria-label="Close"
              >
                <svg
                  width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </header>

            {diffRows.some(row => row.changed) ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  minHeight: 0,
                  overflow: 'auto',
                  background: '#0d1117',
                  color: '#d4d4d4',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  lineHeight: 1.55,
                }}
              >
                <div style={{ borderRight: '1px solid #30363d', minWidth: 0 }}>
                  <div style={{ position: 'sticky', top: 0, padding: '8px 12px', background: '#161b22', color: '#8b949e', borderBottom: '1px solid #30363d' }}>
                    Loaded file
                  </div>
                  {diffRows.filter(row => row.changed).map(row => (
                    <div
                      key={`before-${row.lineNumber}`}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '48px 1fr',
                        background: 'rgba(209, 36, 47, 0.10)',
                      }}
                    >
                      <span style={{ padding: '0 10px', color: '#6e7681', textAlign: 'right', userSelect: 'none' }}>
                        {row.lineNumber}
                      </span>
                      <pre style={{ margin: 0, padding: '0 10px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        <InlineDiffText row={row} side="before" />
                      </pre>
                    </div>
                  ))}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ position: 'sticky', top: 0, padding: '8px 12px', background: '#161b22', color: '#8b949e', borderBottom: '1px solid #30363d' }}>
                    Generated output
                  </div>
                  {diffRows.filter(row => row.changed).map(row => (
                    <div
                      key={`after-${row.lineNumber}`}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '48px 1fr',
                        background: 'rgba(26, 127, 55, 0.12)',
                      }}
                    >
                      <span style={{ padding: '0 10px', color: '#6e7681', textAlign: 'right', userSelect: 'none' }}>
                        {row.lineNumber}
                      </span>
                      <pre style={{ margin: 0, padding: '0 10px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                        <InlineDiffText row={row} side="after" />
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div
                style={{
                  padding: 32,
                  background: '#0d1117',
                  color: '#8b949e',
                  fontSize: 13,
                  textAlign: 'center',
                }}
              >
                No visual style edit lines to show.
              </div>
            )}

            <footer
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 8,
                padding: '12px 20px',
                borderTop: '1px solid var(--color-border)',
                background: 'var(--color-bg-muted)',
              }}
            >
              <button
                type="button"
                className="ed-btn"
                onClick={() => setDiffRows(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="ed-btn ed-btn--primary"
                onClick={() => {
                  handleExport();
                  setDiffRows(null);
                }}
                disabled={!diffRows.some(row => row.changed)}
              >
                Stage Now
              </button>
            </footer>
          </div>
        </div>
      )}

      {exportOutput && (
        <div
          style={{
            position: 'fixed', inset: 0,
            background: 'rgba(16, 24, 40, 0.45)',
            backdropFilter: 'blur(2px)',
            display: 'flex',
            alignItems: 'center', justifyContent: 'center', zIndex: 9999,
            padding: 24,
          }}
          onClick={() => setExportOutput(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: 'var(--color-bg)',
              borderRadius: 'var(--radius-xl)',
              maxWidth: 920,
              width: '100%',
              maxHeight: '85vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'var(--shadow-lg)',
              border: '1px solid var(--color-border)',
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="export-title"
          >
            <header
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '14px 20px',
                borderBottom: '1px solid var(--color-border)',
              }}
            >
              <h3
                id="export-title"
                style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--color-text)' }}
              >
                Code Changes
              </h3>
              <button
                type="button"
                className="ed-btn ed-btn--ghost ed-btn--icon"
                onClick={() => setExportOutput(null)}
                aria-label="Close"
              >
                <svg
                  width="16" height="16" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </header>

            <pre
              style={{
                margin: 0,
                padding: 20,
                background: '#0d1117',
                color: '#d4d4d4',
                fontSize: 12.5,
                fontFamily: 'var(--font-mono)',
                overflow: 'auto',
                flex: 1,
                whiteSpace: 'pre-wrap',
                lineHeight: 1.55,
              }}
            >
              {exportOutput}
            </pre>

            <footer
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 8,
                padding: '12px 20px',
                borderTop: '1px solid var(--color-border)',
                background: 'var(--color-bg-muted)',
              }}
            >
              <button
                type="button"
                className="ed-btn"
                onClick={() => setExportOutput(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="ed-btn ed-btn--primary"
                onClick={() => {
                  navigator.clipboard.writeText(exportOutput);
                  showToast('Copied to clipboard');
                }}
              >
                Copy to Clipboard
              </button>
            </footer>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            bottom: 24,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 16px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 500,
            color: 'white',
            zIndex: 10000,
            pointerEvents: 'none',
            boxShadow: 'var(--shadow-lg)',
            background:
              toast.type === 'error' ? 'var(--color-danger)' : 'var(--color-text)',
            animation: 'toast-in 0.2s ease-out',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 18,
              height: 18,
              borderRadius: '50%',
              background:
                toast.type === 'error'
                  ? 'rgba(255,255,255,0.18)'
                  : 'rgba(255,255,255,0.18)',
            }}
          >
            {toast.type === 'error' ? (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </span>
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default App;
