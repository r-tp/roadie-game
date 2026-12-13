/* Roadie sprites: pixel (rasterised grids) and cartoon (SVG) */
const INK='#2a1a12';
const PAL={k:INK,b:'#9b6b43',d:'#5e3b22',D:'#4a3220',l:'#ead2a6',w:'#ffffff',c:'#2b8a9a',o:'#f07a2a',y:'#e8b23a',g:'#5d6b78',e:'#1a1010',
 G:'#4f9a48',H:'#2f6e2c',L:'#8fd06a',p:'#f06b9a',q:'#ffd35a',r:'#a08b74',R:'#7f6a56',s:'#c9b8a2',
 n:'#5a3a1e',N:'#4a2f17',m:'#7a5230',W:'#f7f3ea',Y:'#f2b632',t:'#c99a5b',T:'#8d6232',f:'#f1dcb0',P:'#e79a8a'};

/* ---------- tiny pixel rasteriser ---------- */
function pip(x,y,p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[xi,yi]=p[i],[xj,yj]=p[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c}
function R(w,h){const O=1,g=Array.from({length:h},()=>Array(w).fill(0));
 const set=(x,y,c)=>{x=Math.floor(x)+O;y=Math.floor(y)+O;if(x>=0&&y>=0&&x<w&&y<h)g[y][x]=c};
 const get=(x,y)=>(g[Math.floor(y)+O]||[])[Math.floor(x)+O];
 const each=(f,c)=>{for(let y=-O;y<h-O;y++)for(let x=-O;x<w-O;x++)if(f(x+.5,y+.5))set(x,y,c)};
 return{w,h,g,
  ell:(cx,cy,rx,ry,c)=>each((x,y)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1,c),
  shade:(cx,cy,rx,ry,c)=>each((x,y)=>get(x,y)&&((x-cx)/rx)**2+((y-cy)/ry)**2<=1,c),
  poly:(p,c)=>each((x,y)=>pip(x,y,p),c),
  rect:(x0,y0,ww,hh,c)=>each((x,y)=>x>x0&&x<x0+ww&&y>y0&&y<y0+hh,c),
  px:(x,y,c)=>set(x,y,c),
  path:(p,c)=>{for(let i=1;i<p.length;i++){const[a,b]=p[i-1],[d,e]=p[i],n=Math.max(Math.abs(d-a),Math.abs(e-b))*2+1;for(let j=0;j<=n;j++)set(a+(d-a)*j/n+.5,b+(e-b)*j/n+.5,c)}}};
}
function pxS(r,flip){const{w,h,g}=r,o=g.map(row=>row.slice());
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!g[y][x]&&[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>(g[y+dy]||[])[x+dx]))o[y][x]='k';
 let s='',bottom=0;
 o.forEach((row,y)=>{const rr=flip?row.slice().reverse():row;let x=0;while(x<w){const c=rr[x];let n=1;while(x+n<w&&rr[x+n]===c)n++;if(c){s+=`<rect x="${x}" y="${y}" width="${n}" height="1" fill="${PAL[c]}"/>`;bottom=y+1}x+=n}});
 return{vb:[w,h],foot:bottom/h,inner:`<g shape-rendering="crispEdges">${s}</g>`}}

/* ---------- pixel sprites ---------- */
const RRP={
 runA:{b:[14,14],h:[24,7],legs:[[[15,17],[19,21],[20,25],[22,25]],[[13,17],[10,21],[7,23]]]},
 runB:{b:[14,14],h:[24,7],legs:[[[15,17],[16,21],[14,25],[16,25]],[[14,17],[18,20],[20,19]]]},
 jump:{b:[14,13],h:[24,6],legs:[[[15,16],[18,18],[15,20]],[[13,16],[16,20],[13,21]]]},
 duck:{b:[14,20],h:[26,20],duck:1,legs:[[[15,23],[17,25],[19,25]],[[13,23],[11,25],[9,25]]]},
 fly:{b:[14,14],h:[24,7],wing:1,legs:[[[13,17],[9,20],[7,20]],[[15,17],[11,21],[9,21]]]}};
