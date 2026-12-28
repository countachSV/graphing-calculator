let body = document.getElementById('screen-body');
let soft = document.getElementById('screen-soft');
let title_el = document.getElementById('screen-title');
let mode_el =  document.getElementById('screen-mode');
let current = null;
let menu_cursor = 0;
let angle = 'deg';
let ans = 0;
let vars = {a: 0, b: 0, c: 0, d: 0};
let shift_on = false;
let field = null;
let timer = null;

function el(tag, cls, txt){
      let e = document.createElement(tag);
    if(cls) e.className = cls;
    if (txt !== undefined) e.textContent=txt;
    return e;
}

function clear_body() {
  stop_anim();
  body.innerHTML = '';
}

function stop_anim(){
  if (timer) {clearInterval(timer); timer = null;}
}

function set_soft(list){
  soft.innerHTML='';
  for (let i = 0; i < 6;i++) soft.appendChild(el('div','', list[i] || ''));
}

function set_title(t) {title_el.textContent = t;}
function set_mode(){
  mode_el.textContent = angle === 'deg' ? 'DEG' : 'RAD';}
function fmt(v){
  if (typeof v ==='string') return v;
  if (!isFinite(v)) return v > 0 ? 'Infinity' : (v < 0 ? '-Infinity' : 'ERROR');
if (Math.abs(v) < 1e-12 && v !== 0) v=0; let a = Math.abs(v);
if (a !==0 && (a>=1e10 || a < 1e-4)) return v.toExponential(4).replace('e','E');
  return String(Math.round(v*1e6)/1e6);
}
function tokens_of(src){
  let s = String(src).replace(/\s+/g, '');
  let out = [];
  let i = 0;
  while (i < s.length) {
    let c = s[i];
    if (/[0-9.]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      if ((s[j] === 'e' || s[j] === 'E') && /[0-9]/.test(s[j + 1] || '')) {
        j++;
        if (s[j] === '-' || s[j] === '+') j++;
        while (j < s.length && /[0-9]/.test(s[j])) j++;
      }
      out.push({ t: 'num', v: parseFloat(s.slice(i, j)) });
      i = j;
    } else if (/[a-zA-Z]/.test(c)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9]/.test(s[j])) j++;
      out.push({ t: 'name', v: s.slice(i, j).toLowerCase() });
      i = j;
    } else {
      let two = s.slice(i, i + 2);
      if (two === '**') { out.push({ t: 'op', v: '^' }); i += 2; continue; }
      out.push({ t: 'op', v: c });
      i++;
    }
  }
  return out;
}

function math_fail(kind){
let e =new Error(kind || 'Syntax ERROR');
e.math = true;
return e;
}

function evaluate(src, env) {
  env = env || {};
  let tk = tokens_of(src);
  let p = 0;
  let peek = () => tk[p];
  let eat = (v) => { if (tk[p] && tk[p].v === v) { p++; return true; } return false; };

  function to_rad(x) { return angle === 'deg' ? x * Math.PI / 180 : x; }
  function from_rad(x) { return angle === 'deg' ? x * 180 / Math.PI : x; }

let funcs = {
    sin: (x) => Math.sin(to_rad(x)),
    cos: (x) => Math.cos(to_rad(x)),
    tan: (x) => Math.tan(to_rad(x)),
    asin: (x) => from_rad(Math.asin(x)),
    acos: (x) => from_rad(Math.acos(x)),
    atan: (x) => from_rad(Math.atan(x)),
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    log: (x) => Math.log10(x),
    ln: (x) => Math.log(x),
    sqrt: (x) => Math.sqrt(x),
    abs: Math.abs,
    exp: Math.exp,
    round: Math.round,
    int: Math.trunc,
    floor: Math.floor,
    ceil: Math.ceil,
    fact: (x) => { let r = 1; for (let i = 2; i <= x; i++) r *= i; return r; }
};

function expr() {
    let v = term();
    for (;;) {
      if (eat('+')) v = v + term();
      else if (eat('-')) v = v - term();
      else return v;
    }
}

function term() {
  let v = unary();
  for (;;) {
    if (eat('*')) v = v * unary();
    else if (eat('/')) {
      let d = unary();
      if (d === 0) throw math_fail('Math ERROR');
      v = v / d;
    } else if (peek() && (peek().t === 'num' || peek().t === 'name' || peek().v === '(')) {
      v = v * unary();
    } else return v;
  }
}

function unary(){
  if (eat('-')) return -unary();
  if (eat('+')) return unary();
  return power();
}

function power(){
  let base = postfix();
  if (eat('^')) {
    let ex = unary();
    let r = Math.pow(base, ex);
    if (isNaN(r) && !isNaN(base) && !isNaN(ex)) throw math_fail('Math ERROR');
    return r;
  }
  return base;
}

function postfix(){
  let v = atom ();
  for (;;) {
    if (eat('!')) { v = funcs.fact(v);}
    else if (peek() && peek().v === '%') {p++; v = v / 100;}
    else return v; 
  }
}

function atom(){
  let t = peek();
  if (!t) throw math_fail();
  if (t.t === 'num') {p++; return t.v;}
  if  (t.t === 'op' && t.v === '(')  {
    p++;
    let v = expr();
    if (!eat(')')) throw math_fail();
    return v;
  }
if (t.t === 'name') {
  p++;
  let name = t.v;
  if (eat('(')) {
    let args = [];
    if (!eat(')')) {
      for (;;) {
        args.push(expr());
        if (eat(')')) break;
        if (!eat(',')) throw math_fail();
      }
    }
    if (funcs[name]) return funcs[name](...args);
    if (name === 'max') return Math.max.apply(null, args);
    if ( name === 'min') return Math.min.apply(null, args);
    throw math_fail('Syntax ERROR');
  }
  if (name === 'pi') return Math.PI;
  if (name === 'e') return Math.E;
  if (name === 'ans') return ans;
  if (name === 'theta') return env.theta || 0;
  if (Object.prototype.hasOwnProperty.call(env, name)) return env[name];
  if (Object.prototype.hasOwnProperty.call(vars, name)) return vars[name];
  if (funcs[name]) return funcs [name] (expr_atom_value());
  throw math_fail('Syntax ERROR');
  }
  throw math_fail();
}

function expr_atom_value(){
  if (eat('(')) {let v =expr(); if (!eat(')')) 
    throw math_fail(); return v;}
  return unary();
}

let out = expr();
if (p <tk.length) throw math_fail();
return out;
}

