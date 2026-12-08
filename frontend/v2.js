"use strict";
function makeEngine(){
 const shapes=[[[0,0]],[[0,0],[0,1]],[[0,0],[1,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0]],[[0,0],[0,1],[1,0],[1,1]],[[0,0],[1,0],[1,1]],[[0,0],[0,1],[1,1]],[[0,0],[0,1],[1,0]],[[0,1],[1,0],[1,1]],[[0,0],[0,1],[0,2],[1,1]],[[0,1],[1,0],[1,1],[2,1]],[[0,0],[1,0],[2,0],[2,1]],[[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[3,0]],[[0,0],[0,1],[0,2],[0,3],[0,4]],[[0,0],[1,0],[2,0],[3,0],[4,0]],[[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]],[[0,1],[0,2],[1,0],[1,1]],[[0,0],[0,1],[1,1],[1,2]],[[0,1],[1,0],[1,1],[1,2],[2,1]],[[0,0],[0,1],[0,2],[1,0],[2,0]]];
 const fits=(b,p,r,c)=>!!shapes[p?.shape]&&Number.isInteger(r)&&Number.isInteger(c)&&shapes[p.shape].every(([y,x])=>r+y>=0&&r+y<8&&c+x>=0&&c+x<8&&!b[(r+y)*8+c+x]);
 const possible=(b,p)=>{for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(fits(b,p,r,c))return true;return false;};
 const random=(n,rng)=>Math.floor(rng()*n);
 const pool=(rng)=>Array.from({length:3},()=>({shape:random(shapes.length,rng),color:1+random(7,rng)}));
 const fresh=(rng=Math.random)=>({board:Array(64).fill(0),pieces:pool(rng),score:0,combo:0});
 function move(s,i,r,c,rng=Math.random){
  const p=s.pieces[i];if(!fits(s.board,p,r,c))return null;
  const b=s.board.slice(),pieces=s.pieces.slice();
  shapes[p.shape].forEach(([y,x])=>b[(r+y)*8+c+x]=p.color);pieces[i]=null;
  const cleared=new Set();let lines=0;
  for(let n=0;n<8;n++){if(Array.from({length:8},(_,j)=>b[n*8+j]).every(Boolean)){lines++;for(let j=0;j<8;j++)cleared.add(n*8+j)}if(Array.from({length:8},(_,j)=>b[j*8+n]).every(Boolean)){lines++;for(let j=0;j<8;j++)cleared.add(j*8+n)}}
  const colors=b.slice();cleared.forEach(n=>b[n]=0);
  const combo=lines?s.combo+1:0,points=shapes[p.shape].length+lines*10+lines*(lines-1)*10+(lines?Math.max(0,combo-1)*5:0);
  return {state:{board:b,pieces:pieces.every(x=>!x)?pool(rng):pieces,score:s.score+points,combo},cleared:[...cleared],colors,lines,points};
 }
 const over=s=>!s.pieces.some(p=>p&&possible(s.board,p));
 const valid=s=>s&&Array.isArray(s.board)&&s.board.length===64&&s.board.every(x=>Number.isInteger(x)&&x>=0&&x<=7)&&Array.isArray(s.pieces)&&s.pieces.length===3&&s.pieces.some(Boolean)&&s.pieces.every(p=>p===null||(Number.isInteger(p.shape)&&!!shapes[p.shape]&&Number.isInteger(p.color)&&p.color>=1&&p.color<=7))&&Number.isSafeInteger(s.score)&&s.score>=0&&Number.isSafeInteger(s.combo)&&s.combo>=0;
 return {shapes,fits,possible,fresh,move,over,valid};
}

const E=makeEngine(),$=id=>document.getElementById(id),tg=window.Telegram?.WebApp;
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}},write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const KEY='blockblast.v2.session',BEST='blockblast.v2.best',SET='blockblast.v2.settings';
let saved=read(KEY,null),state=E.valid(saved)?saved:E.fresh(),best=Math.max(state.score,Number(read(BEST,0))||0),settings={sound:true,haptic:true,...read(SET,{})},selected=-1,drag=null,locked=false,timer=0,ctx;
const board=$('board'),tray=$('tray'),ghost=$('ghost'),notice=$('notice'),dialog=$('dialog');
const cells=Array.from({length:64},(_,i)=>{const el=document.createElement('button');el.className='cell';el.type='button';el.setAttribute('aria-label','Строка '+(Math.floor(i/8)+1)+', столбец '+(i%8+1));el.addEventListener('click',()=>{if(selected>=0)commit(selected,Math.floor(i/8),i%8)});board.append(el);return el});
function feedback(type){if(settings.haptic)try{tg?.HapticFeedback?.impactOccurred(type==='clear'?'medium':'light')}catch{}if(!settings.sound)return;try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});const t=ctx.currentTime;const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(type==='clear'?620:340,t);o.frequency.exponentialRampToValueAtTime(type==='clear'?920:240,t+.09);g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.001,t+.13);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.14)}catch{}}
function persist(){best=Math.max(best,state.score);write(KEY,state);write(BEST,best)}
function pieceGraphic(p,size){const el=document.createElement('div'),shape=E.shapes[p.shape];el.className='piece';el.style.setProperty('--unit',size+'px');el.style.gridTemplateColumns='repeat('+(Math.max(...shape.map(x=>x[1]))+1)+',var(--unit))';el.style.gridTemplateRows='repeat('+(Math.max(...shape.map(x=>x[0]))+1)+',var(--unit))';for(const [r,c] of shape){const b=document.createElement('span');b.className='block c'+p.color;b.style.gridRow=r+1;b.style.gridColumn=c+1;el.append(b)}return el}
function paintBoard(){cells.forEach((c,i)=>{c.className='cell'+(state.board[i]?' block c'+state.board[i]:'')});$('score').textContent=state.score.toLocaleString('ru');$('best').textContent=best.toLocaleString('ru')}
function paintTray(){tray.replaceChildren();state.pieces.forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.className='slot'+(i===selected?' selected':'');b.disabled=!p;b.setAttribute('aria-label','Фигура '+(i+1));if(p){const size=Math.min(18,Math.max(10,(tray.clientWidth/3-14)/5));b.append(pieceGraphic(p,size));b.addEventListener('pointerdown',e=>start(e,i));b.addEventListener('click',e=>{if(e.detail===0&&!locked){selected=i;markSelected()}})}tray.append(b)})}
function markSelected(){[...tray.children].forEach((b,i)=>b.classList.toggle('selected',i===selected))}
function paint(){paintBoard();paintTray()}
function clearPreview(){cells.forEach(c=>c.classList.remove('preview','invalid'));ghost.replaceChildren();ghost.hidden=true}
function target(x,y,p,touch){const a=cells[0].getBoundingClientRect(),b=cells[1].getBoundingClientRect(),step=b.left-a.left,shape=E.shapes[p.shape],w=Math.max(...shape.map(v=>v[1]))+1,h=Math.max(...shape.map(v=>v[0]))+1;
 const left=x-(w*step-(step-a.width))/2,top=y-(h*step-(step-a.height))/2-(touch?52:0);return {r:Math.round((top-a.top)/step),c:Math.round((left-a.left)/step),left,top,size:a.width}}
