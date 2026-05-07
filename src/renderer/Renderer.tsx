import React from 'react';
import type { IRNode, RNComponentType } from '../types/ir';
import './base-styles.css';

interface RendererProps {
  node: IRNode;
  selectedId: string | null;
  hoveredId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

const NUMERIC_CSS_PROPERTIES = new Set([
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'top', 'right', 'bottom', 'left',
  'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
  'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'borderWidth', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
  'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius',
  'borderBottomLeftRadius', 'borderBottomRightRadius',
  'fontSize', 'gap', 'rowGap', 'columnGap', 'flexBasis',
  'inset', 'outlineWidth', 'outlineOffset',
]);

function cssToReactStyle(
  computed: Record<string, string>,
): React.CSSProperties {
  const style: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(computed)) {
    if (NUMERIC_CSS_PROPERTIES.has(key)) {
      const match = /^(-?\d+(?:\.\d+)?)px$/.exec(value);
      if (match) {
        style[key] = parseFloat(match[1]);
        continue;
      }
    }
    style[key] = value;
  }
  return style as React.CSSProperties;
}

function getDataAttributes(rnType: RNComponentType): Record<string, string> {
  switch (rnType) {
    case 'View':
    case 'Unknown':
      return { 'data-rn-view': '' };
    case 'Text':
    case 'IsnText':
      return { 'data-rn-text': '' };
    case 'ScrollView':
      return { 'data-rn-view': '', 'data-rn-scrollview': '' };
    case 'SafeAreaView':
      return { 'data-rn-view': '', 'data-rn-safearea': '' };
    case 'TouchableOpacity':
    case 'Pressable':
      return { 'data-rn-view': '', 'data-rn-touchable': '' };
    case 'TextInput':
    case 'Divider':
    case 'Image':
      return {};
    default:
      return {};
  }
}

// ---------------------------------------------------------------------------
// ISN component styles — scoped to iOS rendering
// Derived from the actual component source code + classes.tsx + Theme.tsx
// ---------------------------------------------------------------------------

const ISN_BLUE = '#0F75BC';
const ISN_LIGHTER_GREY = '#D5D5D5';
const ISN_DARKER_GREY = '#454545';

// TextField / PasswordField (isFocused=true branch on iOS)
const textFieldContainerStyle: React.CSSProperties = {
  borderRadius: 5,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: ISN_LIGHTER_GREY,
  padding: 12,
  width: '100%',
  boxSizing: 'border-box',
};

const textFieldLabelStyle: React.CSSProperties = {
  color: '#252525',
  fontWeight: 400,
  fontSize: 14,
  lineHeight: '24px',
  fontFamily: "'Source Sans 3', 'Source Sans Pro', system-ui, sans-serif",
  display: 'block',
  marginBottom: 2,
};

const textFieldInputStyle: React.CSSProperties = {
  border: 'none',
  outline: 'none',
  padding: 0,
  fontWeight: 600,
  fontSize: 14,
  color: ISN_DARKER_GREY,
  fontFamily: "'Source Sans 3', 'Source Sans Pro', system-ui, sans-serif",
  width: '100%',
  background: 'transparent',
  lineHeight: '20px',
};

// IsnButton styles derived from IsnButton.tsx + classes
function getIsnButtonStyles(buttonType?: string): {
  container: React.CSSProperties;
  label: React.CSSProperties;
} {
  const baseContainer: React.CSSProperties = {
    width: '100%',
    height: 48,
    borderRadius: 5,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    boxSizing: 'border-box',
  };

  const baseLabel: React.CSSProperties = {
    fontWeight: 700,
    fontSize: 14,
    textTransform: 'uppercase',
    letterSpacing: 1,
    fontFamily: "'Source Sans 3', 'Source Sans Pro', system-ui, sans-serif",
    textAlign: 'center',
    width: '100%',
  };

  switch (buttonType) {
    case 'outline':
      return {
        container: {
          ...baseContainer,
          backgroundColor: '#fff',
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: ISN_BLUE,
        },
        label: { ...baseLabel, color: ISN_BLUE },
      };
    case 'outline_blue':
      return {
        container: {
          ...baseContainer,
          backgroundColor: ISN_BLUE,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: ISN_BLUE,
        },
        label: { ...baseLabel, color: '#fff' },
      };
    case 'link':
      return {
        container: {
          ...baseContainer,
          backgroundColor: 'transparent',
          height: 'auto' as unknown as number,
        },
        label: { ...baseLabel, color: ISN_BLUE, letterSpacing: 0, textTransform: 'none' },
      };
    case 'solid':
    default:
      return {
        container: { ...baseContainer, backgroundColor: ISN_BLUE },
        label: { ...baseLabel, color: '#fff' },
      };
  }
}

