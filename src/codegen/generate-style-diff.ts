import type { IRDocument, IRNode, StyleDiff, StyleChange, CodeChange } from '../types/ir';
import { findMatchingClass } from './style-to-class-name';

export function generateStyleDiffs(doc: IRDocument): StyleDiff[] {
  const diffs: StyleDiff[] = [];

  function walkNode(node: IRNode, pathParts: string[]) {
    if (node.edits && Object.keys(node.edits.changes).length > 0) {
      const changes: StyleChange[] = [];

      for (const [cssProp, newValue] of Object.entries(node.edits.changes)) {
        if (newValue === null) continue;

        const oldValue = node.styles.computed[cssProp] || '';
        const suggestedCodeChange = determineBestCodeChange(node, cssProp, oldValue, newValue);
        changes.push({ cssProperty: cssProp, oldValue, newValue, suggestedCodeChange });
      }

      if (changes.length > 0) {
        diffs.push({
          nodeId: node.id,
          nodePath: [...pathParts, node.originalName].join(' > '),
          sourceLocation: node.sourceLocation,
          changes,
        });
      }
    }

    node.children.forEach(child =>
      walkNode(child, [...pathParts, node.originalName])
    );
    if (node.inlineSegments) {
      node.inlineSegments.forEach(seg => {
        if (seg.type === 'node') {
          walkNode(seg.node, [...pathParts, node.originalName]);
        }
      });
    }
  }

  walkNode(doc.root, []);
  return diffs;
}

function determineBestCodeChange(
  node: IRNode,
  cssProp: string,
  oldValue: string,
  newValue: string
): CodeChange {
  // 1. Try to find a class that matches the new value
  const matchingClass = findMatchingClass(cssProp, newValue);

  if (matchingClass) {
    // Check if old value came from a single-property class ref
    const oldOrigin = node.styles.properties.find(p => p.cssProperty === cssProp);
    if (oldOrigin?.origin?.type === 'class-ref') {
      return {
        strategy: 'replace-class',
        removeClassRef: `classes.${oldOrigin.origin.classKey}`,
        addClassRef: `classes.${matchingClass}`,
      };
    }
    return { strategy: 'add-class', addClassRef: `classes.${matchingClass}` };
  }

  // 2. No matching class — use inline style
  const rnValue = parseValueForRN(cssProp, newValue);
  const oldOrigin = node.styles.properties.find(p => p.cssProperty === cssProp);

  if (oldOrigin?.origin?.type === 'inline') {
    return {
      strategy: 'modify-inline',
      property: cssProp,
      oldValue: oldOrigin.rnValue,
      newValue: rnValue,
    };
  }

  return { strategy: 'add-inline', property: cssProp, value: rnValue };
}

function parseValueForRN(cssProp: string, cssValue: string): string | number {
  const unitless = ['flex', 'flexGrow', 'flexShrink', 'opacity', 'zIndex', 'fontWeight', 'lineHeight'];

  if (cssValue.endsWith('px')) {
    return parseFloat(cssValue);
  }
  if (cssValue.endsWith('%')) {
    return cssValue; // Keep as string
  }
  if (unitless.includes(cssProp)) {
    const num = parseFloat(cssValue);
    if (!isNaN(num)) return num;
  }
  const num = parseFloat(cssValue);
  if (!isNaN(num) && String(num) === cssValue) return num;
  return cssValue;
}