function start(e,i){if(locked||dialog.open||!state.pieces[i]||!e.isPrimary||e.button!==0)return;e.preventDefault();selected=i;markSelected();drag={id:e.pointerId,i,x:e.clientX,y:e.clientY,moved:false,touch:e.pointerType!=='mouse',source:e.currentTarget};e.currentTarget.setPointerCapture(e.pointerId)}
function track(e){if(!drag||e.pointerId!==drag.id)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return;drag.moved=true;const p=state.pieces[drag.i],t=target(e.clientX,e.clientY,p,drag.touch),ok=E.fits(state.board,p,t.r,t.c);cells.forEach(c=>c.classList.remove('preview','invalid'));if(ghost.hidden){ghost.replaceChildren(pieceGraphic(p,t.size));ghost.hidden=false}ghost.style.left=t.left+'px';ghost.style.top=t.top+'px';ghost.classList.toggle('valid',ok);for(const [r,c] of E.shapes[p.shape]){let y=t.r+r,x=t.c+c;if(y>=0&&y<8&&x>=0&&x<8)cells[y*8+x].classList.add(ok?'preview':'invalid')}}
function finish(e){if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;clearPreview();if(e.type==='pointerup'&&d.moved){const t=target(e.clientX,e.clientY,state.pieces[d.i],d.touch);commit(d.i,t.r,t.c)}}
window.addEventListener('pointermove',track);window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);window.addEventListener('lostpointercapture',finish);
function commit(i,r,c){if(locked||dialog.open)return;const m=E.move(state,i,r,c);if(!m)return;selected=-1;state=m.state;persist();feedback(m.lines?'clear':'place');paint();if(m.lines){locked=true;for(const n of m.cleared)cells[n].className='cell block c'+m.colors[n]+' clearing';notice.textContent=m.lines>1?'Комбо ×'+m.lines+'  +'+m.points:'+'+m.points;notice.classList.remove('flash');void notice.offsetWidth;notice.classList.add('flash');timer=setTimeout(()=>{locked=false;paintBoard();checkOver()},230)}else checkOver()}
function checkOver(){if(E.over(state))show('over')}
function reset(){clearTimeout(timer);locked=false;selected=-1;drag=null;clearPreview();state=E.fresh();persist();paint();dialog.close()}
function show(mode){if(dialog.open)dialog.close();$('settingsPanel').hidden=mode!=='settings';$('overPanel').hidden=mode!=='over';$('restartPanel').hidden=mode!=='restart';$('final').textContent=state.score.toLocaleString('ru');$('sound').checked=!!settings.sound;$('haptic').checked=!!settings.haptic;dialog.showModal()}
$('settings').onclick=()=>show('settings');$('restart').onclick=()=>show('restart');$('close').onclick=()=>dialog.close();$('cancel').onclick=()=>dialog.close();$('newGame').onclick=reset;$('confirm').onclick=reset;
for(const k of ['sound','haptic'])$(k).onchange=e=>{settings[k]=e.target.checked;write(SET,settings)};
dialog.addEventListener('cancel',e=>{if(E.over(state)){e.preventDefault()}});
try{tg?.ready();tg?.expand();tg?.setHeaderColor('#08090d');tg?.setBackgroundColor('#08090d');tg?.disableVerticalSwipes?.();if(tg?.isVersionAtLeast?.('8.0'))tg.requestFullscreen?.()}catch{}
function insets(){const a=tg?.safeAreaInset||{},b=tg?.contentSafeAreaInset||{};document.documentElement.style.setProperty('--tg-top',((a.top||0)+(b.top||0))+'px');document.documentElement.style.setProperty('--tg-bottom',((a.bottom||0)+(b.bottom||0))+'px')}
insets();try{tg?.onEvent?.('safeAreaChanged',insets);tg?.onEvent?.('contentSafeAreaChanged',insets)}catch{}
window.addEventListener('resize',()=>{drag=null;clearPreview();paintTray()});persist();paint();checkOver();