function rrP(k){const C=RRP[k],c=R(40,28),[bx,by]=C.b,[hx,hy]=C.h;
 C.legs.forEach(L=>c.path(L,'g'));
 if(C.duck)c.poly([[bx-4,by-1],[bx-15,by-3],[bx-15,by-1.2],[bx-3,by+2]],'D');
 else c.poly([[bx-4,by-1],[bx-13,by-9],[bx-14.5,by-7.5],[bx-3,by+2]],'D');
 c.ell(bx,by,7,4,'b');c.ell(bx+1.5,by+2,4.5,1.6,'l');
 c.px(bx-4,by-3,'d');c.px(bx-1,by-3,'d');c.px(bx+2,by-3,'d');
 if(C.wing){c.poly([[bx-4,by-1],[bx-8,by-8],[bx-6,by-8],[bx-6,by-11],[bx-4,by-10],[bx-3,by-13],[bx-1,by-11],[bx+1,by-12],[bx+2,by-9],[bx+3,by-2]],'d');c.path([[bx-5,by-7],[bx-2,by-2]],'l');c.path([[bx-2,by-10],[bx,by-3]],'l')}
 else c.ell(bx-1.5,by-.5,4.5,2,'d');
 c.poly([[bx+3,by-2],[hx-2,hy-1],[hx+1,hy+1.5],[bx+6,by+1.5]],'b');
 if(C.duck)c.poly([[hx-1,hy-2.2],[hx-8,hy-3.8],[hx-1,hy-.2]],'c');
 else c.poly([[hx-2,hy-1.5],[hx-4.5,hy-6.5],[hx-.5,hy-3],[hx+.5,hy-7],[hx+1.8,hy-2.5]],'c');
 c.ell(hx,hy,3.3,2.8,'b');
 c.poly([[hx+2.6,hy-.6],[hx+10,hy+.9],[hx+2.6,hy+1.7]],'y');
 c.px(hx-1,hy,'o');c.px(hx,hy,'o');c.px(hx+1,hy-1,'w');c.px(hx+2,hy-1,'e');
 return pxS(c)}
function cactusP(){const c=R(20,32);
 c.rect(2,9,3,8,'G');c.ell(3.5,9.5,1.5,1.5,'G');c.rect(2,15,6,3,'G');
 c.rect(12,5,3,8,'G');c.ell(13.5,5.5,1.5,1.5,'G');c.rect(9,11,6,3,'G');
 c.rect(6,3,5,27,'G');c.ell(8.5,3.6,2.5,2.4,'G');
 c.path([[9,3],[9,29]],'H');c.path([[7,4],[7,27]],'L');c.path([[3,10],[3,15]],'H');c.path([[13,6],[13,11]],'H');
 c.px(8,0,'p');c.px(9,0,'p');c.px(8,1,'q');
 return pxS(c)}
function barrelP(){const c=R(20,18);
 c.ell(9,10,7,6.5,'G');c.path([[6,5],[6,15]],'H');c.path([[9,4],[9,16]],'H');c.path([[12,5],[12,15]],'H');c.path([[4,7],[4,12]],'L');
 c.px(8,3,'p');c.px(10,3,'p');c.px(9,3,'q');return pxS(c)}
function boulderP(){const c=R(20,18);
 c.ell(9,9,8,7,'r');c.shade(10,13,8,4.5,'R');c.shade(6,5.5,3,1.6,'s');
 c.path([[11,4],[12,7],[11,9]],'R');c.path([[5,10],[7,11]],'R');return pxS(c)}
