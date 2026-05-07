/**
 * extract-component-tree.ts
 *
 * Walks a Babel JSX AST and builds an IRNode tree representing the
 * React Native component hierarchy. Each JSXElement becomes an IRNode
 * with its component type, HTML tag mapping, style references, props,
 * children, and source location metadata.
 */

import * as t from '@babel/types';
import type { IRNode, RNComponentType, HtmlTag, SourceLocation, ResolvedStyles, InlineSegment } from '../types/ir.ts';
import { extractStyleRefs } from './extract-style-refs.ts';

// ---------------------------------------------------------------------------
// Node ID generation
// ---------------------------------------------------------------------------

let nodeCounter = 0;

export function resetNodeCounter(): void {
  nodeCounter = 0;
}

function generateId(): string {
  return `node_${nodeCounter++}`;
}

// ---------------------------------------------------------------------------
// Component type and HTML tag mapping
// ---------------------------------------------------------------------------

/** Map React Native component names to canonical RNComponentType values. */
const RN_TYPE_MAP: Record<string, RNComponentType> = {
  View: 'View',
  Text: 'Text',
  Image: 'Image',
  ScrollView: 'ScrollView',
  SafeAreaView: 'SafeAreaView',
  TouchableOpacity: 'TouchableOpacity',
  Pressable: 'Pressable',
  TextInput: 'TextInput',
  IsnText: 'IsnText',
  Divider: 'Divider',
  // Aliases -- mapped to the closest semantic equivalent
  KeyboardAvoidingView: 'View',
  FlatList: 'ScrollView',
  SectionList: 'ScrollView',
  ActivityIndicator: 'View',
  StatusBar: 'View',
  Modal: 'View',
  // Common wrappers treated as View
  LinearGradient: 'View',
  Animated: 'View',
  // Custom ISN components treated as closest RN equivalent
  IsnButton: 'TouchableOpacity',
  TextField: 'TextInput',
  PasswordField: 'TextInput',
  Dropdown: 'View',
  // Third-party components
  AppleButton: 'TouchableOpacity',
  GoogleSigninButton: 'TouchableOpacity',
};

