'use strict';

const fs = require('fs/promises');
const path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');
const { resolveOptionalProfilePath, validateSingleLineString } = require('./_shared');

// A deliberately small LSP client. It starts rust-analyzer per request, which
// avoids leaking processes between workspaces and keeps the jail boundary clear.
async function callRustAnalyzer(root, file, method, params, bin = 'rust-analyzer') {
  const child = spawn(bin, [], { cwd: root, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  let buffer = Buffer.alloc(0);
  const messages = [];
  child.stdout.on('data', chunk => {
    buffer = Buffer.concat([buffer, chunk]);
    while (true) {
      const sep = buffer.indexOf('\r\n\r\n');
      if (sep < 0) break;
      const header = buffer.subarray(0, sep).toString('utf8');
      const match = /Content-Length:\s*(\d+)/i.exec(header);
      if (!match) { buffer = buffer.subarray(sep + 4); continue; }
      const len = Number(match[1]);
      const start = sep + 4;
      if (buffer.length < start + len) break;
      try { messages.push(JSON.parse(buffer.subarray(start, start + len).toString('utf8'))); } catch {}
      buffer = buffer.subarray(start + len);
    }
  });
  let id = 0;
  const send = msg => {
    const body = Buffer.from(JSON.stringify(msg));
    child.stdin.write(`Content-Length: ${body.length}\r\n\r\n`);
    child.stdin.write(body);
  };
  const waitFor = async (predicate, timeout = 15000) => {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      const hit = messages.find(predicate);
      if (hit) return hit;
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    throw new Error('rust-analyzer timed out');
  };
  const rootUri = pathToFileURL(root).href;
  const uri = pathToFileURL(file).href;
  send({ jsonrpc: '2.0', id: ++id, method: 'initialize', params: { processId: process.pid, rootUri, capabilities: {} } });
  await waitFor(m => m.id === id);
  send({ jsonrpc: '2.0', method: 'initialized', params: {} });
  const text = await fs.readFile(file, 'utf8');
  send({ jsonrpc: '2.0', method: 'textDocument/didOpen', params: { textDocument: { uri, languageId: 'rust', version: 1, text } } });
  send({ jsonrpc: '2.0', id: ++id, method, params });
  const result = await waitFor(m => m.id === id);
  await new Promise(resolve => setTimeout(resolve, 250));
  send({ jsonrpc: '2.0', method: 'shutdown', params: null });
  send({ jsonrpc: '2.0', method: 'exit', params: null });
  child.kill();
  return { result: result.result, diagnostics: messages.filter(m => m.method === 'textDocument/publishDiagnostics') };
}

function resolveRustFile(deps, raw) {
  const resolved = resolveOptionalProfilePath(deps.pathGuard, raw, '', 'file_path', { cwd: deps.getProjectRoot() });
  if (!resolved) throw new Error('file_path is required');
  return resolved.abs;
}

const tools = [
  {
    name: 'rust_symbols', friendlyName: 'Rust Symbols', summary: 'List Rust symbols using rust-analyzer.', category: 'Rust / Cargo', profileKinds: ['rust'], profileExec: false, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    formatSummary: (_a, m) => `Rust symbols${m.file_path ? ` (${m.file_path})` : ''}`,
    isReadOnlyCall: () => true, description: 'Return document symbols for a Rust source file using rust-analyzer.',
    inputSchema: { type: 'object', properties: { file_path: { type: 'string', description: 'Workspace-relative Rust source file.' } }, required: ['file_path'] },
    async run({ file_path }, ctx, deps) {
      const file = resolveRustFile(deps, file_path);
      return callRustAnalyzer(deps.getProjectRoot(), file, 'textDocument/documentSymbol', { textDocument: { uri: pathToFileURL(file).href } }, deps.resolveActiveProfile()?.rustConfig?.rustAnalyzerPath || 'rust-analyzer');
    }
  },
  {
    name: 'rust_diagnostics', friendlyName: 'Rust Diagnostics', summary: 'Get Rust diagnostics using rust-analyzer.', category: 'Rust / Cargo', profileKinds: ['rust'], profileExec: false, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    formatSummary: (_a, m) => `Rust diagnostics${m.file_path ? ` (${m.file_path})` : ''}`,
    isReadOnlyCall: () => true, description: 'Return diagnostics published while rust-analyzer opens a Rust source file.',
    inputSchema: { type: 'object', properties: { file_path: { type: 'string', description: 'Workspace-relative Rust source file.' } }, required: ['file_path'] },
    async run({ file_path }, ctx, deps) {
      const file = resolveRustFile(deps, file_path);
      const out = await callRustAnalyzer(deps.getProjectRoot(), file, 'textDocument/documentSymbol', { textDocument: { uri: pathToFileURL(file).href } }, deps.resolveActiveProfile()?.rustConfig?.rustAnalyzerPath || 'rust-analyzer');
      return { diagnostics: out.diagnostics.map(x => x.params) };
    }
  }
];

module.exports = { tools, callRustAnalyzer };
