// Рисува всички текстури и икони на играта. Пуска се от tools/bake.mjs в браузър без прозорец.
import * as THREE from 'three';
import { THEMES } from '../src/js/themes.js';
import { buildPieces, pieceMaterial, HEIGHT } from '../src/js/pieces3d.js';
import { buildEnv, buildRose } from '../src/js/decor3d.js';

const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+17.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<7;i++){s+=a*vn(p);p=m*p*2.03+3.1;a*=.5;}return s;}
float ridge(vec2 p){float a=.5,s=0.;mat2 m=mat2(.8,.6,-.6,.8);for(int i=0;i<6;i++){s+=a*(1.-abs(2.*vn(p)-1.));p=m*p*2.1+1.7;a*=.5;}return s;}
`;
function shade(w, h, frag, uni = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const gl = c.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0,1);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;out vec4 o;uniform vec2 R;' + Object.entries(uni).map(([k, v]) => `uniform ${v.length === 3 ? 'vec3' : v.length === 2 ? 'vec2' : 'float'} ${k};`).join('') + NOISE + frag));
  gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(gl.getUniformLocation(p, 'R'), w, h);
  for (const [k, v] of Object.entries(uni)) { const l = gl.getUniformLocation(p, k); v.length === 3 ? gl.uniform3f(l, ...v) : v.length === 2 ? gl.uniform2f(l, ...v) : gl.uniform1f(l, v); }
  gl.viewport(0, 0, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); return c;
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

// ---------- Пейзаж ----------
const LAND = {
  dawn: { zen: '#7fa3b8', mid: '#f3b6a6', hor: '#ffe0b4', sunC: '#fffaf0', glow: '#ff9d7a', cloud: '#ffd3c4', cloudS: '#c98a9c', r1: '#c79aa9', r2: '#a87894', r3: '#7f5a7c', r4: '#5c4a5c', r5: '#40493f', bush: '#4d6b48', bushL: '#a4b06e', rose: '#ef6f92', roseL: '#ffc0c6', soil: '#8c5a50', fog: '#ffd9c0', sun: [.592, .398], sunR: .030, night: 0 },
  night: { zen: '#0b1c30', mid: '#1f4560', hor: '#5d93a6', sunC: '#fdfbf0', glow: '#8fc3da', cloud: '#7ea7bd', cloudS: '#1d3a50', r1: '#44738a', r2: '#2f5a72', r3: '#1f425a', r4: '#163248', r5: '#0f2637', bush: '#143a3c', bushL: '#3f7a78', rose: '#a9bcdb', roseL: '#eef4ff', soil: '#0f2633', fog: '#6fa3b5', sun: [.5, .56], sunR: .050, night: 1 },
  wood: { zen: '#5b8fb0', mid: '#a3c6d0', hor: '#efd9ae', sunC: '#fff3d2', glow: '#c98f4a', cloud: '#fff8ea', cloudS: '#b3bfc6', r1: '#a7bcc4', r2: '#86a4a4', r3: '#66876f', r4: '#4c6d4b', r5: '#375238', bush: '#48703f', bushL: '#a9b95c', rose: '#e0b04a', roseL: '#fbe7a2', soil: '#9b8456', fog: '#f1ecd6', sun: [.60, .52], sunR: .030, night: 0 },
  garden: { zen: '#5fa6d6', mid: '#a9d6ea', hor: '#eef6e2', sunC: '#fffef8', glow: '#fff0b8', cloud: '#ffffff', cloudS: '#b9cddb', r1: '#a3c3cf', r2: '#83ac ad'.replace(' ', ''), r3: '#6a9a80', r4: '#4f8258', r5: '#3a6b3c', bush: '#3c7a3e', bushL: '#9cc75a', rose: '#e5364f', roseL: '#ff9aa0', soil: '#a98a5e', fog: '#e8f3e4', sun: [.62, .78], sunR: .034, night: 0 },
};
const LAND_FRAG = `
float hill(float x,float s,float seed,float amp,float base){return base+amp*(fbm(vec2(x*s+seed,seed*1.7))-.5);}
vec3 over(vec3 c,vec3 l,float a){return mix(c,l,clamp(a,0.,1.));}
void main(){
  vec2 uv=gl_FragCoord.xy/R; float asp=R.x/R.y; vec2 p=vec2(uv.x*asp,uv.y); float px=1.4/R.y;
  vec2 S=vec2(sun.x*asp,sun.y); vec2 V=vec2(.5*asp,0.); float H=.30; float ds=length(p-S);
  float e=clamp((uv.y-H)/(1.-H),0.,1.);
  vec3 c=mix(hor,mid,smoothstep(0.,.34,e)); c=mix(c,zen,smoothstep(.22,1.,e));
  c+=glow*exp(-ds*4.2)*(.55-.25*night); c+=sunC*exp(-ds*13.)*(.55-.2*night);
  // звезди
  if(night>.5){vec2 g=p*150.;vec2 id=floor(g);vec2 o=h2(id)-.5;float st=step(.985,h1(id+3.3))*smoothstep(.32,.0,length(fract(g)-.5-o*.6));c+=st*(.35+.65*h1(id+9.))*smoothstep(.12,.5,e)*vec3(.9,.95,1.);
    g=p*62.;id=floor(g);o=h2(id+5.)-.5;st=step(.985,h1(id+31.))*smoothstep(.13,.0,length(fract(g)-.5-o*.7));c+=st*smoothstep(.12,.5,e)*vec3(1.,.97,.9);}
  // облаци
  vec2 q=vec2(p.x*1.25+4.,(uv.y-H)*5.2+1.); float w=fbm(q*.9+vec2(fbm(q*1.4),0.)*1.1); float dens=smoothstep(.50,.78,w+.10*sin(e*7.))*smoothstep(.04,.22,e)*smoothstep(1.02,.45,e);
  float w2=fbm((q+normalize(S-p+1e-3)*.10)*.9+vec2(fbm(q*1.4),0.)*1.1); float lit=clamp((w-w2)*7.+.45,0.,1.);
  vec3 cc=mix(cloudS,cloud,lit); cc+=sunC*exp(-ds*5.)*.35*(1.-night*.6); c=over(c,cc,dens*(.80-.38*night));
  // слънце или луна
  float disc=smoothstep(sunR+px*1.5,sunR-px*1.5,ds); vec3 dc=sunC; if(night>.5){vec2 m=(p-S)/sunR;float cr=fbm(m*1.7+7.);dc=mix(vec3(.80,.86,.90),sunC,smoothstep(.36,.60,cr))*(.86+.14*smoothstep(1.,.2,length(m)));}
  c=over(c,dc,disc); c+=sunC*.22*smoothstep(sunR*2.6,sunR,ds)*(1.-disc);
  // планини
  float x=p.x;
  float a1=.115*ridge(vec2(x*1.5+2.,.7))+.055*ridge(vec2(x*5.+9.,2.7))*.6; float y1=H+.030+a1*1.35-.05; float d=y1-uv.y;
  { float sh=ridge(vec2(x*7.+uv.y*9.,uv.y*13.)); vec3 m=mix(r1,r1*.82,smoothstep(.45,.8,sh)); m=mix(m,m*1.12+.03,smoothstep(.0,.03,sh*.05-d)); m=mix(m,fog,smoothstep(.02,.16,d)*.75); c=over(c,m,smoothstep(-px,px,d)); }
  float y2=H+.004+.150*(fbm(vec2(x*1.9+13.,3.))-.22); d=y2-uv.y; {vec3 m=mix(r2,r2*.86,smoothstep(.4,.75,ridge(vec2(x*9.-uv.y*7.,uv.y*15.+3.)))); m=mix(m,fog,smoothstep(.01,.11,d)*.72); c=over(c,m,smoothstep(-px,px,d));}
  float y3=H-.004+.105*(fbm(vec2(x*2.6+31.,8.))-.27)+.004*fbm(vec2(x*60.,1.)); d=y3-uv.y; {vec3 m=mix(r3,fog,smoothstep(.0,.075,d)*.62); c=over(c,m,smoothstep(-px,px,d));}
  // гористи хълмове с тополи
  float trees=.010*fbm(vec2(x*95.,4.))+.006*fbm(vec2(x*230.,9.));
  float y4=H-.010+.075*(fbm(vec2(x*2.2+57.,12.))-.33)+trees; d=y4-uv.y; {vec3 m=mix(r4,r4*1.25,fbm(p*70.)); m=mix(m,fog,smoothstep(.004,.05,d)*.55); c=over(c,m,smoothstep(-px,px,d));}
  float pop=0.; for(int i=0;i<34;i++){float fi=float(i);float cx=h1(vec2(fi,3.1))*asp;float g=step(.34,h1(vec2(floor(fi/4.),8.)));cx=mix(cx,(h1(vec2(floor(fi/5.),6.6)))*asp+mod(fi,5.)*.017,.86);float hh=(.034+.030*h1(vec2(fi,5.5)))*(.6+.4*g);float by=H-.012;float t=(uv.y-by)/hh;if(t>-.2&&t<1.){float wd=.0052*sqrt(max(0.,1.-t))*(.65+.35*smoothstep(0.,.25,t))+.0012*(fbm(vec2(uv.y*260.,fi))-.5);pop=max(pop,smoothstep(px,-px,abs(p.x-cx)-wd));}}
  c=over(c,mix(r5,fog,.16),pop*.95);
  // розови лехи в перспектива
  float gy=H-.012-uv.y; if(gy>0.){
    float z=.055/(gy+.0035); float sx=(p.x-V.x)*z*9.5+.5; vec3 g=soil;
    float row=abs(fract(sx*.5)-.5)*2.; float bump=fbm(vec2(sx*2.,z*16.))*.5+fbm(vec2(sx*6.,z*48.))*.35; float bush_=smoothstep(.50,.34,row-bump*.36);
    float side=fract(sx*.5)-.5; vec3 b=mix(bush*.62,bush,smoothstep(.0,.5,bump)); b=mix(b,bushL,smoothstep(.45,.75,bump)*.75*smoothstep(.45,.0,row)); g=mix(g*.75,b,bush_);
    vec2 cl=vec2(sx*4.6,z*34.); vec2 id=floor(cl); vec2 oo=h2(id)-.5; float r=length((fract(cl)-.5-oo*.55)*vec2(1.,1.)); float on=step(.36,h1(id+2.)); float dot_=smoothstep(.40,.22,r)*on*bush_;
    vec3 rc=mix(rose,roseL,h1(id+7.)*.8*smoothstep(.36,.05,r)); g=mix(g,rc,dot_);
    float fine=smoothstep(.75,2.4,z); g=mix(g,mix(mix(soil*.8,b,bush_),mix(rose,roseL,.35),.62*smoothstep(.62,.2,row)),fine*.85);
    g*=.92+.30*exp(-abs(p.x-S.x)*3.)*(1.-night*.5); g+=glow*.16*exp(-abs(p.x-S.x)*4.)*exp(-gy*8.);
    g=mix(g,fog,exp(-gy*26.)*.78); c=over(c,g,smoothstep(0.,.004,gy)); }
  // мъгла над полето
  float mist=exp(-abs(uv.y-H+.012)*34.)*(.35+.45*fbm(vec2(p.x*3.,uv.y*18.))); c=mix(c,fog,mist*.62);
  c+=glow*.10*exp(-ds*2.4); c+=(h1(gl_FragCoord.xy)-.5)/255.*2.;
  o=vec4(pow(clamp(c,0.,1.),vec3(1.)),1.);
}`;
const land = (n, w, h) => { const L = LAND[n], u = {}; for (const k in L) u[k] = typeof L[k] === 'string' ? rgb(L[k]) : L[k]; return shade(w, h, LAND_FRAG, u); };

// ---------- Мраморна дъска ----------
export const BOARD_W = 9.3;
const BOARD_FRAG = `
vec3 marble(vec2 p,vec3 a,vec3 v,vec3 dp,float s){vec2 q=vec2(fbm(p*1.3+s),fbm(p*1.3+s+5.2));vec2 r=vec2(fbm(p*1.6+3.*q+1.7),fbm(p*1.6+3.*q+8.3));float f=fbm(p*1.5+2.6*r);
  vec3 c=mix(a,dp,smoothstep(.42,.80,f)*.55); float vn1=1.-abs(2.*fbm(p*.9+1.9*q+s*2.)-1.); float vein=pow(smoothstep(.86,.995,vn1),2.4); float th=pow(smoothstep(.93,1.,1.-abs(2.*fbm(p*2.1+2.4*r+s)-1.)),2.)*.55; c=mix(c,v,clamp(vein*.75+th*.5,0.,.85)); return c*(.965+.07*f);}
