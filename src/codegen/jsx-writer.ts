import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import generateModule from '@babel/generator';
import * as t from '@babel/types';
import type { IRDocument, StyleDiff } from '../types/ir';
import { generateStyleDiffs } from './generate-style-diff';

// Handle CJS/ESM interop
const traverse = (
  typeof traverseModule === 'function'
    ? traverseModule
    : (traverseModule as unknown as { default: typeof traverseModule }).default
) as typeof traverseModule;

const generate = (
  typeof generateModule === 'function'
    ? generateModule
    : (generateModule as unknown as { default: typeof generateModule }).default
) as typeof generateModule;

export interface CodeOutput {
  modifiedSource: string;
  diffs: StyleDiff[];
  summary: string;
}

export function generateModifiedSource(doc: IRDocument): CodeOutput {
  const diffs = generateStyleDiffs(doc);

  if (diffs.length === 0) {
    return { modifiedSource: doc.sourceCode, diffs, summary: 'No changes.' };
  }

  // Parse the original source
  const ast = parse(doc.sourceCode, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript'],
  });

  // For each diff, apply changes to the AST
  for (const diff of diffs) {
    for (const change of diff.changes) {
      applyChangeToAST(ast, diff, change);
    }
  }

  const output = generate(ast, { retainLines: true, retainFunctionParens: true }, doc.sourceCode);

  // Build human-readable summary
  const summary = diffs
    .map(d => {
      const changeSummaries = d.changes.map(c => {
        const sc = c.suggestedCodeChange;
        switch (sc.strategy) {
          case 'replace-class':
            return `  Replace ${sc.removeClassRef} → ${sc.addClassRef}`;
          case 'add-class':
            return `  Add ${sc.addClassRef}`;
          case 'add-inline':
            return `  Add inline { ${sc.property}: ${JSON.stringify(sc.value)} }`;
          case 'modify-inline':
            return `  Modify ${sc.property}: ${sc.oldValue} → ${sc.newValue}`;
        }
      });
      return `Line ${d.sourceLocation.startLine} (${d.nodePath}):\n${changeSummaries.join('\n')}`;
    })
    .join('\n\n');

  return { modifiedSource: output.code, diffs, summary };
}

const STYLE_ATTR_NAMES = ['style', 'buttonStyle', 'containerStyle', 'contentContainerStyle'];

function findOrCreateStyleAttr(opening: t.JSXOpeningElement): t.JSXAttribute {
  // Try existing style-like attributes
  for (const name of STYLE_ATTR_NAMES) {
    const attr = opening.attributes.find(
      a => t.isJSXAttribute(a) && t.isJSXIdentifier(a.name) && a.name.name === name
    ) as t.JSXAttribute | undefined;
    if (attr?.value) return attr;
  }

  // No style attribute found — create one: style={[]}
  const newAttr = t.jsxAttribute(
    t.jsxIdentifier('style'),
    t.jsxExpressionContainer(t.arrayExpression([]))
  );
  opening.attributes.push(newAttr);
  return newAttr;
}

function applyChangeToAST(
  ast: t.File,
  diff: StyleDiff,
  change: StyleDiff['changes'][0]
) {
  const targetLine = diff.sourceLocation.startLine;

  traverse(ast, {
    JSXOpeningElement(path) {
      const loc = path.node.loc;
      if (!loc || loc.start.line !== targetLine) return;

      const styleAttr = findOrCreateStyleAttr(path.node);

      const codeChange = change.suggestedCodeChange;

      switch (codeChange.strategy) {
        case 'replace-class':
          replaceClassRef(styleAttr, codeChange.removeClassRef, codeChange.addClassRef);
          break;
        case 'add-class':
          addClassRef(styleAttr, codeChange.addClassRef);
          break;
        case 'add-inline':
          addInlineStyle(styleAttr, codeChange.property, codeChange.value);
          break;
        case 'modify-inline':
          modifyInlineStyle(styleAttr, codeChange.property, codeChange.newValue);
          break;
      }

      path.stop();
    },
  });
}

function replaceClassRef(styleAttr: t.JSXAttribute, removeRef: string, addRef: string) {
  const [removeObj, removeProp] = removeRef.split('.');
  const [addObj, addProp] = addRef.split('.');

  const value = styleAttr.value;
  if (!t.isJSXExpressionContainer(value)) return;
  const expr = value.expression;

  if (t.isArrayExpression(expr)) {
    for (let i = 0; i < expr.elements.length; i++) {
      const el = expr.elements[i];
      if (
        t.isMemberExpression(el) &&
        t.isIdentifier(el.object) &&
        t.isIdentifier(el.property) &&
        el.object.name === removeObj &&
        el.property.name === removeProp
      ) {
        expr.elements[i] = t.memberExpression(
          t.identifier(addObj),
          t.identifier(addProp)
        );
        return;
      }
    }
  }
}

function addClassRef(styleAttr: t.JSXAttribute, addRef: string) {
  const [obj, prop] = addRef.split('.');
  const value = styleAttr.value;
  if (!t.isJSXExpressionContainer(value)) return;
  const expr = value.expression;

  const newRef = t.memberExpression(t.identifier(obj), t.identifier(prop));

  if (t.isArrayExpression(expr)) {
    expr.elements.push(newRef);
  } else {
    // Convert single ref to array
    value.expression = t.arrayExpression([expr as t.Expression, newRef]);
  }
}

function addInlineStyle(
  styleAttr: t.JSXAttribute,
  property: string,
  value: string | number
) {
  const attrValue = styleAttr.value;
  if (!t.isJSXExpressionContainer(attrValue)) return;
  const expr = attrValue.expression;
  if (t.isJSXEmptyExpression(expr)) return;

  const propValue =
    typeof value === 'number'
      ? t.numericLiteral(value)
      : t.stringLiteral(String(value));
  const newProp = t.objectProperty(t.identifier(property), propValue);

  if (t.isArrayExpression(expr)) {
    // Look for an existing inline object to merge into
    const inlineObj = expr.elements.find(el =>
      t.isObjectExpression(el)
    ) as t.ObjectExpression | undefined;

    if (inlineObj) {
      // Check if property already exists and update it
      const existingProp = inlineObj.properties.find(
        p => t.isObjectProperty(p) && t.isIdentifier(p.key) && p.key.name === property
      ) as t.ObjectProperty | undefined;
      if (existingProp) {
        existingProp.value = propValue;
      } else {
        inlineObj.properties.push(newProp);
      }
    } else {
      expr.elements.push(t.objectExpression([newProp]));
    }
  } else if (t.isObjectExpression(expr)) {
    expr.properties.push(newProp);
  } else {
    // Wrap existing expression in array and add inline object
    attrValue.expression = t.arrayExpression([
      expr as t.Expression,
      t.objectExpression([newProp]),
    ]);
  }
}

function modifyInlineStyle(
  styleAttr: t.JSXAttribute,
  property: string,
  newValue: string | number
) {
  const attrValue = styleAttr.value;
  if (!t.isJSXExpressionContainer(attrValue)) return;
  const expr = attrValue.expression;

  if (t.isArrayExpression(expr)) {
    for (const el of expr.elements) {
      if (t.isObjectExpression(el)) {
        for (const prop of el.properties) {
          if (
            t.isObjectProperty(prop) &&
            t.isIdentifier(prop.key) &&
            prop.key.name === property
          ) {
            prop.value =
              typeof newValue === 'number'
                ? t.numericLiteral(newValue)
                : t.stringLiteral(String(newValue));
            return;
          }
        }
      }
    }
  }

  // Fallback: add as new inline style
  addInlineStyle(styleAttr, property, newValue);
}