/** Map RNComponentType to the HTML tag used for web preview rendering. */
const HTML_TAG_MAP: Record<RNComponentType, HtmlTag> = {
  View: 'div',
  Text: 'span',
  Image: 'img',
  ScrollView: 'div',
  SafeAreaView: 'div',
  TouchableOpacity: 'div',
  Pressable: 'div',
  TextInput: 'input',
  IsnText: 'span',
  Divider: 'hr',
  Unknown: 'div',
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolve the element name from a JSXOpeningElement's name node. */
function getElementName(nameNode: t.JSXOpeningElement['name']): string {
  if (t.isJSXIdentifier(nameNode)) {
    return nameNode.name;
  }
  if (t.isJSXMemberExpression(nameNode)) {
    // e.g. Animated.View -> "Animated.View"
    return `${getElementName(nameNode.object)}.${nameNode.property.name}`;
  }
  if (t.isJSXNamespacedName(nameNode)) {
    return `${nameNode.namespace.name}:${nameNode.name.name}`;
  }
  return 'Unknown';
}

/** Determine the RNComponentType for a given element name. */
function resolveRNType(elementName: string): RNComponentType {
  // Direct lookup
  if (elementName in RN_TYPE_MAP) {
    return RN_TYPE_MAP[elementName];
  }

  // Handle dotted names like Animated.View -- use the last segment
  const lastDot = elementName.lastIndexOf('.');
  if (lastDot !== -1) {
    const suffix = elementName.slice(lastDot + 1);
    if (suffix in RN_TYPE_MAP) {
      return RN_TYPE_MAP[suffix];
    }
  }

  return 'Unknown';
}

/** Build a SourceLocation from a Babel AST node's loc field. */
function buildSourceLocation(node: t.Node, filename: string): SourceLocation {
  const loc = node.loc;
  if (loc) {
    return {
      file: filename,
      startLine: loc.start.line,
      endLine: loc.end.line,
      startColumn: loc.start.column,
      endColumn: loc.end.column,
    };
  }
  return { file: filename, startLine: 0, endLine: 0, startColumn: 0, endColumn: 0 };
}

/** Create an empty ResolvedStyles placeholder. Style resolution happens later. */
function emptyStyles(): ResolvedStyles {
  return { properties: [], computed: {} };
}

/**
 * Extract the value of a JSX attribute by name.
 * Returns the expression inside a JSXExpressionContainer, or the
 * StringLiteral value node, or null if the attribute is not found.
 */
function getJSXAttribute(
  attributes: Array<t.JSXAttribute | t.JSXSpreadAttribute>,
  name: string,
): t.Expression | t.JSXEmptyExpression | null {
  for (const attr of attributes) {
    if (t.isJSXAttribute(attr) && t.isJSXIdentifier(attr.name) && attr.name.name === name) {
      const value = attr.value;
      if (value === null) {
        // Boolean attribute: <Component disabled />
        return t.booleanLiteral(true);
      }
      if (t.isStringLiteral(value)) {
        return value;
      }
      if (t.isJSXExpressionContainer(value)) {
        return value.expression;
      }
      return null;
    }
  }
  return null;
}

/**
 * Generate a human-readable placeholder for a dynamic expression.
 * Converts AST expressions like SOME_CONSTANT, obj.prop, or fn() into
 * readable labels rather than the generic "{...}".
 */
// Shared constant map populated by collectStringConstants()
let _constantMap: Map<string, string> = new Map();

export function setConstantMap(map: Map<string, string>): void {
  _constantMap = map;
}

function expressionToPlaceholder(expr: t.Expression): string {
  if (t.isIdentifier(expr)) {
    const name = expr.name;
    // Try to resolve to actual string value from imports/constants
    const resolved = _constantMap.get(name);
    if (resolved !== undefined) return resolved;
    // Fallback: convert SCREAMING_SNAKE_CASE to Title Case
    if (/^[A-Z][A-Z_0-9]+$/.test(name)) {
      return name
        .split('_')
        .map(w => w.charAt(0) + w.slice(1).toLowerCase())
        .join(' ');
    }
    return name;
  }
  if (t.isMemberExpression(expr) && t.isIdentifier(expr.property)) {
    return expr.property.name;
  }
  if (t.isCallExpression(expr) && t.isIdentifier(expr.callee)) {
    return `${expr.callee.name}(…)`;
  }
  return '{…}';
}

/**
 * Extract text content from JSXElement children.
 * Returns text content if the children consist only of text (JSXText,
 * string literals). Returns undefined if there are child elements.
 */
function extractTextContent(children: t.Node[]): string | undefined {
  const textParts: string[] = [];
  let hasChildElements = false;

  for (const child of children) {
    if (t.isJSXText(child)) {
      const trimmed = child.value.replace(/\s+/g, ' ').trim();
      if (trimmed) {
        textParts.push(trimmed);
      }
    } else if (t.isJSXExpressionContainer(child)) {
      if (t.isStringLiteral(child.expression)) {
        textParts.push(child.expression.value);
      } else if (t.isTemplateLiteral(child.expression) && child.expression.expressions.length === 0) {
        const raw = child.expression.quasis[0]?.value.cooked ?? child.expression.quasis[0]?.value.raw;
        if (raw) {
          textParts.push(raw);
        }
      } else if (!t.isJSXEmptyExpression(child.expression)) {
        textParts.push(expressionToPlaceholder(child.expression));
      }
    } else if (t.isJSXElement(child) || t.isJSXFragment(child)) {
      hasChildElements = true;
    }
  }

  if (hasChildElements) {
    return undefined;
  }

  const joined = textParts.join(' ').trim();
  return joined || undefined;
}

/**
 * Build ordered inline segments for Text/IsnText when children mix plain text
 * and inline elements (e.g. "By clicking Login, you agree to our " + <Link>Terms</Link> + " and...").
 * Returns null if we don't have mixed content (only text or only elements).
 */
function extractInlineSegments(
  children: t.Node[],
  filename: string,
  jsxBindings: Map<string, t.JSXElement | t.JSXFragment>,
): InlineSegment[] | null {
  const segments: InlineSegment[] = [];
  let hasText = false;
  let hasNode = false;

  for (const child of children) {
    if (t.isJSXText(child)) {
      const value = child.value.replace(/\s+/g, ' ').trim();
      if (value) {
        segments.push({ type: 'text', value });
        hasText = true;
      }
    } else if (t.isJSXExpressionContainer(child)) {
      const expr = child.expression;
      if (t.isJSXEmptyExpression(expr)) continue;
      if (t.isStringLiteral(expr)) {
        segments.push({ type: 'text', value: expr.value });
        hasText = true;
      } else if (t.isTemplateLiteral(expr) && expr.expressions.length === 0) {
        const raw = expr.quasis[0]?.value.cooked ?? expr.quasis[0]?.value.raw ?? '';
        if (raw) {
          segments.push({ type: 'text', value: raw });
          hasText = true;
        }
      } else {
        segments.push({ type: 'text', value: expressionToPlaceholder(expr) });
        hasText = true;
      }
    } else if (t.isJSXElement(child)) {
      segments.push({ type: 'node', node: extractComponentTree(child, filename, jsxBindings) });
      hasNode = true;
    } else if (t.isJSXFragment(child)) {
      for (const fc of child.children) {
        if (t.isJSXElement(fc)) {
          segments.push({ type: 'node', node: extractComponentTree(fc, filename, jsxBindings) });
          hasNode = true;
        } else if (t.isJSXText(fc)) {
          const value = fc.value.replace(/\s+/g, ' ').trim();
          if (value) {
            segments.push({ type: 'text', value });
            hasText = true;
          }
        } else if (t.isJSXExpressionContainer(fc) && !t.isJSXEmptyExpression(fc.expression)) {
          const expr = fc.expression;
          if (t.isStringLiteral(expr)) {
            segments.push({ type: 'text', value: expr.value });
            hasText = true;
          } else {
            segments.push({ type: 'text', value: expressionToPlaceholder(expr) });
            hasText = true;
          }
        }
      }
    }
  }

  if (hasText && hasNode && segments.length > 0) {
    return segments;
  }
  return null;
}

/**
 * Safely extract a string value from an attribute expression.
 */
function stringFromAttr(expr: t.Expression | t.JSXEmptyExpression | null): string | undefined {
  if (expr === null) return undefined;
  if (t.isStringLiteral(expr)) return expr.value;
  if (t.isJSXEmptyExpression(expr)) return undefined;
  if (t.isTemplateLiteral(expr) && expr.expressions.length === 0) {
    return expr.quasis[0]?.value.cooked ?? expr.quasis[0]?.value.raw ?? undefined;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Main tree extraction
// ---------------------------------------------------------------------------

/**
 * Detect conditional guard patterns that should be hidden in visual preview.
 * Matches patterns like: errorVar !== '' && errorFlag && renderError(...)
 * These typically render nothing by default and only appear on validation failure.
 */
function isConditionalGuardExpression(expr: t.LogicalExpression): boolean {
  // Walk the left side of && chains looking for error/condition identifiers
  const identifiers = collectLogicalIdentifiers(expr.left);
  const errorPatterns = /error|Error|invalid|Invalid|warning|Warning/;
  return identifiers.some(name => errorPatterns.test(name));
}

function collectLogicalIdentifiers(node: t.Expression | t.PrivateName): string[] {
  const names: string[] = [];
  if (t.isIdentifier(node)) {
    names.push(node.name);
  } else if (t.isLogicalExpression(node)) {
    names.push(...collectLogicalIdentifiers(node.left));
    names.push(...collectLogicalIdentifiers(node.right));
  } else if (t.isBinaryExpression(node) && !t.isPrivateName(node.left)) {
    names.push(...collectLogicalIdentifiers(node.left));
    if (!t.isPrivateName(node.right)) {
      names.push(...collectLogicalIdentifiers(node.right));
    }
  }
  return names;
}

/**
 * Detect conditions that test for iOS platform so we can scope rendering.
 * Matches: `iosPlatform`, `Platform.OS === 'ios'`, etc.
 */
function isIOSPlatformCondition(test: t.Expression): boolean {
  // Simple identifier: iosPlatform
  if (t.isIdentifier(test) && /ios/i.test(test.name)) return true;

  // Platform.OS === 'ios'
  if (t.isBinaryExpression(test) && (test.operator === '===' || test.operator === '==')) {
    const left = test.left;
    const right = test.right;
    const isPlatformOS = (n: t.Node) =>
      t.isMemberExpression(n) &&
      t.isIdentifier(n.object) && n.object.name === 'Platform' &&
      t.isIdentifier(n.property) && n.property.name === 'OS';
    const isIOS = (n: t.Node) => t.isStringLiteral(n) && n.value === 'ios';
    if ((isPlatformOS(left) && isIOS(right)) || (isPlatformOS(right) && isIOS(left))) {
      return true;
    }
  }
  return false;
}

/**
 * Try to extract JSX children from an expression, handling common patterns
 * like identifiers referencing JSX variables, function calls, ternaries,
 * logical &&, and fragments.
 */
function extractChildrenFromExpression(
  expr: t.Expression | t.JSXEmptyExpression,
  filename: string,
  jsxBindings: Map<string, t.JSXElement | t.JSXFragment>,
  children: IRNode[],
): void {
  if (t.isJSXEmptyExpression(expr)) return;

  if (t.isJSXElement(expr)) {
    children.push(extractComponentTree(expr, filename, jsxBindings));
  } else if (t.isJSXFragment(expr)) {
    for (const fc of expr.children) {
      if (t.isJSXElement(fc)) {
        children.push(extractComponentTree(fc, filename, jsxBindings));
      } else if (t.isJSXExpressionContainer(fc) && !t.isJSXEmptyExpression(fc.expression)) {
        extractChildrenFromExpression(fc.expression, filename, jsxBindings, children);
      }
    }
  } else if (t.isConditionalExpression(expr)) {
    if (isIOSPlatformCondition(expr.test)) {
      // iOS-scoped: only render the truthy (iOS) branch
      extractChildrenFromExpression(expr.consequent, filename, jsxBindings, children);
    } else {
      extractChildrenFromExpression(expr.consequent, filename, jsxBindings, children);
      extractChildrenFromExpression(expr.alternate, filename, jsxBindings, children);
    }
  } else if (t.isLogicalExpression(expr) && expr.operator === '&&') {
    // Skip conditional error/validation patterns like:
    // {errorMessage !== '' && hasError && renderError(msg)}
    // These should not render in the visual preview
    if (isConditionalGuardExpression(expr)) return;
    extractChildrenFromExpression(expr.right, filename, jsxBindings, children);
  } else if (t.isIdentifier(expr) && jsxBindings.has(expr.name)) {
    // Variable reference: {renderFoo}
    const bound = jsxBindings.get(expr.name)!;
    if (t.isJSXElement(bound)) {
      children.push(extractComponentTree(bound, filename, jsxBindings));
    } else if (t.isJSXFragment(bound)) {
      for (const fc of bound.children) {
        if (t.isJSXElement(fc)) {
          children.push(extractComponentTree(fc, filename, jsxBindings));
        } else if (t.isJSXExpressionContainer(fc) && !t.isJSXEmptyExpression(fc.expression)) {
          extractChildrenFromExpression(fc.expression, filename, jsxBindings, children);
        }
      }
    }
  } else if (t.isCallExpression(expr)) {
    if (t.isIdentifier(expr.callee) && jsxBindings.has(expr.callee.name)) {
      const bound = jsxBindings.get(expr.callee.name)!;
      if (t.isJSXElement(bound)) {
        children.push(extractComponentTree(bound, filename, jsxBindings));
      } else if (t.isJSXFragment(bound)) {
        for (const fc of bound.children) {
          if (t.isJSXElement(fc)) {
            children.push(extractComponentTree(fc, filename, jsxBindings));
          } else if (t.isJSXExpressionContainer(fc) && !t.isJSXEmptyExpression(fc.expression)) {
            extractChildrenFromExpression(fc.expression, filename, jsxBindings, children);
          }
        }
      }
    } else if (t.isIdentifier(expr.callee)) {
      // Function call not in bindings but with inline JSX args — check arguments
      for (const arg of expr.arguments) {
        if (t.isJSXElement(arg as t.Node)) {
          children.push(extractComponentTree(arg as t.JSXElement, filename, jsxBindings));
        }
      }
    }
  } else if (t.isParenthesizedExpression(expr)) {
    extractChildrenFromExpression(expr.expression, filename, jsxBindings, children);
  }
}

/**
 * Recursively extract an IRNode tree from a Babel JSXElement.
 *
 * @param jsxElement - The Babel AST node for the JSX element.
 * @param filename - Source filename for location metadata.
 * @param jsxBindings - Map of variable names to their JSX values for inlining.
 * @returns A fully constructed IRNode with recursively built children.
 */
export function extractComponentTree(
  jsxElement: t.JSXElement,
  filename: string,
  jsxBindings: Map<string, t.JSXElement | t.JSXFragment> = new Map(),
): IRNode {
  const opening = jsxElement.openingElement;
  const elementName = getElementName(opening.name);
  const rnType = resolveRNType(elementName);
  const htmlTag = HTML_TAG_MAP[rnType];

  // --- Style references ---
  // Look for style-like attributes: style, containerStyle, buttonStyle, inputStyle
  const STYLE_ATTR_NAMES = ['style', 'containerStyle', 'buttonStyle', 'inputStyle', 'contentContainerStyle'];
  let styleRefs: ReturnType<typeof extractStyleRefs> = [];
  for (const attrName of STYLE_ATTR_NAMES) {
    const attrValue = getJSXAttribute(opening.attributes, attrName);
    const expr = (attrValue && !t.isJSXEmptyExpression(attrValue))
      ? attrValue as t.Expression
      : null;
    const refs = extractStyleRefs(expr);
    if (refs.length > 0) {
      styleRefs = styleRefs.concat(refs);
    }
  }

  // --- Props ---
  const props: Record<string, unknown> = {};

  // Extract key props based on component type
  if (rnType === 'IsnText') {
    const typeAttr = getJSXAttribute(opening.attributes, 'type');
    if (typeAttr !== null && !t.isJSXEmptyExpression(typeAttr)) {
      if (t.isStringLiteral(typeAttr as t.Node)) {
        props['type'] = (typeAttr as t.StringLiteral).value;
      } else if (t.isIdentifier(typeAttr as t.Node)) {
        // type={HEADLINE_REGULAR} etc. — use identifier name so preset lookup works
        props['type'] = (typeAttr as t.Identifier).name;
      }
    }
  }

  if (rnType === 'TextInput') {
    const placeholder = stringFromAttr(getJSXAttribute(opening.attributes, 'placeholder'));
    if (placeholder) {
      props['placeholder'] = placeholder;
    }
    const label = stringFromAttr(getJSXAttribute(opening.attributes, 'label'));
    if (label) {
      props['label'] = label;
      if (!placeholder) {
        props['placeholder'] = label;
      }
    }
  }

  if (rnType === 'Image') {
    const sourceAttr = getJSXAttribute(opening.attributes, 'source');
    if (sourceAttr !== null) {
      if (t.isObjectExpression(sourceAttr as t.Node)) {
        const obj = sourceAttr as t.ObjectExpression;
        for (const prop of obj.properties) {
          if (t.isObjectProperty(prop) && t.isIdentifier(prop.key) && prop.key.name === 'uri') {
            if (t.isStringLiteral(prop.value)) {
              props['source'] = prop.value.value;
            } else {
              props['source'] = '{dynamic}';
            }
          }
        }
        if (!('source' in props)) {
          props['source'] = '{object}';
        }
      } else if (t.isCallExpression(sourceAttr as t.Node)) {
        props['source'] = '{require(...)}';
      } else {
        props['source'] = '{expression}';
      }
    }
    const resizeMode = stringFromAttr(getJSXAttribute(opening.attributes, 'resizeMode'));
    if (resizeMode) {
      props['resizeMode'] = resizeMode;
    }
  }

  if (rnType === 'ScrollView') {
    const horizontal = getJSXAttribute(opening.attributes, 'horizontal');
    if (horizontal && t.isBooleanLiteral(horizontal)) {
      props['horizontal'] = horizontal.value;
    }
  }

  // For button-like components, extract label and button type
  if (rnType === 'TouchableOpacity' && (elementName === 'IsnButton' || elementName === 'AppleButton' || elementName === 'GoogleSigninButton')) {
    const textContent = extractTextContent(jsxElement.children);
    if (textContent) {
      props['label'] = textContent;
    }
    props['componentName'] = elementName;

    // Extract button type prop (SOLID, OUTLINE, etc.)
    const typeAttr = getJSXAttribute(opening.attributes, 'type');
    if (typeAttr) {
      if (t.isStringLiteral(typeAttr as t.Node)) {
        props['buttonType'] = (typeAttr as t.StringLiteral).value;
      } else if (t.isIdentifier(typeAttr as t.Node)) {
        const name = (typeAttr as t.Identifier).name;
        const constantMap: Record<string, string> = {
          SOLID: 'solid', OUTLINE: 'outline', OUTLINE_BLUE: 'outline_blue', LINK: 'link',
        };
        props['buttonType'] = constantMap[name] || name.toLowerCase();
      }
    }
  }

  // Extract testID if present
  const testID = stringFromAttr(getJSXAttribute(opening.attributes, 'testID'));
  if (testID) {
    props['testID'] = testID;
  }

  // Extract accessibilityLabel if present
  const a11yLabel = stringFromAttr(getJSXAttribute(opening.attributes, 'accessibilityLabel'));
  if (a11yLabel) {
    props['accessibilityLabel'] = a11yLabel;
  }

  // --- Children ---
  const children: IRNode[] = [];
  let textContent: string | undefined;
  let inlineSegments: InlineSegment[] | undefined;

  // For Text/IsnText with mixed content (text + inline links), preserve order
  if (rnType === 'Text' || rnType === 'IsnText') {
    const mixed = extractInlineSegments(jsxElement.children, filename, jsxBindings);
    if (mixed) {
      inlineSegments = mixed;
      // textContent and children left empty; Renderer will use inlineSegments
    } else {
      textContent = extractTextContent(jsxElement.children);
    }
  }

  // Recursively process child JSX elements (skip when we already used inlineSegments)
  if (!inlineSegments) {
    for (const child of jsxElement.children) {
      if (t.isJSXElement(child)) {
        children.push(extractComponentTree(child, filename, jsxBindings));
      } else if (t.isJSXFragment(child)) {
        for (const fragmentChild of child.children) {
          if (t.isJSXElement(fragmentChild)) {
            children.push(extractComponentTree(fragmentChild, filename, jsxBindings));
          } else if (t.isJSXExpressionContainer(fragmentChild) && !t.isJSXEmptyExpression(fragmentChild.expression)) {
            extractChildrenFromExpression(fragmentChild.expression, filename, jsxBindings, children);
          }
        }
      } else if (t.isJSXExpressionContainer(child)) {
        const expr = child.expression;
        if (!t.isJSXEmptyExpression(expr)) {
          extractChildrenFromExpression(expr, filename, jsxBindings, children);
        }
      }
    }
  }

  return {
    id: generateId(),
    rnType,
    htmlTag,
    originalName: elementName,
    children,
    textContent,
    inlineSegments,
    styles: emptyStyles(),
    styleRefs,
    props,
    sourceLocation: buildSourceLocation(jsxElement, filename),
  };
}