function eagleP(){const c=R(36,20);
 c.path([[19,12],[22,15]],'Y');c.path([[17,12],[19,16]],'Y');
 c.poly([[16,9],[11,2],[7,0],[9,3],[5,3],[10,6],[6,7],[13,10]],'N');
 c.poly([[12,9],[5,8],[5,12],[12,11]],'W');c.path([[6,10],[7,10]],'n');
 c.ell(17,10,6.5,2.6,'n');
 c.poly([[16,9],[20,3],[26,0],[25,2.5],[29,2],[25,5],[28,6],[21,10]],'m');c.path([[18,8],[23,3]],'n');
 c.ell(25,8.5,2.8,2.4,'W');
 c.poly([[27,7.4],[30.5,7.6],[31,10.2],[28,9.4]],'Y');
 c.px(26,7,'e');c.px(25,7,'k');
 return pxS(c,1)}
function jackalP(){const c=R(36,20);
 c.path([[10,11],[7,15],[5,16]],'T');c.path([[21,11],[24,15],[26,15]],'T');
 c.poly([[9,8],[2,6.5],[1,9],[8,10.5]],'t');c.px(1,7,'T');c.px(1,8,'T');c.px(2,7,'T');
 c.ell(15,9,8,3.4,'t');c.ell(16,11,5,1.3,'f');c.path([[9,6],[19,6]],'T');
 c.path([[9,10],[5,14],[2,15]],'t');c.path([[22,10],[27,13],[29,13]],'t');
 c.poly([[20,8],[24,5],[26,8],[22,11]],'t');
 c.poly([[23,5],[22.5,.3],[25.2,4]],'t');c.poly([[25,4],[26.8,0],[27.3,5]],'t');c.px(23,3,'P');c.px(26,2,'P');
 c.ell(25.5,6.5,3,2.4,'t');
 c.poly([[27,5.5],[32,7],[32,8.6],[27,9]],'t');c.px(32,7,'k');c.px(27,6,'e');c.px(29,8,'w');
 return pxS(c,1)}

