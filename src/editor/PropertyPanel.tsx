import React, { useState, useCallback, useMemo } from 'react';
import type { IRNode } from '../types/ir';

interface PropertyPanelProps {
  node: IRNode | null;
  onStyleChange: (nodeId: string, property: string, value: string) => void;
}

function getMergedStyles(node: IRNode): Record<string, string> {
  const base = { ...node.styles.computed };
  if (node.edits?.changes) {
    for (const [k, v] of Object.entries(node.edits.changes)) {
      if (v === null) delete base[k];
      else base[k] = v;
    }
  }
  return base;
}

function parseNumericValue(val: string | undefined): string {
  if (!val) return '';
  return val.replace('px', '');
}

// Normalize any CSS color string to a hex (#rrggbb) value, or null when
// the value can't be represented by the native <input type="color">.
function toHexSwatch(value: string | undefined): string {
  if (!value) return '#000000';
  const v = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(v)) {
    const [, r, g, b] = v.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i)!;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  // rgb / rgba / named — defer to the browser: create a temporary element
  // and read its computed color. Safe in a React render because we only
  // touch the element synchronously and discard it.
  try {
    const probe = document.createElement('div');
    probe.style.color = v;
    document.body.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    document.body.removeChild(probe);
    const m = computed.match(/\d+(\.\d+)?/g);
    if (m && m.length >= 3) {
      const [r, g, b] = m.map(n => Math.max(0, Math.min(255, Math.round(Number(n)))));
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }
  } catch {
    // ignore
  }
  return '#000000';
}

// ─── Section Components ───

interface SectionProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

