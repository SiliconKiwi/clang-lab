/** Local trusted-code playground. Does not sandbox native C++. */
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { basename, join } from 'node:path';
import { tmpdir } from 'node:os';
import { performance } from 'node:perf_hooks';

const root = fileURLToPath(new URL('.', import.meta.url));
const windows = process.platform === 'win32';
const compiler = ['native', 'build'].map(build =>
  join(root, '..', 'out', build, 'bin', windows ? 'clang++.exe' : 'clang++')
).find(existsSync);
if (!compiler) throw Error('Build the native compiler or extract the complete Windows package first.');
const version = execFileSync(compiler, ['--version'], { encoding: 'utf8', windowsHide: true });

// MSVC 14.52+ headers require Clang 22. A developer shell can override
// vcvars64.bat, and launching node directly bypasses the batch file.
function findCompatibleTools() {
  const roots = new Set();
  if (process.env.VCToolsInstallDir) roots.add(join(process.env.VCToolsInstallDir, '..'));
  if (process.env.VCINSTALLDIR) roots.add(join(process.env.VCINSTALLDIR, 'Tools', 'MSVC'));
  const installer = process.env['ProgramFiles(x86)'];
  const vswhere = installer && join(installer, 'Microsoft Visual Studio', 'Installer', 'vswhere.exe');
  if (vswhere && existsSync(vswhere)) {
    try {
      const installs = execFileSync(vswhere,
        ['-all', '-prerelease', '-products', '*', '-property', 'installationPath', '-utf8'],
        {encoding:'utf8', windowsHide:true, timeout:10000});
      for (const dir of installs.trim().split(/\r?\n/))
        if (dir) roots.add(join(dir, 'VC', 'Tools', 'MSVC'));
    } catch (e) { console.warn('Visual Studio discovery failed:', e.message); }
  }
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const name of readdirSync(root).sort().reverse()) {
      if (!/^14\.44\.\d+$/.test(name)) continue;
      const dir = join(root, name);
      if (['include/yvals_core.h', 'lib/x64/libcmt.lib', 'bin/Hostx64/x64/link.exe']
          .every(file => existsSync(join(dir,file)))) return dir;
    }
  }
}
const tools = windows ? findCompatibleTools() : undefined;
const toolArgs = tools ? ['-Xmicrosoft-visualc-tools-root', tools] : [];
const toolset = tools || (windows ? process.env.VCToolsInstallDir : undefined);
console.log('Compiler:', compiler);
if (windows) console.log('MSVC:', toolset || 'automatic discovery');
const port = Number(process.env.CLANG_LAB_PORT || '8765');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid CLANG_LAB_PORT');
const host = '127.0.0.1:' + port, origin = 'http://' + host;
const key = randomBytes(32).toString('hex');
const files = new Map([
  ['/', ['index.html', 'text/html']], ['/style.css', ['style.css', 'text/css']],
  ['/app.js', ['app.js', 'text/javascript']], ['/examples.js', ['examples.js', 'text/javascript']],
  ['/icons.svg', ['icons.svg', 'image/svg+xml']]
]);
const compilerInfo = { compiler, toolset, msvc: toolset && basename(toolset),
  version: version.match(/clang version (\S+)/)?.[1],
  target: version.match(/Target: (\S+)/)?.[1], key };
let active;

function processStep(cmd, args, cwd, stdin, signal, timeout, limit = 128 * 1024) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const child = spawn(cmd, args, { cwd, windowsHide: true, detached: !windows,
      stdio: ['pipe', 'pipe', 'pipe'] });
    let size = 0, problem = '';
    const chunks = [];
    function stop(reason) {
      if (problem) return;
      problem = reason;
      if (!child.pid) return;
      if (windows) {
        const killer = spawn(join(process.env.SystemRoot, 'System32', 'taskkill.exe'),
          ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
        // Some Windows hosts disallow taskkill or return a nonzero status.
        // Always retain a direct handle to the process we started.
        const fallback = () => {
          if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
        };
        killer.on('error', fallback);
        killer.on('close', fallback);
        setTimeout(fallback, 500).unref();
      } else {
        try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill(); }
      }
    }
    const abort = () => stop('Stopped');
    const timer = setTimeout(() => stop('Time limit exceeded'), timeout);
    signal.addEventListener('abort', abort);
    if (signal.aborted) abort();
    function capture(data) {
      if (size < limit) chunks.push(data.subarray(0, limit - size));
      size += data.length;
      if (size > limit) stop('Output limit exceeded');
    }
    child.stdout.on('data', capture);
    child.stderr.on('data', capture);
    child.stdin.on('error', () => {}); // A program may close stdin before reading.
    child.stdin.end(stdin);
    child.on('error', reject);
    child.on('close', code => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      resolve({ code, problem, text: Buffer.concat(chunks).toString().replaceAll('\r\n', '\n'),
        ms: Math.round(performance.now() - start) });
    });
  });
}

