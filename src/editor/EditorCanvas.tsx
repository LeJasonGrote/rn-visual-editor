import type { IRDocument } from '../types/ir';
import Renderer from '../renderer/Renderer';
import HomeScreenProxyPreview from './home/HomeScreenProxyPreview';

interface EditorCanvasProps {
  irDocument: IRDocument | null;
  /** Absolute path on disk; used with source maps for proxy previews when `sourceFile` is only a basename (e.g. `index.tsx`). */
  currentFilePath: string | null;
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

const canvasStyles = {
  container: {
    flex: 1,
    overflow: 'auto' as const,
    background:
      'radial-gradient(circle at 50% 0%, #f7f9fc 0%, #e8ecf2 60%, #e0e5ed 100%)',
    backgroundAttachment: 'fixed' as const,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    padding: '40px 24px',
  },
  emptyState: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    width: '100%',
    color: 'var(--color-text-muted)',
    fontSize: 14,
    flexDirection: 'column' as const,
    gap: 10,
    textAlign: 'center' as const,
  },
  emptyIcon: {
    color: 'var(--color-text-subtle)',
    opacity: 0.6,
    marginBottom: 4,
  },
};

function hasNoMeaningfulContent(node: IRDocument['root']): boolean {
  if (node.textContent) return false;
  if (node.inlineSegments?.length) return false;
  if (node.children.length > 0) {
    const allChildrenEmpty = node.children.every(child => hasNoMeaningfulContent(child));
    if (!allChildrenEmpty) return false;
  }
  return true;
}

function isEmptyOrUnsupportedRoot(root: IRDocument['root']): boolean {
  if (root.id === 'node_empty') return true;
  if (root.originalName === 'EmptyView') return true;
  if (root.children.length === 0 && !root.inlineSegments?.length) return true;
  // Root has children but none have visible content (e.g. Tab Navigator + custom components)
  if (root.children.length > 0 && hasNoMeaningfulContent(root)) return true;
  return false;
}

const BRAND_BLUE = '#0F75BC';

function isHomeScreenSourcePath(pathLike: string | undefined): boolean {
  if (!pathLike) return false;
  const norm = pathLike.replace(/\\/g, '/');
  return norm.endsWith('HomeScreen/index.tsx');
}

export default function EditorCanvas({
  irDocument,
  currentFilePath,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: EditorCanvasProps) {
  if (!irDocument) {
    return (
      <div style={canvasStyles.container}>
        <div style={canvasStyles.emptyState}>
          <svg
            width="56"
            height="56"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={canvasStyles.emptyIcon}
            aria-hidden="true"
          >
            <rect x="5" y="2" width="14" height="20" rx="2.5" />
            <line x1="12" y1="18" x2="12.01" y2="18" />
          </svg>
          <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>
            Load a file to start editing
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-subtle)' }}>
            Pick a screen from the dropdown in the toolbar.
          </div>
        </div>
      </div>
    );
  }

  const root = irDocument.root;
  const unsupported = isEmptyOrUnsupportedRoot(root);

  if (unsupported) {
    const pathForPreview = (currentFilePath || irDocument.sourceFile || '').replace(/\\/g, '/');
    const fileName = pathForPreview.split('/').pop() ?? 'this screen';
    const isCalendar =
      fileName === 'Calendar.tsx' || pathForPreview.endsWith('/Calendar.tsx');

    // Special-case proxy preview for Calendar screen to give a rough visual layout,
    // even though the underlying implementation uses complex navigators and
    // custom components we don't parse yet. This preview is intentionally
    // non-editable and not wired to the real JSX tree.
    if (isCalendar) {
      return (
        <div style={canvasStyles.container}>
          <div className="phone-frame">
            <div
              style={{
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                background: '#FFFFFF',
                boxSizing: 'border-box',
              }}
            >
              {/* Top tab bar */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginBottom: 16,
                  borderBottom: '1px solid #D5D5D5',
                }}
              >
                <div
                  style={{
                    flex: 1,
                    padding: '12px 8px',
                    textAlign: 'center',
                    fontSize: 18,
                    fontWeight: 400,
                    color: BRAND_BLUE,
                    borderBottom: `4px solid ${BRAND_BLUE}`,
                  }}
                >
                  Me
                </div>
                <div
                  style={{
                    flex: 1,
                    padding: '12px 8px',
                    textAlign: 'center',
                    fontSize: 18,
                    fontWeight: 400,
                    color: '#A5A5A5',
                  }}
                >
                  My Company
                </div>
              </div>

              {/* Calendar strip proxy */}
              <div
                style={{
                  borderRadius: 8,
                  border: '1px solid #E3E3E3',
                  padding: 12,
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 8,
                    fontSize: 12,
                    color: '#757575',
                  }}
                >
                  <span>{'This week'}</span>
                  <span>{'Today'}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 4,
                  }}
                >
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                    <div
                      key={d}
                      style={{
                        flex: 1,
                        padding: 6,
                        borderRadius: 16,
                        textAlign: 'center',
                        fontSize: 11,
                        background: i === 1 ? BRAND_BLUE : '#F5F5F5',
                        color: i === 1 ? '#FFFFFF' : '#454545',
                      }}
                    >
                      {d}
                    </div>
                  ))}
                </div>
              </div>

              {/* Day view list proxy */}
              <div
                style={{
                  flex: 1,
                  borderRadius: 8,
                  border: '1px solid #E9E9E9',
                  padding: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  overflow: 'hidden',
                }}
              >
                {[1, 2, 3].map(i => (
                  <div
                    key={i}
                    style={{
                      padding: 10,
                      borderRadius: 6,
                      background: i === 1 ? '#EAF5FF' : '#F8F8F8',
                      border: '1px solid #D5D5D5',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 13,
                        fontWeight: 600,
                        color: '#252525',
                      }}
                    >
                      <span>{`Inspection ${i}`}</span>
                      <span style={{ color: BRAND_BLUE, fontWeight: 600 }}>2:00 PM</span>
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: '#757575',
                      }}
                    >
                      123 Main St, Springfield
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    const isHome = isHomeScreenSourcePath(pathForPreview);
    if (isHome) {
      return (
        <div style={canvasStyles.container}>
          <div
            className="phone-frame"
            style={{
              display: 'flex',
              flexDirection: 'column',
              maxHeight: 'calc(100vh - 120px)',
            }}
          >
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <HomeScreenProxyPreview />
            </div>
          </div>
        </div>
      );
    }

    return (
      <div style={canvasStyles.container}>
        <div style={canvasStyles.emptyState}>
          <svg
            width="56"
            height="56"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={canvasStyles.emptyIcon}
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
          <div style={{ fontWeight: 600, color: 'var(--color-text)' }}>
            Preview not available for {fileName}
          </div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--color-text-muted)',
              maxWidth: 360,
              lineHeight: 1.5,
            }}
          >
            Full visual editing works best on screens like <strong>LogIn</strong>. Approximate
            previews exist for <strong>Calendar</strong> and <strong>Home</strong>. Other screens
            may use patterns we don’t parse yet (navigators, render props, many custom
            components).
          </div>
          <div
            style={{
              fontSize: 12,
              color: 'var(--color-text-subtle)',
              marginTop: 4,
            }}
          >
            Try LogIn for editing, or Calendar / Home for layout reference.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={canvasStyles.container}>
      <div className="phone-frame">
        <Renderer
          node={root}
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelect={onSelect}
          onHover={onHover}
        />
      </div>
    </div>
  );
}
