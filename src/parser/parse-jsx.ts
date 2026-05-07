import { parse } from '@babel/parser';
import traverseModule from '@babel/traverse';
import * as t from '@babel/types';
import type { IRDocument, IRNode } from '../types/ir';
import { extractComponentTree, resetNodeCounter, setConstantMap } from './extract-component-tree';

// Handle CJS/ESM interop for @babel/traverse
const traverse = (
  typeof traverseModule === 'function'
    ? traverseModule
    : (traverseModule as unknown as { default: typeof traverseModule }).default
) as typeof traverseModule;

function createEmptyNode(filename: string): IRNode {
  return {
    id: 'node_empty',
    rnType: 'View',
    htmlTag: 'div',
    originalName: 'EmptyView',
    children: [],
    styles: { properties: [], computed: {} },
    styleRefs: [],
    props: {},
    sourceLocation: {
      file: filename,
      startLine: 0,
      endLine: 0,
      startColumn: 0,
      endColumn: 0,
    },
  };
}

function extractJSXFromNode(node: t.Node | null | undefined): t.JSXElement | t.JSXFragment | null {
  if (!node) return null;
  if (t.isJSXElement(node)) return node;
  if (t.isJSXFragment(node)) return node;
  if (t.isParenthesizedExpression(node)) return extractJSXFromNode(node.expression);
  return null;
}

/**
 * Collect all JSX-producing variable declarations and render functions
 * within a component body so that references like {renderFoo} or
 * {renderFoo()} can be inlined during tree extraction.
 */
export function collectJSXBindings(
  ast: t.File,
  componentName: string,
): Map<string, t.JSXElement | t.JSXFragment> {
  const bindings = new Map<string, t.JSXElement | t.JSXFragment>();

  traverse(ast, {
    // const renderFoo = (<View>...</View>)  or  const renderFoo = (...)
    VariableDeclarator(path) {
      if (!t.isIdentifier(path.node.id)) return;
      const name = path.node.id.name;
      const init = path.node.init;
      const jsx = extractJSXFromNode(init);
      if (jsx) {
        bindings.set(name, jsx);
        return;
      }
      // Arrow function that returns JSX: const renderFoo = () => (...)
      if (t.isArrowFunctionExpression(init) || t.isFunctionExpression(init)) {
        const body = init.body;
        const implicitJsx = extractJSXFromNode(body);
        if (implicitJsx) {
          bindings.set(name, implicitJsx);
          return;
        }
        // Block body — prefer the LAST return with JSX (the default/main branch)
        if (t.isBlockStatement(body)) {
          let lastJsx: t.JSXElement | t.JSXFragment | null = null;
          for (const stmt of body.body) {
            if (t.isReturnStatement(stmt)) {
              const retJsx = extractJSXFromNode(stmt.argument);
              if (retJsx) lastJsx = retJsx;
            }
          }
          if (lastJsx) {
            bindings.set(name, lastJsx);
            return;
          }
        }
      }
    },

    // function renderFoo() { return (...) }
    FunctionDeclaration(path) {
      if (!path.node.id) return;
      const name = path.node.id.name;
      if (name === componentName) return;
      let lastJsx: t.JSXElement | t.JSXFragment | null = null;
      for (const stmt of path.node.body.body) {
        if (t.isReturnStatement(stmt)) {
          const jsx = extractJSXFromNode(stmt.argument);
          if (jsx) lastJsx = jsx;
        }
      }
      if (lastJsx) {
        bindings.set(name, lastJsx);
      }
    },
  });

  return bindings;
}

/**
 * Resolve the actual component name from export default,
 * handling HOC wrappers like `export default withTheme(Foo)`.
 */
function resolveExportedComponentName(decl: t.Node): string | null {
  if (t.isIdentifier(decl)) return decl.name;
  if (t.isFunctionDeclaration(decl) && decl.id) return decl.id.name;
  if (t.isCallExpression(decl)) {
    // HOC: withTheme(Foo) / memo(forwardRef(Foo)) etc.
    for (const arg of decl.arguments) {
      const name = resolveExportedComponentName(arg as t.Node);
      if (name) return name;
    }
  }
  return null;
}