void main(){vec2 uv=gl_FragCoord.xy/R; vec2 b=(uv-.5)*${BOARD_W.toFixed(2)}; vec2 s=b+4.; vec3 c; float aa=${BOARD_W.toFixed(2)}/R.x;
  if(max(abs(b.x),abs(b.y))<4.){vec2 i=floor(s),f=fract(s)-.5; bool dk=mod(i.x+i.y,2.)<.5; float sd=h1(i+.5)*40.; float an=floor(h1(i+7.7)*4.)*1.5708; mat2 m=mat2(cos(an),-sin(an),sin(an),cos(an)); vec2 p=m*f*1.15+h2(i)*30.;
    c=dk?marble(p,dark,darkVein,deep,sd):marble(p,light,lightVein,lightVein*.55+light*.45,sd); c*=.965+.07*h1(i+3.);
    float ed=.5-max(abs(f.x),abs(f.y)); c*=.90+.10*smoothstep(.0,.05,ed); }
  else { vec2 p=b*.55; float an=abs(b.x)>abs(b.y)?1.5708:0.; p=mat2(cos(an),-sin(an),sin(an),cos(an))*p; c=marble(p+20.,frame,frameVein,frame*.62,3.); }
  o=vec4(c,1.);}`;
const BD = 8 / BOARD_W, px = (n, v) => (v / BOARD_W + .5) * n;
function goldStroke(g, n, col) { const a = g.createLinearGradient(0, 0, n, n); const m = new THREE.Color(col), hi = '#' + m.clone().lerp(new THREE.Color('#fff'), .45).getHexString(), lo = '#' + m.clone().multiplyScalar(.72).getHexString(); for (let i = 0; i <= 12; i++) a.addColorStop(i / 12, i % 3 === 0 ? hi : i % 3 === 1 ? col : lo); return a; }
export function boardLines(g, n, col, letters = true, grid = true) {
  const u = n / BOARD_W; g.strokeStyle = g.fillStyle = col; g.lineWidth = u * .020;
  if (grid) for (let i = 1; i < 8; i++) { const t = px(n, i - 4); g.beginPath(); g.moveTo(t, px(n, -4)); g.lineTo(t, px(n, 4)); g.moveTo(px(n, -4), t); g.lineTo(px(n, 4), t); g.stroke(); }
  g.lineWidth = u * .058; g.strokeRect(px(n, -4.03), px(n, -4.03), u * 8.06, u * 8.06);
  g.lineWidth = u * .018; g.strokeRect(px(n, -4.11), px(n, -4.11), u * 8.22, u * 8.22); g.strokeRect(px(n, -4.53), px(n, -4.53), u * 9.06, u * 9.06);
  if (!letters) return;
  g.font = `${u * .30}px "Yeseva One"`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) {
    const L = 'abcdefgh'[i], put = (t, x, y) => { g.save(); g.translate(px(n, x), px(n, y)); if (s < 0) g.rotate(Math.PI); const m = g.measureText('b'); g.fillText(t, 0, m.actualBoundingBoxAscent / 2 - (t === 'g' ? u * .03 : 0)); g.restore(); };
    put(L, i - 3.5, s * 4.32); put(String(i + 1), -s * 4.32, 3.5 - i);
  }
}
// Дървена дъска: всяко поле е отделна дъсчица с жилки
const WOOD_FRAG = `
vec3 wood(vec2 p,vec3 a,vec3 v,vec3 dp,float s){p.y*=.16;p+=vec2(s*3.1,s*1.7);float w=fbm(p*vec2(1.3,2.2)+s);float r=p.x*7.+w*5.5;float g=abs(fract(r)-.5)*2.;float ring=smoothstep(.15,.95,g)*(.45+.55*vn(vec2(floor(r),s)));
  float fib=fbm(vec2(p.x*95.,p.y*7.));float por=smoothstep(.62,.80,vn(vec2(p.x*150.,p.y*15.)));vec3 c=mix(a,v,ring*.55);c=mix(c,dp,smoothstep(.45,.85,w)*.35);c*=.94+.12*fib;c*=1.-.09*por;return c;}
