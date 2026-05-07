import type {
  IRNode,
  IRDocument,
  StyleReference,
  ResolvedStyleProperty,
  StyleOrigin,
} from '../types/ir';
import { classesMap } from '../resolver/classes-map';
import { siteColorsMap } from '../resolver/site-colors-map';
import { rnPropertyToCSS } from '../resolver/rn-to-css';

// ---------------------------------------------------------------------------
// IsnText preset mapping
// ---------------------------------------------------------------------------

const ISN_TEXT_PRESETS: Record<string, string[]> = {
  'HEADLINE': ['textColorBlack', 'textBold', 'textSize32', 'lineHeight40', 'fontFamilySansBold'],
  'HEADLINE_REGULAR': ['textColorBlack', 'textRegular', 'textSize32', 'lineHeight32', 'fontFamilySansRegular'],
  'TITLE_BOLD': ['textColorBlack', 'textBold', 'textSize24', 'lineHeight32', 'fontFamilySansBold'],
  'TITLE_SEMI_BOLD': ['textColorBlack', 'textSemiBold', 'textSize24', 'lineHeight32', 'fontFamilySansSemiBold'],
  'TITLE_SEMI_BOLD16': ['textColorBlack', 'textSemiBold', 'textSize16', 'lineHeight32', 'fontFamilySansSemiBold'],
  'TITLE_REGULAR16': ['textColorBlack', 'textRegular', 'textSize16', 'lineHeight24', 'fontFamilySansRegular', 'textWeight600'],
  'TITLE_REGULAR': ['textColorBlack', 'textRegular', 'textSize24', 'lineHeight32', 'fontFamilySansRegular', 'textWeight600'],
  'TITLE': ['textColorBlack', 'textSemiBold', 'textSize24', 'lineHeight32', 'fontFamilySansSemiBold'],
  'TITLE_LOGIN': ['textColorBlack', 'textWeight400', 'textSize32', 'lineHeight32', 'fontFamilySansRegular'],
  'SUB_TITLE': ['textColorBlack', 'textBold', 'textSize18', 'lineHeight24', 'fontFamilySansBold'],
  'SUB_TITLE_SEMI_BOLD': ['textColorBlack', 'textSemiBold', 'textSize18', 'lineHeight24', 'fontFamilySansSemiBold'],
  'SUB_TITLE_REGULAR': ['textColorBlack', 'textSize18', 'lineHeight24', 'fontFamilySansRegular'],
  'BODY_REGULAR': ['textColorDarkerGrey', 'textRegular', 'textSize14', 'lineHeight24', 'fontFamilySansRegular'],
  'BODY_SEMI_BOLD': ['textColorDarkerGrey', 'textSemiBold', 'textSize14', 'lineHeight24', 'fontFamilySansRegular'],
  'BODY_BOLD': ['textColorDarkerGrey', 'textBold', 'textSize14', 'lineHeight24', 'fontFamilySansBold'],
  'SUB_BODY_REGULAR': ['textColorDarkerGrey', 'textRegular', 'textSize12', 'lineHeight16', 'fontFamilySansRegular'],
  'SUB_BODY_SEMI_BOLD': ['textColorDarkerGrey', 'textSemiBold', 'textSize12', 'lineHeight16', 'fontFamilySansSemiBold'],
  'LABEL_BOLD': ['textColorMediumGrey', 'textBold', 'textSize12', 'lineHeight16', 'fontFamilySansBold'],
  'LABEL_SEMI_BOLD': ['textColorMediumGrey', 'textSemiBold', 'textSize12', 'lineHeight16', 'fontFamilySansSemiBold'],
  'LABEL_REGULAR_ITALIC': ['textColorDarkGrey', 'textItalic', 'textSize14', 'lineHeight24', 'fontFamilySansRegularItalic'],
  'LABEL_REGULAR': ['textColorDarkGrey', 'textSemiBold', 'textSize12', 'lineHeight16', 'fontFamilySansRegular'],
  'LABEL_BODY': ['textColorDarkGrey', 'textSemiBold', 'textSize14', 'lineHeight20', 'fontFamilySansSemiBold'],
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Resolve all RN properties in a class-map entry and return
 * ResolvedStyleProperty items.
 */
function resolveClassEntry(
  className: string,
  arrayIndex: number,
  origin: StyleOrigin,
): ResolvedStyleProperty[] {
  const classObj = classesMap[className];
  if (!classObj) return [];

  const results: ResolvedStyleProperty[] = [];
  for (const [rnProp, rnVal] of Object.entries(classObj)) {
    const cssEntries = rnPropertyToCSS(rnProp, rnVal);
    for (const { cssProp, cssValue } of cssEntries) {
      results.push({
        cssProperty: cssProp,
        cssValue,
        rnProperty: rnProp,
        rnValue: rnVal,
        origin,
        arrayIndex,
      });
    }
  }
  return results;
}

function resolveInlineValue(value: unknown): string | number {
  if (typeof value === 'string') {
    const siteColorMatch = /^siteColors\.([A-Za-z0-9_]+)$/.exec(value);
    if (siteColorMatch) {
      return siteColorsMap[siteColorMatch[1]] ?? value;
    }
  }
  return value as string | number;
}

/**
 * Resolve a single StyleReference into an array of ResolvedStyleProperty.
 * `arrayIndex` is the position of this ref within node.styleRefs.
 */
function resolveStyleRef(
  ref: StyleReference,
  arrayIndex: number,
): ResolvedStyleProperty[] {
  switch (ref.type) {
    case 'member-expression': {
      if (ref.object === 'classes') {
        return resolveClassEntry(ref.property, arrayIndex, {
          type: 'class-ref',
          classKey: ref.property,
          objectPath: ref.raw,
        });
      }

      if (ref.object === 'siteColors') {
        const colorValue = siteColorsMap[ref.property];
        if (colorValue) {
          return [{
            cssProperty: 'color',
            cssValue: colorValue,
            rnProperty: 'color',
            rnValue: colorValue,
            origin: {
              type: 'color-ref',
              colorKey: ref.property,
              objectPath: ref.raw,
            },
            arrayIndex,
          }];
        }
        return [];
      }

      return [];
    }

    case 'inline-object': {
      const results: ResolvedStyleProperty[] = [];
      for (const [rnProp, rnVal] of Object.entries(ref.properties)) {
        const resolvedValue = resolveInlineValue(rnVal);
        const cssEntries = rnPropertyToCSS(rnProp, resolvedValue);
        for (const { cssProp, cssValue } of cssEntries) {
          results.push({
            cssProperty: cssProp,
            cssValue,
            rnProperty: rnProp,
            rnValue: resolvedValue,
            origin: {
              type: 'inline',
              raw: ref.raw,
            },
            arrayIndex,
          });
        }
      }
      return results;
    }

    case 'conditional': {
      // For visual editing purposes we resolve the truthy branch.
      return resolveStyleRef(ref.trueRef, arrayIndex);
    }

    case 'unresolvable':
      return [];

    default:
      return [];
  }
}

/**
 * Build the `computed` map from an ordered list of resolved properties.
 * Later entries override earlier ones for the same CSS property (last wins).
 */
function buildComputed(
  properties: ResolvedStyleProperty[],
): Record<string, string> {
  const computed: Record<string, string> = {};
  for (const prop of properties) {
    computed[prop.cssProperty] = prop.cssValue;
  }
  return computed;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Resolve styles for a single IRNode, mutating `node.styles` in place.
 *
 * Resolution order:
 * 1. IsnText preset classes (if applicable)
 * 2. Each StyleReference in node.styleRefs, in order
 *
 * The `computed` map is rebuilt so that later properties override earlier
 * ones for the same CSS property name.
 */
export function resolveNodeStyles(node: IRNode): void {
  const allProperties: ResolvedStyleProperty[] = [];

  // 1. IsnText preset resolution
  if (node.rnType === 'IsnText' && typeof node.props.type === 'string') {
    const presetKey = node.props.type;
    const presetClasses = ISN_TEXT_PRESETS[presetKey];
    if (presetClasses) {
      for (const className of presetClasses) {
        const resolved = resolveClassEntry(className, -1, {
          type: 'class-ref',
          classKey: className,
          objectPath: `classes.${className}`,
        });
        allProperties.push(...resolved);
      }
    }
  }

  // 2. Walk each styleRef in order
  for (let i = 0; i < node.styleRefs.length; i++) {
    const ref = node.styleRefs[i];
    const resolved = resolveStyleRef(ref, i);
    allProperties.push(...resolved);
  }

  // 3. Build computed map (last wins)
  const computed = buildComputed(allProperties);

  // Mutate in place
  node.styles.properties = allProperties;
  node.styles.computed = computed;
}

/**
 * Recursively resolve styles for every node in the IR document tree.
 */
export function resolveAllStyles(doc: IRDocument): void {
  function walk(node: IRNode): void {
    resolveNodeStyles(node);
    for (const child of node.children) {
      walk(child);
    }
    if (node.inlineSegments) {
      for (const seg of node.inlineSegments) {
        if (seg.type === 'node') {
          walk(seg.node);
        }
      }
    }
  }
  walk(doc.root);
}