// AppleButton — matches @invertase/react-native-apple-authentication iOS rendering
const appleButtonStyle: React.CSSProperties = {
  width: '100%',
  height: 45,
  borderRadius: 5,
  backgroundColor: '#000',
  display: 'flex',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  gap: 8,
};

const appleButtonLabelStyle: React.CSSProperties = {
  color: '#fff',
  fontWeight: 500,
  fontSize: 17,
  fontFamily: "system-ui, -apple-system, 'SF Pro Display', sans-serif",
  letterSpacing: -0.2,
};

// Google sign-in button
const googleButtonStyle: React.CSSProperties = {
  width: '100%',
  height: 48,
  borderRadius: 5,
  backgroundColor: '#4285F4',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const googleButtonLabelStyle: React.CSSProperties = {
  color: '#fff',
  fontWeight: 600,
  fontSize: 14,
};

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------

function Renderer({
  node,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: RendererProps): React.ReactElement {
  const merged: Record<string, string> = { ...node.styles.computed };
  if (node.edits?.changes) {
    for (const [prop, value] of Object.entries(node.edits.changes)) {
      if (value === null) {
        delete merged[prop];
      } else {
        merged[prop] = value;
      }
    }
  }

  const baseStyle = cssToReactStyle(merged);
  const isHorizontalScrollView = node.rnType === 'ScrollView' && node.props.horizontal === true;
  const style = isHorizontalScrollView
    ? {
      ...baseStyle,
      display: 'flex',
      flexDirection: 'row' as const,
      overflowX: 'auto' as const,
      overflowY: 'hidden' as const,
      flexShrink: 0,
    }
    : baseStyle;
  const dataAttrs = getDataAttributes(node.rnType);

  const isSelected = node.id === selectedId;
  const isHovered = node.id === hoveredId && !isSelected;
  const className = isSelected
    ? 'editor-selected'
    : isHovered
      ? 'editor-hovered'
      : undefined;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(node.id);
  };
  const handleMouseEnter = (e: React.MouseEvent) => {
    e.stopPropagation();
    onHover(node.id);
  };
  const handleMouseLeave = (e: React.MouseEvent) => {
    e.stopPropagation();
    onHover(null);
  };

  const commonProps = {
    ...dataAttrs,
    className,
    style,
    onClick: handleClick,
    onMouseEnter: handleMouseEnter,
    onMouseLeave: handleMouseLeave,
    'data-node-id': node.id,
  };

  const renderedChildren = node.children.map((child) => (
    <Renderer
      key={child.id}
      node={child}
      selectedId={selectedId}
      hoveredId={hoveredId}
      onSelect={onSelect}
      onHover={onHover}
    />
  ));

  const componentName = node.props.componentName as string | undefined;

  switch (node.rnType) {
    case 'Text':
    case 'IsnText':
      if (node.inlineSegments && node.inlineSegments.length > 0) {
        return (
          <span {...commonProps}>
            {node.inlineSegments.map((seg, i) =>
              seg.type === 'text' ? (
                <span key={i}>{seg.value}</span>
              ) : (
                <Renderer
                  key={seg.node.id}
                  node={seg.node}
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  onSelect={onSelect}
                  onHover={onHover}
                />
              )
            )}
          </span>
        );
      }
      return (
        <span {...commonProps}>
          {node.textContent}
          {renderedChildren}
        </span>
      );

    // TextField and PasswordField render as compound components
    // matching the isFocused=true branch on iOS
    case 'TextInput': {
      const label =
        (node.props.label as string | undefined) ??
        (node.props.placeholder as string | undefined) ??
        '';
      const isPassword = node.originalName === 'PasswordField';

      return (
        <div
          {...commonProps}
          data-rn-view=""
          style={{ ...textFieldContainerStyle, ...style }}
        >
          <span style={textFieldLabelStyle}>{label}</span>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              type={isPassword ? 'password' : 'text'}
              placeholder="- - -"
              readOnly
              style={textFieldInputStyle}
            />
            {isPassword && (
              <span
                style={{
                  color: ISN_BLUE,
                  fontWeight: 600,
                  fontSize: 14,
                  position: 'absolute',
                  right: 0,
                  cursor: 'pointer',
                  letterSpacing: 0.5,
                }}
              >
                SHOW
              </span>
            )}
          </div>
        </div>
      );
    }

    case 'Image': {
      const source = node.props.source;
      const imageSrc = typeof source === 'string' && source !== '{dynamic}' && source !== '{object}' && source !== '{expression}' && source !== '{require(...)}'
        ? source
        : null;
      return (
        <div
          {...commonProps}
          style={{
            ...style,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: (style.backgroundColor as string) ?? '#e0e0e0',
            overflow: 'hidden',
          }}
        >
          {imageSrc ? (
            <img
              src={imageSrc}
              alt=""
              style={{
                width: '100%',
                height: '100%',
                objectFit: (node.props.resizeMode as string | undefined) === 'contain' ? 'contain' : 'cover',
                display: 'block',
              }}
            />
          ) : (
            <span style={{ color: '#999', fontSize: 12, userSelect: 'none' }}>Image</span>
          )}
        </div>
      );
    }

    case 'Divider':
      return <hr {...commonProps} />;

    case 'TouchableOpacity':
    case 'Pressable': {
      const label = node.props.label as string | undefined;
      const buttonType = node.props.buttonType as string | undefined;

      // IsnButton — full compound rendering
      if (componentName === 'IsnButton') {
        const btnStyles = getIsnButtonStyles(buttonType);
        return (
          <div
            {...commonProps}
            style={{ ...btnStyles.container, ...style }}
          >
            {label ? <span style={btnStyles.label}>{label}</span> : null}
            {renderedChildren}
          </div>
        );
      }

      // AppleButton — iOS native appearance
      if (componentName === 'AppleButton') {
        return (
          <div {...commonProps} style={{ ...appleButtonStyle, ...style }}>
            {/* Apple logo */}
            <svg width="16" height="19" viewBox="0 0 16 19" fill="none" style={{ flexShrink: 0 }}>
              <path
                d="M13.2 10.07c-.02-2.12 1.73-3.13 1.81-3.18-1-1.44-2.53-1.64-3.07-1.66-1.3-.13-2.55.77-3.21.77-.66 0-1.69-.75-2.77-.73-1.43.02-2.75.83-3.49 2.11-1.49 2.58-.38 6.4 1.07 8.5.71 1.03 1.56 2.18 2.67 2.14 1.07-.04 1.48-.7 2.77-.7 1.3 0 1.66.7 2.78.67 1.15-.02 1.88-1.05 2.58-2.08.82-1.19 1.15-2.35 1.17-2.41-.03-.01-2.24-.86-2.27-3.41h-.04zM11.12 3.72c.59-.71.99-1.71.88-2.7-.85.03-1.88.56-2.49 1.27-.55.64-1.03 1.65-.9 2.63.95.07 1.91-.48 2.51-1.2z"
                fill="white"
              />
            </svg>
            <span style={appleButtonLabelStyle}>Sign in with Apple</span>
          </div>
        );
      }

      // GoogleSigninButton
      if (componentName === 'GoogleSigninButton') {
        return (
          <div {...commonProps} style={{ ...googleButtonStyle, ...style }}>
            <span style={googleButtonLabelStyle}>Sign in with Google</span>
          </div>
        );
      }

      // Generic touchable
      return (
        <div {...commonProps}>
          {label && !renderedChildren.length ? (
            <span style={{ textAlign: 'center', width: '100%' }}>{label}</span>
          ) : null}
          {renderedChildren}
        </div>
      );
    }

    default:
      return <div {...commonProps}>{renderedChildren}</div>;
  }
}

export default Renderer;
