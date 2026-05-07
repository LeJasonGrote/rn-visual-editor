const NATIVE_FONT_MAP: Record<string, { family: string; weight?: string; style?: string }> = {
  'SourceSansPro-Regular': { family: "'Source Sans 3', 'Source Sans Pro', sans-serif", weight: '400' },
  'SourceSansPro-SemiBold': { family: "'Source Sans 3', 'Source Sans Pro', sans-serif", weight: '600' },
  'SourceSansPro-Bold': { family: "'Source Sans 3', 'Source Sans Pro', sans-serif", weight: '700' },
  'SourceSansPro-Italic': { family: "'Source Sans 3', 'Source Sans Pro', sans-serif", weight: '400', style: 'italic' },
  'SourceSansPro-Light': { family: "'Source Sans 3', 'Source Sans Pro', sans-serif", weight: '300' },
};

function mapNativeFontToWeb(nativeFont: string): { family: string; weight?: string; style?: string } {
  return NATIVE_FONT_MAP[nativeFont] ?? { family: `${nativeFont}, sans-serif` };
}

const UNITLESS_PROPS = new Set([
  'flex', 'flexGrow', 'flexShrink', 'opacity', 'zIndex', 'fontWeight'
  // Note: lineHeight and letterSpacing are pixel values in RN but would be
  // treated as multipliers if unitless in CSS, so they need 'px' suffix
]);

export function rnPropertyToCSS(
  rnProp: string,
  value: string | number
): Array<{ cssProp: string; cssValue: string }> {
  const numVal = typeof value === 'number' && !UNITLESS_PROPS.has(rnProp)
    ? `${value}px` : String(value);

  switch (rnProp) {
    case 'paddingVertical':
      return [
        { cssProp: 'paddingTop', cssValue: numVal },
        { cssProp: 'paddingBottom', cssValue: numVal }
      ];
    case 'paddingHorizontal':
      return [
        { cssProp: 'paddingLeft', cssValue: numVal },
        { cssProp: 'paddingRight', cssValue: numVal }
      ];
    case 'marginVertical':
      return [
        { cssProp: 'marginTop', cssValue: numVal },
        { cssProp: 'marginBottom', cssValue: numVal }
      ];
    case 'marginHorizontal':
      return [
        { cssProp: 'marginLeft', cssValue: numVal },
        { cssProp: 'marginRight', cssValue: numVal }
      ];
    case 'elevation': {
      const e = Number(value);
      return [{ cssProp: 'boxShadow', cssValue: `0 ${e}px ${e * 2}px rgba(0,0,0,0.25)` }];
    }
    case 'textAlignVertical':
      return []; // No CSS equivalent
    case 'shadowOffset':
      return []; // Handled as part of composite shadow
    case 'shadowColor':
    case 'shadowOpacity':
    case 'shadowRadius':
      return []; // These compose into boxShadow, handled separately
    case 'resizeMode':
      return [{ cssProp: 'objectFit', cssValue: value === 'contain' ? 'contain' : 'cover' }];
    case 'textDecorationLine':
      return [{ cssProp: 'textDecoration', cssValue: String(value) }];
    case 'fontFamily': {
      const webFont = mapNativeFontToWeb(String(value));
      return [{ cssProp: 'fontFamily', cssValue: webFont.family }]
        .concat(webFont.weight ? [{ cssProp: 'fontWeight', cssValue: webFont.weight }] : [])
        .concat(webFont.style ? [{ cssProp: 'fontStyle', cssValue: webFont.style }] : []);
    }
    default:
      return [{ cssProp: rnProp, cssValue: numVal }];
  }
}

// Convert camelCase RN property to kebab-case CSS property
export function camelToKebab(str: string): string {
  return str.replace(/[A-Z]/g, m => '-' + m.toLowerCase());
}
