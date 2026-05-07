import ScreenBrowser from './ScreenBrowser';

interface EditorToolbarProps {
  currentFilePath: string | null;
  onSelectFile: (filePath: string, filename: string) => void;
  onExport: () => void;
  onReviewDiff: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  filename: string | null;
}

function Icon({
  path,
  size = 14,
}: {
  path: React.ReactNode;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {path}
    </svg>
  );
}

const UndoIcon = <Icon path={<><polyline points="9 14 4 9 9 4" /><path d="M20 20v-7a4 4 0 0 0-4-4H4" /></>} />;
const RedoIcon = <Icon path={<><polyline points="15 14 20 9 15 4" /><path d="M4 20v-7a4 4 0 0 1 4-4h12" /></>} />;
const ExportIcon = <Icon path={<><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>} />;
const DiffIcon = <Icon path={<><path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3" /><path d="M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3" /><path d="M12 4v16" /><path d="M7 8h2" /><path d="M15 8h2" /><path d="M7 13h2" /><path d="M15 16h2" /></>} />;

export default function EditorToolbar({
  currentFilePath, onSelectFile, onExport, onReviewDiff, onUndo, onRedo,
  canUndo, canRedo, filename,
}: EditorToolbarProps) {
  return (
    <header
      style={{
        height: 52,
        background: 'var(--color-bg)',
        borderBottom: '1px solid var(--color-border)',
        padding: '0 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        flexShrink: 0,
        boxShadow: 'var(--shadow-sm)',
        position: 'relative',
        zIndex: 10,
      }}
    >
      {/* Brand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div
          style={{
            width: 26,
            height: 26,
            borderRadius: 7,
            background: 'linear-gradient(135deg, #0F75BC 0%, #1a9fe0 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontWeight: 700,
            fontSize: 12,
            letterSpacing: '-0.02em',
            boxShadow: '0 1px 2px rgba(15, 117, 188, 0.3)',
          }}
        >
          RN
        </div>
        <span
          style={{
            fontWeight: 600,
            fontSize: 14,
            color: 'var(--color-text)',
            letterSpacing: '-0.01em',
          }}
        >
          Visual Editor
        </span>
      </div>

      <div
        style={{
          width: 1,
          height: 20,
          background: 'var(--color-border)',
          margin: '0 4px',
        }}
      />

      <ScreenBrowser
        currentFile={currentFilePath}
        onSelectFile={onSelectFile}
      />

      {filename && (
        <span
          style={{
            color: 'var(--color-text-subtle)',
            fontSize: 12,
            maxWidth: 240,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontFamily: 'var(--font-mono)',
          }}
          title={filename}
        >
          {filename}
        </span>
      )}

      <div style={{ flex: 1 }} />

      <div style={{ display: 'flex', gap: 2 }}>
        <button
          type="button"
          className="ed-btn ed-btn--ghost ed-btn--icon"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (⌘Z)"
          aria-label="Undo"
        >
          {UndoIcon}
        </button>
        <button
          type="button"
          className="ed-btn ed-btn--ghost ed-btn--icon"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (⌘⇧Z)"
          aria-label="Redo"
        >
          {RedoIcon}
        </button>
      </div>

      <div
        style={{
          width: 1,
          height: 20,
          background: 'var(--color-border)',
          margin: '0 4px',
        }}
      />

      <button
        type="button"
        className="ed-btn"
        onClick={onReviewDiff}
        title="Review unapplied generated changes"
      >
        {DiffIcon}
        Diff
      </button>

      <button
        type="button"
        className="ed-btn ed-btn--secondary"
        onClick={onExport}
        title="Stage generated style changes to the local app file"
      >
        {ExportIcon}
        Stage
      </button>
    </header>
  );
}
