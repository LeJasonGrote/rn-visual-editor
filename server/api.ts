import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const PORT = Number(process.env.VISUAL_EDITOR_API_PORT ?? 3001);

// Security: only allow access to files within allowed directories
const ALLOWED_ROOTS = [
  '/Users/jasonvega/ISN/isn-mobile-app/src',
  '/Users/jasonvega/ISN/rn-visual-editor/src/mocks',
];

function isPathAllowed(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  return ALLOWED_ROOTS.some(root => resolved.startsWith(root));
}

/** All .ts/.tsx files under rootDir, with paths relative to rootDir (posix). */
function listTypeScriptFilesRecursive(rootDir: string): Array<{ name: string; filename: string; path: string }> {
  const out: Array<{ name: string; filename: string; path: string }> = [];

  function walk(dir: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.name.startsWith('.')) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        if (ent.name === 'node_modules') continue;
        walk(full);
      } else if (ent.isFile() && (ent.name.endsWith('.tsx') || ent.name.endsWith('.ts'))) {
        const rel = path.relative(rootDir, full);
        const relPosix = rel.split(path.sep).join('/');
        const name = relPosix.replace(/\.tsx?$/, '');
        out.push({ name, filename: relPosix, path: full });
      }
    }
  }

  walk(rootDir);
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Resolve string constants from a TypeScript/JavaScript source file.
 * Finds patterns like: export const FOO = 'bar';
 */
function extractStringConstants(source: string): Record<string, string> {
  const constants: Record<string, string> = {};
  // Match: export const NAME = 'value' or export const NAME = "value"
  // Handles escaped quotes (e.g., \') within the string
  const re = /export\s+const\s+([A-Z_][A-Z_0-9]*)\s*(?::\s*\w+\s*)?=\s*(['"])((?:[^\\]|\\.)*?)\2/g;
  let m;
  while ((m = re.exec(source)) !== null) {
    // Unescape common escape sequences
    constants[m[1]] = m[3].replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  return constants;
}

/**
 * Resolve imported constants from the source file's import declarations.
 * Reads the imported files and extracts string constant values.
 */
function resolveImportedConstants(source: string, filePath: string): Record<string, string> {
  const constants: Record<string, string> = {};
  const fileDir = path.dirname(filePath);

  // Match import declarations with named imports
  const importRe = /import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g;
  let im;
  while ((im = importRe.exec(source)) !== null) {
    const importedNames = im[1].split(',').map(n => n.trim().split(/\s+as\s+/).pop()!.trim()).filter(Boolean);
    const importPath = im[2];

    // Only resolve relative imports within allowed paths
    if (!importPath.startsWith('.')) continue;

    // Resolve the file path
    let resolvedPath = path.resolve(fileDir, importPath);
    if (!resolvedPath.endsWith('.ts') && !resolvedPath.endsWith('.tsx')) {
      if (fs.existsSync(resolvedPath + '.ts')) resolvedPath += '.ts';
      else if (fs.existsSync(resolvedPath + '.tsx')) resolvedPath += '.tsx';
      else if (fs.existsSync(resolvedPath + '/index.ts')) resolvedPath += '/index.ts';
      else if (fs.existsSync(resolvedPath + '/index.tsx')) resolvedPath += '/index.tsx';
    }

    if (!isPathAllowed(resolvedPath) || !fs.existsSync(resolvedPath)) continue;

    try {
      const importedSource = fs.readFileSync(resolvedPath, 'utf-8');
      const exportedConstants = extractStringConstants(importedSource);

      for (const name of importedNames) {
        if (name in exportedConstants) {
          constants[name] = exportedConstants[name];
        }
      }
    } catch {
      // Skip files that can't be read
    }
  }

  return constants;
}

// GET /api/file?path=... — read a source file
app.get('/api/file', (req, res) => {
  const filePath = req.query.path as string;
  if (!filePath) {
    res.status(400).json({ error: 'path query parameter required' });
    return;
  }
  if (!isPathAllowed(filePath)) {
    res.status(403).json({ error: 'Access denied: path not in allowed directories' });
    return;
  }

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const constants = resolveImportedConstants(content, filePath);
    res.json({ content, path: filePath, constants });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(404).json({ error: `File not found: ${message}` });
  }
});

// POST /api/file — write modified source back to disk
app.post('/api/file', (req, res) => {
  const { path: filePath, content } = req.body;
  if (!filePath || content === undefined) {
    res.status(400).json({ error: 'path and content required in request body' });
    return;
  }
  if (!isPathAllowed(filePath)) {
    res.status(403).json({ error: 'Access denied: path not in allowed directories' });
    return;
  }

  try {
    // Create backup first
    const backupPath = filePath + '.bak';
    if (fs.existsSync(filePath)) {
      fs.copyFileSync(filePath, backupPath);
    }
    fs.writeFileSync(filePath, content, 'utf-8');
    res.json({ success: true, path: filePath, backupPath });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ error: `Write failed: ${message}` });
  }
});

// GET /api/list-screens?dir=... — list .tsx files in a directory
app.get('/api/list-screens', (req, res) => {
  const dir =
    (req.query.dir as string) ||
    '/Users/jasonvega/ISN/isn-mobile-app/src/screens';

  if (!isPathAllowed(dir)) {
    res.status(403).json({ error: 'Access denied: directory not in allowed paths' });
    return;
  }

  try {
    const files = fs
      .readdirSync(dir)
      .filter(f => f.endsWith('.tsx') || f.endsWith('.ts'))
      .map(f => ({ name: f, path: path.join(dir, f) }));
    res.json({ files, dir });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(404).json({ error: `Directory not found: ${message}` });
  }
});

// Browsable directory groups for the screen browser UI
const BROWSE_CATEGORIES = [
  { label: 'Screens', dir: '/Users/jasonvega/ISN/isn-mobile-app/src/screens' },
  { label: 'Components', dir: '/Users/jasonvega/ISN/isn-mobile-app/src/components/custom' },
];

// GET /api/browse — list all browsable files grouped by category
app.get('/api/browse', (_req, res) => {
  const categories = BROWSE_CATEGORIES.map(({ label, dir }) => {
    try {
      const files = listTypeScriptFilesRecursive(dir);
      return { label, dir, files };
    } catch {
      return { label, dir, files: [] };
    }
  });
  res.json({ categories });
});

app.listen(PORT, () => {
  console.log(`[RN Visual Editor API] Server running on http://localhost:${PORT}`);
  console.log(`[RN Visual Editor API] Allowed paths:`);
  ALLOWED_ROOTS.forEach(r => console.log(`  - ${r}`));
}).on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[RN Visual Editor API] Port ${PORT} is in use. Stop the other process or use a different port.`);
  } else {
    console.error('[RN Visual Editor API] Server error:', err);
  }
  process.exit(1);
});