void main(){vec2 uv=gl_FragCoord.xy/R;vec2 b=(uv-.5)*${BOARD_W.toFixed(2)};vec2 s=b+4.;vec3 c;
  if(max(abs(b.x),abs(b.y))<4.){vec2 i=floor(s),f=fract(s)-.5;bool dk=mod(i.x+i.y,2.)<.5;float sd=h1(i+.5)*40.;vec2 p=f+h2(i)*9.;
    c=dk?wood(p,dark,darkVein,deep,sd):wood(p,light,lightVein,lightVein*.6+light*.4,sd);c*=.95+.10*h1(i+3.);float ed=.5-max(abs(f.x),abs(f.y));c*=.80+.20*smoothstep(.0,.022,ed);}
  else {vec2 p=b;float side=0.;if(abs(b.x)<abs(b.y)){p=vec2(b.y,b.x);side=9.;}c=wood(p*vec2(1.,.8)+4.,frame,frameVein,frame*.7,3.+side+sign(p.x));c*=.75+.25*smoothstep(.0,.03,abs(abs(b.x)-abs(b.y)));}
  o=vec4(c,1.);}`;
function board(n, w) {
  const B = THEMES[n].board, u = {}; for (const k in B) if (k !== 'wood') u[k] = rgb(B[k]);
  const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); g.drawImage(shade(w, w, B.wood ? WOOD_FRAG : BOARD_FRAG, u), 0, 0); if (B.wood) { delete u.wood; g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = w / 700; boardLines(g, w, goldStroke(g, w, B.gold), true, false); g.restore(); return c; }
  g.save(); g.shadowColor = 'rgba(0,0,0,.38)'; g.shadowBlur = w / 600; g.shadowOffsetY = w / 1400; boardLines(g, w, goldStroke(g, w, B.gold)); g.restore();
  // розетки в ъглите
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.save(); g.translate(px(w, x * 4.32), px(w, y * 4.32)); g.fillStyle = goldStroke(g, w, B.gold); const r = w / BOARD_W * .13; for (let i = 0; i < 5; i++) { g.rotate(Math.PI * 2 / 5); g.beginPath(); g.ellipse(0, -r * .62, r * .36, r * .5, 0, 0, 7); g.fill(); } g.fillStyle = B.frame; g.beginPath(); g.arc(0, 0, r * .3, 0, 7); g.fill(); g.restore(); }
  return c;
}
function boardMetal(w, grid = true) { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, w); boardLines(g, w, '#fff', true, grid); return c; }

// ---------- Маса с петниста светлина през листата ----------
const TABLE_FRAG = `
float leaf(vec2 p){float s=0.;for(int k=0;k<3;k++){float f=float(k);vec2 q=p*(1.5+f*.7)+f*11.;vec2 id=floor(q);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=id+vec2(i,j);vec2 c=g+.5+(h2(g)-.5)*.9;vec2 d=q-c;float a=h1(g+4.)*6.283;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d.x*=1.9;s+=smoothstep(.62,.22,length(d))*step(.45,h1(g+9.));}}return s;}
void main(){vec2 uv=gl_FragCoord.xy/R;vec2 p=(uv-.5)*11.;float r=length(p)/5.5;
  float n=fbm(p*2.2),f=fbm(p*9.);vec3 c=mix(ta,tb,smoothstep(.25,.85,n)*.55);c*=.96+.08*f;float v=pow(smoothstep(.9,1.,1.-abs(2.*fbm(p*.7+n)-1.)),2.);c=mix(c,mix(ta,vec3(1.),.5),v*.28);
  float L=leaf(p*vec2(.8,.8)+3.);float edge=smoothstep(.25,.95,fbm(p*.33+2.)*1.5-.1);c*=1.-vec3(.13,.16,.15)*smoothstep(.0,1.7,L)*edge;c+=sc*.085*(1.-smoothstep(.0,.7,L))*edge;
  o=vec4(c,1.);}`;
const FELT_FRAG = `void main(){vec2 uv=gl_FragCoord.xy/R;vec2 p=(uv-.5)*11.;float r=length(p)/5.5;float n=fbm(p*1.1);vec3 c=mix(ta,tb,smoothstep(.2,.8,n)*.5+.35*smoothstep(.55,1.2,r));vec2 q=p*62.;float t=.5+.25*sin(q.x+vn(q*.2)*3.)+.25*sin(q.y+vn(q*.2+9.)*3.);c*=.93+.10*t+.06*(h1(floor(gl_FragCoord.xy))-.5);o=vec4(c,1.);}`;
const table = (n, w) => { const T = THEMES[n]; return shade(w, w, T.board.wood ? FELT_FRAG : TABLE_FRAG, { ta: rgb(T.table), tb: rgb(T.table2), sc: rgb(T.sun.color) }); };

// ---------- Икони на фигурите ----------
let R3;
function rig(theme, w, h) {
  if (!R3) { R3 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R3.toneMapping = THREE.NeutralToneMapping; R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFShadowMap; }
  R3.setPixelRatio(1); R3.setSize(w, h); const T = THEMES[theme]; R3.toneMappingExposure = T.exposure;
  const s = new THREE.Scene(); s.environment = buildEnv(R3, T); s.environmentIntensity = T.envK;
  const L = new THREE.DirectionalLight(T.sun.color, T.sun.k); L.position.set(-3, 5, 5); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); Object.assign(L.shadow.camera, { left: -1.5, right: 1.5, top: 2.2, bottom: -1 }); L.shadow.normalBias = .01; L.shadow.radius = 3; s.add(L);
  return s;
}
const G = (set = 'rose') => ((G.c ||= {})[set] ||= buildPieces(set));
function sprite(theme, t, col, n) {
  const ssaa = 3, s = rig(theme, n * ssaa, n * ssaa), T = THEMES[theme], m = new THREE.Mesh(G(T.set)[t], pieceMaterial(col ? T.black : T.white)); m.castShadow = m.receiveShadow = true; m.rotation.y = t === 2 ? .25 : t === 3 ? .5 : t === 6 ? .12 : t === 4 ? .26 : 0; const sy = [0, .82, .78, .76, .86, .76, .70][t], sc = [0, 1.06, 1.12, 1.10, 1.06, 1.12, 1.06][t]; m.scale.set(sc, sc * sy, sc); s.add(m);
  const p = 22 * Math.PI / 180, half = .66; const cam = new THREE.OrthographicCamera(-half, half, half, -half, .1, 50); const cy = .50; cam.position.set(0, cy + Math.sin(p) * 10, Math.cos(p) * 10); cam.lookAt(0, cy, 0);
  R3.render(s, cam); const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  const mid = document.createElement('canvas'); mid.width = mid.height = n * 1.5; const mg = mid.getContext('2d'); mg.imageSmoothingQuality = 'high'; mg.drawImage(R3.domElement, 0, 0, n * 1.5, n * 1.5); g.drawImage(mid, 0, 0, n, n); return c;
}
function roseIcon(theme, n) {
  const s = rig(theme, n * 2, n * 2), r = buildRose(THEMES[theme], { leaves: true }); s.add(r); const cam = new THREE.OrthographicCamera(-.62, .62, .62, -.62, .1, 50); cam.position.set(0, 8, 6.2); cam.lookAt(0, .12, 0); R3.render(s, cam);
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R3.domElement, 0, 0, n, n); return c;
}
function appIcon(n, fg) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (!fg) { const L = land('dawn', 2048, 1024); g.drawImage(L, 1024 - 400, 200, 800, 800, 0, 0, n, n); return c; }
  const s = rig('dawn', 1024, 1024), T = THEMES.dawn, m = new THREE.Mesh(G()[5], pieceMaterial(T.white)); m.castShadow = m.receiveShadow = true; s.add(m);
  const cam = new THREE.PerspectiveCamera(20, 1, .1, 50); cam.position.set(0, 1.75, 3.6); cam.lookAt(0, .78, 0); R3.render(s, cam); g.save(); g.shadowColor = 'rgba(80,10,40,.45)'; g.shadowBlur = n * .03; g.shadowOffsetY = n * .012; g.drawImage(R3.domElement, 0, 0, n, n); g.restore(); return c;
}
const out = (c, q) => c.toDataURL('image/webp', q);
window.bake = async what => {
  await document.fonts.load('40px "Yeseva One"', 'abcdefgh12345678');
  const [k, ...a] = what.split(':');
  if (k === 'land') return out(land(a[0], 3072, 1536), .84);
  if (k === 'board') return out(board(a[0], 1800), .84);
  if (k === 'metal') return out(boardMetal(1024, a[0] !== 'wood'), .8);
  if (k === 'table') return out(table(a[0], 1024), .8);
  if (k === 'sprite') return out(sprite(a[0], +a[1], +a[2], 288), .88);
  if (k === 'rose') return out(roseIcon(a[0], 200), .9);
  if (k === 'icon') return appIcon(+a[1], a[0] === 'fg').toDataURL('image/png');
};
window.ready = 1;
