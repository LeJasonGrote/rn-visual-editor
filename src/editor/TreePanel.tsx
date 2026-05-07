import React, { useState, useCallback } from 'react';
import type { IRNode } from '../types/ir';

interface TreePanelProps {
  root: IRNode | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

interface TreeNodeProps {
  node: IRNode;
  depth: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

// Assign a consistent color per RN type to make the tree easier to scan.
function tagColor(rnType: string): string {
  if (rnType === 'Text' || rnType === 'IsnText') return '#7a5bd6';
  if (rnType === 'Image' || rnType === 'ImageBackground') return '#b45309';
  if (rnType === 'TextInput') return '#0c7d54';
  if (rnType === 'ScrollView' || rnType === 'FlatList' || rnType === 'SectionList') return '#0F75BC';
  if (rnType.startsWith('Touchable') || rnType === 'Pressable' || rnType === 'Button') return '#c2410c';
  if (rnType === 'SafeAreaView' || rnType === 'KeyboardAvoidingView') return '#556170';
  return '#5c6370';
}

function TreeNode({ node, depth, selectedId, onSelect }: TreeNodeProps) {
  const [expanded, setExpanded] = useState(true);
  const [hovered, setHovered] = useState(false);
  const isSelected = node.id === selectedId;
  const hasChildren = node.children.length > 0;

  const handleToggle = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setExpanded(prev => !prev);
  }, []);

  const handleSelect = useCallback(() => {
    onSelect(node.id);
  }, [node.id, onSelect]);

  const textPreview = node.textContent
    ? node.textContent.length > 24
      ? node.textContent.slice(0, 24) + '…'
      : node.textContent
    : null;

  const rowBg = isSelected
    ? 'var(--color-brand-soft)'
    : hovered
      ? 'var(--color-bg-subtle)'
      : 'transparent';

  return (
    <>
      <div
        onClick={handleSelect}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          paddingLeft: depth * 14 + 8,
          paddingRight: 10,
          height: 26,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          background: rowBg,
          borderLeft: isSelected ? '2px solid var(--color-brand)' : '2px solid transparent',
          whiteSpace: 'nowrap',
          transition: 'background 0.08s ease',
        }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={handleToggle}
            aria-label={expanded ? 'Collapse' : 'Expand'}
            style={{
              width: 16,
              height: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: 'none',
              background: 'transparent',
              color: 'var(--color-text-subtle)',
              cursor: 'pointer',
              borderRadius: 3,
              padding: 0,
              flexShrink: 0,
            }}
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transform: expanded ? 'rotate(90deg)' : 'none',
                transition: 'transform 0.12s ease',
              }}
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        ) : (
          <span style={{ width: 16, flexShrink: 0 }} />
        )}

        <span
          aria-hidden="true"
          style={{
            width: 6,
            height: 6,
            borderRadius: 2,
            background: tagColor(node.rnType),
            flexShrink: 0,
          }}
        />

        <span
          style={{
            color: isSelected ? 'var(--color-brand)' : 'var(--color-text)',
            fontWeight: isSelected ? 600 : 400,
            fontSize: 12,
            fontFamily: 'var(--font-mono)',
            flexShrink: 0,
          }}
        >
          {node.originalName}
        </span>

        {textPreview && (
          <span
            style={{
              color: 'var(--color-text-subtle)',
              marginLeft: 2,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              fontSize: 11,
              fontFamily: 'var(--font-sans)',
              minWidth: 0,
            }}
          >
            “{textPreview}”
          </span>
        )}
      </div>

      {expanded &&
        hasChildren &&
        node.children.map(child => (
          <TreeNode
            key={child.id}
            node={child}
            depth={depth + 1}
            selectedId={selectedId}
            onSelect={onSelect}
          />
        ))}
    </>
  );
}

export default function TreePanel({ root, selectedId, onSelect }: TreePanelProps) {
  return (
    <nav
      className="tree-panel"
      style={{
        width: 260,
        minWidth: 260,
        borderRight: '1px solid var(--color-border)',
        overflowY: 'auto',
        height: '100%',
        background: 'var(--color-bg-muted)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          padding: '12px 16px 10px',
          fontWeight: 600,
          fontSize: 11,
          textTransform: 'uppercase',
          color: 'var(--color-text-muted)',
          letterSpacing: '0.06em',
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--color-bg-muted)',
          position: 'sticky',
          top: 0,
          zIndex: 1,
        }}
      >
        Component Tree
      </div>
      <div style={{ padding: '6px 0' }}>
        {root ? (
          <TreeNode
            node={root}
            depth={0}
            selectedId={selectedId}
            onSelect={onSelect}
          />
        ) : (
          <div
            style={{
              padding: 16,
              color: 'var(--color-text-subtle)',
              fontSize: 12,
            }}
          >
            No document loaded
          </div>
        )}
      </div>
    </nav>
  );
}
