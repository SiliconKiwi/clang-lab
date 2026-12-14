import {examples, template} from './examples.js';

const $ = id => document.getElementById(id);
const code = $('code'), input = $('input'), dialog = $('dialog');
const tabs = [...document.querySelectorAll('[data-view]')];
const icon = name => '<svg class="icon" aria-hidden="true"><use href="/icons.svg#' + name + '"></use></svg>';
const node = (tag, text = '', cls = '') => {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
};
for (const el of document.querySelectorAll('[data-icon]')) {
  el.innerHTML = icon(el.dataset.icon);
  if (el.title) el.setAttribute('aria-label', el.title);
}
let toastTimer;
function notify(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').hidden = true, 3200);
}

function promptUser(title, message, label, name, accept) {
  dialog.querySelector('h3').textContent = title;
  $('message').replaceChildren(message);
  $('title').value = name || '';
  $('title').hidden = $('title').disabled = name == null;
  $('form').hidden = !label;
  $('confirm').textContent = label;
  $('form').onsubmit = event => {
    event.preventDefault();
    const value = $('title').value.trim();
    if (name != null && !value) return $('title').focus();
    if (accept(value) !== false) dialog.close();
  };
  dialog.showModal();
  if (name != null) $('title').select();
}
$('close').onclick = $('cancel').onclick = () => dialog.close();
$('help').onclick = () => {
  hideDrawer();
  const ref = node('div');
  for (const ex of examples) {
    const p = node('p');
    p.append(node('strong', ex.token + '  ' + ex.title), ' — ' + ex.hint);
    ref.append(p);
  }
  ref.append(node('p','Ctrl+Enter runs. Ctrl+Shift+Enter checks syntax. Ctrl+S saves a copy. Edits stay in this browser. Use Download for a portable file.'));
  ref.append(node('p','Only use trusted code. Compilation and execution happen locally with your account permissions. Execution stops after 5 seconds.'));
  promptUser('Quick reference', ref);
};

let state = {drafts:{}, saved:[], current:examples[0].id, standard:'c++23', opt:'-O2', extensions:true};
try { Object.assign(state, JSON.parse(localStorage.getItem('clang-lab-v1'))); } catch {}
let current, compiler, job, view = 'output', errorLines = new Set(), cache = {};
let persistTimer;
function persist() {
  clearTimeout(persistTimer);
  try { localStorage.setItem('clang-lab-v1', JSON.stringify(state)); }
  catch { notify('Browser storage is full or disabled. Download your code to keep it.'); }
}
function all() { return [...examples, ...state.saved]; }
function documentName(item) { return (item.token ? item.id : item.title) + '.cpp'; }
function toggleInput(open) {
  $('stdinButton').setAttribute('aria-expanded', String(open));
  input.hidden = !open;
}
$('stdinButton').onclick = () => { toggleInput(input.hidden); if (!input.hidden) input.focus(); };
function hideDrawer(){ document.body.classList.remove('drawer'); }
$('sidebarButton').onclick = () => document.body.classList.toggle(matchMedia('(max-width:1030px)').matches ? 'drawer' : 'fold');
$('scrim').onclick = hideDrawer;