function try_eval(src, env){
  try {
    return { ok: true, v: evaluate(src, env)};
  } catch (e) {
    return { ok: false, v: 0, msg: e.math ? e.message : 'Syntax ERROR'};
  }
}

function field_start(text){
  field = { text: text || '', pos: (text || '').length};
}

function field_ins(s){
  if (!field) field_start('');
  field.text = field.text.slice (0, field.pos) 
  + s + field.text.slice(field.pos);
  field.pos += s.length;
}

function field_bs(){
  if (!field || field.pos === 0) return;
  field.text = field.text.slice(0, field.pos -1) 
  + field.text.slice(field.pos);
  field.pos--;
}

function field_move(d){
  if (!field) return;
  field.pos = Math.max(0, Math.min(field.text.length, field.pos + d));
}

function field_html(){
  let t = field ? field.text: '';
  let p = field ? field.pos : 0;
  return escape_html(t.slice(0, p)) + '<span class="caret"></span> ' + escape_html(t.slice(p));
}

function escape_html(s){
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function make_canvas(){
  let c = document.createElement('canvas');
  c.className = 'screen-canvas';
  body.appendChild(c);
  let w = body.clientWidth || 600;
  let h = body.clientHeight || 400;
  let dpr = window.devicePixelRatio || 1;
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  let g =c.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return {c: c, g: g, w: w, h: h,};
}

function icon_svg(kind){
 let head = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5">';
 let mid = '';
 if (kind === 'calc') mid = '<rect x="3" y="3" width="16" height="18"/> <path  d="M7 7h10M7 12h3m11 12h3M7 12h2M7 16h3M11 16h3M15 16h2"/>';
 if (kind === 'stat') mid = '<path d ="M7 12h3M11 12hM15 12h2M7 16h3M11 16h3M15 16h2"/>';
 if (kind === 'graph') mid = '<path d="M3 20h18M6 3v17"/><path d="M4 16c4 0 5-9 8-9s5 898"/>';
 if (kind === 'dyna') mid = '<path d="M3 20h18M6 3v17"/><path d="M4 17c4 0 5-8 8-8s5 696"/><path d="M4 12c4 0 6-6 9-6s5 4 8 4"/>';
 if (kind === 'eq') mid = '<path d="M4 8h7M4 13h7M15 7l5 10M20 7l-5 10"/>';
 if (kind === 'money') mid = '<circle cx="12" cy="12" r="8"/><path d="M14 9c-.6-.9-1.6-1.3-2.6-1.2-1.2.1-2 1-2 2 0 2.6 5 1.4 5 1.4 5 4 0 1.2-1 2-2.3 2- 1 0-2-.4-2.5-1.2M12 6v12"/>';
 if (kind === 'py') mid = '<path d="M4  5l6 7-6 7M12 19h8"/>';
 if (kind === 'graph3d') mid = '<path d="M4 17l6-4 6 4 4-2V7l-6 4-6-4-4 2z"/><path d="M4 17V9M10 13v6M16 17v-6"/>'; 
 if (kind === 'geo') mid = '<path d= "M4 19l8-14 8 14z"/>  circle cx"12" cy"12" r="2"/>';
 if (kind === 'table') mid = '<rect x="4" y="4" width="16" height="16"/><path d="M4 10h16M10 15h16M12 4v16"/>';
 return head + mid + '</svg>';
}

function make_menu(){
  let app = {
    name: 'MAIN MENU',
    soft: ['', '', '', '', '', ''],
    open() { set_soft(app.soft);},
    draw() {
      let grid = el('div', 'menu-grid');
      grid.style.gridTemplateColumns = 'repeat(3, 1fr)';
      grid.style.gridTemplateRows = 'repeat(2, 1fr)';
      for (let i = 0; i < apps.length; i++) {
        let a =apps[i];
        let cell = el('div', 'menu-item' +
          (i === menu_cursor ? ' sel' :''));
          cell.appendChild(el('div', 'num', String(i + 1)));
          cell.innerHTML += icon_svg(a.icon);
          cell.appendChild(el('div', '', a.name));
          cell.onclick = () => { menu_cursor = i; open_app(i);};
          grid.appendChild(cell);
        }
        body.appendChild(grid);  
      },
      key(k) {
        let cols = 3; 
        if (k === 'left') menu_cursor = 
        (menu_cursor + apps.length -1) % apps.length;
          else if (k === 'right') menu_cursor = 
            (menu_cursor +1) % apps.length; 
            else if (k === 'up') menu_cursor =
            (menu_cursor - cols + apps.length) % apps.length;
            else if (k === 'down') menu_cursor =
            (menu_cursor + cols) % apps.length;
            else if (k === 'exe') open_app 
            (menu_cursor);
            else if (/^[1-9]$/.test(k) && Number(k) <= apps.length) open_app(Number(k) - 1);
      }
          };
        return app;

      }

function open_menu(){
  current = make_menu();
  set_title('MAIN MENU');
  refresh();
}

function open_app(i){
  current = apps[i].make();
  set_title(apps[i].name.toUpperCase());
  field = null;
  if (current.open) current.open();
  refresh();
}


function refresh(){
  if (!current) return;
  clear_body();
  set_mode();
  set_soft(current.soft || []);
  current.draw();
}

function press(k){
  if (k === 'shift') {
    shift_on = !shift_on;
    let b = document.querySelector('[data-key="shift"]');
    if (b) b.classList.toggle('on', shift_on); 
    return;
  }
  if (k === 'menu') { shift_on = false; open_menu(); return;}
  if (k === 'exit') { shift_on = false; open_menu(); return;}
  if (!current) {open_menu(); return;}
  if (shift_on && /^[0-9]$/.test(k)) { 
    let letters = 'abcdefghij';
    field_ins(letters[Number(k)]);
    shift_on = false;
    let b = document.querySelector('[data-key="shift"]');
    if (b) b.classList.remove('on');
    refresh();
    return;
  }
  shift_on = false; 
  let b = document.querySelector('[data-key="shift"]');
  if (b) b.classList.remove('on');
  current.key(k);
  refresh();
}
function key_chars(k){
  let map = {
    '0': '0', '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8', '9': '9', 
    dot: '.', add: '+', sub: '-', mul: '*', div: '/', lp: '(', rp:')',
    comma: ',',
    pow: '^', x2: '^2', sqrt: 'sqrt(', log: 'log(', ln: 'ln(', exp10: 'e', neg: '-',
    sin: 'sin(',cos: 'cos(', tan: 'tan(', ans: 'ans', frac: '/' };
  return map[k];
}
function make_run() {
  let st = {hist: [], scroll: 0,  show_vars: false};
  let app = {
    name: 'RUN-MATRIX',
    soft: ['CLR', 'DEG/RAD', 'ANS', 'VAR', 'STO>A', ''],
    open() { field_start('');},
    draw() {
      let wrap = el('div', 'lines');
      if (st.show_vars){
        let head = el('div', 'bar', 'VARIABLE MEMORY');
        body.appendChild(head);
        ['a', 'b', 'c', 'd', 'ans'].forEach((n) => {
          let row = el('div', 'trow');
          row.appendChild(el('span', 'v', fmt(n === 'ans' ? ans : vars[n])));
          body.appendChild(row);
        });
        return;
      }
      let max =6;
      let start =  Math.max(0, st.hist.length - max - st.scroll); 
      let slice = st.hist.slice(start, start + max);
      slice.forEach((h) => {
        let a = el('div', 'line');
        a.appendChild(el('span', 'expr', h.expr));
        wrap.appendChild(a)
        let b = el('div', 'line');
        b.appendChild(el('span', 'expr', ''));
        b.appendChild(el('span', 'res', h.res));
        wrap.appendChild(b);
      });
      let inp = el('div', 'inputline');
      inp.innerHTML = '<span>' + field_html() +
      '</span>';
      wrap.appendChild(inp);
      body.appendChild(wrap);
    },
    key(k){
      st.show_vars = false;
      if (k === 'exe') {
        let src = field? field.text:'';
        if (!src.trim()) {refresh(); return;}
        let r = try_eval(src);
        if (!r.ok){
        st.hist.push({expr: src, res: r.msg });
        } else {
          ans = r.v;
          st.hist.push({expr: src, res: fmt(r.v)});
        }
        field_start('');
        st.scroll = 0;
        return;
      }
      if (k === 'del') {field_bs(); return;}
      if (k === 'ac') {field_start(''); return;}
      if (k === 'up') {st.scroll = Math.min(st.hist.length, st.scroll + 1); return;}
      if (k === 'down') {st.scroll = Math.max (0, st.scroll - 1); return;}
      if (k === 'left') {field_move (-1); return;}
      if (k === 'right') {field_move(1); return;}
      if (k === 'f1') { st.hist = []; return;}
      if (k === 'f2') {angle = angle === 'deg' ? 'rad' : 'deg'; return;}
      if (k === 'f3') {field_ins('ans'); return;}
      if (k === 'f4') {st.show_vars = true; return;}
      if (k === 'f5') {
        vars.a = ans;
        st.hist.push({expr: 'Ans -> A', res: fmt(ans) });
        return;
      }
      let ch = key_chars(k);
      if (ch) field_ins(ch);
    }
  };
  return app;
}
function make_stat(){
  let st = { data: [12, 15, 11, 18, 14, 9,], row: 0, view: 'data'};
function calc() {
    let d = st.data.slice().sort((x, y) => x - y);
    let n = d.length;
    if (!n) return null;
    let sum = d.reduce((a, b) => a + b, 0);
    let mean = sum / n;
    let ss = d.reduce((a, b) => a + (b - mean) * (b - mean), 0);
    let sd = n > 1 ? Math.sqrt(ss / (n - 1)) : 0;
    let med = n % 2 ? d[(n - 1) / 2] : (d[n / 2 - 1] + d[n / 2]) / 2;
    let q1 = d[Math.floor((n - 1) * 0.25)];
    let q3 = d[Math.floor((n - 1) * 0.75)];
    return {n: n, sum: sum, mean: mean, sd: sd, med: med, min: d[0], max: d[n - 1], q1: q1, q3: q3, sorted: d };
  }
   let app = {
    name: 'STATISTICS',
    soft: ['DATA', '1-VAR', 'HIST', 'DEL', 'CLR', ''],
    open() { field_start('');},
    draw() {
       if (st.view === 'data') {
        body.appendChild(el('div', 'bar', 'LIST 1  (' + st.data.length + ' values)'));
        let list = el('div', 'pane list-narrow');
        for (let i = 0; i < st.data.length; i++){
          let row = el('div', 'trow' + ( i === st.row ? ' sel':''));
          row.appendChild(el('span', 'n', String(i + 1)));
          let v = (i === st.row && field && field.text !== '')
          ? field_html() : fmt(st.data[i]);
          let cell = el('span', 'v');
          if (v.indexOf('<') >= 0) cell.innerHTML = v; else cell.textContent = v;
          row.appendChild(cell);
          list.appendChild(row);
        }
        body.appendChild(list);
        return;
      }
      let s = calc();
      if (!s) {body.appendChild(el('div','bar', 'NO DATA')); return;}
      if (st.view === 'stats'){
        body.appendChild(el('div', 'bar', '1-VAR RESULTS'));
      let rows = [['n', s.n], ['sum', s.sum], ['mean', s.mean], ['median', s.med], ['sd', s.sd], ['min', s.min], ['q1', s.q1], ['q3', s.q3], ['max', s.max]];
      let pane = el('div', 'pane');
      rows.forEach((r) => {
        let row = el('div', 'trow');
        row.appendChild(el('span', 'lbl', r[0]));
        row.appendChild(el('span', 'v', fmt(r[1])));
        pane.appendChild(row);
      });
      body.appendChild(pane);
      return;
      }
      let cv = make_canvas();
      let g = cv.g, w = cv.w, h=cv.h;
      g.fillStyle = '#f8fafc';
      g.fillRect(0, 0, w, h);
      let d = s.sorted;
      let lo = s.min, hi = s.max;
      let bins = Math.max(3, Math.min(8, Math.round(Math.sqrt(s.n))));
      let width = (hi - lo) / bins || 1;
      let counts = new Array(bins).fill(0);
      d.forEach((v) =>{
        let b = Math.floor((v - lo) / width);
        if (b >= bins) b = bins -1;
        counts[b] ++;  
      });
      let maxc = Math.max.apply(null, counts);
      let pad = 30;
      let base = h - 22;
      let top = 32;
      let bw = (w -pad*2) / bins;
      g.strokeStyle = '#9fb0c4';
      g.beginPath();
      g.moveTo(pad, top -8);
      g.lineTo(pad, base);
      g.lineTo(w-8, base);
      g.stroke();
      counts.forEach((c, i) => {
        let bh = (base - top) * (c / ( maxc || 1));
        g.fillStyle = '#2f6fb5';
        g.fillRect(pad + i * bw + 2, base - bh, bw - 4, bh);
        g.fillStyle = '#33414f';
        g.font = '10px Arial';
        g.fillText (fmt(lo + i * width), pad + i * bw + 2, h-8);
        g.fillText(String(c), pad + i * bw + 2, base - bh - 4);
      });
      g.fillStyle = '#0d3f7a';
      g.font = '11px Arial';
      g.fillText('HISTOGRAM n =' +  s.n, pad + 2, 16);
    },
    key(k) {
      if (k === 'f1') {st.view = 'data'; field_start('');
        return; }
        if (k === 'f2') {st.view = 'stats'; field = null;
        return; }
        if (k === 'f3') {st.view = 'hist'; field = null;
        return; }
        if (k === 'f4') {
          if (st.view === 'data' && st.data.length){ 
            st.data.splice(st.row, 1);
            st.row = Math.max(0, Math.min(st.row, st.data.length-1));
          }
        return; 
      }
      if (k === 'f5') {st.data = []; st.row = 0; field_start(''); return;}
      if (st.view !== 'data') return;
      if (k === 'up') {st.row = Math.max(0, st.row -1); field_start (''); return;}
      if (k === 'down') {st.row = Math.min(st.data.length, st.row + 1); field_start(''); return;}
      if (k === 'exe') {
        let v = try_eval(field ? field.text: '');
        if (v.ok) {
          st.data[st.row] =v.v;
          st.row = Math.min(st.data.length, st.row +1);
        }
        field_start('');
        return;
      }
      if (k === 'del') {field_bs(); return;}
      if (k === 'ac') {field_start(''); return;}
      let ch = key_chars(k);
      if (ch) field_ins(ch);
   }
  };
  return app;
}

function make_sheet(){
  let cols = ['A', 'B', 'C', 'D', 'E'];
  let rows_n = 10; 
  let st = {cells: {A1: '12', A2: '8', A3: '15', A4:'=SUM(A1:A3)', B1: '7', B2: '=A1*2'}, c: 0, r: 0};
  let editing = false;

  function val(ref, seen){
    seen = seen || {};
    if (seen[ref]) return 0;
    seen[ref] =1;
    let raw = st.cells[ref];
    if (raw === undefined || raw === '') return 0;
    if (String(raw)[0] !== '=') {
      let n = Number(raw);
      return isNaN(n) ? 0 : n;
    }
    let f = String(raw).slice(1);
    f = f.replace(/(sum|avg|average|min|max)\(([A-E][0-9]+):([A-E][0-9]+)\)/gi, (m, fn, a, b) => {
      let list = [];
      let c1 = cols.indexOf(a[0]), r1 = Number(a.slice(1));
      let c2 = cols.indexOf(b[0]), r2 = Number(b.slice(1));
      for (let c = Math.min(c1, c2); c<= Math.max(c1, c2); c++){
        for (let r = Math.min(r1, r2); r<= Math.max(r1, r2); r++) list.push(val(cols[c]+r, seen));
      }
      if (fn.toLowerCase() === 'sum') return String(list.reduce((x, y) => x+y, 0));
      if (fn.toLowerCase() === 'min') return String(Math.min.apply(null, list));
      if (fn.toLowerCase() === 'max') return String(Math.max.apply(null, list));
      return String(list.reduce((x,y) => x+y, 0) / (list.length || 1));
    });
    f = f.replace(/[A-E][0-9]+/g, (ref2) => String(val(ref2, seen)));
    let r = try_eval(f);
    return r.ok ? r.v: 0;
    }
    let app= {
      name: 'SPREADSHEET',
      soft: ['EDIT', 'CLEAR', 'SUM', 'AVG', 'SAVE', ''], 
      open() {field_start(''); },
      draw(){
        let ref = cols[st.c] + (st.r + 1);
        body.appendChild(el('div', 'bar', 'CELL ' + ref + '   ' + (st.cells[ref] === undefined ? '': String(st.cells[ref]))));
        let table = el('table', 'cellgrid');
        let head = document.createElement('tr');

        head.appendChild(document.createElement('th'));
        cols.forEach((c) => {
          let th= document.createElement('th'); th.textContent = c;
          head.appendChild(th);
        })
        table.appendChild(head); for (let r = 0; r < rows_n; r++){ let tr = document.createElement('tr');
          let th = document.createElement('th');
          th.textContent = String (r +1);
          tr.appendChild(th);
          for (let c = 0; c < cols.length; c++){
            let td = document.createElement('td');
            let ref2 = cols[c] + (r + 1);
            if (c === st.c && r === st.r) {
              td.className = 'sel';
              if (editing && field) { td.innerHTML = field_html(); }
              else td.textContent = st.cells[ref2] === undefined ? '': String(st.cells[ref2]);
            } else {
              let raw = st.cells[ref2];
              td.textContent = raw === undefined || raw === '' ? '' : (String(raw)[0] === '=' ? fmt(val(ref2)) : String(raw));

            }
            tr.appendChild(td);
          }
          table.appendChild(tr);
        }
        body.appendChild(table);
      },
      key(k) {
        let ref = cols[st.c] + (st.r + 1); 
        if (k === 'up') {st.r = Math.max(0, st.r -1); editing = false; field_start(''); return;}
        if (k === 'down') {st.r = Math.min(rows_n -1, st.r + 1); editing = false; field_start(''); return;}
        if (k === 'left') {st.c = Math.max(0, st.c - 1); editing = false; field_start(''); return;}
        if (k === 'right') {st.c = Math.min(cols.length - 1, st.c + 1); editing = false; field_start(''); return;}
        if (k === 'exe') { if (editing) {st.cells[ref] = field.text; editing = false; field_start(''); st.r = Math.min(rows_n -1, st.r +1); }
                          else { editing = true; field_start(st.cells[ref] === undefined ? '' : String(st.cells[ref])); }
        return;
      }
      if (k === 'ac' || k === 'f2') {st.cells[ref] = ''; editing = false; field_start(''); return;}
      if (k === 'f1') { editing = true; field_start(st.cells[ref] === undefined ? '' : String(st.cells[ref])); return;}
      if (k === 'f3') { editing = true; field_start('=SUM('); return;}
      if (k === 'f4') {editing = true; field_start('=AVG('); return;}
      if (k === 'del') 
        { if (!editing) 
          {st.cells[ref]= ''; return;} field_bs(); return;
    }
    if (k === 'f5') {st.cells = {A1: '12', A2: '8', A3: '15', A4: '=SUM(A1:A3)', B1: '7', B2: '=A1*2'}; return;}
    let ch = key_chars(k);
    if (ch) {
      if (!editing) {editing = true; field_start(''); }
      field_ins(ch);
    }
  }
}; return app; }
function make_note(){
  let st = {strips: [{kind: 'text', text: 'eActivity 1'},  {kind: 'calc', text: '=2+3*4'}] };
  let app = {
    name: 'EACTIVITY',
    soft: ['ADD', 'DEL', 'CLR', 'CALC', '', ''],
    open() {field_start('');},
    draw() {
      body.appendChild(el('div', 'bar', 'EACTIVITY ' + st.strips.length + ' strips'));
      let pane = el('div', 'pane');
      st.strips.forEach((s) => {
        if (s.kind === 'calc') {
          let r = try_eval(s.text.replace(/^=/, ''));
          let row = el('div', 'line');
          row.appendChild(el('span', 'expr', s.text));
          row.appendChild(el('span', 'res', r.ok? fmt (r.v) : r.msg));
          pane.appendChild(row);
        } else {
          pane.appendChild(el('div', 'line', s.text));
        }
      });
      let inp = el('div', 'inputline');
      inp.innerHTML = '<span>' + field_html() + '</span>';
      pane.appendChild(inp);
      body.appendChild(pane);
    },
    key(k) {
      if (k === 'exe') {
        let t = field ? field.text : '';
        if (t.trim()) {
          if (t[0] === '=') st.strips.push({kind: 'calc', text: t});
          else st.strips.push({ kind: 'text', text: t});
        } field_start(''); return;
      }
      if (k === 'del') {field_bs(); return;}
      if (k === 'ac') { field_start(''); return;}
      if (k === 'f1') {st.strips.push({kind: 'text', text: 'new strip'}); return;}
      if (k === 'f2') {st.strips.pop(); return;}
      if (k === 'f3') {st.strips = []; return;}
      if (k === 'f4') {field_start('='); return;}
        let ch = key_chars(k);
      if (ch) field_ins(ch);
        else if (k.length === 1 && /[a-z ]/.test(k)) field_ins(k);
    }
  };
  return app;
}
function nice_step(range, target){
  let raw = range / target; 
  let mag = Math.pow(10, Math.floor(Math.log10(raw)));
  let norm = raw / mag;
  let mult = norm < 1.5 ? 1 : norm < 3 ? 2: norm < 7 ? 5 : 10;
  return mult * mag;
}

function kv(parent,  a, b, lblcls){
  let row = el('div', 'trow');
  row.appendChild(el('span', lblcls || 'lbl', a));
  row.appendChild(el('span', 'v', b));
  parent.appendChild(row);
  return row;
}
function input_line(prefix){
  let inp = el('div', 'inputline');
  inp.innerHTML =  '<span>' + (prefix ||  '') + field_html()  +'</span>';
  return  inp;
}
function type_key(k, extra){
  if (k === 'del') {field_bs(); return  true;}
  if (k === 'ac')  {field_start(''); return true;}
  if (k === 'left') {field_move(-1);  return true;}
  if (k === 'right') {field_move(1); return true;}
  let  ch =  key_chars(k);
  if (ch) {field_ins(ch); return true;}
  if (extra && k.length === 1 && extra.test(k)){ field_ins(k); return true;}
  return false;
}
function graph_frame(g, w, h, win) {
  g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h);
  let sx = w / (win.xmax - win.xmin), sy = h / (win.ymax - win.ymin);
  let px = (x) => (x - win.xmin) * sx, py = (y) => h - (y - win.ymin) * sy;
  let  stepx = nice_step(win.xmax  - win.xmin, 8), stepy  =   nice_step (win.ymax - win.ymin, 5);
  let x0  = Math.ceil(win.xmin / stepx) * stepx, y0 =  Math.ceil(win.ymin / stepy) * stepy;
  g.strokeStyle = '#dde5ee'; g.lineWidth = 1;
  g.beginPath();
  for (let x = x0;  x <= win.xmax; x += stepx) {
    g.moveTo(px(x), 0); g.lineTo(px(x), h); }
    for (let y = y0; y <= win.ymax; y+= stepy) {
      g.moveTo(0,  py(y)); g.lineTo(w. py(y)); }
      g.stroke();
      g.strokeStyle = '#5a6b7d';
      g.beginPath();
      g.moveTo(0, py(0)); g.lineTo(w,  py(0));
      g.moveTo(px(0), 0); g.lineTo(px(0),  h);
      g.stroke();
      g.fillStyle = '#5a6b7d'; g.font = '9px Arial';
      for (let x =  x0;   x<= win.xmax;  x+= stepx){
        if (Math.abs(x) < stepx / 2) continue;
        g.fillText(fmt(x), px(x)+2, Math.min(h-2, Math.max(10, py(0) + 10)));
  }
  for  (let y = y0; y<= win.ymax; y    += stepy) {
    if(Math.abs(y) <stepy / 2)   continue;
    g.fillText(fmt(y), Math.min(w-22, Math.max(2, px(0) +3)), py(y) -2);
  }
  return {px: px, py: py, sx: sx, sy: sy};
}
function graph_curve(g, w, h, win, src, color){
  let m = graph_frame(g, w, h, win);
  g.strokeStyle = color || '#1f5fa8';  g.lineWidth = 1.8; 
  g.beginPath();
  let prev  = null;
  let steps = Math.max(200, Math.round(w));
  for (let i = 0; i <= steps; i++) {
    let x = win.xmin + (win.xmax - win.xmin) * (i / steps);
    let r = try_eval(src, {x: x, t: x });
    if (!r.ok || !isFinite (r.v)) { prev = null; continue; }
    let y = r.v;
    if (y > win.ymax + (win.ymax - win.ymin) * 2 || y < win.ymin - (win.ymax - win.ymin) * 2 ) {prev = null; continue;}
    let X = m.px(x), Y = m.py(y);
    if (prev && Math.abs(Y - prev[1]) >  h * 1.5) { prev = [X, Y]; continue;}
    if (prev) g.lineTo(X, Y); else g.moveTo(X, Y); prev = [X, Y];
  }
  g.stroke();
  return m;
}

