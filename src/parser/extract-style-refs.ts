/**
 * extract-style-refs.ts
 *
 * Parses the `style={...}` attribute from JSX elements and extracts
 * StyleReference[] from the Babel AST.
 *
 * Handles these patterns from the codebase:
 *   style={[classes.foo, classes.bar]}          -> array of member expressions
 *   style={[classes.foo, { borderRadius: 60 }]} -> mixed array
 *   style={classes.flex1}                       -> single member expression
 *   style={[cond ? classes.a : classes.b]}      -> conditional
 *   style={[classes.foo, cond && classes.bar]}   -> logical AND (conditional)
 */

import * as t from '@babel/types';
import type { StyleReference } from '../types/ir.ts';

/**
 * Generate a best-effort raw source string for an AST node.
 * We avoid importing @babel/generator at runtime to keep the module
 * lightweight and avoid CJS/ESM interop issues. Instead we reconstruct
 * readable representations for the patterns we care about.
 */
function rawFromNode(node: t.Node): string {
  if (t.isMemberExpression(node)) {
    const obj = t.isIdentifier(node.object) ? node.object.name : rawFromNode(node.object);
    const prop = t.isIdentifier(node.property) ? node.property.name : rawFromNode(node.property);
    return node.computed ? `${obj}[${prop}]` : `${obj}.${prop}`;
  }

  if (t.isIdentifier(node)) {
    return node.name;
  }

  if (t.isStringLiteral(node)) {
    return `'${node.value}'`;
  }

  if (t.isNumericLiteral(node)) {
    return String(node.value);
  }

  if (t.isBooleanLiteral(node)) {
    return String(node.value);
  }

  if (t.isNullLiteral(node)) {
    return 'null';
  }

  if (t.isTemplateLiteral(node)) {
    return '`...`';
  }

  if (t.isConditionalExpression(node)) {
    return `${rawFromNode(node.test)} ? ${rawFromNode(node.consequent)} : ${rawFromNode(node.alternate)}`;
  }

  if (t.isLogicalExpression(node)) {
    return `${rawFromNode(node.left)} ${node.operator} ${rawFromNode(node.right)}`;
  }

  if (t.isObjectExpression(node)) {
    const props = node.properties
      .map((p) => {
        if (t.isObjectProperty(p)) {
          const key = t.isIdentifier(p.key) ? p.key.name : rawFromNode(p.key);
          return `${key}: ${rawFromNode(p.value as t.Expression)}`;
        }
        return '...';
      })
      .join(', ');
    return `{ ${props} }`;
  }

  if (t.isArrayExpression(node)) {
    const elements = node.elements.map((el) => (el ? rawFromNode(el) : 'null')).join(', ');
    return `[${elements}]`;
  }

  if (t.isCallExpression(node)) {
    const callee = rawFromNode(node.callee as t.Expression);
    return `${callee}(...)`;
  }

  if (t.isUnaryExpression(node)) {
    return `${node.operator}${rawFromNode(node.argument)}`;
  }

  return '<expression>';
}

/**
 * Extract a single StyleReference from an AST expression node.
 */
function extractSingleRef(node: t.Expression | t.SpreadElement): StyleReference {
  // MemberExpression: e.g. classes.paddingTop12
  if (t.isMemberExpression(node) && !node.computed) {
    const object = t.isIdentifier(node.object) ? node.object.name : rawFromNode(node.object);
    const property = t.isIdentifier(node.property) ? node.property.name : rawFromNode(node.property);
    return {
      type: 'member-expression',
      object,
      property,
      raw: `${object}.${property}`,
    };
  }

  // ObjectExpression: inline styles e.g. { borderRadius: 60, color: 'red' }
  if (t.isObjectExpression(node)) {
    const properties: Record<string, unknown> = {};

    for (const prop of node.properties) {
      if (t.isObjectProperty(prop)) {
        const key = t.isIdentifier(prop.key)
          ? prop.key.name
          : t.isStringLiteral(prop.key)
            ? prop.key.value
            : rawFromNode(prop.key);

        const value = prop.value;
        if (t.isNumericLiteral(value)) {
          properties[key] = value.value;
        } else if (t.isStringLiteral(value)) {
          properties[key] = value.value;
        } else if (t.isBooleanLiteral(value)) {
          properties[key] = value.value;
        } else if (t.isNullLiteral(value)) {
          properties[key] = null;
        } else if (t.isUnaryExpression(value) && value.operator === '-' && t.isNumericLiteral(value.argument)) {
          // Negative numbers: e.g. { marginTop: -10 }
          properties[key] = -value.argument.value;
        } else if (t.isTemplateLiteral(value) && value.expressions.length === 0 && value.quasis.length === 1) {
          // Simple template literal with no expressions: `hello`
          properties[key] = value.quasis[0].value.cooked ?? value.quasis[0].value.raw;
        } else {
          // Complex expression -- store the raw string representation
          properties[key] = rawFromNode(value as t.Expression);
        }
      }
      // SpreadElement and ObjectMethod are not handled for inline styles -- they'll
      // just be skipped. The style resolver can deal with partial data.
    }

    return {
      type: 'inline-object',
      properties,
      raw: rawFromNode(node),
    };
  }

  // ConditionalExpression: e.g. condition ? classes.a : classes.b
  if (t.isConditionalExpression(node)) {
    const condition = rawFromNode(node.test);
    const trueRef = extractSingleRef(node.consequent);
    const falseRef = extractSingleRef(node.alternate);

    return {
      type: 'conditional',
      condition,
      trueRef,
      falseRef,
      raw: rawFromNode(node),
    };
  }

  // LogicalExpression (&&): e.g. condition && classes.bar
  // Treat as conditional with trueRef only
  if (t.isLogicalExpression(node) && node.operator === '&&') {
    const condition = rawFromNode(node.left);
    const trueRef = extractSingleRef(node.right);

    return {
      type: 'conditional',
      condition,
      trueRef,
      raw: rawFromNode(node),
    };
  }

  // Computed MemberExpression: e.g. styles[key]
  if (t.isMemberExpression(node) && node.computed) {
    return {
      type: 'unresolvable',
      raw: rawFromNode(node),
    };
  }

  // Anything else is unresolvable
  return {
    type: 'unresolvable',
    raw: rawFromNode(node),
  };
}

/**
 * Main entry point: extract all StyleReference values from a JSX style attribute value.
 *
 * @param styleValue - The Babel AST node for the style attribute's value expression.
 *                     May be the inner expression of a JSXExpressionContainer.
 * @returns An array of StyleReference objects.
 */
export function extractStyleRefs(
  styleValue: t.Expression | t.JSXExpressionContainer | null | undefined,
): StyleReference[] {
  if (styleValue == null) {
    return [];
  }

  // Unwrap JSXExpressionContainer if present
  let expr: t.Expression;
  if (t.isJSXExpressionContainer(styleValue)) {
    if (t.isJSXEmptyExpression(styleValue.expression)) {
      return [];
    }
    expr = styleValue.expression;
  } else {
    expr = styleValue;
  }

  // ArrayExpression: style={[classes.foo, classes.bar, { ... }]}
  if (t.isArrayExpression(expr)) {
    const refs: StyleReference[] = [];
    for (const element of expr.elements) {
      if (element === null) {
        // Sparse array slot -- skip
        continue;
      }
      refs.push(extractSingleRef(element));
    }
    return refs;
  }

  // Single expression: style={classes.flex1}
  return [extractSingleRef(expr)];
}