export function parseRNSource(source: string, filename: string): IRDocument {
  const ast = parse(source, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript'],
    errorRecovery: true,
  });

  let componentName = 'Unknown';

  // Pass 1: determine component name from export default
  traverse(ast, {
    ExportDefaultDeclaration(path) {
      const name = resolveExportedComponentName(path.node.declaration);
      if (name) componentName = name;
    },
  });

  // If no export default found a name, look for PascalCase arrow/function components
  if (componentName === 'Unknown') {
    traverse(ast, {
      VariableDeclarator(path) {
        if (componentName !== 'Unknown') return;
        if (t.isIdentifier(path.node.id)) {
          const name = path.node.id.name;
          const init = path.node.init;
          if (
            (t.isArrowFunctionExpression(init) || t.isFunctionExpression(init)) &&
            name[0] === name[0].toUpperCase()
          ) {
            componentName = name;
          }
        }
      },
      FunctionDeclaration(path) {
        if (componentName !== 'Unknown') return;
        if (path.node.id && path.node.id.name[0] === path.node.id.name[0].toUpperCase()) {
          componentName = path.node.id.name;
        }
      },
    });
  }

  // Pass 2: find the component's function body and its root JSX return
  let rootJSX: t.JSXElement | t.JSXFragment | null = null;
  let componentBody: t.BlockStatement | null = null;

  traverse(ast, {
    VariableDeclarator(path) {
      if (rootJSX) return;
      if (t.isIdentifier(path.node.id) && path.node.id.name === componentName) {
        const init = path.node.init;
        if (t.isArrowFunctionExpression(init) || t.isFunctionExpression(init)) {
          const body = init.body;
          if (t.isBlockStatement(body)) {
            componentBody = body;
            // Find the LAST top-level return (the main render return)
            for (let i = body.body.length - 1; i >= 0; i--) {
              const stmt = body.body[i];
              if (t.isReturnStatement(stmt)) {
                rootJSX = extractJSXFromNode(stmt.argument);
                if (rootJSX) break;
              }
            }
          } else {
            rootJSX = extractJSXFromNode(body);
          }
        }
      }
    },
    FunctionDeclaration(path) {
      if (rootJSX) return;
      if (path.node.id && path.node.id.name === componentName) {
        componentBody = path.node.body;
        for (let i = path.node.body.body.length - 1; i >= 0; i--) {
          const stmt = path.node.body.body[i];
          if (t.isReturnStatement(stmt)) {
            rootJSX = extractJSXFromNode(stmt.argument);
            if (rootJSX) break;
          }
        }
      }
    },
  });

  // Collect JSX variable bindings for inlining (renderFoo, renderBar, etc.)
  const jsxBindings = collectJSXBindings(ast, componentName);

  // Build tree
  resetNodeCounter();

  let root: IRNode;
  if (rootJSX) {
    if (t.isJSXFragment(rootJSX)) {
      // Wrap fragment in a virtual View node
      const fragmentChildren: IRNode[] = [];
      const fragment = rootJSX as t.JSXFragment;
      for (const child of fragment.children) {
        if (t.isJSXElement(child)) {
          fragmentChildren.push(extractComponentTree(child, filename, jsxBindings));
        } else if (t.isJSXExpressionContainer(child)) {
          const expr = child.expression;
          if (t.isJSXElement(expr)) {
            fragmentChildren.push(extractComponentTree(expr, filename, jsxBindings));
          } else if (t.isJSXEmptyExpression(expr)) {
            // skip
          } else if (t.isIdentifier(expr) && jsxBindings.has(expr.name)) {
            const bound = jsxBindings.get(expr.name)!;
            if (t.isJSXElement(bound)) {
              fragmentChildren.push(extractComponentTree(bound, filename, jsxBindings));
            } else if (t.isJSXFragment(bound)) {
              for (const fc of bound.children) {
                if (t.isJSXElement(fc)) {
                  fragmentChildren.push(extractComponentTree(fc, filename, jsxBindings));
                }
              }
            }
          } else if (t.isCallExpression(expr) && t.isIdentifier(expr.callee) && jsxBindings.has(expr.callee.name)) {
            const bound = jsxBindings.get(expr.callee.name)!;
            if (t.isJSXElement(bound)) {
              fragmentChildren.push(extractComponentTree(bound, filename, jsxBindings));
            } else if (t.isJSXFragment(bound)) {
              for (const fc of bound.children) {
                if (t.isJSXElement(fc)) {
                  fragmentChildren.push(extractComponentTree(fc, filename, jsxBindings));
                }
              }
            }
          }
        }
      }
      root = {
        id: 'node_fragment_root',
        rnType: 'View',
        htmlTag: 'div',
        originalName: 'Fragment',
        children: fragmentChildren,
        styles: { properties: [], computed: {} },
        styleRefs: [],
        props: {},
        sourceLocation: { file: filename, startLine: 0, endLine: 0, startColumn: 0, endColumn: 0 },
      };
    } else {
      root = extractComponentTree(rootJSX, filename, jsxBindings);
    }
  } else {
    root = createEmptyNode(filename);
  }

  return {
    root,
    sourceFile: filename,
    sourceCode: source,
    componentName,
    meta: {
      parsedAt: Date.now(),
      parserVersion: '1.1.0',
    },
  };
}