function make_graph(){
  let st = {expr: 'x^2-3', win : {xmin : -6.3, xmax: 6.3, ymin: -3.2, ymax: 3.2}, editing: false, trace:false, tx: 0};
  function zoom(f){
    let w = st.win;
    let cx = (w.xmin + w.xmax) / 2, cy = (w.ymin + w.ymax) / 2;
    let rx = (w.xmax - w.xmin) * f  / 2, ry = (w.ymax - w.ymin) * f / 2;
    st.win = {xmin : cx - rx, xmax: cx + rx, ymin: cy - ry, ymax: cy + ry};
  }
  return {
    name: 'GRAPH', soft: ['EDIT', 'ZOOM+', 'ZOOM-', 'RESET', 'TRACE', ''],
    open() {field_start(st.expr);},
    draw() {if (st.editing) {
      body.appendChild(el('div','bar', 'Y1 ='));
      let pane = el('div', 'pane');
      pane.appendChild(input_line('Y1 ='));
      body.appendChild(pane);
      return;
    }
    let cv = make_canvas(), g = cv.g,  w = cv.w, h = cv.h;
    let m = graph_curve(g, w, h, st.win, st.expr);
    g.fillStyle = '#f8fafc'; g.fillRect( 0, 0, w, 18); 
    g.fillStyle = '#0d3f7a'; g.font = '11px Arial';
    g.fillText('Y1 =' + st.expr, 6,  13);
    if (!st.trace) return;
    let r = try_eval(st.expr, {x: st.tx, t: st.tx });
    let y = r.ok ? r.v : NaN;
    g.strokeStyle = '#c04a1f'; g.beginPath();
    g.moveTo (m.px(st.tx), 0); g.lineTo(m.px(st.tx), h);
    g.stroke();
    if(!isFinite(y)) return;
    g.fillStyle = '#c04a1f'; g.beginPath();
    g.arc(m.px(st.tx), m.py(y), 3, 0, 7); g.fill();
    g.fillStyle = '#0d3f7a'; g.fillText('X=' + fmt(st.tx) + ' Y=' + fmt(y), 6, h-8);
    },
    key(k){
      if (st.editing) {
        if (k === 'exe') { st.expr = field.text  || st.expr; st.editing = false; field= null; return;}
        type_key(k, /[a-z]/);
        return;
      }
      let win = st.win;
      let dx = (win.xmax  - win.xmin) *  0.12, dy = (win.ymax - win.ymin) * 0.12;
      let step =(win.xmax - win.xmin) / 60;
      if (k === 'f1') {st.editing =  true; field_start(st.expr); return;}
      if (k === 'f2' || k === 'add') {zoom(0.8); return;} 
      if (k === 'f3' || k === 'sub') {zoom(1.25); return;}
      if (k === 'f4') {st.win = {xmin: -6.3, xmax: 6.3,  ymin: -3.2, ymax: 3.2}; return;}
      if (k === 'f5') {st.trace = !st.trace; st.tx = (win.xmin +  win.xmax) / 2; return;}
        if (st.trace) {
      if (k === 'left') st.tx -= step;
      if (k === 'right') st.tx += step;
      if (k === 'up') st.tx += step * 5;
      if (k === 'down') st.tx -= step * 5;
        return;
       }
      if (k === 'left') { win.xmin -= dx; win.xmax -= dx;}
      if (k === 'right') {win.xmin += dx; win.xmax += dx;}
      if (k === 'up')  {win.ymin += dy;  win.ymax += dy;}
      if (k === 'down') {win.ymin -= dy; win.ymax -= dy;}
    }
  };
}

