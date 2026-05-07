import { useState, useEffect, useRef, useCallback } from 'react';

interface FileEntry {
  name: string;
  filename: string;
  path: string;
}

interface Category {
  label: string;
  dir: string;
  files: FileEntry[];
}

interface ScreenBrowserProps {
  currentFile: string | null;
  onSelectFile: (filePath: string, filename: string) => void;
}

export default function ScreenBrowser({ currentFile, onSelectFile }: ScreenBrowserProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setLoading(true);
    fetch('/api/browse')
      .then(r => r.json())
      .then(data => setCategories(data.categories || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', keyHandler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', keyHandler);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && searchRef.current) {
      searchRef.current.focus();
    }
  }, [isOpen]);

  const handleSelect = useCallback((file: FileEntry) => {
    onSelectFile(file.path, file.filename);
    setIsOpen(false);
    setSearch('');
  }, [onSelectFile]);

  const currentFileName = (() => {
    if (!currentFile) return null;
    const base =
      currentFile.split('/').pop()?.replace(/\.tsx?$/, '') ?? '';
    const parent = currentFile.split('/').slice(-2, -1)[0];
    if (base === 'index' && parent) return parent;
    return base || null;
  })();

  const filtered = categories
    .map(cat => ({
      ...cat,
      files: cat.files.filter(f =>
        f.name.toLowerCase().includes(search.toLowerCase())
      ),
    }))
    .filter(cat => cat.files.length > 0);

  const totalResults = filtered.reduce((sum, cat) => sum + cat.files.length, 0);

  return (
    <div ref={dropdownRef} style={{ position: 'relative' }}>
      <button
        type="button"
        className="ed-btn"
        onClick={() => setIsOpen(!isOpen)}
        style={{
          minWidth: 180,
          justifyContent: 'flex-start',
          gap: 8,
          paddingRight: 8,
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ color: 'var(--color-text-muted)', flexShrink: 0 }}
        >
          <rect x="5" y="2" width="14" height="20" rx="2.5" />
          <line x1="12" y1="18" x2="12" y2="18" />
        </svg>
        <span
          style={{
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 140,
            flex: 1,
            textAlign: 'left',
            color: currentFileName ? 'var(--color-text)' : 'var(--color-text-subtle)',
            fontWeight: currentFileName ? 500 : 400,
          }}
        >
          {currentFileName || 'Select screen…'}
        </span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            color: 'var(--color-text-subtle)',
            marginLeft: 'auto',
            flexShrink: 0,
            transform: isOpen ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.15s ease',
          }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isOpen && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            marginTop: 6,
            width: 320,
            maxHeight: 480,
            background: 'var(--color-bg)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 1000,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: 10,
              borderBottom: '1px solid var(--color-border)',
              background: 'var(--color-bg-muted)',
              position: 'relative',
            }}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                position: 'absolute',
                left: 20,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--color-text-subtle)',
                pointerEvents: 'none',
              }}
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              ref={searchRef}
              type="text"
              placeholder="Search screens…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="ed-input"
              style={{ paddingLeft: 32, height: 32, fontSize: 13 }}
            />
          </div>

          <div className="screen-browser-list" style={{ overflow: 'auto', flex: 1, padding: '4px 0 8px' }}>
            {loading && (
              <div
                style={{
                  padding: 24,
                  color: 'var(--color-text-subtle)',
                  fontSize: 13,
                  textAlign: 'center',
                }}
              >
                Loading screens…
              </div>
            )}

            {!loading && totalResults === 0 && (
              <div
                style={{
                  padding: 24,
                  color: 'var(--color-text-subtle)',
                  fontSize: 13,
                  textAlign: 'center',
                }}
              >
                No screens match <strong>{search || '—'}</strong>
              </div>
            )}

            {filtered.map(cat => (
              <div key={cat.label}>
                <div
                  style={{
                    padding: '10px 14px 4px',
                    fontSize: 10,
                    fontWeight: 600,
                    color: 'var(--color-text-subtle)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    position: 'sticky',
                    top: 0,
                    background: 'var(--color-bg)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {cat.label}
                  <span
                    style={{
                      fontWeight: 500,
                      color: 'var(--color-text-subtle)',
                      background: 'var(--color-bg-subtle)',
                      padding: '1px 6px',
                      borderRadius: 10,
                      fontSize: 10,
                    }}
                  >
                    {cat.files.length}
                  </span>
                </div>
                {cat.files.map(file => {
                  const isActive = file.path === currentFile;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => handleSelect(file)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        width: '100%',
                        textAlign: 'left',
                        padding: '7px 14px',
                        border: 'none',
                        background: isActive ? 'var(--color-brand-soft)' : 'transparent',
                        cursor: 'pointer',
                        fontSize: 13,
                        color: isActive ? 'var(--color-brand)' : 'var(--color-text)',
                        fontWeight: isActive ? 600 : 400,
                        transition: 'background 0.08s ease',
                      }}
                      onMouseEnter={e => {
                        if (!isActive)
                          (e.currentTarget as HTMLElement).style.background =
                            'var(--color-bg-subtle)';
                      }}
                      onMouseLeave={e => {
                        if (!isActive)
                          (e.currentTarget as HTMLElement).style.background =
                            'transparent';
                      }}
                    >
                      <span style={{ flex: 1 }}>{file.name}</span>
                      {isActive && (
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