function sidebar() {
  $('examples').replaceChildren();
  $('saved').replaceChildren();
  for (const item of all()) {
    const button = node('button');
    if (item.token) button.append(node('span',item.token,'token'));
    else button.innerHTML = icon('file');
    button.append(node('span',item.token ? item.title : documentName(item)));
    button.title = item.hint || documentName(item);
    button.classList.toggle('active', item === current);
    if (item === current) button.setAttribute('aria-current','page');
    button.onclick = () => select(item);
    $(item.token ? 'examples':'saved').append(button);
  }
  if (!state.saved.length) $('saved').append(node('p','Saved snippets appear here.','empty'));
}
function select(item) {
  hideDrawer();
  if (current === item) return;
  stop();
  state.current = item.id;
  current = item;
  const draft = state.drafts[item.id] || item;
  code.value = draft.source;
  input.value = draft.input || '';
  code.scrollTop = code.scrollLeft = 0;
  code.setSelectionRange(0,0);
  $('name').textContent = documentName(item);
  document.title = documentName(item) + ' · Clang Lab';
  $('reset').title = item.token ? 'Reset example' : 'Delete snippet';
  $('reset').setAttribute('aria-label',$('reset').title);
  $('reset').innerHTML = icon(item.token ? 'reset':'trash');
  toggleInput(!!input.value);
  sidebar();
  clear();
  changes();
  render();
  persist();
}
function saveAs(source, stdin, title, label) {
  promptUser(label, 'Saved in this browser. Download a .cpp file for use elsewhere.', 'Save', title, value => {
    const name = value.replace(/\.cpp$/i,'').replace(/[\\/:*?"<>|]/g,'_').trim();
    if (!name || all().some(x => documentName(x).toLowerCase() === name.toLowerCase()+'.cpp')) {
      $('message').textContent = 'Choose a unique filename.'; return false;
    }
    const item = {id:crypto.randomUUID(), title:name, source, input:stdin};
    state.saved.push(item);
    select(item);
    notify('Saved ' + documentName(item));
  });
}
$('new').onclick = () => saveAs(template,'','snippet_' + (state.saved.length+1),'New snippet');
$('save').onclick = () => saveAs(code.value,input.value, documentName(current).slice(0,-4)+'_copy','Save as');
$('reset').onclick = () => {
  if (current.token) {
    promptUser('Reset example?', 'Replace your changes with the original code and input.', 'Reset', null, () => {
      const ex = current;
      delete state.drafts[ex.id]; current = null; select(ex);
    });
  } else {
    promptUser('Delete snippet?', 'Remove '+documentName(current)+' from this browser.', 'Delete', null, () => {
      state.saved = state.saved.filter(item=>item !== current);
      delete state.drafts[current.id]; select(examples[0]);
    });
  }
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  $('file').value = '';
  if (file.size > 131072) return notify('Choose a file under 128 KiB.');
  saveAs(await file.text(),'',file.name.replace(/\.[^.]*$/,''),'Open file');
};
$('download').onclick = () => {
  const a = node('a');
  a.href = URL.createObjectURL(new Blob([code.value], {type:'text/plain;charset=utf-8'}));
  a.download = documentName(current); a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};
function changes() {
  const modified = code.value !== current.source || input.value !== (current.input || '');
  $('edited').hidden = !current.token || !modified;
  $('inputMark').textContent = input.value ? '•' : '';
  if (modified) state.drafts[current.id] = {source:code.value,input:input.value};
  else delete state.drafts[current.id];
  clearTimeout(persistTimer);
  persistTimer = setTimeout(persist, 300);
}
window.addEventListener('pagehide', persist);

const tokenPattern = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|#[ \t]*\w+|<[\w./]+>(?=[ \t]*(?:\/\/.*)?$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|\b(?:0x[\da-fA-F]+|\d+(?:\.\d*)?)[uUlLfF]*\b|\b[A-Za-z_]\w*\b|\|>|[@~]\{?|\^|::|[=<>+*%&!/-]+/gm;
const types = new Set('int long short unsigned signed float double void bool char wchar_t auto size_t std string vector struct class enum namespace typename template decltype const volatile static constexpr consteval inline noexcept'.split(' '));
const keywords = new Set('return if else while do for case break continue switch default using new delete try throw catch private public protected virtual override final friend true false nullptr requires concept static_assert co_await co_return yield'.split(' '));
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function colorize(text) {
  let pos = 0, output = '';
  for (const match of text.matchAll(tokenPattern)) {
    const tok = match[0], start = match.index;
    output += escape(text.slice(pos,start));
    pos = start + tok.length;
    const kind = tok.startsWith('//') || tok.startsWith('/*') ? 'comment' :
      tok.startsWith('#') ? 'directive' : /^["']|^<[\w./]+>$/.test(tok) ? 'str' :
      /^[0-9]/.test(tok) ? 'num' : types.has(tok) ? 'type' : keywords.has(tok) ? 'kw' :
      /^(?:@|~\{|\^|\|>)/.test(tok) ? 'ext' : /^\w/.test(tok) ?
      (/^\s*\(/.test(text.slice(pos,pos+16)) ? 'fn' : '') : 'op';
    output += kind ? '<span class="' + kind + '">' + escape(tok) + '</span>' : escape(tok);
  }
  return output + escape(text.slice(pos)) + '\n';
}
function syncScroll() {
  $('gutter').scrollTop = $('highlight').scrollTop = code.scrollTop;
  $('highlight').scrollLeft = code.scrollLeft;
}
function cursor() {
  const p = code.selectionDirection === 'backward' ? code.selectionStart : code.selectionEnd;
  const lines = code.value.slice(0,p).split('\n'), n = lines.length;
  $('position').textContent = 'Ln '+n+', Col '+(lines[n-1].length+1);
  $('gutter').querySelector('.current')?.classList.remove('current');
  $('gutter').children[n-1]?.classList.add('current');
}
function render() {
  $('highlight').innerHTML = colorize(code.value);
  const count = code.value.split('\n').length;
  $('gutter').innerHTML = Array.from({length:count},(_,i) =>
    '<div'+(errorLines.has(i+1) ? ' class="error"' : '')+'>'+(i+1)+'</div>').join('');
  cursor(); syncScroll();
}
function invalidate() {
  cache = {};
  if ($('log').textContent || $('exit').textContent) {
    $('status').replaceChildren('Source or options changed · results out of date');
    $('status').className = '';
  }
  errorLines.clear();
}
code.oninput = () => { invalidate(); changes(); render(); };
input.oninput = () => { invalidate(); changes(); render(); };
code.onscroll = syncScroll;
code.onkeyup = code.onclick = code.onselect = cursor;
code.onkeydown = event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const start = code.selectionStart, before = code.value.slice(0,start);
  let value;
  if (event.key === 'Tab') value = ' '.repeat(4);
  else if (event.key === 'Enter') {
    const line = before.slice(before.lastIndexOf('\n')+1);
    value = '\n'+line.match(/^\s*/)[0]+(line.trimEnd().endsWith('{')?'    ':'');
  } else return;
  event.preventDefault();
  if (!document.execCommand('insertText',false,value)) {
    code.setRangeText(value,start,code.selectionEnd,'end');
    code.oninput();
  }
};
function jump(line, column) {
  const lines = code.value.split('\n');
  const offset = lines.slice(0,line-1).reduce((n,s)=>n+s.length+1,0)+column-1;
  code.focus();code.setSelectionRange(offset,offset);
  code.scrollTop = (line-1)*parseFloat(getComputedStyle(code).lineHeight) - code.clientHeight/3;
  cursor(); syncScroll();
}

function showTab(name) {
  view = name;
  tabs.forEach(t => {
    t.classList.toggle('selected', t.dataset.view === name);
    t.setAttribute('aria-pressed',String(t.dataset.view === name));
  });
  $('results').scrollTop = $('results').scrollLeft = 0;
  $('log').classList.toggle('listing',name !== 'output');
}
function status(message, kind='', ms=null) {
  const el = $('status');
  el.className = kind;
  el.innerHTML = icon(kind === 'bad' ? 'alert' : kind === 'ok' ? 'checkcircle':'terminal');
  el.append(node('span',message));
  if (ms != null) {
    const duration = node('span','','time');
    duration.innerHTML = icon('clock');
    duration.append(ms < 1000 ? ms+' ms' : (ms/1000).toFixed(2)+' s');
    el.append(duration);
  }
}
function empty() {
  $('log').replaceChildren(); $('exit').replaceChildren();
  errorLines.clear();
}
function clear() {
  cache = {};
  showTab('output'); empty(); render();
  status('Ready to compile');
}
$('clear').onclick = clear;
$('copy').onclick = async () => {
  const text = $('log').textContent;
  if (!text) return notify('No results to copy.');
  try { await navigator.clipboard.writeText(text); notify('Copied to clipboard'); }
  catch { notify('Clipboard unavailable. Select the output to copy it.'); }
};
function display(result) {
  const {build,run,action,listing} = result;
  empty();
  const failed = build.code !== 0 || build.problem;
  const badRun = run && (run.code !== 0 || run.problem);
  const label = build.problem || (failed ? 'Compilation failed' : run?.problem ||
    (badRun ? 'Program failed' : action === 'check' ? 'Syntax check passed' : 'Compiled successfully'));
  status(label, failed || badRun ? 'bad' : 'ok',build.ms);
  const log = $('log');
  for (const line of build.text.split('\n')) {
    if (!line) continue;
    const match = line.match(/^snippet\.cpp:(\d+):(\d+): (.*)/);
    if (match) {
      const link = node('button',documentName(current)+line.slice(11),'diagnostic');
      if (!match[3].includes('error:')) link.classList.add('warn');
      else errorLines.add(+match[1]);
      link.onclick = () => jump(+match[1],+match[2]);
      log.append(link,'\n');
    } else log.append(line+'\n');
  }
  if (listing) log.append(listing);
  if (run) {
    log.append(run.text.replace(/\n$/,''));
    const exit = $('exit');
    exit.className = badRun ? 'bad':'';
    exit.innerHTML = icon(badRun ? 'alert':'check');
    exit.append((run.problem || 'Exited with code ' + run.code) + '  ·  ' + run.ms + ' ms');
  }
  render();
}
function busy(value) {
  $('run').disabled = !compiler;
  $('check').disabled = !compiler || value;
  $('clear').disabled = value;
  $('run').classList.toggle('busy',value);
  $('run').innerHTML = value ? icon('stop')+'Stop <kbd>Esc</kbd>' : icon('play')+'Run <kbd>Ctrl ↵</kbd>';
  $('run').title = value ? 'Stop (Esc)' : 'Compile and run (Ctrl+Enter)';
}
function stop() {
  if (!job) return;
  job.abort(); job = null;
  busy(false); status('Stopped');
}
function requestData() {
  return {source:code.value,input:input.value,standard:state.standard,opt:state.opt.slice(1),
    extensions:state.extensions && state.standard!=='c++20'};
}
async function compile(action) {
  if (!compiler || job) return;
  const name = ['check','run'].includes(action) ? 'output' : action;
  const payload = requestData();
  const controller = job = new AbortController();
  busy(true);
  showTab(name); empty(); render();
  status(action === 'check' ? 'Checking syntax…' : action === 'run' ? 'Compiling and running…':'Generating listing…');
  try {
    const response = await fetch('/api/compile', {method:'POST',signal:controller.signal,
      headers:{'Content-Type':'application/json','X-Lab-Key':compiler.key},
      body:JSON.stringify({...payload,action})});
    const result = await response.json();
    if (job !== controller) return;
    if (result.error) throw Error(result.error);
    if (JSON.stringify(payload) !== JSON.stringify(requestData())) return status('Source changed. Run again for current results.');
    cache[name] = result;
    display(result);
  } catch (err) {
    if (job === controller) status(err.message === 'Failed to fetch' ? 'Server unavailable. Restart Clang Lab and reload.' : err.message,'bad');
  } finally {
    if (job === controller) { job=null; busy(false); }
  }
}
for (const tab of tabs) tab.onclick = () => {
  if (job) return notify('Stop the current job or wait for it to finish.');
  const name = tab.dataset.view;
  if (cache[name]) { showTab(name); display(cache[name]); }
  else if (name === 'output') { showTab(name); empty();render();status('Press Run to execute'); }
  else compile(name);
};
$('run').onclick = () => job ? stop() : compile('run');
$('check').onclick = () => compile('check');
function options() {
  $('standard').value = state.standard;
  $('opt').value = state.opt;
  $('extensions').disabled = state.standard === 'c++20';
  $('extensions').checked = !$('extensions').disabled && state.extensions;
}
for (const id of ['opt','standard','extensions']) $(id).onchange = () => {
  state[id] = id === 'extensions' ? $(id).checked : $(id).value;
  options(); invalidate();render();persist();
  if (state.standard === 'c++20') notify('The experimental syntax requires C++23 or newer.');
};
document.addEventListener('keydown', e => {
  if (dialog.open) return;
  if (e.key === 'Escape') { hideDrawer(); stop(); }
  if (!(e.ctrlKey || e.metaKey)) return;
  if (e.key === 'Enter') { e.preventDefault(); compile(e.shiftKey ? 'check':'run'); }
  if (e.key.toLowerCase() === 's') { e.preventDefault(); $('save').click(); }
});
const work = document.querySelector('.work');
function resize(percent) {
  const max = Math.max(50,Math.min(75,100-33500/work.clientWidth));
  const n = Math.max(32,Math.min(max,percent));
  work.style.setProperty('--ratio',n+'%');
  $('split').setAttribute('aria-valuenow',String(Math.round(n)));
  syncScroll();
}
$('split').onpointerdown = e => $('split').setPointerCapture(e.pointerId);
$('split').onpointermove = e => {
  if ($('split').hasPointerCapture(e.pointerId)) resize((e.clientX-work.getBoundingClientRect().left)*100/work.clientWidth);
};
$('split').onkeydown = e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    resize(100*document.querySelector('.source').clientWidth/work.clientWidth + (e.key === 'ArrowLeft'?-3:3));
  }
};
$('split').ondblclick = () => resize(60);
function font(n) {
  state.font = Math.min(23,Math.max(11,n));
  document.documentElement.style.setProperty('--size',state.font+'px');syncScroll();persist();
}
$('fontDown').onclick = () => font(parseFloat(getComputedStyle(code).fontSize)-1);
$('fontUp').onclick = () => font(parseFloat(getComputedStyle(code).fontSize)+1);
if (state.font) font(state.font);

async function start() {
  options();
  select(all().find(it => it.id === state.current) || examples[0]);
  busy(false);
  try {
    const info = await fetch('/api/compiler');
    if (!info.ok) throw Error();
    compiler = await info.json();
    $('compiler').textContent = 'Clang '+compiler.version + (compiler.msvc ? ' · MSVC '+compiler.msvc : '');
    $('version').title = [compiler.compiler, compiler.toolset].filter(Boolean).join('\n');
    $('version').classList.add('online');
    $('target').textContent = compiler.target;
    busy(false);
    // Only the exact bundled demo can run automatically, never saved or imported code.
    if (current === examples[0] && code.value === examples[0].source && !input.value &&
        state.standard === 'c++23' && state.extensions) compile('run');
  } catch {
    $('compiler').textContent = 'Offline';
    status('Cannot connect. Start playground.cmd and reload.','bad');
  }
}
start();
