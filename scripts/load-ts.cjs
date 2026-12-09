const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const ts = require('typescript');
const cache = new Map();

function loadTs(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const target = { exports: {} };
  cache.set(file, target);
  const localRequire = createRequire(file);
  const resolve = name => name.startsWith('.') ? loadTs(path.resolve(path.dirname(file), name + '.ts')) : localRequire(name);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)(resolve, target, target.exports);
  return target.exports;
}

module.exports = { loadTs };
