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

let timer2 =null;