function c_add(a,b) {return { re: a.re + b.re, im: a.im + b.im};}
function c_sub(a,b) {return { re: a.re - b.re, im: a.im - b.im};}
function c_mul(a,b) {return { re: a.re * b.re - a.im * b.im, im: a.re * b.im +   a.im * b.re};}
function c_div(a,b)  { let d = b.re  * b.re + b.im * b.im; 
  return {re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d};}
function poly_roots(coef) {let n = coef.length -1; let a = coef.map ((c) => c / coef [0]);
  let roots = []; for (let i = 0; i < n; i++) { let ang = 2 * Math.PI * i / n + 0.5;
    roots.push ({re: 0.4 + Math.cos(ang), im: Math.sin(ang)});
  } for (let it = 0; it < 300; it ++) { for (let i = 0;  i < n;  i++) {let num = {re: a [0], im:0};
for (let k =1;  k <= n; k++) num = c_add(c_mul(num, roots[i]), {re: a[k], im: 0});
let den = {re:1, im:0};
for (let j =0; j < n; j++) if (j !== i) den = c_mul(den, c_sub(roots[i], roots[j])); 
if  (den.re === 0 && den.im === 0) continue; roots [i] = c_sub(roots[i], c_div(num, den));
}} return roots;}
function c_fmt(c) { let   re = Math.abs(c.re) < 1e-9 ?  0 : c.re; 
  let im = Math.abs(c.im) < 1e-9 ? 0: c.im; if (im === 0) return fmt(re);
  if (re === 0) return (im < 0 ? '-':'') + fmt(Math.abs(im)) + 'i';
  return fmt(re) + (im < 0 ? ' - ' : ' + ') + fmt(Math.abs(im)) + 'i';
}
function make_eq() {let st = {
  mode: 'poly', degree: 2, coef: [1, -3, 2, 0], size: 2, mat: [[1, 1, 3], [2, -1, 0]],
  cursor: 0, result: null, editing: false};
function labels(){
  return st.mode === 'poly' ? ['a', 'b', 'c', 'd'].slice(0, st.degree + 1): ['x', 'y', 'z'].slice(0, st.size);
} function solve() {if (st.mode === 'poly') {let coef   = st.coef.slice(0, st.degree + 1);
if  ( coef[0] === 0) {st.result = { err: 'a cant be 0'}; return;}
st.result = {roots: poly_roots(coef).map(c_fmt)};
return;
} let  n = st.size; let m = st.mat.map((row) => row.slice()); for (let c = 0; c < n; c++) {
let piv = c; for (let r = c + 1; r < n; r++ ) if (Math.abs(m[r][c])  > Math.abs(m[piv][c])) piv = r;
if (Math.abs(m[piv][c]) < 1e-12) {st.result = {err: 'no solution'}; return;}
let tmp = m[c]; m[c] = m[piv]; m[piv] =  tmp; for (let  r = 0; r < n; r++) {if ( r === c) continue; 
let f = m[r][c]/ m [c][c]; for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
}
} 
let out = [];
for (let i = 0; i <  n; i++) out.push(fmt(m[i][n]  / m[i][i]));
st.result = {sol:out};
}
return {
name: 'EQUATIONS', soft: ['POLY', 'SIMUL',  'DEGREE', 'SOLVE', 'CLEAR', ''],
open() {field_start(''); st.editing = false; st.cursor = 0; },
draw() {
  body.appendChild(el('div', 'bar', st.mode === 'poly' ? 'POLYNOMIAL degree' + st.degree: 'SIMULTANEOUS' + st.size + 'unknowns'));
 let pane = el('div', 'pane mat');
      if (st.mode === 'poly') {
        labels().forEach((lab, i) => {
          let row = el('div', 'trow' + (i === st.cursor ? ' sel' : ''));
          row.appendChild(el('span', 'lbl', lab + ' ='));
          let cell = el('span', 'v');
          if (i === st.cursor && st.editing) cell.innerHTML = field_html();
          else cell.textContent = fmt(st.coef[i]);
          row.appendChild(cell); pane.appendChild(row);
        });
     } else {
        for (let r = 0; r < st.size; r++) {
          let row = el('div', 'trow' + (r === st.cursor ? ' sel' : ''));
          for (let c = 0; c < st.size; c++) {
            let cell = el('span', 'v');
            if (r === st.cursor && c === st.cursor && st.editing) cell.innerHTML = field_html();
            else cell.textContent = fmt(st.mat[r][c]) + (c < st.size - 1 ? '  ' : '');
            row.appendChild(cell);
          }
          row.appendChild(el('span', 'lbl', '| ' + fmt(st.mat[r][st.size]))); pane.appendChild(row);
        }
      }
      body.appendChild(pane);
      if (!st.result) return;
      body.appendChild(el('div', 'bar', 'RESULT'));
      if (st.result.err) { body.appendChild(el('div', 'pane', st.result.err)); return; }
      let p2 = el('div', 'pane');
      if (st.result.roots) st.result.roots.forEach((r, i) => kv(p2, 'x' + (i + 1) + ' =', r));
      else ['x', 'y', 'z'].slice(0, st.size).forEach((n, i) => kv(p2, n + ' =', st.result.sol[i]));
      body.appendChild(p2);},
    key(k) {
      if (st.editing) {
        if (k === 'exe') {
          let v = try_eval(field.text);
          if (v.ok) {
            if (st.mode === 'poly') st.coef[st.cursor] = v.v;
            else st.mat[st.cursor][st.cursor] = v.v;
            st.cursor = Math.min(labels().length - 1, st.cursor + 1);
          }
          st.editing = false; st.result = null;
          field_start('');
          return; }
        type_key(k, /[a-z]/);
        return;  }
      if (k === 'f1') { st.mode = 'poly'; st.cursor = 0; st.result = null; return; }
      if (k === 'f2') { st.mode = 'sim'; st.cursor = 0; st.result = null; return; }
      if (k === 'f3') {
        if (st.mode === 'poly') st.degree = st.degree === 2 ? 3 : 2;else { st.size = st.size === 2 ? 3 : 2; st.mat = [[1, 1, 3], [2, -1, 0], [0, 1, 2]]; }
        st.cursor = 0; st.result = null;
        return;  }
      if (k === 'f4') { solve(); return; }
      if (k === 'f5') { st.coef = [1, 0, 0, 0]; st.mat = [[1, 1, 3], [2, -1, 0], [0, 1, 2]]; st.result = null; return; }
      if (k === 'up') { st.cursor = Math.max(0, st.cursor - 1); return; }
      if (k === 'down') { st.cursor = Math.min(labels().length - 1, st.cursor + 1); return; }
      if (k === 'exe' || k === 'right') {
        st.editing = true;
        field_start(st.mode === 'poly' ? String(st.coef[st.cursor]) : String(st.mat[st.cursor][st.cursor]));
        return; }
      if (k === 'del') { st.editing = true; field_start(''); return; }
      let ch = key_chars(k);
      if (ch) { st.editing = true; field_start(''); field_ins(ch); }
    }
  };
}
let apps = [
  {name: 'Run matrix', icon: 'calc', make: make_run},
  {name: 'Statistics', icon: 'stat', make: make_stat},
  {name: 'spreadsheet', icon: 'sheet', make: make_sheet},
  {name: 'Graph', icon: 'graph', make: make_graph},
  {name: 'Equations', icon: 'eq', make: make_eq},
  {name: 'eActivity', icon: 'note', make: make_note},
];
function key_button(k, label, cls){
  let b = el('div', 'key' + (cls ? ' ' + cls : ''), label);
  b.dataset.key = k;
  b.onclick = () => press(k);
  return b;
}
function build_keypad(){
  let sys = document.getElementById('row-sys');
  [['shift', 'SHIFT'],  ['optn', 'OPTN'], ['vars', 'VARS'], ['menu', 'MENU'], ['exit', 'EXIT'], ['ac', 'AC/ON', 'warn']]
  .forEach((k) => sys.appendChild(key_button(k[0], k[1], k[2])));
  let fn = document.getElementById('row-fn');
  let fn_rows = [
    [['x2', 'x\u00b2'], ['pow', 'x\u005e'], ['sqrt', '\u221a'], ['lp', '('], ['rp', ')']],
    [['log', 'log'], ['ln', 'ln'], ['sin', 'sin'], ['cos', 'cos'], ['tan', 'tan']],
    [['div', '\u00f7'], ['comma', ','],  ['frac', 'a b/c'], ['exp10', 'x10\u02e3'], ['ans', 'ANS']]
  ];
  fn_rows.forEach((r)  => r.forEach((k) => fn.appendChild(key_button(k[0], k[1]))));
  let num = document.getElementById('numpad');
  let num_rows = [
    ['7'], ['8'], ['9'], ['del', 'DEL', 'mid'],
    ['4'], ['5'], ['6'], ['mul', '\u00d7'],
    ['1'], ['2'], ['3'], ['add', '+'],
    ['0'], ['dot', '.'], ['neg', '(-)'], ['sub', '\u2212']
  ];
  num_rows.forEach((k) => num.appendChild(key_button(k[0], k[1] || k[0], k[2])));
  let ar = document.getElementById('arrows');
  [[null], ['up', '\u25b2'], [null], ['left', '\u25c0'], [null],  ['right', '\u25b6'], [null], ['down', '\u25bc'], [null]]
.forEach((k) => ar.appendChild(k[0] ? key_button(k[0], k[1])  : el('div', 'key blank', '')));
document.getElementById('exe-wrap').appendChild(key_button('exe','EXE','accent'));
let sk = document.getElementById('softkeys');
for (let i = 1; i <=6; i++)
  sk.appendChild(key_button('f' + i, 'F' + i));
}
document.addEventListener('keydown', (e) => {
let k = e.key;
let fixed = {
  Enter: 'exe', Backspace: 'del', Escape: 'exit', Tab: 'tab', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft:'left', ArrowRight: 'right'
};
if (fixed[k]) {e.preventDefault(); press(fixed[k]); return;}
if (/^F[1-6]$/.test(k)) {e.preventDefault(); press(k.toLowerCase()); return;}
if (k === ' ') {
  e.preventDefault();
  if (field) {field_ins(' '); refresh(); }
  return;
}
if (k === '=') {
  if (current && current.name === 'PYTHON')
    field_ins('=');
  else press('exe');
  refresh();
  return;
}
let map = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '^': 'pow', '(':'lp',')': 'rp', '.': 'dot', ',': 'comma'};
if (map[k]) {e.preventDefault(); press(map[k]); return;}
if (/^[0-9]$/.test(k)){e.preventDefault(); press(k); return;}
if (/^[a-zA-Z]$/.test(k) && field) {field_ins(k.toLowerCase()); refresh();}
});
build_keypad(); open_menu();
set_mode();
