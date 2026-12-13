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
  if (timer2) {clearTimeout(timer2); timer2 = null;}
}

let timer2 = null;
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
}
