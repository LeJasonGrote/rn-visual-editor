// Intermediate Representation (IR) — the bridge between RN JSX and the visual editor

export type IRNodeId = string;

export type RNComponentType =
  | 'View'
  | 'Text'
  | 'Image'
  | 'ScrollView'
  | 'SafeAreaView'
  | 'TouchableOpacity'
  | 'Pressable'
  | 'TextInput'
  | 'IsnText'
  | 'Divider'
  | 'Unknown';

export type HtmlTag = 'div' | 'span' | 'img' | 'input' | 'hr' | 'button';

export interface StyleOriginClassRef {
  type: 'class-ref';
  classKey: string;
  objectPath: string;
}

export interface StyleOriginInline {
  type: 'inline';
  raw: string;
}

export interface StyleOriginColorRef {
  type: 'color-ref';
  colorKey: string;
  objectPath: string;
}

export interface StyleOriginComputed {
  type: 'computed';
  expression: string;
}

export type StyleOrigin =
  | StyleOriginClassRef
  | StyleOriginInline
  | StyleOriginColorRef
  | StyleOriginComputed;

export interface ResolvedStyleProperty {
  cssProperty: string;
  cssValue: string;
  rnProperty?: string;
  rnValue: string | number;
  origin: StyleOrigin;
  arrayIndex: number;
}

export interface ResolvedStyles {
  properties: ResolvedStyleProperty[];
  computed: Record<string, string>;
}

// References found in style={[...]} before resolution
export interface StyleRefMember {
  type: 'member-expression';
  object: string;
  property: string;
  raw: string;
}

export interface StyleRefInline {
  type: 'inline-object';
  properties: Record<string, unknown>;
  raw: string;
}

export interface StyleRefConditional {
  type: 'conditional';
  condition: string;
  trueRef: StyleReference;
  falseRef?: StyleReference;
  raw: string;
}

export interface StyleRefUnresolvable {
  type: 'unresolvable';
  raw: string;
}

export type StyleReference =
  | StyleRefMember
  | StyleRefInline
  | StyleRefConditional
  | StyleRefUnresolvable;

export interface SourceLocation {
  file: string;
  startLine: number;
  endLine: number;
  startColumn: number;
  endColumn: number;
}

export interface StyleEdits {
  changes: Record<string, string | null>;
  lastModified: number;
}

/** Segment of mixed inline content inside Text/IsnText (e.g. "By clicking... " + link + " and... ") */
export type InlineSegment =
  | { type: 'text'; value: string }
  | { type: 'node'; node: IRNode };

export interface IRNode {
  id: IRNodeId;
  rnType: RNComponentType;
  htmlTag: HtmlTag;
  originalName: string;
  children: IRNode[];
  textContent?: string;
  /** When set, Text/IsnText has mixed content (text + inline nodes) and should render these in order. */
  inlineSegments?: InlineSegment[];
  styles: ResolvedStyles;
  styleRefs: StyleReference[];
  props: Record<string, unknown>;
  sourceLocation: SourceLocation;
  edits?: StyleEdits;
}

export interface IRDocument {
  root: IRNode;
  sourceFile: string;
  sourceCode: string;
  componentName: string;
  meta: {
    parsedAt: number;
    parserVersion: string;
  };
}

// Code generation types
export interface StyleChange {
  cssProperty: string;
  oldValue: string;
  newValue: string;
  suggestedCodeChange: CodeChange;
}

export type CodeChange =
  | {
      strategy: 'replace-class';
      removeClassRef: string;
      addClassRef: string;
    }
  | {
      strategy: 'add-class';
      addClassRef: string;
    }
  | {
      strategy: 'add-inline';
      property: string;
      value: string | number;
    }
  | {
      strategy: 'modify-inline';
      property: string;
      oldValue: string | number;
      newValue: string | number;
    };

export interface StyleDiff {
  nodeId: IRNodeId;
  nodePath: string;
  sourceLocation: SourceLocation;
  changes: StyleChange[];
}