/* ---------- cartoon sprites ---------- */
function toon(vb,shapes,det,flip,pre){
 const tr=s=>s.tr?` transform="${s.tr}"`:'';
 const el=(s,o)=>{if(s.t==='l')return `<path${tr(s)} d="${s.d}" fill="none" stroke="${o?INK:s.c}" stroke-width="${o?s.w+7:s.w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const st=o?` stroke="${INK}" stroke-width="7" stroke-linejoin="round"`:'',f=o?INK:s.f;
  return s.t==='e'?`<ellipse${tr(s)} cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" fill="${f}"${st}/>`:`<path${tr(s)} d="${s.d}" fill="${f}"${st}/>`};
 let inner=(pre||'')+shapes.map(s=>el(s,1)).join('')+shapes.map(s=>el(s,0)).join('')+(det||'');
 if(flip)inner=`<g transform="translate(${vb[0]} 0) scale(-1 1)">${inner}</g>`;
 return{vb,inner}}
const BR='#9b6b43',DB='#5e3b22',TL='#4a3220',TE='#2b8a9a',YE='#e8b23a',LG='#5d6b78',BE='#ead2a6',OR='#f07a2a';
const RRT={
 runA:{b:[96,100,0],t:0,h:[158,54,0],cr:0,legs:['M100 116 L118 136 L122 156 L140 156','M94 116 L80 134 L60 140']},
 runB:{b:[96,102,0],t:5,h:[159,57,3],cr:0,legs:['M100 118 L104 140 L96 156 L114 156','M96 118 L114 130 L128 122']},
 jump:{b:[96,94,-12],t:12,h:[150,52,-8],cr:0,legs:['M100 110 L120 120 L106 132 L120 136','M94 110 L110 126 L96 134']},
 duck:{b:[94,128,3],t:-24,h:[166,132,6],cr:-58,legs:['M100 144 L112 151 L128 156','M90 144 L82 153 L66 156']},
 fly:{b:[96,92,-6],t:-4,h:[156,52,-4],cr:0,up:1,legs:['M96 108 L76 122 L56 124','M102 108 L84 128 L66 132']}};
const WF=`<path d="M-34 -4 C-18 -22 14 -22 26 -6 C12 8 -14 10 -34 -4Z" fill="${DB}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-22 0 L2 -7 M-14 5 L12 -1" stroke="${BE}" stroke-width="2" stroke-linecap="round" opacity=".7"/>`;
const WU=`<path d="M-14 -10 C-34 -50 -22 -84 18 -96 C10 -82 22 -78 18 -66 C30 -66 34 -54 24 -44 C34 -40 32 -26 18 -18 C10 -12 0 -8 -14 -10Z" fill="${DB}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-4 -16 C-10 -40 -4 -64 10 -82 M6 -16 C4 -36 10 -48 18 -60" stroke="${BE}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".75"/>`;
function rrT(k){const p=RRT[k],[bx,by,br]=p.b,[hx,hy,hr]=p.h,B=`translate(${bx} ${by}) rotate(${br})`,H=`translate(${hx} ${hy}) rotate(${hr})`,nx=bx+24,ny=by-12;
 const shapes=[
  {t:'l',d:p.legs[1],c:LG,w:5},{t:'l',d:p.legs[0],c:LG,w:5},
  {t:'p',d:'M-20 -2 C-44 -16 -70 -42 -92 -64 C-95 -71 -86 -74 -82 -69 C-64 -54 -42 -38 -12 -18Z',f:TL,tr:B+` rotate(${p.t} -20 -4)`},
  {t:'e',cx:0,cy:0,rx:40,ry:24,f:BR,tr:B},
  {t:'l',d:`M${nx} ${ny} Q${(nx+hx)/2+6} ${(ny+hy)/2} ${hx} ${hy}`,c:BR,w:22},
  {t:'p',d:'M-12 -12 L-30 -42 L-8 -24 L-6 -48 L4 -22 L16 -38 L12 -12Z',f:TE,tr:H+` rotate(${p.cr} -4 -14)`},
  {t:'e',cx:0,cy:0,rx:20,ry:20,f:BR,tr:H},
  {t:'p',d:'M14 -4 L56 6 Q60 9 55 11 L14 14Z',f:YE,tr:H}];
 const det=`<g transform="${B}"><ellipse cx="8" cy="10" rx="26" ry="11" fill="${BE}"/><path d="M-22 -12 l7 3 M-10 -17 l7 3 M3 -19 l7 3 M-28 2 l6 2" stroke="${DB}" stroke-width="3" stroke-linecap="round"/>${p.up?WU:WF}</g>`+
  `<g transform="${B} rotate(${p.t} -20 -4)"><path d="M-84 -66 L-90 -60 M-70 -52 L-76 -46" stroke="${BE}" stroke-width="3" stroke-linecap="round"/></g>`+
  `<g transform="${H}"><ellipse cx="-4" cy="5" rx="10" ry="6" fill="${OR}"/><circle cx="6" cy="-4" r="7" fill="#fff" stroke="${INK}" stroke-width="2.5"/><circle cx="8" cy="-4" r="3.6" fill="${INK}"/><circle cx="9.4" cy="-5.6" r="1.2" fill="#fff"/><path d="M16 8 L50 9" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></g>`;
 return Object.assign(toon([230,170],shapes,det),{foot:156/170})}
const G='#4f9a48';
function cactusT(){return Object.assign(toon([120,172],[
  {t:'p',d:'M50 104 H36 Q22 104 22 90 V64 Q22 54 30 54 Q38 54 38 64 V86 H50Z',f:G},
  {t:'p',d:'M70 88 H84 Q96 88 96 76 V46 Q96 36 88 36 Q80 36 80 46 V72 H70Z',f:G},
  {t:'p',d:'M46 164 V36 Q46 18 60 18 Q74 18 74 36 V164Z',f:G}],
  `<path d="M55 30 V160 M66 30 V160 M30 62 V92 M88 44 V78" stroke="#2f6e2c" stroke-width="2.5" fill="none"/><path d="M51 40 V150 M26 64 V88" stroke="#8fd06a" stroke-width="3" opacity=".8"/><path d="M45 60 l-5 -2 M45 90 l-5 -2 M45 120 l-5 -2 M75 70 l5 -2 M75 110 l5 -2 M75 140 l5 -2" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><circle cx="60" cy="18" r="7" fill="#f06b9a" stroke="${INK}" stroke-width="2.5"/><circle cx="60" cy="18" r="2.4" fill="#ffd35a"/>`,0,
  `<ellipse cx="60" cy="166" rx="36" ry="5" fill="#000" opacity=".15"/>`),{foot:164/172})}
function barrelT(){return Object.assign(toon([120,110],[{t:'e',cx:60,cy:66,rx:40,ry:38,f:G}],
  `<path d="M60 30 V102 M42 34 Q30 66 42 100 M78 34 Q90 66 78 100" stroke="#2f6e2c" stroke-width="2.5" fill="none"/><path d="M32 50 Q26 66 32 84" stroke="#8fd06a" stroke-width="3" fill="none"/><circle cx="50" cy="30" r="6" fill="#f06b9a" stroke="${INK}" stroke-width="2.5"/><circle cx="70" cy="30" r="6" fill="#f06b9a" stroke="${INK}" stroke-width="2.5"/><circle cx="60" cy="27" r="6" fill="#ffd35a" stroke="${INK}" stroke-width="2.5"/>`),{foot:104/110})}
function boulderT(){return Object.assign(toon([156,130],[{t:'p',d:'M22 96 C8 68 26 26 66 20 C104 14 132 40 130 72 C128 102 100 116 68 114 C44 114 30 108 22 96Z',f:'#a08b74'}],
  `<path d="M28 96 C60 112 104 110 126 82 C118 104 94 114 68 113 C46 113 34 106 28 96Z" fill="#7f6a56"/><ellipse cx="58" cy="42" rx="16" ry="8" fill="#c9b8a2" transform="rotate(-20 58 42)"/><path d="M86 34 L94 52 L88 64 M48 72 L62 80 M100 82 l6 4" stroke="${INK}" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M138 46 h14 M140 64 h12 M136 82 h14" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".55"/>`),{foot:114/130})}
function eagleT(){return toon([240,150],[
  {t:'p',d:'M104 74 C92 44 74 22 46 8 L58 26 L36 20 L54 38 L32 38 L56 52 L40 58 L84 80Z',f:'#4a2f17'},
  {t:'p',d:'M78 84 L36 74 L32 88 L38 102 L80 94Z',f:'#f7f3ea'},
  {t:'l',d:'M130 98 L150 118',c:'#f2b632',w:7},{t:'l',d:'M118 100 L132 122',c:'#f2b632',w:7},
  {t:'e',cx:120,cy:86,rx:44,ry:19,f:'#5a3a1e'},
  {t:'p',d:'M112 80 C118 50 140 26 176 10 L170 28 L192 22 L176 40 L198 40 L172 54 L186 60 L144 86Z',f:'#7a5230'},
  {t:'e',cx:170,cy:74,rx:18,ry:16,f:'#f7f3ea'},
  {t:'p',d:'M182 66 Q204 66 204 82 Q198 78 186 82Z',f:'#f2b632'}],
  `<path d="M40 84 L78 88 M38 94 L78 92" stroke="#5a3a1e" stroke-width="3"/><path d="M130 76 L170 30 M140 80 L178 46" stroke="#a37a4c" stroke-width="2.5" stroke-linecap="round"/><circle cx="176" cy="70" r="5" fill="#f2b632" stroke="${INK}" stroke-width="2"/><circle cx="177" cy="70" r="2.4" fill="${INK}"/><path d="M166 62 L184 66" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M150 118 l9 1 M150 118 l4 7 M132 122 l9 1 M132 122 l4 7" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,1)}
function jackalT(){const T='#c99a5b',D='#8d6232';return Object.assign(toon([240,150],[
  {t:'l',d:'M84 94 L66 120 L46 126',c:D,w:9},{t:'l',d:'M140 96 L160 122 L178 126',c:D,w:9},
  {t:'p',d:'M64 76 C40 60 18 60 4 70 C16 84 40 90 66 88Z',f:T},
  {t:'e',cx:110,cy:80,rx:52,ry:22,f:T},
  {t:'l',d:'M74 90 L52 112 L30 116',c:T,w:10},{t:'l',d:'M150 92 L176 112 L198 114',c:T,w:10},
  {t:'l',d:'M146 74 L172 60',c:T,w:26},
  {t:'p',d:'M162 52 L158 14 L180 44Z',f:T},{t:'p',d:'M176 46 L188 10 L194 48Z',f:T},
  {t:'e',cx:178,cy:60,rx:20,ry:17,f:T},
  {t:'p',d:'M188 52 L224 64 Q228 70 222 74 L186 76Z',f:T}],
  `<ellipse cx="118" cy="92" rx="34" ry="8" fill="#f1dcb0"/><path d="M72 64 C100 56 130 56 150 62" stroke="${D}" stroke-width="5" fill="none" stroke-linecap="round"/><ellipse cx="14" cy="71" rx="10" ry="6" fill="#3b2a1a"/><path d="M164 46 L162 24 L174 42Z M180 44 L187 22 L190 44Z" fill="#e79a8a"/><circle cx="188" cy="57" r="4.5" fill="${INK}"/><circle cx="189.5" cy="55.5" r="1.3" fill="#fff"/><path d="M178 49 L196 55" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/><circle cx="223" cy="68" r="4.5" fill="${INK}"/><path d="M196 74 L218 72" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M204 73 l3 4 l3 -4Z" fill="#fff" stroke="${INK}" stroke-width="1"/>`,1),{foot:126/150})}


function featherP(){const c=R(14,18);c.path([[2,16],[11,1]],'T');c.poly([[3,13],[6,4],[11,0],[11,6],[7,13]],'Y');c.path([[5,12],[10,3]],'T');c.px(8,3,'q');c.px(7,6,'q');return pxS(c)}
function featherT(){return Object.assign(toon([80,110],[{t:'p',d:'M18 96 C14 62 30 24 66 8 C70 40 58 76 26 96Z',f:'#f2b632'},{t:'l',d:'M10 104 L60 18',c:'#8d6232',w:4}],`<path d="M28 80 L44 70 M34 62 L52 52 M42 44 L58 34" stroke="#c98a12" stroke-width="3" stroke-linecap="round"/><path d="M34 30 C40 22 50 16 58 14" stroke="#fff3c4" stroke-width="4" fill="none" stroke-linecap="round"/>`),{foot:1})}
const SPR={
 pixel:{rr_runA:rrP('runA'),rr_runB:rrP('runB'),rr_jump:rrP('jump'),rr_duck:rrP('duck'),rr_fly:rrP('fly'),cactus:cactusP(),barrel:barrelP(),boulder:boulderP(),eagle:eagleP(),jackal:jackalP(),feather:featherP()},
 cartoon:{rr_runA:rrT('runA'),rr_runB:rrT('runB'),rr_jump:rrT('jump'),rr_duck:rrT('duck'),rr_fly:rrT('fly'),cactus:cactusT(),barrel:barrelT(),boulder:boulderT(),eagle:Object.assign(eagleT(),{foot:1}),jackal:jackalT(),feather:featherT()}};
for(const k in SPR.pixel)if(SPR.pixel[k].foot==null)SPR.pixel[k].foot=1;
