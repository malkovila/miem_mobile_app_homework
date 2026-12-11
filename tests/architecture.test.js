import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse } from 'espree';

const root = path.resolve('src');
async function files(dir) {
  return (
    await Promise.all(
      (await readdir(dir, { withFileTypes: true })).map((entry) => {
        const name = path.join(dir, entry.name);
        return entry.isDirectory() ? files(name) : name.endsWith('.js') ? [name] : [];
      }),
    )
  ).flat();
}
function layer(name) {
  return (
    ['domain/model', 'domain/use-cases', 'data/mappers', 'data/repositories', 'data/sources'].find(
      (prefix) => name.startsWith(prefix + '/'),
    ) ?? name.split('/')[0]
  );
}
const allowed = {
  core: ['core'],
  'domain/model': ['domain/model', 'core'],
  'domain/use-cases': ['domain/use-cases', 'domain/model', 'core'],
  'data/mappers': ['data/mappers', 'domain/model', 'core'],
  'data/repositories': ['data/repositories', 'data/mappers', 'domain/model', 'core'],
  'data/sources': ['data/sources', 'core'],
  platform: ['platform', 'core'],
  ui: ['ui', 'domain/model', 'core'],
  app: ['app', 'core', 'domain/use-cases', 'data/repositories', 'data/sources', 'platform', 'ui'],
  'main.js': ['app', 'ui'],
};
function visit(node, fn) {
  if (!node || typeof node !== 'object') return;
  fn(node);
  for (const [key, child] of Object.entries(node)) {
    if (key === 'parent') continue;
    if (Array.isArray(child)) child.forEach((item) => visit(item, fn));
    else if (child && typeof child === 'object') visit(child, fn);
  }
}

test('import graph enforces layer boundaries, platform isolation and absence of cycles', async () => {
  const graph = new Map(),
    errors = [];
  for (const file of await files(root)) {
    const name = path.relative(root, file).replaceAll('\\', '/');
    const from = layer(name),
      edges = [];
    const ast = parse(await readFile(file, 'utf8'), {
      ecmaVersion: 'latest',
      sourceType: 'module',
    });
    visit(ast, (node) => {
      const source = [
        'ImportDeclaration',
        'ExportNamedDeclaration',
        'ExportAllDeclaration',
        'ImportExpression',
      ].includes(node.type)
        ? node.source?.value
        : undefined;
      if (source) {
        if (source.startsWith('.')) {
          if (!source.endsWith('.js')) {
            if (name !== 'main.js') errors.push(`${name}: unexpected asset ${source}`);
            return;
          }
          const target = path
            .relative(root, path.resolve(path.dirname(file), source))
            .replaceAll('\\', '/');
          edges.push(target);
          if (!allowed[from]?.includes(layer(target))) errors.push(`${name} -> ${target}`);
        } else if (
          !(from === 'app' || from === 'platform' || from === 'data/sources') ||
          !source.startsWith('@capacitor/')
        ) {
          errors.push(`${name}: external dependency ${source}`);
        }
      }
      if (
        ['ui', 'domain/model', 'domain/use-cases'].includes(from) &&
        node.type === 'Identifier' &&
        ['localStorage', 'sessionStorage', 'indexedDB', 'Capacitor', 'Preferences'].includes(
          node.name,
        )
      )
        errors.push(`${name}: infrastructure ${node.name}`);
      if (
        from.startsWith('domain/') &&
        node.type === 'Identifier' &&
        ['document', 'window', 'navigator', 'setTimeout', 'setInterval'].includes(node.name)
      )
        errors.push(`${name}: platform global ${node.name}`);
      if (
        from.startsWith('domain/') &&
        node.type === 'AssignmentExpression' &&
        node.left?.type === 'MemberExpression' &&
        ['screen', 'week', 'category'].includes(node.left.property?.name)
      )
        errors.push(`${name}: presentation mutation in domain`);
    });
    graph.set(name, edges);
  }
  const visited = new Set(),
    stack = new Set();
  function walk(name) {
    if (stack.has(name)) {
      errors.push(`cycle: ${[...stack, name].join(' -> ')}`);
      return;
    }
    if (visited.has(name)) return;
    assert(graph.has(name), `Missing import: ${name}`);
    visited.add(name);
    stack.add(name);
    for (const edge of graph.get(name)) walk(edge);
    stack.delete(name);
  }
  for (const name of graph.keys()) walk(name);
  assert.deepEqual(errors, []);
});
