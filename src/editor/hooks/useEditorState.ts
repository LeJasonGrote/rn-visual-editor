import { useState, useCallback, useMemo } from 'react';
import type { IRDocument, IRNode } from '../../types/ir';

interface EditorState {
  irDocument: IRDocument | null;
  selectedId: string | null;
  hoveredId: string | null;
}

function findNodeById(node: IRNode, id: string): IRNode | null {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findNodeById(child, id);
    if (found) return found;
  }
  if (node.inlineSegments) {
    for (const seg of node.inlineSegments) {
      if (seg.type === 'node') {
        const found = findNodeById(seg.node, id);
        if (found) return found;
      }
    }
  }
  return null;
}

function cloneDocument(doc: IRDocument): IRDocument {
  return structuredClone(doc);
}

export function useEditorState() {
  const [state, setState] = useState<EditorState>({
    irDocument: null,
    selectedId: null,
    hoveredId: null,
  });
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);

  const loadDocument = useCallback((doc: IRDocument) => {
    setState({ irDocument: doc, selectedId: null, hoveredId: null });
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const setSelectedId = useCallback((id: string | null) => {
    setState(prev => ({ ...prev, selectedId: id }));
  }, []);

  const setHoveredId = useCallback((id: string | null) => {
    setState(prev => ({ ...prev, hoveredId: id }));
  }, []);

  const updateNodeStyle = useCallback(
    (nodeId: string, cssProperty: string, cssValue: string) => {
      setState(prev => {
        if (!prev.irDocument) return prev;

        // Push current state to undo stack
        setUndoStack(u => [...u, JSON.stringify(prev.irDocument)]);
        setRedoStack([]);

        const newDoc = cloneDocument(prev.irDocument);
        const node = findNodeById(newDoc.root, nodeId);
        if (!node) return prev;

        if (!node.edits) {
          node.edits = { changes: {}, lastModified: Date.now() };
        }
        node.edits.changes[cssProperty] = cssValue;
        node.edits.lastModified = Date.now();

        return { ...prev, irDocument: newDoc };
      });
    },
    []
  );

  const undo = useCallback(() => {
    setUndoStack(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const rest = prev.slice(0, -1);

      setState(s => {
        if (s.irDocument) {
          setRedoStack(r => [...r, JSON.stringify(s.irDocument)]);
        }
        return { ...s, irDocument: JSON.parse(last) };
      });

      return rest;
    });
  }, []);

  const redo = useCallback(() => {
    setRedoStack(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      const rest = prev.slice(0, -1);

      setState(s => {
        if (s.irDocument) {
          setUndoStack(u => [...u, JSON.stringify(s.irDocument)]);
        }
        return { ...s, irDocument: JSON.parse(last) };
      });

      return rest;
    });
  }, []);

  const getSelectedNode = useMemo(() => {
    if (!state.irDocument || !state.selectedId) return null;
    return findNodeById(state.irDocument.root, state.selectedId);
  }, [state.irDocument, state.selectedId]);

  const canUndo = undoStack.length > 0;
  const canRedo = redoStack.length > 0;

  return {
    irDocument: state.irDocument,
    selectedId: state.selectedId,
    hoveredId: state.hoveredId,
    loadDocument,
    setSelectedId,
    setHoveredId,
    updateNodeStyle,
    undo,
    redo,
    getSelectedNode,
    canUndo,
    canRedo,
  };
}