async function execute({source, input, standard, opt, extensions, action}, signal) {
  const dir = await mkdtemp(join(tmpdir(), 'clang-lab-'));
  try {
    const exe = join(dir, windows ? 'snippet.exe' : 'snippet');
    await writeFile(join(dir, 'snippet.cpp'), source);
    const args = [...toolArgs, '-std=' + standard, '-' + opt, '-Wall', '-Wextra', '-fno-color-diagnostics',
      '-fdiagnostics-format=clang', '-ferror-limit=12'];
    if (extensions) args.push('-fexperimental-invoke');
    args.push('snippet.cpp');
    const listing = action === 'asm' || action === 'ir';
    if (listing) args.push('-S', action === 'asm' ? '-masm=intel' : '-emit-llvm', '-o', 'listing.txt');
    else if (action === 'check') args.push('-fsyntax-only');
    else args.push('-o', exe);
    const build = await processStep(compiler, args, dir, '', signal, 30000);
    if (windows && build.code && build.text.includes('STL1000')) {
      build.text = 'MSVC headers incompatible with this Clang build. Install the MSVC v143 14.44 x64/x86 tools in Visual Studio Installer and restart Clang Lab.\n\n' + build.text;
    }
    const result = { build, action };
    if (build.code !== 0 || build.problem || signal.aborted) return result;
    if (listing) {
      const {open} = await import('node:fs/promises');
      const file = await open(join(dir, 'listing.txt'));
      try {
        const buffer = Buffer.alloc(512 * 1024);
        const {bytesRead} = await file.read(buffer);
        result.listing = buffer.subarray(0, bytesRead).toString();
        if ((await file.stat()).size > bytesRead) result.listing += '\n… listing truncated at 512 KiB';
      } finally { await file.close(); }
    } else if (action === 'run') result.run = await processStep(exe, [], dir, input, signal, 5000);
    return result;
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {
      console.warn('Could not remove temporary directory', dir);
    });
  }
}

const server = createServer(async (req, res) => {
  const send = (status, data, type = 'application/json') => {
    if (res.destroyed) return;
    res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'" });
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  };
  if (req.headers.host !== host || (req.url !== '/' && req.headers['sec-fetch-site'] && !['same-origin','none'].includes(req.headers['sec-fetch-site'])))
    return send(403, {error: 'Local access only'});
  try {
    if (req.method === 'GET' && files.has(req.url)) {
      const [name, mime] = files.get(req.url);
      return send(200, readFileSync(join(root, name)), mime);
    }
    if (req.method === 'GET' && req.url === '/api/compiler') return send(200, compilerInfo);
    if (req.method !== 'POST' || req.url !== '/api/compile') return send(404, {error:'Unknown route'});
    if (req.headers.origin !== origin || req.headers['x-lab-key'] !== key ||
        req.headers['content-type'] !== 'application/json') return send(403, {error: 'Reload the playground to reconnect.'});
    const chunks = [];
    let length = 0;
    for await (const part of req) {
      length += part.length;
      if (length > 512 * 1024) return send(413, {error:'Request exceeds 512 KiB.'});
      chunks.push(part);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString());
    if (!data || typeof data.source !== 'string' || Buffer.byteLength(data.source) > 128*1024 ||
        typeof data.input !== 'string' || Buffer.byteLength(data.input) > 32*1024 ||
        !['c++20','c++23','c++26'].includes(data.standard) || typeof data.extensions !== 'boolean' ||
        !['O0','O1','O2','O3','Os'].includes(data.opt) || !['run','check','asm','ir'].includes(data.action))
      return send(400, {error:'Invalid options or size. Limit source to 128 KiB and stdin to 32 KiB.'});
    if (active) return send(409, {error:'Compiler busy. Wait for the current job to finish.'});
    const controller = active = new AbortController();
    res.on('close', () => { if (!res.writableEnded) controller.abort(); });
    try { send(200, await execute(data, controller.signal)); }
    finally { active = null; }
  } catch (e) {
    if (e instanceof SyntaxError) return send(400, {error:'Invalid JSON.'});
    console.error(e);
    send(500, {error:'The compiler could not start or finish. Check the launcher window.'});
  }
});
server.on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? 'Port already in use. Set CLANG_LAB_PORT to another port.' : e.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log('Clang Lab  ' + origin + '\nRun trusted snippets only. Native code has your account permissions.\nPress Ctrl+C to stop.');
  if (windows && !process.argv.includes('--no-open'))
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', origin], {windowsHide: true, stdio:'ignore'}).unref();
});
process.on('SIGINT', () => { active?.abort(); server.close(); server.closeIdleConnections?.(); });