function Section({ title, children, defaultOpen = true }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="pp-section">
      <button
        type="button"
        className="pp-section__header"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <svg
          className={`pp-section__chevron ${open ? 'pp-section__chevron--open' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
        {title}
      </button>
      {open && <div className="pp-section__body">{children}</div>}
    </div>
  );
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: 'text' | 'number' | 'color' | 'select';
  options?: string[];
  placeholder?: string;
  suffix?: string;
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  options,
  placeholder,
  suffix,
}: FieldProps) {
  if (type === 'select' && options) {
    return (
      <div className="pp-field">
        <label className="pp-field__label" title={label}>{label}</label>
        <div className="pp-field__control">
          <select
            className="ed-select"
            value={value || ''}
            onChange={e => onChange(e.target.value)}
          >
            <option value="">—</option>
            {options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      </div>
    );
  }

  if (type === 'color') {
    const hex = toHexSwatch(value);
    return (
      <div className="pp-field">
        <label className="pp-field__label" title={label}>{label}</label>
        <div className="pp-field__control">
          <div className="ed-color" style={{ ['--swatch' as any]: value || 'transparent' }}>
            <label className="ed-color__swatch" aria-label={`Pick ${label}`}>
              <input
                type="color"
                value={hex}
                onChange={e => onChange(e.target.value)}
              />
            </label>
            <input
              type="text"
              className="ed-color__hex"
              value={value || ''}
              onChange={e => onChange(e.target.value)}
              placeholder="#000000"
              spellCheck={false}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pp-field">
      <label className="pp-field__label" title={label}>{label}</label>
      <div className="pp-field__control" style={{ position: 'relative' }}>
        <input
          type={type}
          className="ed-input ed-input--mono"
          value={value || ''}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          spellCheck={false}
          style={suffix ? { paddingRight: 28 } : undefined}
        />
        {suffix && (
          <span
            style={{
              position: 'absolute',
              right: 10,
              fontSize: 11,
              color: 'var(--color-text-subtle)',
              pointerEvents: 'none',
              fontFamily: 'var(--font-mono)',
            }}
          >
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Box Model Visual ───

function BoxModelVisual({
  margin,
  padding,
  onChange,
}: {
  margin: { top: string; right: string; bottom: string; left: string };
  padding: { top: string; right: string; bottom: string; left: string };
  onChange: (prop: string, val: string) => void;
}) {
  const boxInput = (value: string, prop: string) => (
    <input
      type="text"
      value={parseNumericValue(value)}
      onChange={e => {
        const v = e.target.value;
        const numVal = parseFloat(v);
        if (!isNaN(numVal)) onChange(prop, `${numVal}px`);
        else if (v === '' || v === 'auto') onChange(prop, v || '0px');
      }}
      aria-label={prop}
      style={{
        width: 40,
        height: 22,
        textAlign: 'center',
        fontSize: 11,
        border: '1px solid transparent',
        background: 'transparent',
        borderRadius: 4,
        fontFamily: 'var(--font-mono)',
        outline: 'none',
        color: 'var(--color-text)',
      }}
      onFocus={e => {
        e.currentTarget.style.background = 'var(--color-bg)';
        e.currentTarget.style.borderColor = 'var(--color-border-focus)';
        e.currentTarget.style.boxShadow = 'var(--ring)';
      }}
      onBlur={e => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.borderColor = 'transparent';
        e.currentTarget.style.boxShadow = 'none';
      }}
    />
  );

  const layerStyle: React.CSSProperties = {
    position: 'relative',
    borderRadius: 6,
    padding: '20px 16px',
  };
  const labelStyle: React.CSSProperties = {
    position: 'absolute',
    top: 4,
    left: 8,
    fontSize: 9,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  };
  const rowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  };

  return (
    <div
      style={{
        ...layerStyle,
        background: '#FFF1DF',
        border: '1px dashed #F0B27A',
      }}
    >
      <div style={{ ...labelStyle, color: '#A15C07' }}>margin</div>

      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 2 }}>
        {boxInput(margin.top, 'marginTop')}
      </div>

      <div style={rowStyle}>
        {boxInput(margin.left, 'marginLeft')}

        <div
          style={{
            ...layerStyle,
            flex: 1,
            margin: '0 4px',
            background: '#E5F4EA',
            border: '1px dashed #7BC59A',
          }}
        >
          <div style={{ ...labelStyle, color: '#0F6B34' }}>padding</div>

          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 2 }}>
            {boxInput(padding.top, 'paddingTop')}
          </div>

          <div style={rowStyle}>
            {boxInput(padding.left, 'paddingLeft')}
            <div
              style={{
                flex: 1,
                minHeight: 22,
                margin: '0 4px',
                borderRadius: 4,
                background: '#DAE8FC',
                border: '1px solid #B8CEE8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0a507f',
                fontSize: 10,
                fontWeight: 600,
                letterSpacing: '0.04em',
              }}
            >
              CONTENT
            </div>
            {boxInput(padding.right, 'paddingRight')}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 2 }}>
            {boxInput(padding.bottom, 'paddingBottom')}
          </div>
        </div>

        {boxInput(margin.right, 'marginRight')}
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 2 }}>
        {boxInput(margin.bottom, 'marginBottom')}
      </div>
    </div>
  );
}

// ─── Main Panel ───

export default function PropertyPanel({ node, onStyleChange }: PropertyPanelProps) {
  const handleChange = useCallback(
    (prop: string, value: string) => {
      if (!node) return;
      onStyleChange(node.id, prop, value);
    },
    [node, onStyleChange]
  );

  const styles = useMemo(() => (node ? getMergedStyles(node) : {}), [node]);

  if (!node) {
    return (
      <aside
        className="property-panel"
        style={{
          width: 320,
          minWidth: 320,
          borderLeft: '1px solid var(--color-border)',
          background: 'var(--color-bg)',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--color-text-subtle)',
          fontSize: 13,
          padding: 24,
          textAlign: 'center',
        }}
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ opacity: 0.4, marginBottom: 12 }}
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <line x1="9" y1="3" x2="9" y2="21" />
        </svg>
        <div style={{ color: 'var(--color-text-muted)', fontWeight: 500 }}>
          No element selected
        </div>
        <div style={{ marginTop: 4, fontSize: 12 }}>
          Click a node in the canvas or tree to edit its styles.
        </div>
      </aside>
    );
  }

  const s = styles;
  const isText = node.rnType === 'Text' || node.rnType === 'IsnText';

  return (
    <aside
      className="property-panel"
      style={{
        width: 320,
        minWidth: 320,
        borderLeft: '1px solid var(--color-border)',
        overflowY: 'auto',
        background: 'var(--color-bg)',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Element Info */}
      <header
        style={{
          padding: '14px 16px',
          borderBottom: '1px solid var(--color-border)',
          background: 'var(--color-bg-muted)',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--color-text)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 18,
              height: 18,
              borderRadius: 4,
              background: 'var(--color-brand-soft)',
              color: 'var(--color-brand)',
              fontSize: 10,
              fontWeight: 700,
            }}
          >
            {node.originalName.charAt(0).toUpperCase()}
          </span>
          {node.originalName}
        </div>
        <div
          style={{
            fontSize: 11,
            color: 'var(--color-text-subtle)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          {node.rnType} → &lt;{node.htmlTag}&gt;
        </div>
      </header>

      <div style={{ padding: '4px 16px 24px' }}>
        {/* Layout */}
        <Section title="Layout">
          <Field
            label="direction"
            value={s.flexDirection || ''}
            onChange={v => handleChange('flexDirection', v)}
            type="select"
            options={['column', 'row', 'column-reverse', 'row-reverse']}
          />
          <Field
            label="justify"
            value={s.justifyContent || ''}
            onChange={v => handleChange('justifyContent', v)}
            type="select"
            options={['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly']}
          />
          <Field
            label="align"
            value={s.alignItems || ''}
            onChange={v => handleChange('alignItems', v)}
            type="select"
            options={['stretch', 'flex-start', 'center', 'flex-end', 'baseline']}
          />
          <Field label="flex" value={s.flex || ''} onChange={v => handleChange('flex', v)} />
          <Field
            label="gap"
            value={parseNumericValue(s.gap)}
            onChange={v => handleChange('gap', `${v}px`)}
            suffix="px"
            type="number"
          />
          <Field
            label="wrap"
            value={s.flexWrap || ''}
            onChange={v => handleChange('flexWrap', v)}
            type="select"
            options={['nowrap', 'wrap']}
          />
        </Section>

        {/* Spacing */}
        <Section title="Spacing">
          <BoxModelVisual
            margin={{
              top: s.marginTop || '0',
              right: s.marginRight || '0',
              bottom: s.marginBottom || '0',
              left: s.marginLeft || '0',
            }}
            padding={{
              top: s.paddingTop || '0',
              right: s.paddingRight || '0',
              bottom: s.paddingBottom || '0',
              left: s.paddingLeft || '0',
            }}
            onChange={handleChange}
          />
        </Section>

        {/* Size */}
        <Section title="Size">
          <Field label="width" value={s.width || ''} onChange={v => handleChange('width', v)} placeholder="auto" />
          <Field label="height" value={s.height || ''} onChange={v => handleChange('height', v)} placeholder="auto" />
        </Section>

        {/* Typography (Text nodes only) */}
        {isText && (
          <Section title="Typography">
            <Field
              label="font size"
              value={parseNumericValue(s.fontSize)}
              onChange={v => handleChange('fontSize', `${v}px`)}
              type="number"
              suffix="px"
            />
            <Field
              label="weight"
              value={s.fontWeight || ''}
              onChange={v => handleChange('fontWeight', v)}
              type="select"
              options={['normal', 'bold', '100', '200', '300', '400', '500', '600', '700', '800', '900']}
            />
            <Field
              label="color"
              value={s.color || ''}
              onChange={v => handleChange('color', v)}
              type="color"
            />
            <Field
              label="align"
              value={s.textAlign || ''}
              onChange={v => handleChange('textAlign', v)}
              type="select"
              options={['left', 'center', 'right', 'justify']}
            />
          </Section>
        )}

        {/* Background */}
        <Section title="Background">
          <Field
            label="fill"
            value={s.backgroundColor || ''}
            onChange={v => handleChange('backgroundColor', v)}
            type="color"
          />
        </Section>

        {/* Border */}
        <Section title="Border">
          <Field
            label="radius"
            value={parseNumericValue(s.borderRadius)}
            onChange={v => handleChange('borderRadius', `${v}px`)}
            type="number"
            suffix="px"
          />
          <Field
            label="width"
            value={parseNumericValue(s.borderWidth)}
            onChange={v => handleChange('borderWidth', `${v}px`)}
            type="number"
            suffix="px"
          />
          <Field
            label="color"
            value={s.borderColor || ''}
            onChange={v => handleChange('borderColor', v)}
            type="color"
          />
        </Section>
      </div>
    </aside>
  );
}
