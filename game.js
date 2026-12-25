'use strict';
const world=document.querySelector('#world'),hud=document.querySelector('#hud'),ctx=hud.getContext('2d'),menu=document.querySelector('#menu');
// Courtyard, souk and service alleys. Lowercase cells are stacked or low crates.
const stationGrid = [
  '###################',
  '###.......##....###',
  '#...##.c......#...#',
  '#.#....###.##...#.#',
  '#...l..###....c...#',
  '#.c.A......c.B....#',
  '#.....c.##.....l..#',
  '###.###.####.###..#',
  '#...###...##.###..#',
  '#.l.....c....#...##',
  '#...##....l....c..#',
  '##..####..###.##..#',
  '##c.####..###.##..#',
  '#.....l...c...##..#',
  '#..##..##...c....l#',
  '#..##..####...##..#',
  '#.................#',
  '###################'
];
const harborGrid = [
  '###################',
  '#...#......#......#',
  '#..c...#...#..l...#',
  '#.###....c...###..#',
  '#.....#..##......c#',
  '#..A..#.....l..B..#',
  '##..l..#..#..c....#',
  '##.##..#..##...##.#',
  '#..##.c....#.#.##.#',
  '#....l..##...#....#',
  '#.c.###....c..l.#.#',
  '#...#...##..###...#',
  '#.#...c.##..#...c.#',
  '#.###....l....#...#',
  '#......##..c..###.#',
  '#..c#.....##......#',
  '#.................#',
  '###################'
];
let harbor=false;
let grid=stationGrid;
const S = 4, W = grid[0].length, H = grid.length;
const sites=[];
const cell = (x,z) => Math.floor(z/S)*W + Math.floor(x/S);
const center = i => ({x:(i%W+.5)*S, z:(Math.floor(i/W)+.5)*S});
const solid = (x,z) => (grid[Math.floor(z/S)]?.[Math.floor(x/S)] ?? '#') === '#';
const crates = [];
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const rand = (a,b) => a+Math.random()*(b-a);
const pick = arr => arr[Math.floor(Math.random()*arr.length)];
const clamp = (x,min,max) => Math.max(min, Math.min(max,x));
function shuffle(list) {
  const copy = [...list];
  for (let i=copy.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}
let seed=7283;const decor=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function rgb(hex,k=1){return [16,8,0].map(i=>((hex>>i)&255)*k/255)}
let chunks,building=false;
let faces=[],points=[];
let material = 0;
function face(v,c,coords) {
  if(!gl){faces.push({v,c,mat:material,bay:building?activeBay:null});return}
  if(building)faces.push({v,first:points.length,bay:activeBay,flat:!!activeBay?.flat});
  // Overbright light fittings share the basic solid material. Bake the
  // warmer tint here instead of branching per pixel on every surface.
  const lamp=material===28;
  if(lamp)c=[c[0]*2.05,c[1]*1.61,c[2]*1.26];
  const axis = v.every(p=>p[1]===v[0][1]) ? 1 : v.every(p=>p[0]===v[0][0]) ? 0 : 2;
  for (let i=1;i<v.length-1;i++) {
    for (const p of [v[0],v[i],v[i+1]]) {
      const u = axis===0 ? p[2] : p[0], t = axis===1 ? p[2] : p[1];
      const coord=coords&&coords[v.indexOf(p)];
      points.push(p[0],p[1],p[2],c[0],c[1],c[2],coord?coord[0]:u,coord?coord[1]:t,lamp?0:material);
    }
  }
}
function box(x,y,z,w,h,d,col,wallX=0,wallZ=0){const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,t=y+h;
const A=[a,y,l],B=[b,y,l],C=[b,y,r],D=[a,y,r],E=[a,t,l],F=[b,t,l],G=[b,t,r],I=[a,t,r];
if(wallZ!==1)face([A,B,F,E],rgb(col,.82));
if(wallZ!==-1)face([D,C,G,I],rgb(col,.95));
if(wallX!==1)face([A,D,I,E],rgb(col,.7));
if(wallX!==-1)face([B,C,G,F],rgb(col,.91));
face([E,F,G,I],rgb(col,1.07))}
function quadFloor(x,z,w,d,y,col){face([[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],rgb(col))}
const blocks=[],pallet=[0xffce97,0xffe6c6,0xe6754c,0xf5ab77,0xeb9967,0x459fae];
// Local coordinates are measured across, up and out from an exposed wall.
// Detail plates have no back faces. Only ledges and roof ornaments project over the street.
function facade(x,z,nx,nz){
  const at=(u,y,v)=>[x-nz*u+nx*v,y,z+nx*u+nz*v];
  function panel(u,y,v,w,h,col,mat=0){
    material=mat;
    face([at(u-w/2,y,v),at(u+w/2,y,v),at(u+w/2,y+h,v),at(u-w/2,y+h,v)],rgb(col,nx<0?.84:nz<0?.9:1));
    material=0;
  }
  function ledge(u,y,v,w,h,d,col,mat=0){
    material=mat;
    const flush=v<=d*.5+.0001;
    box(...at(u,y,v),nx?d:w,h,nx?w:d,col,flush?nx:0,flush?nz:0);
    material=0;
  }
  function sign(u,y,v,w,h,id){
    const small=id>=13;
    const l=small?(id-13)*.125+.005:(id%4+.03)/4,r=l+(small?.115:.235);
    const top=small?.88:((id>>2)+.03)/4,bt=top+(id>=12?.113:.235);
    material=12;
    face([at(u-w/2,y,v),at(u+w/2,y,v),at(u+w/2,y+h,v),at(u-w/2,y+h,v)],
      rgb([0xb54426,0x236764,0x355261,0xb65a30,0x263e48,0xe9d9b2,0xf5b436,0xffcb58,0xdfd5bd][id]||0x306073),
      [[l,bt],[r,bt],[r,top],[l,top]]);
    material=0;
  }
  return {at,panel,ledge,sign};
}
function cylinderY(x,y,z,lo,hi,h,col,steps=10,capTop=true){
  const ring=(i,r,v)=>[x+r*Math.cos(i*tau/steps),v,z+r*Math.sin(i*tau/steps)];
  const cap=[];
  for(let i=0;i<steps;i++){
    const a=ring(i,lo,y),b=ring(i+1,lo,y);
    const c=ring(i+1,hi,y+h),d=ring(i,hi,y+h);
    face(hi?[a,b,c,d]:[a,b,c],rgb(col,.89-.18*Math.cos((i+.5)*tau/steps-.54)));
    cap.push(d);
  }
  if(capTop&&hi&&hi>=lo)face(cap,rgb(col,1.05));
}
function tileRoof(x,y,z,r){
  let base=r;
  for(let j=1;j<=6;j++){
    const top=r*Math.cos(j*Math.PI/12),height=Math.sin(j*Math.PI/12);
    const bottom=Math.sin((j-1)*Math.PI/12);
    cylinderY(x,y+bottom*r,z,base,top,(height-bottom)*r,j<2?0x25686c:0x388b8c,16);
    base=top;
  }
  cylinderY(x,y+r-.05,z,.12,.02,1.16,0xd28a36);
  cylinderY(x,y+r+.36,z,.22,.07,.29,0xf1ba59);
}
function awning({at},color){
  const stripes=10;
  for(let i=0;i<stripes;i++){
    const u=(i-stripes/2)*.34,col=i%2?0xf9dfaf:color;
    material=14;
    const a=at(u,2.77,.07),b=at(u+.34,2.77,.07),c=at(u+.34,2.57,1.12),d=at(u,2.57,1.12);
    face([a,b,c,d],rgb(col));
    face([d,c,at(u+.34,2.43,1.12),at(u+.28,2.37,1.12),at(u+.06,2.37,1.12),at(u,2.43,1.12)],rgb(col,.87));
  }
  material=0;
  for(const s of [-1,1])beam(at(s*1.52,2.26,.04),at(s*1.52,2.57,1.12),.028,0x493729);
}
function stoneDoor(f,style){
  const {panel,at,ledge,sign}=f;
  const color=pickColor([0x347a76,0x305b74,0x864e32,0x38695a]);
  const arch=(a,r,v)=>at(Math.cos(a)*r,1.77+Math.sin(a)*r*.93,v);
  const door=[at(-.86,0,.083),at(.86,0,.083)];
  for(let j=0;j<=16;j++)door.push(arch(j*Math.PI/16,.86,.083));
  material=3;face(door,rgb(color));material=0;
  for(let j=0;j<13;j++){
    const a=j*Math.PI/13,b=a+Math.PI/13-.003;
    const r=j===6?1.18:1.102;
    material=1;
    face([arch(a,.86,.104),arch(b,.86,.104),arch(b,r,.104),arch(a,r,.104)],rgb(j%2?0xe9bd8f:0xf5d4ac));
    material=0;
  }
  for(const s of [-1,1]){
    ledge(s*.98,.01,.067,.235,1.77,.15,0xe9c598,7);
    ledge(s*.98,1.68,.093,.33,.13,.19,0xeace9f);
    panel(s*.832,0,.102,.049,1.8,0x263938);
    panel(s*.394,.26,.105,.63,1.37,0x1d3432);
    panel(s*.394,.31,.11,.55,1.27,color,3);
    for(const y of [.22,1.62]){
      panel(s*.52,y,.123,.61,.062,0x272b2c);
      panel(s*.27,y-.02,.13,.059,.1,0xc79954);
    }
    ledge(s*.13,.91,.146,.069,.14,.071,0xe3aa54);
  }
  panel(0,0,.116,.038,2.545,0x25312e);
  panel(0,1.76,.115,1.73,.064,0x283636);
  // A fanlight with a brass centre above the paired doors.
  for(let i=1;i<=5;i++){
    const a=i*Math.PI/6;
    face([arch(a-.05,.12,.128),arch(a-.015,.81,.128),
          arch(a+.015,.81,.128),arch(a+.05,.12,.128)],rgb(0xd0a868));
  }
  panel(0,1.79,.134,.21,.091,0xd7ae69);
  sign(1.38,1.51,.049,.35,.29,style%2?13:14);
}
function balcony({ledge,panel,at}){
  ledge(0,2.85,.405,2.86,.16,.89,0xf0cd9d,7);
  for(const s of [-1,1]){
    ledge(s*1.34,2.61,.213,.14,.29,.45,0x936b47,3);
    for(let i=0;i<5;i++){
      const v=.12+i*.171;
      face([at(s*1.33,3,v),at(s*1.33,3,v+.027),at(s*1.33,3.8,v+.027),at(s*1.33,3.8,v)],rgb(0x29302d));
    }
    ledge(s*1.33,3.8,.426,.051,.056,.838,0x343a36);
  }
  for(let j=0;j<=14;j++)panel(-1.33+j*.19,2.99,.826,.029,.83,0x253334);
  ledge(0,3.8,.82,2.79,.059,.064,0x302d28);
  panel(0,3.14,.832,2.69,.041,0x263436);
  const hue=pickColor([0x924127,0x2d5a5f,0x8e3542]);
  const spot=decor()-.5;
  panel(spot,2.68,.873,1.01,1.18,hue,14);
  panel(spot,2.82,.88,.85,.96,0xfce6be,10);
  for(let i=-6;i<=6;i++)panel(spot+i*.076,2.599,.875,.044,.087,0xe5ca99);
}
// Window planters and trailing bougainvillea above the walking surface.
function flowers({at,ledge},offset,t){
  ledge(offset,3.015,.181,.9,.184,.259,0xa45b39,1);
  ledge(offset,3.181,.181,.954,.054,.285,0xd18c57);
  vines({at},offset,3.407,.37,1.22,.93,t);
}

// Sample the same tiled coordinates as the stone channel in the wall atlas.
let stoneHeights;
function stoneSkirt(f,k){
  if(!stoneHeights)stoneHeights=decodeAsset(gameAssets.stone);
  const origin=(k&7)*.5;
  const cols=24, rows=3;
  const point=(i,j)=>{
    const u=i*4/cols, v=.023+j*.52/rows;
    const h=stoneHeights[((Math.round((v+origin)*32)&127)<<7)+(Math.round(u*32)&127)];
    const depth=i===0||i===cols||j===rows?.008:.022+clamp((h-148)/96,0,1)*.067;
    return {p:f.at(u-2,v,depth),uv:[u,v+origin]};
  };
  material=7;
  const tint=rgb(0xae987d);
  let lower=Array.from({length:cols+1},(_,i)=>point(i,0));
  for(let j=1;j<=rows;j++){
    const upper=Array.from({length:cols+1},(_,i)=>point(i,j));
    for(let i=0;i<cols;i++){
      const quad=[lower[i],lower[i+1],upper[i+1],upper[i]];
      face(quad.map(a=>a.p),tint,quad.map(a=>a.uv));
    }
    lower=upper;
  }
  material=0;
}

// Bougainvillea is opaque. Cut a broken outline around the painted clusters
// instead of alpha-testing every fragment in the world shader.
function vines({at},x,y,z,span,drop,variant){
  const saved=seed;
  seed=(variant*971+1435)>>>0;
  material=25;
  const count=2+Math.ceil(span*1.19);
  for(let i=0;i<count;i++){
    const u=x+span*((i+.48)/count-.5);
    const top=y+decor()*.19;
    const w=span/count*(.76+decor()*.36);
    const bottom=top-drop*(.485+.515*decor());
    const mid=.52*top+.48*bottom;
    const out=z+decor()*.09;
    const col=(i+variant)%3===1?0xffd485:0xfffcd7;
    const left=at(u-w,mid,out),right=at(u+w,mid,out+.027);
    const a=at(u-w*.7,top-.073,out-.115),b=at(u,top+.018,out-.097),c=at(u+w*.72,top-.085,out-.123);
    const tip=at(u+w*(decor()-.5),bottom,out-.007);
    const l=.757+.077*decor(),r=l+.128,t=.38+.019*decor(),m=t+.044,e=t+.087;
    face([left,a,b,c,right],rgb(col,1.16),[[l,m],[l,t],[l+.057,t],[r,t],[r,m]]);
    face([left,right,at(u+.64*w,bottom+.115,out+.056),tip,at(u-.61*w,bottom+.156,out+.052)],
      rgb(col,.91),[[l,m],[r,m],[r,e-.013],[l+.058,e],[l,e-.015]]);
    {
      const s=i%2?1:-1;
      const root=at(u+w*.5*s,mid,out+.033);
      face([root,at(u+w*1.25*s,mid+.046,out+.16),at(u+w*1.46*s,mid-.176,out+.18),at(u+w*.79*s,mid-.139,out+.1)],
        rgb(0xbde580),[[l,m],[r,t],[r,e],[l,e]]);
    }
  }
  material=0;seed=saved;
}
function lantern(f,u,y){
  const {at,panel,ledge}=f;
  const brass=0x9c5e28,dark=0x462e23;
  panel(u,y-.124,.062,.28,.65,dark);
  ledge(u,y+.45,.232,.065,.069,.5,brass);
  const a=at(u,y,.381);
  cylinderY(a[0],y-.167,a[2],.04,.159,.124,brass,6,false);
  material=28;
  cylinderY(a[0],y-.047,a[2],.147,.156,.329,0xffbb4e,6,false);
  material=0;
  for(const delta of [-.038,.269])cylinderY(a[0],y+delta,a[2],.163,.161,.026,dark,6,false);
  cylinderY(a[0],y+.291,a[2],.207,.035,.176,brass,6);
  for(const s of [-1,1])panel(u+s*.07,y,.525,.019,.287,dark);
}
// The stack has the same footprint and height as the collision volume.
// Each outside wall of the stack is independent. There are no internal faces.
function freight({x,z,height}){
  const metal=harbor,facesY=height>2?2:1,body=metal?0x24465a:0x614831;
  const variant=(x*3+z)>>2;
  for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const cx=x+nx*1.294,cz=z+nz*1.294;
    const f=facade(cx,cz,nx,nz);
    activeBay={plain:true,cx,cz,nx,nz};
    for(let i=0;i<facesY;i++){
      const y=i*1.32;
      for(const s of [-1,1]){
        const u=.647*s;
        const alternate=(variant+i+nx+(s>0?1:0))&1;
        const tile=metal?(alternate?14:8):(alternate?13:5);
        const left=(tile%4+.014)/4,right=left+.243,top=((tile>>2)+.014)/8,bottom=top+.1215;
        const tint=metal?(i===0&&s===1?0xbddbc8:0xe6faff):((x+z+i+s*3)%8<4?0xf9deb7:0xfffcf4);
        material=25;
        face([f.at(u-.647,y,0),f.at(u+.647,y,0),f.at(u+.647,y+1.32,0),f.at(u-.647,y+1.32,0)],
          rgb(tint,nx<0||nz<0?.96:.91),[[left,bottom],[right,bottom],[right,top],[left,top]]);
      }
      material=0;
      for(const j of [0,1])f.ledge(0,y+.024+j*1.211,.009,2.619,.071,.036,body);
    }
    for(const u of [-1.238,0,1.238]){
      f.ledge(u,0,.012,.066,height,.041,metal?0x354956:0x362d25);
      f.panel(u,.059,.034,.023,height-.12,metal?0x809394:0x947b54);
    }
    activeBay=null;
  }
  material=metal?5:3;
  roofDeck(x,height,z,2.59,2.59,metal?0x3f6478:0xb28350);
  material=0;
  for(const u of [-1.24,0,1.24]){
    roofDeck(x+u,height+.009,z,.077,2.59,body);
    roofDeck(x,height+.012,z+u,2.59,.07,body);
  }
}

// Set the ornaments on the actual roof, away from the playable lanes.
function roofLandmarks(){
  const locations=harbor?[[18.28,42],[54,34]]:[[22,49],[45.7,33.8],[36,14],[60.6,53.8]];
  for(const [x,z] of locations){
    const block=blocks.find(b=>x>=4*b.x&&x<4*(b.x+b.w)&&z>=4*b.z&&z<4*(b.z+b.d));
    if(!block)continue;
    const h=block.roof;
    // Far skyline. Only the silhouette and major colour bands need to
    // be drawn beyond the same distance at which shutters become flat.
    activeBay={flat:true,relief:0};
    if(harbor){
      cylinderY(x,h-.16,z,1.33,.82,5.04,0xffe6d6,9);
      cylinderY(x,h+2.24,z,1.16,1.03,1.28,0xe6421c,9);
      cylinderY(x,h+4.83,z,.84,1.43,.47,0x203949,9);
      material=28;
      cylinderY(x,h+5.3,z,.72,.72,1.38,0xffbc53,8);
      material=0;
      cylinderY(x,h+6.65,z,1.05,.08,.635,0x203949,8);
    }else{
      cylinderY(x,h-.083,z,1.94,1.94,2.19,0xf3c28a,12);
      cylinderY(x,h+2.06,z,2.12,2.05,.45,0xe3ab60,12);
      cylinderY(x,h+2.51,z,1.97,1.67,.98,0x206c70,12);
      cylinderY(x,h+3.49,z,1.67,.991,.696,0x33847e,12);
      cylinderY(x,h+4.186,z,.991,.062,.36,0x40938d,12);
      cylinderY(x,h+4.54,z,.12,.02,1.07,0xfbb358,6);
    }
    activeBay.flat=false;
    if(harbor){
      // Signal tower, gallery, railings and lantern room.
      const steel=0x203949;
      material=8;
      cylinderY(x,h-.16,z,1.33,1.08,2.4,0xf2eee3,12);
      cylinderY(x,h+2.24,z,1.08,.956,1.28,0xe6421c,12);
      cylinderY(x,h+3.52,z,.956,.82,1.53,0xffeee0,12);
      material=0;
      cylinderY(x,h+4.81,z,.84,1.414,.39,steel,12);
      cylinderY(x,h+5.2,z,1.414,1.414,.136,0xe15d2a,12);
      material=28;
      cylinderY(x,h+5.32,z,.716,.716,1.36,0xffc15d,12);
      material=0;
      cylinderY(x,h+6.65,z,1.05,.08,.635,steel,12);
      cylinderY(x,h+7.26,z,.048,.036,1.05,steel,6);
      for(let j=0;j<10;j++){
        const point=(k,r,y)=>[x+Math.sin(k*tau/10)*r,y+h,z+Math.cos(k*tau/10)*r];
        beam(point(j,1.36,5.27),point(j,1.36,5.94),.025,steel);
        beam(point(j,.723,5.27),point(j,.723,6.69),.046,steel);
        face([point(j,1.36,5.95),point(j+1,1.36,5.95),point(j+1,1.36,5.88),point(j,1.36,5.88)],rgb(steel));
      }
    }else{
      const gold=0xfbb358,teal=0x146569;
      material=1;
      cylinderY(x,h-.083,z,1.94,1.94,2.19,0xf3c28a,16);
      material=0;
      cylinderY(x,h+2.06,z,2.12,2.12,.176,0xffdf9f,16);
      cylinderY(x,h+2.23,z,2.01,2.01,.26,teal,16);
      cylinderY(x,h+2.47,z,2.06,2.06,.086,gold,16);
      tileRoof(x,h+2.54,z,1.966);
      for(let i=0;i<16;i++){
        const a=tau*(i+.5)/16,nx=Math.cos(a),nz=Math.sin(a);
        const f=facade(x+nx*1.912,z+nz*1.912,nx,nz);
        f.panel(0,h+1.01,.014,.509,.9,0x885735);
        f.panel(0,h+1.01,.021,.401,.833,0x125257);
        f.panel(0,h+1.01,.029,.052,.824,gold);
        f.panel(0,h+2.262,.082,.532,.17,0xfff0ce,10);
      }
    }
    activeBay=null;
  }
}

function stationBay(f,h,k,style){
  const {panel,ledge,sign,at}=f;
  const green=pickColor([0x217e76,0x924e32,0x245386,0x0e787b]);
  const door=k%4===0,shop=door&&style%3!==0;
  if(!door&&k%3!==0&&style%3!==0&&k%2===0){
    // Weathered plinth with a slim row of glazed tiles on plain elevations.
    panel(0,.55,.032,4,.465,0xc0ad8e,7);
    panel(0,1.012,.037,4,.187,0xffedc9,10);
    panel(0,1.197,.042,4,.026,0x394b48);
  }
  if(style%3===0){
    panel(0,.52,.034,4,.37,0xfff0d7,10);
    panel(0,.88,.039,4,.046,0x315557);
  }
  if(door){
    stoneDoor(f,style);
    if(shop)awning(f,style%2?0xad3f27:0x267d80);
  }else if(k%3===0){
    // Market stall recessed into the plaster.
    panel(0,.74,.042,2.28,1.58,0xc0a37a,7);
    panel(0,.84,.069,2.06,1.37,0x182b2e);
    for(const s of [-1,1]){
      panel(.54*s,.92,.075,.92,1.17,green,3);
      for(let j=0;j<7;j++)panel(.54*s,.98+.161*j,.084,.9,.03,0x253b38);
    }
    ledge(0,.72,.093,2.46,.125,.23,0xeacba6,7);
    awning(f,k%2?0x257780:0xbb4924);
    sign(0,2.8,.07,1.56,.67,9+(style+Math.floor(k/3))%3);
  }else if(k%5===1){
    const pos=at(-1.56,0,.081);
    cylinderY(...pos,.058,.058,h-.36,0x496166,7);
    for(let i=.63;i<h-.52;i+=1.67)ledge(-1.56,i,.071,.18,.082,.18,0x39362d);
  }
  if(k%5===2&&!door&&k%3!==0)lantern(f,1.42,2.242);
  if(door&&k%8===0)lantern(f,-1.414,shop?1.872:2.143);
  if(!door&&k%3!==0){
    if(k%2===1){
      const u=k%5===2?-.74:.51;
      wallPrint(f,u,1.18,.044,.74,1.12,(k+style)%2);
      if(k%5===4)wallPrint(f,u-.69,1.27,.047,.51,.77,style%2);
    }else if(k%5!==2){
      wallPrint(f,-.68,1.53,.042,1.13,.42,3);
    }
  }
  const floors=h>7.36?2:1;
  for(let i=0;i<floors;i++){
    let bottom=3.09+2.35*i;
    if(k%3===0&&!door)bottom+=.43;
    if(bottom+1.24>h-.38)continue;
    const offset=i?.38:0;
    panel(offset,bottom-.08,.066,1.36,1.54,0xc5a782,7);
    panel(offset,bottom,.085,1.18,1.38,0x1f3031);
    panel(offset,bottom+.067,.102,1.009,1.214,(k+i)%5===0?0xffba70:0x538097,11);
    panel(offset,bottom,.119,.049,1.36,0x202c2e);
    panel(offset,bottom+.87,.12,1.15,.049,0x202c2e);
    ledge(offset,bottom-.16,.117,1.52,.118,.3,0xffd69a,1);
    panel(offset,bottom+1.348,.124,1.245,.074,0x664331,3);
    panel(offset,bottom+.23,.122,1.1,.025,0x283336);
    const open=(k+i)%3!==1;
    for(const s of [-1,1]){
      const x=offset+s*(open?.859:.278);
      panel(x,bottom,.141,.526,1.324,0x293d3b);
      panel(x,bottom+.046,.149,.452,1.224,green,15);
      for(const y of [.14,1.13])panel(x,bottom+y,.158,.51,.051,0x273431);
    }
  }
  if(!shop&&k%3!==0&&k%4<2){
    balcony(f);
    if(gl)vines(f,k%2?-.959:.959,3.866,.919,1.06,1.075,k);
  }
  else if(gl&&k%3!==0&&k%2===0)flowers(f,0,k+style);
  if(gl){
    // Caps and shadow lines tie adjoining town houses together.
    ledge(0,h-.405,.05,4,.088,.178,0xffdfae,7);
    panel(0,h-.46,.041,4,.058,0xae754c);
    if(k%3===0||k%7===1)vines(f,k%2?1.18:-1.19,h+.09,.163,1.9,1.42,k+37);
    if(k%3===0&&!door&&k%2===0){
      ledge(-1.319,2.843,.187,.812,.251,.363,0x9b5635,3);
      vines(f,-1.319,3.219,.37,.878,.66,k+25);
    }
  }
  if(style%2===0&&h>5.3)panel(0,h-.713,.033,4,.325,0xf2dda9,10);
}
function portBay(f,h,k,style,shutter){
  const {at,panel,sign,ledge}=f;
  const offset=k%2?-1.71:1.71;
  if(!shutter){
    if(k%4===3){
      wallPrint(f,0,1.58,.075,1.5,.57,k%3?4:3);
      if(k%3===0)wallPrint(f,.99,.63,.089,.37,.84,2);
    }
    if(k%4===1){
      panel(0,0,.038,1.54,2.28,0x1e2b30);
      panel(0,.04,.055,1.335,2.16,k%3?0x7d4941:0x426674,5);
      panel(0,1.36,.068,.86,.54,0x212d36);
      panel(0,1.43,.082,.72,.4,0x729ba9,11);
      panel(0,1.04,.08,1.26,.082,0xf6b742);
      ledge(-.48,.99,.106,.065,.185,.092,0x343635);
      sign(1.01,1.43,.065,.36,.51,7);
      ledge(0,2.52,.173,1.99,.075,.55,0x263742);
      panel(0,2.385,.185,.88,.107,0xffd382,28);
    }else if(k%4===2){
      wallPrint(f,-.46,.92,.128,.44,.99,2);
      panel(.81,.8,.047,1.32,.82,0x273a41);
      panel(.81,.872,.054,1.18,.69,0x819091,15);
      wallPrint(f,.81,.952,.062,1.12,.51,3);
      for(const u of [-1.193,-.942]){
        // Half-round conduit against the wall, open on its buried side.
        const pipe=(i,y)=>at(u+.079*Math.cos(i*Math.PI/5),y,.015+.145*Math.sin(i*Math.PI/5));
        for(let i=0;i<5;i++){
          face([pipe(i,.018),pipe(i+1,.018),pipe(i+1,h-.232),pipe(i,h-.232)],
            rgb([0x475257,0x6a8083,0x92a6a4,0x738685,0x4c6162][i]));
        }
        for(let t=.44;t<h-.25;t+=1.6){
          panel(u,t,.164,.189,.084,0x373f44);
          panel(u,t+.064,.166,.189,.02,0xbfb698);
        }
      }
    }else if(k%4===0){
      sign(.5,1.13,.061,.51,.65,7);
      ledge(-.34,.73,.081,.56,.91,.154,0x424e50);
      panel(-.34,.78,.164,.49,.79,0x869292,8);
      panel(-.34,1.32,.18,.31,.08,0x29383a);
      panel(-.34,1.08,.18,.11,.09,0xb4442b);
    }
    ledge(offset,0,.059,.138,h-.027,.162,0x273b44);
    sign(offset,.06,.146,.143,1.1,6);
    for(const a of [.91,1.45])panel(0,a,.029,4,.018,0x5c6460);
  }
  if(k%3===0&&h>5.99)sign(0,h-2,.17,1.62,1.43,2+style%3);
  if(gl){
    panel(0,2.397,.017,4,.086,0x182b3c);
    panel(0,h-.278,.026,4,.09,0x162b39);
    if(k%3===1){
      ledge(0,h-.51,.18,2.43,.204,.45,0x172b38);
      for(const s of [-1,1])panel(s*.566,h-.47,.412,1.038,.106,0xffda84,28);
    }
    if(!shutter&&k%2)sign(-.021,2.78,.086,1.16,.172,6);
    if(k%4===0){
      const u=1.328;
      panel(u,.128,.047,.236,.127,0xd84e28);
      ledge(u,0,.053,.141,h-.05,.147,0x232e37);
      for(let j=0;j<h-1;j+=1.361)panel(u,j+.547,.134,.176,.04,0x93a2a3);
    }
  }
  if(k%4===2)ledge(0,h-.54,.167,4,.081,.36,0x1b2f3c);
}
// A distant shopfront only needs its silhouette, doors and windows.
// Keep the solid wall and its original collision volume at every distance.
let activeBay=null;
function flatPanel(f,u,y,z,w,h,id){
  const l=(id%4*256+3)/1024,r=l+250/1024,t=(1664+(id>>2)*192+3)/2048,b=t+186/2048;
  const a=f.at;
  material=25;
  face([a(u-w/2,y,z),a(u+w/2,y,z),a(u+w/2,y+h,z),a(u-w/2,y+h,z)],
    rgb(0xffffff),[[l,b],[r,b],[r,t],[l,t]]);
  material=0;
}
const printRects=[[0,0,96,144],[96,0,96,144],[192,0,64,144],[0,144,126,48],[128,144,128,48]];
function wallPrint(f,u,y,z,w,h,id){
  if(!gl)return;
  const [x,t,sx,sy]=printRects[id];
  const l=(768+x+1.5)/1024,r=l+(sx-3)/1024,top=(1856+t+1.5)/2048,bottom=top+(sy-3)/2048;
  const at=f.at;
  material=25;
  face([at(u-w/2,y,z),at(u+w/2,y,z),at(u+w/2,y+h,z),at(u-w/2,y+h,z)],
    rgb(0xffffff),[[l,bottom],[r,bottom],[r,top],[l,top]]);
  material=0;
}

function distantBay(f,h,k,style,shutter){
  if(harbor){
    if(!shutter&&k%4===1)flatPanel(f,0,.03,.08,1.54,2.25,5);
    if(k%3===0&&h>5.99)f.sign(0,h-2,.17,1.62,1.43,2+style%3);
  }else{
    const door=k%4===0,shop=!door&&k%3===0;
    for(let i=0;i<(h>7.36?2:1);i++){
      const y=3.09+2.35*i+(shop?.43:0);
      if(y+1.24<=h-.38)flatPanel(f,i?.38:0,y-.08,.102,2.15,1.56,style%2);
    }
    if(door)flatPanel(f,0,.02,.105,1.77,2.53,2);
    if(shop){
      flatPanel(f,0,.8,.089,2.16,1.45,3);
      f.sign(0,2.8,.07,1.56,.67,9+(style+Math.floor(k/3))%3);
    }
  }
}

function streetFronts(x,z,w,d,h,style){
  for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const count=(nz?w:d)/4;
    for(let i=0;i<count;i++){
      const offset=4*(i-(count-1)/2);
      const cx=x+nx*w/2-nz*offset,cz=z+nz*d/2+nx*offset;
      if(solid(cx+nx*2,cz+nz*2))continue;
      const frame=facade(cx,cz,nx,nz),k=style*11+i+7*nx+2*nz+19;
      const shutter=nz===1&&w>5&&Math.abs(offset)<3;
      activeBay={cx,cz,nx,nz,flat:true,relief:0};
      if(gl){
        distantBay(frame,h,k,style,shutter);
        if(harbor&&nz)flatPanel(frame,0,3.54,.07,2.75,.95,4);
      }
      activeBay.flat=false;
      if(harbor){
        if(nz){
          if(gl)flatPanel(frame,0,3.54,.07,2.75,.95,4);
          else frame.panel(0,3.54,.07,2.75,.95,0x537785);
          frame.ledge(0,4.52,.092,3.05,.08,.28,0x1d343b);
        }
        portBay(frame,h,k,style,shutter);
      }
      else{
        material=7;
        face([frame.at(-2,.022,0),frame.at(2,.022,0),frame.at(2,.022,.29),frame.at(-2,.022,.29)],rgb(0x9c896d));
        material=0;
        stationBay(frame,h,k,style);
        if(gl&&k%4!==0){
          // The same stone material stays on the base wall beyond relief range.
          const start=points.length;
          stoneSkirt(frame,k);
          activeBay.relief=(points.length-start)/9;
        }
      }
      activeBay=null;
    }
  }
}

function palm(x,y,z){
  const high=y+3.36+decor()*1.23;
  cylinderY(x,y,z,.22,.134,high-y,0x806344,8);
  cylinderY(x,high-.6,z,.13,.36,.64,0x605433,8);
  for(let i=0;i<14;i++){
    const a=2.4*i+decor()*.32,dx=Math.cos(a),dz=Math.sin(a);
    const length=2.17+decor()*1.31,rise=i%3*.56+.61,drop=1.42+decor()*.91;
    const pos=(t,v,d)=>[x+dx*length*t-v*dz,high+rise*(2*t-t*t)-drop*t*t+d,z+dz*length*t+v*dx];
    const col=pickColor([0x608338,0x859e47,0x4c7739,0x55722f]);
    const count=gl?9:4;
    for(let j=0;j<count;j++){
      const t=j/count,b=(j+1)/count,w=.38*Math.sin(.28+t*2.7);
      const m=pos(t,0,0),n=pos(b,0,0);
      for(const sign of [-1,1]){
        const v=w*sign;
        face([m,n,pos(b+.105,v*.94,-.21),pos(t+.135,v,-.2)],rgb(col,(sign===1?.83:1.04)+decor()*.11));
      }
    }
  }
}
function stationSkyline(){
  if(!gl)for(const [x,z,r,h] of [[11,-7,3.8,14],[57,-8,4,12],[82,32,3.2,12],[-7,43,3.2,12],[29,82,3.6,14]]){
    material=1;box(x,0,z,r*2.23,h,r*2.23,0xecc596);
    material=0;box(x,h,z,r*2.36,.41,r*2.36,0xfcdbab);
    tileRoof(x,h+.4,z,r);
    const tx=x+6;
    material=7;box(tx,0,z,2.77,h+5,2.77,0xe3b181);
    material=0;box(tx,h+4.9,z,3.26,.42,3.26,0xfbe0b3);
    cylinderY(tx,h+5.23,z,1.08,1.08,2.2,0xbb865b);
    cylinderY(tx,h+7.43,z,1.18,1.18,.19,0xfad195);
    tileRoof(tx,h+7.61,z,1.06);
  }
  for(const [x,z] of [[18,57.4],[29,57.72],[13.2,33],[58,30.4],[7,10],[34,27],[70,55],[42.7,46.6],[19.1,46],[53,63]]){
    const base=blocks.find(b=>x>=4*b.x&&x<4*(b.x+b.w)&&z>=4*b.z&&z<4*(b.z+b.d));
    if(base)palm(x,base.height-.41,z);
  }
  for(const b of blocks){
    if(b.w*b.d<4||b.w>13||b.d>12)continue;
    const x=(b.x+.5)*4,z=(b.z+.5)*4;
    const h=b.height+.92;
    if((b.x+b.z)%3===0)tileRoof(x,h,z,1.65);
    else{
      cylinderY(x,h-.63,z,.73,.73,1.84,0x515e58,14);
      for(const v of [-.29,.87,1.22])cylinderY(x,h+v,z,.764,.764,.073,0x333e3c,14);
      cylinderY(x,h+1.29,z,.76,.32,.14,0x79847c,14);
      cylinderY(x,h+1.43,z,.33,.33,.07,0x222e32);
    }
  }
}
function portRoof(x,z,w,d,h){
  if(w>16||d>16||w*d<27)return;
  const r=Math.min(d*.34,2.14),s=w*.39;
  const a=[x-s,h,z-r],b=[x+s,h,z-r],e=[x-s,h,z+r],f=[x+s,h,z+r];
  const c=[x+s,h+1.16,z],g=[x-s,h+1.16,z];
  material=5;face([a,b,c,g],rgb(0x465b61));face([g,c,f,e],rgb(0x84949b));
  material=11;face([a,g,e],rgb(0x446274));face([b,c,f],rgb(0x4c6874));
  material=0;box(x,h+1.1,z,2*s+.14,.12,.19,0x213341);
  for(let i=x-s;i<=x+s;i++){
    for(const dir of [-1,1])beam([i,h+1.21,z],[i,h+.03,z+dir*r],.035,0x2d424d);
  }
}
function craneDetail(){
  for(const [x,z,span] of [[22,59,16],[36,25,20],[62,38,16]]){
    const side=facade(x,z+.664,0,1);
    side.sign(3,8.94,.014,2.74,.65,6);
    side.sign(-3,8.94,.014,1.3,.65,12);
    for(let i=0;i<5;i++){
      const angle=i*Math.PI*.3;
      const end=(i+1)*Math.PI*.3;
      const link=(a,r)=>[x+1+Math.sin(a)*r,5.05+Math.cos(a)*r,z];
      face([link(angle,.23),link(end,.23),link(end,.135),link(angle,.135)],rgb(0x36434b));
    }
    for(const s of [-1,1]){
      const u=x+s*(span*.5-1);
      box(u,8.48,z,.71,.24,.71,0x233640);
      material=28;box(u,8.42,z,.58,.06,.58,0xffe6a0);
      quadFloor(u,z,.58,.58,8.418,0xffcf72);material=0;
    }
  }
  if(!gl)for(const [x,z,y] of [[-5,20,20],[82,53,18],[41,80,22],[38,-14,22],[79,12,23]]){
    cylinderY(x,0,z,1.34,.81,y,0x64737e,14);
    for(let i=0;i<4;i++)cylinderY(x,y-5.93+i*1.52,z,.984,.973,1.53,i%2?0xc85530:0xf1dfb8,14);
    cylinderY(x,y+.13,z,1.01,1.01,.22,0x323d48,14);
  }
}

function warehouse(x,z,w,d,h){
  const tone=pickColor([0x275975,0xd95122,0x1b797e,0x455973,0x155588]);
  const roof=h+.2,door=z+d/2;
  material=0;
  // A roller door needs a clear strip across its full width.
  if(w>5&&!solid(x-1.92,door+2)&&!solid(x+1.92,door+2)){
    const front=facade(x,door,0,1);
    activeBay={cx:x,cz:door,nx:0,nz:1,plain:true};
    front.panel(0,0,.03,3.9,3.35,0x303535);
    if(gl)flatPanel(front,0,.1,.049,3.46,2.99,6);
    else front.panel(0,.1,.05,3.46,2.99,0x879497);
    front.sign(0,1.21,.06,.86,.54,6);
    front.sign(0,3.12,.814,1.56,.36,12);
    front.ledge(0,3.12,.75,1.74,.39,.11,0x192f3b);
    front.ledge(0,2.955,.263,2.96,.106,.217,0x283b47);
    for(const s of [-1,1])front.ledge(s*.73,2.966,.392,1.286,.073,.06,0xffd478,28);
    for(const sign of [-1,1]){
      front.ledge(sign*1.86,.02,.08,.19,1.15,.22,0xffb437);
      front.panel(sign*1.86,.74,.195,.19,.18,0x242b2c);
    }
    front.ledge(0,3.26,.36,4.02,.13,.86,0x213942);
    activeBay=null;
  }
  if(w<23&&d<23){
    portRoof(x,z,w,d,roof);
    roofRoom(x,roof,z,1.95,1.16,1.7,0x8c9696);
    for(let i=0;i<6;i++)box(x,roof+.1+i*.16,z+.86,1.62,.08,.08,0x3e4648);
    box(x+1.1,roof,z,.082,2.67,.082,0x353837);
    material=28;box(x+1.1,roof+2.67,z,.161,.136,.161,0xff4924);material=0;
  }
  return tone;
}
function pickColor(values) {return values[Math.floor(decor()*values.length)]}
function beam(a,b,w,color) {
  const [x,y,z]=a,[u,v,t]=b;
  face([[x-w,y,z],[x+w,y,z],[u+w,v,t],[u-w,v,t]],rgb(color));
  face([[x,y,z-w],[x,y,z+w],[u,v,t+w],[u,v,t-w]],rgb(color,.79));
}
function docks(){
  for(const [x,z] of [[22,59],[36,25],[62,38]]) {
    const span=x===36?16:12;
    for(const dir of [-1,1]){
      const px=x+dir*span/2;
      // Each gantry stands on the adjacent warehouse walls.
      const support=blocks.reduce((best,b)=>{
        const x0=clamp(px,b.x*S+.3,(b.x+b.w)*S-.3);
        const z0=clamp(z,b.z*S+.3,(b.z+b.d)*S-.3);
        const distance=Math.hypot(px-x0,z-z0);
        return distance<best.distance?{x0,z0,distance}:best;
      },{distance:Infinity});
      for(const side of [-1,1]) {
        beam([support.x0,4.7,support.z0+side*.22],[px-dir,9,z],.26,0xcd6028);
      }
    }
    if(gl){
      const width=span+4;
      quadFloor(x,z,width,1.25,8.699,0x9b4020);
      for(let j=-width/2;j<width/2;j+=1.6){
        const a=x+j,b=Math.min(x+width/2,a+1.59);
        for(const s of [-1,1]){
          const v=z+s*.631;
          face([[a,8.76,v],[a+.15,8.76,v],[b,9.85,v],[b-.15,9.85,v]],rgb(0xff9f42));
        }
        quadFloor(a,z,.083,1.29,8.685,0x502e24);
      }
    }
    box(x,8.7,z,span+4,1.2,1.25,0xf5762d);
    box(x,8.7,z,span+4,.15,1.29,0x873a1d);
    box(x,10.36,z,span+4,.08,.12,0xffb35d);
    for(let i=-span/2-2;i<=span/2+2;i++)box(x+i,9.9,z,.058,.49,.08,0x994523);
    box(x-3,7.49,z,1.74,1.21,1.53,0x2d4755);
    box(x-3,7.91,z,1.79,.65,1.55,0x92b5be);
    for(const side of [-1,1])box(x+1+side*.19,5.47,z,.05,3.3,.05,0x2b353a);
    box(x+1,5.25,z,.53,.44,.49,0xefa334);
    box(x+1,5.4,z,.55,.13,.5,0x25292f);
  }
  if(!gl)for(const x of [6,29,60]) {
    box(x,0,-6,1.6,20,1.6,0xc45c28);
    box(x,18,-6,21,1,1.6,0xf08e32);
    beam([x,20,-6],[x+5,28,-6],.33,0xea6e20);
    beam([x+5,28,-6],[x+14,19,-6],.13,0x424e5b);
    box(x-6,16,-6,3,2,2,0x536a77);
  }
  for(const [i,n] of grid.entries()) for(let j=0;j<n.length;j++) {
    if(n[j]!=='.')continue;
    const x=j*4+2,z=i*4+2;
    material=13;
    if(j%4===1){
      quadFloor(x+1.3,z,.153,3.24,.009,0xffae24);
      if(i%3===2){
        for(const s of [-1,1]){
          const corner=(u,v)=>[x-.31+s*u,.019,z+v];
          face([corner(0,-1.13),corner(.624,-.59),corner(.624,-.216),corner(0,-.741)],rgb(0xffbd3e));
        }
        quadFloor(x-.31,z+.188,.302,1.56,.017,0xffbd3e);
      }
    }
    if(i%4===0)quadFloor(x,z-1.42,3.8,.085,.008,0xe2dfd0);
    material=0;
    if(decor()<.085) {
      quadFloor(x,z,1,.65,.011,0x373f42);
      for(let k=0;k<8;k++)quadFloor(x-.44+.125*k,z,.05,.65,.013,0x757570);
    }
  }
}

function roofDeck(x,y,z,w,d,col){
  activeBay={plain:true,top:y};
  quadFloor(x,z,w,d,y,col);
  activeBay=null;
}
function roofRoom(x,y,z,w,h,d,col){
  for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const cx=x+nx*w*.5,cz=z+nz*d*.5,half=(nx?d:w)*.5;
    if(cx<=0||cz<=0||cx>=W*S||cz>=H*S)continue;
    const {at}=facade(cx,cz,nx,nz);
    activeBay={plain:true,cx,cz,nx,nz};
    face([at(-half,y,0),at(half,y,0),at(half,y+h,0),at(-half,y+h,0)],
      rgb(col,nx<0?.7:nx>0?.91:nz<0?.82:.95));
  }
  roofDeck(x,y+h,z,w,d,col);
}
// Emit each exposed stretch once. At a shared boundary only the taller
// building needs a wall, starting exactly at the lower roof.
function buildExteriors(){
  const roofs=new Float64Array(W*H);
  for(const b of blocks){
    b.roof=b.height+(harbor?.22:-.07);
    for(let j=b.z;j<b.z+b.d;j++)roofs.fill(b.roof,j*W+b.x,j*W+b.x+b.w);
  }
  for(const b of blocks){
    const x=(b.x+b.w*.5)*S,z=(b.z+b.d*.5)*S,h=b.height;
    const bands=harbor?
      [[.36,0x575d5c,0],[2.22,0xb3b6b0,8],[2.38,0xf6b33d,0],
       [h,b.tone,5],[b.roof,0x273b47,0]]:
      [[.49,0xb49b7d,7],[.571,0xd4b68f,7],[h-.36,b.tone,1],[b.roof,0xe9d2ac,1]];
    material=harbor?0:1;
    roofDeck(x,b.roof,z,b.w*S,b.d*S,harbor?0x374957:0xe9d2ac);
    material=0;
    for(const [nx,nz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const size=nx?b.d:b.w;
      const edgeX=x+nx*b.w*S*.5,edgeZ=z+nz*b.d*S*.5;
      const ix=b.x+(nx>0?b.w:nx),iz=b.z+(nz>0?b.d:nz);
      // The playable world, including the free camera, ends at this border.
      if(ix<0||ix>=W||iz<0||iz>=H)continue;
      const index=iz*W+ix,step=nx?W:1;
      for(let i=0;i<size;){
        const bottom=roofs[index+i*step],first=i++;
        while(i<size&&roofs[index+i*step]===bottom)i++;
        if(bottom>=b.roof)continue;
        const span=(i-first)*S,offset=(first+i-size)*S*.5;
        const cx=edgeX+(nx?0:offset),cz=edgeZ+(nz?0:offset);
        const f=facade(cx,cz,nx,nz);
        activeBay={cx,cz,nx,nz,plain:true};
        let base=bottom;
        const shade=nx<0?.7:nx>0?.91:nz<0?.82:.95;
        for(const [top,color,mat] of bands){
          if(base>=top)continue;
          material=mat;
          face([f.at(-span/2,base,0),f.at(span/2,base,0),
                f.at(span/2,top,0),f.at(-span/2,top,0)],rgb(color,shade));
          base=top;
        }
        activeBay=null;
        material=0;
      }
    }
  }
}

function buildWorld() {
building=true;
points=[];faces=[];
for(let z=0;z<H;z++)for(let x=0;x<W;x++){
 if(grid[z][x]!=='#'){material=harbor?9:2;quadFloor(x*S+2,z*S+2,4,4,0,harbor?0x888d91:decor()<.25?0xd6bf9e:0xdcc8ac);material=0;continue}
 if(blocks.some(b=>x>=b.x&&x<b.x+b.w&&z>=b.z&&z<b.z+b.d))continue;
 let w=1,d=1;while(x+w<W&&grid[z][x+w]==='#'&&!blocks.some(b=>x+w>=b.x&&x+w<b.x+b.w&&z>=b.z&&z<b.z+b.d))w++;
 while(z+d<H&&Array.from({length:w},(_,i)=>grid[z+d][x+i]==='#'&&!blocks.some(b=>x+i>=b.x&&x+i<b.x+b.w&&z+d>=b.z&&z+d<b.z+b.d)).every(Boolean))d++;
 const X=(x+w/2)*S,Z=(z+d/2)*S,sw=w*S,sd=d*S,h=5+decor()*4,c=pallet[Math.floor(decor()*pallet.length)];
 const block={x,z,w,d,height:h,tone:c};
 blocks.push(block);
 const style=Math.floor(decor()*18);
 if(harbor){
   block.tone=warehouse(X,Z,sw,sd,h);
   streetFronts(X,Z,sw,sd,h,style);
   continue;
 }
 material=1;
 if(w*d<24){
   roofRoom(X,h-.07,Z,sw*.58,1.05,sd*.58,c);
   roofRoom(X+.3,h+.98,Z,1.5,.9,1.3,0x718078);
 }
 material=0;
 for(const side of [-1,1]){
   if(style%3===0)box(X,h-.08,Z+side*(sd/2-.16),sw,.28,.31,0xc38963);
 }
 streetFronts(X,Z,sw,sd,h,style);
}
buildExteriors();
if(gl)roofLandmarks();
for(const s of sites){
  material=harbor?9:2;
  quadFloor(s.x,s.z,6,6,.007,harbor?0x858077:0xc9a068);
  material=13;
  for(const n of [-1,1]){
    quadFloor(s.x+n*3,s.z,.13,6,.013,0xffca53);
    quadFloor(s.x,s.z+n*3,6,.13,.013,0xffca53);
  }
  material=0;
}
if(harbor){docks();craneDetail()}
else {
stationSkyline();
material=1;
if(!gl)for(let i=0;i<35;i++){let x=i*3-13,h=7+decor()*10;box(x,0,-5-decor()*5,3.5,h,5,pallet[i%5]);if(i%7===0)box(x,h,-8,1,3,1,0xc39c73)}
material=0;
// Stone gates across the narrow paths. Their piers meet the surrounding walls.
function gate(x,z,span) {
  const radius=span/2, bottom=3.35, high=bottom+radius*.65;
  material=1;
  box(x,high,z,span,1.18,1.5,0xd7ac79);
  box(x,high+1.1,z,span+.16,.23,1.8,0xf7daad);
  material=10;
  box(x,high+.53,z,span,.43,1.59,0xfff6dd);
  material=7;
  for (let i=0;i<20;i++) {
    const a=i*Math.PI/20, b=(i+1)*Math.PI/20;
    const edge=(angle,offset,depth)=>[x+(radius+offset)*Math.cos(angle),bottom+(.65*radius+offset)*Math.sin(angle),z+depth];
    for (const side of [-1,1]) {
      const d=.75*side;
      const p=edge(a,0,d), q=edge(b,0,d);
      face([p,q,[q[0],high,q[2]],[p[0],high,p[2]]],rgb(0xd7ac79));
      face([edge(a,0,d*1.03),edge(b,0,d*1.03),edge(b,.34,d*1.03),edge(a,.34,d*1.03)],rgb(i%2?0xf9dfb6:0xeac292));
    }
    const u=i*.263;
    face([edge(a,0,.75),edge(a,0,-.75),edge(b,0,-.75),edge(b,0,.75)],rgb(i%2?0xb5916a:0xbf9a76),[[u,1.5],[u,0],[u+.263,0],[u+.263,1.5]]);
  }
  material=0;
  if(gl){
    for(const dir of [-1,1]){
      const f=facade(x,z+.79*dir,0,dir);
      f.panel(0,high+.498,.021,span,.052,0xad6b29);
      f.panel(0,high+.957,.021,span,.059,0x8e532b);
      for(const s of [-1,1]){
        vines(f,s*(span*.5-.591),high+1.35,.221,1.79,1.584,Math.round(span*5)+s);
        if(span>4)lantern(f,s*span*.3,high+.215);
      }
    }
  }
  material=2;
  quadFloor(x,z,span,1.5,.008,0xbfa888);
  material=0;
}
gate(14,30,4);
gate(50,30,4);
gate(36,47,8);
gate(24,60,8);
gate(50,62,12);
}

for (const crate of crates) {
  if(gl){freight(crate);continue}
  const {x,z,height:h}=crate;
  material=harbor?5:3;
  box(x,0,z,2.59,h,2.59,harbor?0x385d73:0xb87f48);
  material=0;
  for(let y=.04;y<=h;y+=1.32)box(x,y,z,2.62,.08,2.62,0x423e38);
  box(x,h-.087,z,2.62,.08,2.62,0x423e38);
}
if(!harbor){
// Suspended strings of pennants in the bazaar.
for (const [left,right,z] of [[12,28,58],[32,52,43],[4,32,37.4],[44,64,26]]) {
  const rope=x=>5.9-1.6*Math.sin((x-left)/(right-left)*Math.PI);
  for(let x=left;x<right;x+=.8) {
    const a=rope(x),b=rope(x+.8);
    face([[x,a,z],[x+.8,b,z],[x+.8,b+.032,z],[x,a+.032,z]],rgb(0x3f3c35));
    const flag=[0xe9452d,0xffbf39,0x159698,0xffe0b0][Math.floor(decor()*4)];
    const hem=[x+.29,(a+b)*.5-.55,z+.137];
    material=14;
    face([[x,a,z],[x+.35,(a+b)*.5,z+.053],hem],rgb(flag));
    face([[x+.35,(a+b)*.5,z+.053],[x+.67,b,z],hem],rgb(flag,.84));
    material=0;
  }
}
// Painted stencils at both entrances.
for(const [x,z,letter] of [[14,30.81,'A'],[50,30.81,'B'],[24,60.81,'A'],[48,62.81,'B']]) {
  const y=3.35+(z<40?2:z>61?6:4)*.65+.65;
  box(x,y-.706,z,1.54,1.41,.084,0x473635);
  facade(x,z,0,1).sign(0,y-.64,.057,1.392,1.28,letter==='A'?0:1);
}
// Sagging utility cables.
for(const [x,z,span,y] of [[0,51,31,7.3],[34,61,24,8.4],[2,34,24,7.6],[38,29,24,7.3],[10,14,26,7.7]]) {
  for(const end of [x,x+span]) {
    box(end,0,z,.106,y+.37,.112,0x453531);
    box(end,y-.08,z,.51,.08,.19,0x53463a);
  }
  for(const height of [y,y+.24]) {
    const cable=t=>height-2.1*Math.sin(t*Math.PI);
    for(let i=0;i<24;i++) {
      const t=i/24,u=(i+1)/24;
      const a=x+t*span,b=x+u*span;
      face([[a,cable(t),z],[b,cable(u),z],[b,cable(u)+.032,z],[a,cable(t)+.032,z]],rgb(0x38352e));
    }
  }
}
}
for(const site of sites) {
  for(let j=0;j<24;j++) {
    const a=j*Math.PI/12,b=a+.196;
    const corner=(angle,r)=>[site.x+Math.sin(angle)*r,.047,site.z+Math.cos(angle)*r];
    face([corner(a,2.65),corner(b,2.65),corner(b,2.8),corner(a,2.8)],rgb(0xffde97));
  }
  for(const sign of [-1,1]) {
    face([[-1,-1.15],[-1.18,-.97],[1.04,1.15],[1.22,.97]].map(([x,z])=>[site.x+x*sign,.048,site.z+z]),rgb(0x9f4b2c));
  }
}
  finishGeometry();
  points=[];faces=[];
  building=false;
}
function finishGeometry(){
  const groups=new Map();
  for(const f of faces){
    const cx=f.v.reduce((sum,p)=>sum+p[0],0)/f.v.length;
    const cz=f.v.reduce((sum,p)=>sum+p[2],0)/f.v.length;
    const radius=Math.max(...f.v.map(p=>Math.hypot(p[0]-cx,p[2]-cz)));
    const heights=f.v.map(p=>p[1]);
    const tall=Math.max(...heights)-Math.min(...heights);
    const key=(gl&&f.bay)||Math.floor(cx/9)+Math.floor(cz/9)*64;
    let group=groups.get(key);
    if(!group){
      group=gl?{near:[],far:[],bay:f.bay}:{cx,cz,radius:0,faces:[]};
      groups.set(key,group);
    }
    if(gl){
      const detail=f.bay?!f.flat:radius<.74&&tall<1.6;
      (detail?group.near:group.far).push(f);
    }else{
      group.radius=Math.max(group.radius,Math.hypot(group.cx-cx,group.cz-cz)+radius);
      if(radius>.7||tall>1||f.mat===3)group.faces.push({...f,cx,cz,radius});
    }
  }
  chunks=Array.from(groups.values());
  if(!gl)return;

  // Keep alternative facade meshes together. A merged draw must never bridge
  // a gap containing the other version of the same shopfront.
  chunks.sort((a,b)=>Number(!!a.bay)-Number(!!b.bay));
  // The expanded vertices are needed only to split and upload the new map.
  const staticData=new Float32Array(points.length+27);
  let offset=0;
  for(const group of chunks) {
    let left=Infinity,low=Infinity,near=Infinity,right=-Infinity,high=-Infinity,far=-Infinity;
    group.start=offset/9;
    // Keep the relief last so it can still be skipped independently. The
    // other opaque facade pieces are contiguous by floor, then by height.
    if(group.bay&&!group.bay.plain){
      let relief=group.bay.relief/3;
      let end=group.near.length;
      while(relief>0)relief-=group.near[--end].v.length-2;
      const front=group.near.slice(0,end);
      front.sort((a,b)=>a.v[0][1]-b.v[0][1]);
      group.near=front.concat(group.near.slice(end));
    }
    for(const list of [group.far,group.near]){
      for(const f of list) {
        for(const [x,y,z] of f.v){
          left=Math.min(left,x);right=Math.max(right,x);
          low=Math.min(low,y);high=Math.max(high,y);
          near=Math.min(near,z);far=Math.max(far,z);
        }
        const end=f.first+27*(f.v.length-2);
        for(let i=f.first;i<end;i++)staticData[offset++]=points[i];
      }
      if(list===group.far)group.coarse=offset/9-group.start;
    }
    group.mx=(left+right)*.5;group.my=(low+high)*.5;group.mz=(near+far)*.5;
    group.hw=(right-left)*.5;group.hh=(high-low)*.5;group.hd=(far-near)*.5;
    group.count=offset/9-group.start;
    delete group.far;delete group.near;
  }
  // Full-screen sky triangle, depth tested behind all opaque scenery.
  staticData.set([-1,-1,0,0,0,0,0,0,-2, 3,-1,0,0,0,0,0,0,-2, -1,3,0,0,0,0,0,0,-2],offset);
  uploadMap(staticData);
}
// Orthographic light projection. Rasterize the highest surface once per map.
const lightSize=1024;
function bakeShadows() {
  const depth=new Uint8Array(lightSize*lightSize);
  const stride=lightSize/96;
  for(const {v,flat} of faces) {
    if(flat||v.every(p=>p[1]<.2))continue;
    const projected=v.map(([x,y,z])=>[(x+1.09*y+3)*stride,(z+.77*y+3)*stride,y*8]);
    const [x,y,h]=projected[0];
    for(let i=2;i<v.length;i++){
      const [x1,y1,h1]=projected[i-1],[x2,y2,h2]=projected[i];
      const dx=x1-x,dy=y1-y,ex=x2-x,ey=y2-y;
      const det=dx*ey-dy*ex;
      if(Math.abs(det)<.01)continue;
      const left=Math.max(0,Math.floor(Math.min(x,x1,x2))),right=Math.min(lightSize,Math.ceil(Math.max(x,x1,x2)));
      const top=Math.max(0,Math.floor(Math.min(y,y1,y2))),end=Math.min(lightSize,Math.ceil(Math.max(y,y1,y2)));
      for(let j=top;j<end;j++)for(let k=left;k<right;k++) {
        const a=((k+.5-x)*ey-(j+.5-y)*ex)/det;
        const b=((j+.5-y)*dx-(k+.5-x)*dy)/det;
        if(a<0||b<0||a+b>1)continue;
        const idx=j*lightSize+k;
        depth[idx]=Math.max(depth[idx],Math.round(h+(h1-h)*a+(h2-h)*b));
      }
    }
  }
  return depth;
}
function uploadMap(staticData) {
  if(mapMesh?.indices)gl.deleteBuffer(mapMesh.indices);
  setupBatches(staticData);
  mapMesh=meshBuffer(staticData,9,staticBuffer);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,contactTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,256,256,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,groundLight());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D,sunTexture);
  lightMap=bakeShadows();
  // Pack the same four neighboring depth samples per texel once for the
  // filtered shadow pass. Red still contains the original depth for fast mode.
  const taps=new Uint8Array(lightMap.length*4);
  for(let k=0;k<lightMap.length;k++){
    const right=(k+1)%lightSize?k+1:k+1-lightSize;
    taps[4*k]=lightMap[k];taps[4*k+1]=lightMap[right];
    taps[4*k+2]=lightMap[(k+lightSize)%lightMap.length];
    taps[4*k+3]=lightMap[(right+lightSize)%lightMap.length];
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,lightSize,lightSize,0,gl.RGBA,gl.UNSIGNED_BYTE,taps);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
}

let lightLoc,lightMap,lowCostLoc,coldLoc,daylightLoc,ambientLoc;
let actorPoseLoc,actorPassLoc,gestureLoc,motionLoc,poseAttributes,actorAttributes,hasStencil=false;
let gl=world.getContext('webgl',{alpha:true,stencil:true,antialias:true,powerPreference:'high-performance'}),soft,program,staticBuffer,dynamicBuffer,camLoc,rotLoc,aspLoc;
const vertexSource = `
attribute vec3 p,c,surface,lowDelta,walkDelta;
uniform vec4 motion;
uniform vec2 gesture;
uniform vec3 cam;
uniform vec4 rot;
uniform float asp,zoom;
uniform vec4 actorPose;
uniform mediump float actorPass;
varying vec3 color,tex;
varying vec2 worldXZ;
varying float depth,altitude;
void main(){
  if(surface.z< -1.){
    vec2 plane=p.xy*vec2(asp,1.)/(1.5*zoom);
    float forward=rot.w-plane.y*rot.z;
    worldXZ=vec2(plane.x*rot.y+forward*rot.x,forward*rot.y-plane.x*rot.x);
    altitude=rot.z+plane.y*rot.w;
    tex=surface; color=c; depth=100.;
    gl_Position=vec4(p.xy,.999999,1.);
    return;
  }
  vec3 position=p,normal=c;
  float materialId=surface.z;
  // The held model stays resident. Uniforms animate it every frame, including
  // separate slide travel, magazine release, the support hand and knife spins.
  vec2 uv=surface.xy;
  if(actorPass< -2.5){
    float along=(p.z-actorPose.x)*actorPose.w;
    float u=(-along*motion.x+p.x*motion.y)*actorPose.y;
    float d=(along*motion.y+p.x*motion.x)*actorPose.y;
    float v=(p.y+actorPose.z)*actorPose.y;
    position=vec3(u*.992-v*.125,v*.992+u*.103+.105*d,1.-.19*v+d*.32);
    normal=vec3(c.x*motion.y-c.z*motion.x,c.y,c.x*motion.x+c.z*motion.y);
  }else if(actorPass< -1.5){
    float t=p.z-.27;
    float rise=p.y*actorPose.x+t*actorPose.y;
    float front=t*actorPose.x-p.y*actorPose.y;
    vec2 turn=mix(motion.xy,motion.zw,lowDelta.x);
    position=vec3(actorPose.z+p.x*turn.x+front*turn.y,
                  actorPose.w+rise,gesture.x+front*turn.x-p.x*turn.y);
  }else if(actorPass< -.5){
    if(surface.z>16.5)normal.xy=vec2(motion.z*c.x-motion.w*c.y,motion.w*c.x+motion.z*c.y);
    vec3 part=p+vec3(0.,lowDelta.x*actorPose.x,lowDelta.y*actorPose.y);
    float amount=lowDelta.x!=0.?actorPose.x:actorPose.y;
    uv+=vec2(lowDelta.z,walkDelta.x)*amount;
    position=vec3(motion.x+motion.z*part.x-motion.w*part.y-.09*(part.z-.4),
                  motion.y+motion.w*part.x+motion.z*part.y+(part.z-.3)*actorPose.z,
                  part.z+actorPose.w);
  }else if(actorPass>.5){
    float torso=smoothstep(.57,1.08,p.y);
    float arms=smoothstep(.25,.55,p.z)*torso;
    float foot=1.-smoothstep(.13,.74,p.y);
    position+=lowDelta*motion.x+walkDelta*motion.y;
    position.x+=walkDelta.z*motion.z*(1.-.7*motion.x);
    position.y+=max(0.,motion.w*sign(p.x))*(.14-.09*motion.x)*foot;
    position.y+=torso*gesture.x+arms*gesture.y*.052;
    position.z+=torso*.046*abs(motion.y)-arms*gesture.y*.083;
    position.x+=torso*(gesture.x*.46+motion.z*.055);
    position.xz=actorPose.xy+vec2(position.x*actorPose.z+position.z*actorPose.w,position.z*actorPose.z-position.x*actorPose.w);
    if(actorPass>1.5){
      position.xz+=position.y*vec2(1.09,.77);
      position.y=.057;
    }else{
      // Octahedral normal in model space. Shade the suit and hardware per
      // vertex so the small details cost no extra texture reads or draws.
      vec3 n=vec3(uv,1.-dot(abs(uv),vec2(1.)));
      n.xy-=mix(vec2(-1.),vec2(1.),step(vec2(0.),n.xy))*max(-n.z,0.);
      n.xz=vec2(n.x*actorPose.z+n.z*actorPose.w,n.z*actorPose.z-n.x*actorPose.w);
      n=normalize(n);
      vec3 eye=normalize(cam-position);
      vec3 key=vec3(-.652,.598,-.461);
      float rim=1.-clamp(abs(dot(n,eye)),0.,1.);
      float light=max(0.,dot(n,key));
      float sheen=max(0.,dot(n,normalize(eye+key)));
      sheen*=sheen; sheen*=sheen; sheen*=sheen;
      float cloth=step(15.5,surface.z);
      normal=c*(.74+.28*n.y+.48*light);
      normal+=vec3(.68,.84,1.)*(.105*rim*rim+.17*sheen*sheen)*(1.-.56*cloth);
      if(surface.z==11.){
        materialId=0.;
        float reflection=reflect(-eye,n).y;
        normal=c*(.36+.77*smoothstep(-.24,.47,reflection));
        normal+=vec3(.65,.94,1.)*(.06+smoothstep(.24,.56,reflection)*.56);
        normal*=vec3(1.207,1.163,1.064);
      }
      uv=vec2(p.x+.71*p.z,p.y+.33*p.z);
    }
  }
  vec3 v=position-cam;
  float f=v.x*rot.x+v.z*rot.y;
  float z=f*rot.w+v.y*rot.z;
  float y=v.y*rot.w-f*rot.z;
  gl_Position=vec4((v.x*rot.y-v.z*rot.x)*1.5*zoom/asp,y*1.5*zoom,z*1.0004-.04,z);
  worldXZ=position.xz; color=normal; tex=vec3(uv,materialId); depth=z; altitude=position.y;
}`;
const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 color,tex;
varying vec2 worldXZ;
varying float depth,altitude;
uniform sampler2D grain,occlusion,sun,paint,walls,ground,glaze,letters;
uniform float cold;
uniform vec3 daylight,ambient;
uniform vec3 observer;
uniform vec4 cloud;
uniform float wind;
vec3 fogColor(vec3 base,vec3 ray,float distanceLimit){
  vec3 offset=cloud.xyz-observer;
  float mid=dot(ray,offset);
  float span=cloud.w*cloud.w-dot(offset,offset)+mid*mid;
  if(span<=0.)return base;
  float side=sqrt(span);
  float start=max(0.,mid-side);
  float thickness=min(distanceLimit,mid+side)-start;
  if(thickness<=0.)return base;
  vec3 samplePos=ray*(start+.52*thickness)-offset;
  vec2 uv=samplePos.xy*.13+samplePos.z*vec2(.057,.084);
  vec2 n=texture2D(grain,uv+vec2(.009,-.03)*wind).gb;
  float roll=texture2D(grain,uv*1.72+n.y*.06-wind*.018).b;
  float amount=smoothstep(.04,1.32,thickness)*smoothstep(.04,2.25,side+.85*(roll+n.y-1.));
  vec3 smokeTint=vec3(.49,.51,.51)+samplePos.y*.042+(n.x-.5)*.043+(n.y+roll-.9)*.145;
  return mix(base,smokeTint,amount);
}

uniform float overlay,lowCost;
uniform vec2 viewLight;
uniform mediump float actorPass;
void main(){
  if(actorPass>1.5){
    gl_FragColor=vec4(.59,.62,.66,1.);
    return;
  }
  if(tex.z< -1.){
    vec3 dir=normalize(vec3(worldXZ.x,altitude,worldXZ.y));
    float high=max(.0,dir.y);
    vec3 sunDir=normalize(vec3(-1.09,1.,-.77));
    float toSun=max(0.,dot(dir,sunDir));
    vec2 p=dir.xz/(.12+high)*vec2(.13,.21);
    float vapor=texture2D(grain,p).b*.72+texture2D(grain,p*2.7).b*.25+texture2D(grain,p*1.6).g*.13;
    float mist=smoothstep(.50,.82,vapor)*smoothstep(.0,.26,high);
    vec3 horizon=mix(vec3(1.,.876,.664),vec3(1.,.677,.428),cold);
    vec3 blue=mix(vec3(.054,.46,.806),vec3(.09,.218,.44),cold);
    vec3 sky=mix(horizon,blue,smoothstep(.0,.93,sqrt(high)));
    sky+=vec3(.102,.36,.417)*(high-high*high);
    vec3 wool=mix(vec3(.97,.988,1.),vec3(.93,.65,.494),cold);
    sky=mix(sky,wool,(.45+.4*vapor)*mist);
    // Project the ray onto a square panorama beyond the playable area.
    // The alpha channel cuts the roof line out of the sky.
    if(dir.y>0.&&dir.y<.85){
      vec2 side=vec2(dir.x<0.?-1.:1.,dir.z<0.?-1.:1.);
      vec2 distanceToWall=(vec2(60.,58.)+side*(vec2(38.,36.)-observer.xz))/max(abs(dir.xz),vec2(.0001));
      float travel=min(distanceToWall.x,distanceToWall.y);
      float y=observer.y+travel*dir.y;
      if(y<34.){
        vec2 point=observer.xz+travel*dir.xz;
        float u=distanceToWall.x<distanceToWall.y?(point.y+22.)/116.:(point.x+22.)/120.;
        vec4 city=texture2D(letters,vec2(clamp(u,.002,.998),(1026.+cold*320.+(1.-y/34.)*311.)/2048.));
        sky=mix(sky,mix(city.rgb,horizon,clamp(.19+travel*.003,.22,.59)),smoothstep(.2,.8,city.a));
      }
    }
    float halo=pow(toSun,48.);
    float core=smoothstep(.99918,.99941,toSun);
    sky+=vec3(1.,.68,.288)*(.28*pow(toSun,9.)+.33*halo+.32*pow(toSun,400.));
    sky=mix(sky,vec3(1.,.999,.88),core);
    if(cloud.w>0.)sky=fogColor(sky,dir,128.);
    gl_FragColor=vec4(sky,1.);
    return;
  }
  vec3 tint=color;
  vec2 uv=tex.xy;
  if(tex.z>25.5){
    float y=tex.y;
    if(tex.z>26.5){
      vec2 d=vec2(tex.x,2.*y-1.);
      float glow=max(0.,1.-dot(d,d));
      gl_FragColor=vec4(1.,.32,.031,glow*glow*.42*color.y);
    }else{
      vec2 flow=vec2(tex.x*.15+color.x,y*.22-wind*.57);
      vec2 n=texture2D(grain,flow).gb;
      float curve=tex.x+(n.y-.5)*(.31+y*.69);
      float heat=1.-abs(curve)*1.17-y*1.25+(n.x-.5)*.37+(n.y-.5)*.64;
      vec3 fire=mix(vec3(1.,.145,.009),vec3(1.,.88,.27),smoothstep(.19,.98,heat));
      float a=smoothstep(-.16,.54,heat)*(1.-smoothstep(.74,1.,y));
      gl_FragColor=vec4(fire,a*color.y);
    }
    return;
  }

  if(tex.z>24.5){
    tint*=texture2D(letters,uv).rgb;
  }else if(tex.z>16.5){
    vec3 n=normalize(color);
    vec3 eye=normalize(-vec3(worldXZ.x,altitude,worldXZ.y));
    vec3 key=normalize(vec3(-.57,.82,-.38));
    vec3 sky=vec3(.69,.83,1.);
    float side=max(0.,dot(n,key));
    float edge=1.-clamp(abs(dot(n,eye)),0.,1.);
    float rim=edge*edge*edge;
    float spot=pow(max(0.,dot(n,normalize(key+eye))),42.);
    vec3 grain0=texture2D(grain,uv*1.27).rgb-.5;
    float scratch=texture2D(grain,uv*vec2(.34,6.6)).g;
    float polish=.35;
    vec3 base;
    if(tex.z<17.5){
      base=vec3(.085,.095,.105);
      polish=.12;
    }else if(tex.z<18.5){
      base=vec3(.134,.158,.181);
    }else if(tex.z<19.5){
      base=vec3(.316,.344,.364);
      polish=.53;
    }else if(tex.z<20.5){
      float wood=texture2D(grain,uv*vec2(.22,2.85)+grain0.b*.035).b;
      float ring=sin(uv.y*82.+wood*9.+grain0.g);
      base=mix(vec3(.29,.089,.036),vec3(.83,.432,.16),wood+.086*ring);
      polish=.23;
    }else if(tex.z<21.5){
      base=vec3(.225,.135,.117)+grain0.b*.065;
    }else if(tex.z<22.5){
      base=vec3(.046,.265,.27)+rim*vec3(.27,.162,.055);
      polish=.74;
    }else if(tex.z<23.5){
      base=vec3(.223,.244,.248);
    }else{
      base=mix(vec3(.102,.132,.148),texture2D(paint,uv).rgb,.72);
      polish=.27;
    }
    float wear=smoothstep(.71,.95,scratch+.36*grain0.r);
    base+=grain0.r*.046+wear*.079;
    float band=smoothstep(.33,.86,reflect(-eye,n).y);
    tint=base*(.65+.53*side+.15*n.y)+sky*polish*(.49*rim+spot+.22*band);
  }else if(tex.z>5.5&&tex.z<6.5){
    vec3 n=normalize(color);
    vec3 eye=normalize(-vec3(worldXZ.x,altitude,worldXZ.y));
    vec3 light=normalize(vec3(-.6,.88,-.43));
    float diff=.59+.53*max(dot(n,light),0.)+.09*n.y;
    float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
    vec3 lacquer=texture2D(paint,uv).rgb;
    float sheen=pow(max(0.,dot(n,normalize(eye+light))),32.);
    float dust=texture2D(grain,uv*1.6).r-.5;
    float scuff=smoothstep(.63,.89,texture2D(grain,uv*vec2(.9,7.3)).g+dust*.39);
    tint=diff*mix(lacquer,vec3(.39,.429,.45),.23*scuff)+vec3(.78,.89,1.)*(.18*rim+.39*sheen)+dust*.067;
  }else if(tex.z>15.5){
    vec3 thread=texture2D(grain,uv*1.83).rgb;
    float weave=texture2D(grain,uv*vec2(7.,.6)).r;
    float camo=smoothstep(.57,.71,thread.b+thread.g*.19);
    tint*=.86+dot(thread.rg,vec2(.23,.18))+.2*weave-.23*camo;
    tint+=vec3(.04,.053,.05)*camo;
  }else if(tex.z>.5){
    vec3 n=texture2D(grain,uv*.173).rgb-.5;
    float dirt=dot(n,vec3(.13,.123,.16));
    if(tex.z<1.5){
      vec4 brick=texture2D(walls,uv*.25);
      float loss=smoothstep(.215,.32,n.b+n.g*.46+.42*(.72-brick.r)-.112*min(altitude,2.));
      vec3 raw=vec3(.84,.59,.409)*brick.a*1.36;
      tint=mix(tint*(.27+1.081*brick.r),raw,loss*.82);
      dirt+=dot(n.rg,vec2(.04,.042));
      tint*=mix(vec3(.64,.58,.54),vec3(1.),smoothstep(0.,1.4,altitude+n.g*.21));
    }else if(tex.z<2.5){
      float paving=texture2D(ground,uv*.25).r;
      vec2 patina=texture2D(grain,uv*.061).gb-.5;
      tint*=.22+paving*1.129;
      dirt+=dot(patina,vec2(.054,.19));
      tint+=vec3(.093,.046,.008)*max(.0,paving-.28);
    }else if(tex.z<3.5){
      tint*=texture2D(ground,uv*.28).b*1.49;
    }else if(tex.z<4.5){
      float brushed=texture2D(grain,uv*vec2(.7,9.)).g;
      tint*=.91+.2*brushed;
      tint+=vec3(.028,.039,.046)*smoothstep(.15,.55,n.b+.41*n.g);
    }else if(tex.z<5.5){
      tint*=texture2D(ground,uv*.25).a*1.52;
      float rust=smoothstep(.32,.54,n.b+n.g*.39+texture2D(walls,uv*.215).b*.32-.196);
      tint=mix(tint,vec3(.655,.275,.127),.39*rust);
      dirt+=.052*n.r-.03;
      tint*=mix(.72,1.,smoothstep(0.,1.3,altitude));
    }else if(tex.z<7.5){
      tint*=texture2D(walls,uv*.25).g*1.47;
    }else if(tex.z<8.5){
      tint*=texture2D(walls,uv*.25).b*1.42;
      vec2 seam=abs(fract(uv*vec2(.5,.91)+.5)-.5);
      float joint=1.-smoothstep(.002,.009,min(seam.x,seam.y));
      float bolt=1.-smoothstep(.007,.012,length((seam-vec2(.054,.095))*vec2(1.8,1.)));
      tint*=1.-(.19*joint+.37*bolt)*(1.-smoothstep(6.,16.,depth));
      tint*=mix(.6,1.,smoothstep(-.1,1.3,altitude+n.b*.32));
    }else if(tex.z<9.5){
      vec2 wear=texture2D(grain,uv*vec2(.143,.021)).gb;
      float wet=smoothstep(.139,.217,n.b+.26*n.g+.25*(wear.g-.5));
      float gravel=texture2D(ground,uv*.25).g;
      float groove=smoothstep(.49,.81,wear.g);
      tint*=gravel*1.32*(1.-.32*groove);
      float mirror=smoothstep(1.7,10.,depth)*(.55+.55*wear.r);
      tint=mix(tint,tint*.46+vec3(.294,.391,.49)*mirror,wet*.88);
    }else if(tex.z<10.5){
      tint*=texture2D(glaze,uv*.83).rgb;
    }else if(tex.z<11.5){
      float glass=fract(.394*uv.x+.51*uv.y+.057*n.b);
      tint*=.58+.46*smoothstep(.22,.62,glass)+.16*n.b;
      tint+=vec3(.091,.126,.159)*(smoothstep(3.2,4.7,altitude)+1.-smoothstep(.03,.055,glass));
    }else if(tex.z<12.5){
      tint=texture2D(letters,uv*vec2(1.,.5)).rgb;
      dirt*=.37;
    }else if(tex.z<13.5){
      tint*=.84+.23*texture2D(ground,uv*.25).g;
      tint*=1.-.37*smoothstep(.76,.87,texture2D(walls,uv*.26).b);
    }else if(tex.z<14.5){
      tint*=.86+texture2D(ground,uv*.93).r*.21;
    }else{
      tint*=.51+.65*smoothstep(.18,.78,fract(uv.y*13.));
    }
    tint*=1.+dirt;
  }

  if(overlay<.5){
    vec2 sampleAt=(worldXZ+altitude*vec2(1.09,.77)+3.)/96.;

    float shade;
    if(lowCost>1.5)shade=0.;
    else if(lowCost>.5){
      shade=smoothstep(.28,.65,texture2D(sun,sampleAt).r*31.875-altitude);
    }else{
      // Interpolate four shadow comparisons, so diagonal edges stay smooth.
      vec2 texel=sampleAt*1024.-.5;
      vec2 f=fract(texel);
      vec2 base=(floor(texel)+.5)/1024.;
      vec4 blockers=texture2D(sun,base);
      vec4 tap=smoothstep(vec4(.245),vec4(.54),blockers*31.875-altitude);
      shade=mix(mix(tap.x,tap.y,f.x),mix(tap.z,tap.w,f.x),f.y);
    }
    if(actorPass>.5)shade*=.68;
    tint=tint*mix(daylight,ambient,shade)+vec3(.026,.013,.005)*shade;
  }
  if(overlay>.5){
    tint*=mix(vec3(1.05,1.02,.99),vec3(.69,.75,.84),viewLight.x);
    tint+=viewLight.y*vec3(.43,.22,.07)*smoothstep(.2,1.1,depth);
  }
  if(altitude<.15 && overlay<.5){
    float shade=texture2D(occlusion,worldXZ/vec2(76.,72.)).r;
    tint *= mix(vec3(.519,.529,.58),vec3(1.),shade);
  }
  vec3 haze=mix(vec3(1.,.868,.744),vec3(.713,.771,.846),cold);
  tint=mix(tint,haze,clamp((depth-7.)/113.,0.,.68));
  if(cloud.w>0.){
    vec3 ray=vec3(worldXZ.x,altitude,worldXZ.y)-observer;
    tint=fogColor(tint,normalize(ray),length(ray));
  }
  gl_FragColor=vec4(tint,1.);
}`;
function decodeAsset(text){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
  const bytes=atob(text), data=new Uint8Array(bytes.length);
  for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i);
  return data;
}
// A tile covers four metres. Each channel stores a different baked surface.
// Periodic noise avoids seams across walls and keeps the fragment shader light.
function makeSurfaces(){
  const n=512, length=n*n;
  const walls=decodeAsset(gameAssets.walls), cobble=decodeAsset(gameAssets.cobble);
  const ground=new Uint8Array(length*4), glaze=new Uint8Array(length*4);
  let state=612452;
  const next=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)-.5;
  const field=(cols,rows=cols)=>{
    const grid=Float32Array.from({length:cols*rows},next), data=new Float32Array(length);
    for(let j=0;j<n;j++){
      const y=j*rows/n,iy=y|0,a=iy*cols,b=(iy+1)%rows*cols;
      let v=y-iy;v*=v*(3-2*v);
      for(let i=0;i<n;i++){
        const x=i*cols/n,l=x|0,r=(l+1)%cols;
        let u=x-l;u*=u*(3-2*u);
        data[j*n+i]=(grid[a+l]*(1-u)+grid[a+r]*u)*(1-v)+(grid[b+l]*(1-u)+grid[b+r]*u)*v;
      }
    }
    return data;
  };
  const big=field(5),med=field(16),small=field(58),chip=field(164),fibre=field(7,164),runs=field(102,5);
  const frac=x=>x-Math.floor(x), byte=x=>clamp(x,0,255);
  const edge=x=>Math.abs(frac(x+.5)-.5);
  for(let k=0;k<length;k++){
    const u=(k%n)/n,v=(k>>9)/n,t=k*4;
    const a=big[k],b=med[k],c=small[k],d=chip[k],f=fibre[k],r=runs[k],g=next();
    const dents=Math.max(0,Math.abs(c+d*.65+g*.22)-.42)*122;
    const crack=Math.abs(2*b+a+.16*c+.042*d)<.017&&a+c*.2>.13;
    ground[t]=cobble[k];
    ground[t+1]=byte(165+g*60+d*30+26*a+20*b-dents-(crack?65:0)-(g>.43?28:0));
    const ring=Math.sin(6.28318*(v*81+a*2.7+c*.23+f*.42));
    const seam=edge(v*16);
    ground[t+2]=byte(175+51*f+16*g+16*d+ring*12+16*a+med[(k>>14)*16384]*44+(seam<.025?-82:seam<.065?(frac(16*v)<.5?21:-26):0));
    const rib=frac(u*16), panel=edge(2*v);
    ground[t+3]=byte(178+25*r+14*g+19*b+15*d+8*a+(rib<.09?-43:rib<.22?-15:rib<.29?29:rib>.77?-29:6)+(panel<.005?-48:panel<.009?24:0));
    // Cut ceramic stars with eight points, clay diamonds and recessed grout.
    const x=edge(u*4),y=edge(v*4),lo=Math.min(x,y),hi=Math.max(x,y);
    const star=Math.min(hi,(x+y)*.7071),rad=Math.max(hi,(x+y)*.7071);
    let col=0xf5e4bd;
    if(star<.322)col=star<.25?0x207885:0x123f56;
    if(star<.173)col=star<.111?0xe6a13e:0xf8e3b8;
    if(star>.382)col=lo>.32?0x21617b:0xc56b36;
    const joint=Math.min(Math.abs(star-.322),Math.abs(star-.382),Math.abs(star-.173),Math.abs(star-.111),Math.abs(rad-.25));
    const finish=(joint<.011?.59:joint<.023?1.13:1)+.11*b+.09*d+.09*g;
    glaze[t]=byte((col>>16)*finish);glaze[t+1]=byte(((col>>8)&255)*finish);
    glaze[t+2]=byte((col&255)*finish);glaze[t+3]=255;
  }
  return [walls,ground,glaze];
}
// Lettering is drawn just once. The inset UVs leave a gutter for filtered mip levels.
// Two skyline strips, then cutouts for windows and doors. All are drawn once.
// Reuse the last atlas tile. Printed signs, weathering and small fittings
// only cost a few textured quads on an exposed street.
function wallPrints(p,fill,polygon){
  const ink='#213f49',paper='#f7d99d',orange='#d65626',gold='#ecaa43';
  const label=(word,x,y,size,color,width)=>{
    p.font='900 '+size+'px system-ui, sans-serif';
    p.textAlign='center';p.fillStyle=color;p.fillText(word,x,y,width);
  };
  fill(0,0,256,192,'#263941');
  for(let i=0;i<2;i++){
    p.save();p.translate(96*i,0);
    fill(0,0,96,144,paper);
    fill(6,6,84,132,ink);
    fill(9,9,78,89,i?'#3b93a4':'#e97543');
    for(let k=0;k<37;k++){
      const radius=Math.sqrt(342-(k-18)**2);
      fill((i?57:37)-radius,19+k,2*radius,1,'#ffde87');
    }
    if(i){
      polygon([[9,66],[30,46],[55,69],[72,56],[87,68],[87,97],[9,97]],'#487077');
      fill(9,76,78,22,'#1c606b');
      polygon([[19,75],[72,75],[61,83],[27,83]],ink);
      polygon([[44,35],[44,72],[19,72]],'#fff0c1');
      polygon([[47,43],[47,72],[69,72]],orange);
      for(let j=0;j<9;j++)fill(14+j*11%55,85+j*7%11,8+j%8,1,paper);
    }else{
      polygon([[9,66],[24,54],[41,66],[68,39],[87,58],[87,99],[9,99]],'#94432c');
      for(const x of [13,26,71]){
        fill(x,61,9,37,ink);fill(x+2,49,5,21,ink);
        fill(x+1,51,7,3,paper);
      }
      polygon([[24,99],[47,71],[51,71],[76,99]],gold);
      fill(35,59,28,30,paper);fill(38,62,22,12,ink);
      fill(48,62,2,12,paper);fill(35,76,28,5,orange);
      fill(39,84,5,3,ink);fill(55,84,5,3,ink);
    }
    fill(9,98,78,4,gold);
    label(i?'NORTH':'AMBER',48,120,18,paper,72);
    label(i?'HARBOR':'EXPRESS',48,132,10,gold,61);
    for(let j=0;j<190;j++)fill(3+j*83%91,4+(j*j*17+j)%136,1+(j%3),1,j%2?'#ce9260':'#edd5a1');
    fill(4,4,4,3,ink);fill(88,4,4,3,ink);
    p.restore();
  }
  // Instrument cabinet with a pair of analogue dials and status lights.
  fill(195,2,59,139,'#9baba2');fill(198,4,54,132,'#40545a');
  fill(200,7,50,126,'#798988');
  for(const y of [29,71]){
    for(let i=-16;i<=16;i++){
      const r=Math.sqrt(258-i*i);
      fill(225-r,i+y,2*r,1,Math.abs(i)>13?ink:paper);
    }
    polygon([[224,y+3],[216,y-10],[227,y]],'#ac4228');
    fill(222,y-2,5,5,ink);
  }
  for(const x of [207,221,235]){
    fill(x,99,10,10,ink);fill(x+2,101,6,6,x===207?'#a1cf87':'#ff9b4e');
  }
  fill(207,116,38,10,ink);label('V  220',226,124,8,paper,34);
  // Slotted metal vent and enamel pier plaque.
  fill(1,145,124,46,'#9ba6a2');fill(5,148,116,40,'#20343b');
  for(let i=0;i<6;i++){
    fill(8,150+i*6,110,3,'#607175');fill(8,150+i*6,110,1,'#c9ccc0');
  }
  fill(60,149,3,38,'#a6b0a7');
  fill(129,145,126,46,paper);fill(132,148,120,40,ink);
  fill(135,151,35,34,gold);
  polygon([[138,165],[150,165],[150,156],[166,168],[150,181],[150,172],[138,172]],ink);
  label('DOCK 7',211,176,21,paper,72);
}

function cityAtlas(p){
  const fill=(x,y,w,h,c)=>{p.fillStyle=c;p.fillRect(x,y,w,h)};
  const polygon=(a,c)=>{
    p.beginPath();p.moveTo(...a[0]);
    for(let i=1;i<a.length;i++)p.lineTo(...a[i]);
    p.fillStyle=c;p.fill();
  };
  const beam=(x,y,a,b,w,c)=>polygon([[x-w,y],[a-w,b],[a+w,b],[x+w,y]],c);
  for(let port=0;port<2;port++){
    p.save();p.translate(0,1024+320*port);
    // Staggering the horizon avoids a single straight roof line.
    for(let i=0;i<32;i++){
      const top=151+(i*53%68);
      fill(i*32,top,33,316-top,port?'#8092a2':'#cdac95');
      fill(i*32+4,top-5,17,7,port?'#657d91':'#c39d82');
    }
    for(let j=0;j<16;j++){
      const x=j*64,y=172+(j*43%72);
      const base=port?['#485f71','#707d84','#9b6b5b']:['#e3ac78','#cf865d','#f1c992'];
      const lit=port?'#abb9ba':'#fce2b3',shade=port?'#405468':'#9f6b51';
      fill(x,y,64,316-y,base[j%3]);fill(x+49,y,15,316-y,shade);
      fill(x,y-4,64,5,lit);fill(x,y+1,64,4,shade);
      fill(x+16,y-14,22,10,base[j%3]);fill(x+28,y-28,2,14,shade);
      for(let k=0;k<3;k++)for(let row=y+11;row<300;row+=26){
        fill(x+k*14+5,row,9,14,'#384855');
        fill(x+k*14+6,row+3,6,9,port?'#7993a2':'#436b6c');
        fill(x+k*14+4,row+14,11,2,lit);
      }
    }
    if(!port){
      for(const [x,y] of [[85,68],[483,33],[813,89]]){
        fill(x,y+39,34,152,'#dbad7a');fill(x+21,y+39,13,152,'#ae7655');
        fill(x+7,y+16,20,23,'#d49156');fill(x+16,y,2,18,'#aa712d');
        for(let i=0;i<5;i++){
          const w=10-i*1.83;
          fill(x+17-w,y+17-i*2,w*2,3,'#377571');
        }
        for(const v of [36,72,144]){
          fill(x-4,y+v,42,6,'#ffe3aa');fill(x-3,y+v+6,40,4,'#814c37');
        }
        for(const u of [3,12,23])fill(x+u,y+51,6,16,'#3d5355');
        for(let i=0;i<33;i++){
          const w=Math.sqrt(33*33-i*i)*1.37;
          fill(x+77-w,y+107-i,w*2,2,i%5?'#32736c':'#529089');
        }
        fill(x+31,y+108,92,97,'#edc290');fill(x+96,y+108,27,84,'#bd8565');
        fill(x+29,y+108,96,6,'#ffe7bb');
      }
    }else{
      for(const x of [104,469,853]){
        fill(x,96,26,135,'#566878');
        for(let i=0;i<6;i++)fill(x+3,44+14*i,20,14,i%2?'#eeceac':'#c15034');
        fill(x+1,39,24,6,'#353f50');
      }
      for(const x of [239,633]){
        const steel='#bb5a2a';
        fill(x,85,18,140,steel);fill(x+12,88,5,140,'#783c32');
        fill(x-78,76,237,10,'#da7838');fill(x-71,86,40,19,'#405567');
        beam(x+2,79,x+31,18,4,steel);beam(x+31,18,x+58,77,3,steel);
        beam(x+31,18,x-74,76,2,'#445868');beam(x+31,18,x+148,76,2,'#445868');
        fill(x+94,86,2,65,'#384957');fill(x+89,148,12,10,steel);
      }
    }
    p.restore();
  }
  for(let i=0;i<8;i++){
    p.save();p.translate(i%4*256,1664+(i>>2)*192);
    fill(0,0,256,192,'#263941');
    const trim=i>3?'#71878c':'#dbbe91', wood=i===2?'#74452f':i===1?'#354866':'#36635f';
    if(i===7){
      wallPrints(p,fill,polygon);
    }else if(i===4){
      for(let j=0;j<4;j++){
        fill(9+j*62,16,52,157,j%3?'#7999a9':'#adbec2');
        const x=9+j*62;
        fill(x,16,52,20,'#4e677a');
        polygon([[x,103],[x+52,46],[x+52,71],[x,128]],j%3?'#8fadb7':'#becccf');
        if(j===1||j===2){
          fill(x+2,46,48,50,'#c99258');
          fill(x+2,82,48,14,'#f5c377');
          fill(x+6,53,40,5,'#ffe9ac');
          fill(x+35,68,4,27,'#edaf54');
        }
        fill(x,97,52,7,'#344e5b');
        fill(x,101,52,2,'#acb8b2');
        fill(x+2,37,2,134,'#abc1c5');
        fill(x,168,52,5,'#486674');
        for(const y of [8,181])fill(x+21,y,4,4,'#b3bcb8');
      }
    }else if(i===5){
      fill(9,8,238,178,'#894537');fill(46,45,164,50,'#1f333c');
      fill(53,50,150,40,'#7896a0');fill(9,106,237,9,'#ebac46');
      fill(24,118,36,6,'#253541');
    }else if(i===6){
      fill(6,5,244,182,'#86969a');
      for(let j=11;j<182;j+=12)fill(6,j,244,2,'#48575e');
      for(const x of [10,239]){
        fill(x,6,6,180,'#45545a');
        for(let y=10;y<181;y+=24)fill(x+1,y,4,4,'#c7c7ae');
      }
      for(let x=24;x<234;x+=29)fill(x,7,3,7+x%36,'#82675a');
      fill(105,158,46,9,'#354347');fill(114,161,28,2,'#e1d3ae');
    }else{
      for(const s of [0,1]){
        const x=6+s*125;
        fill(x,6,114,181,wood);
        for(let t=12;t<182;t+=11)fill(x,t,114,3,'#213d43');
        for(const y of [26,155])fill(x,y,114,6,'#25353a');
      }
      if(i<2){
        fill(58,2,140,186,trim);fill(63,5,130,178,'#263638');
        for(const x of [68,131])for(const y of [10,92])fill(x,y,57,76,'#507182');
        fill(0,181,256,10,trim);
      }
      if(i===2)for(const x of [108,147])fill(x,98,8,15,'#e1ae55');
    }
    p.restore();
  }
}

// Atlas tiles reserved for the cargo, timber and flowering vines.
// All wear, type and fasteners are drawn once, without an extra sampler.
function detailTiles(p) {
  let state=43501;
  const noise=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const fill=(x,y,w,h,c)=>{p.fillStyle=c;p.fillRect(x,y,w,h)};
  const poly=(v,c)=>{
    p.beginPath();p.moveTo(...v[0]);
    for(let i=1;i<v.length;i++)p.lineTo(...v[i]);
    p.fillStyle=c;p.fill();
  };
  const label=(word,x,y,size,c,width)=>{
    p.fillStyle=c;p.font='900 '+size+'px system-ui, sans-serif';p.textAlign='center';p.fillText(word,x,y,width);
  };
  const ink='#192831',cream='#fff0c8',ochre='#ffc049';
  const bolt=(x,y)=>{
    fill(x-3,y-3,7,8,ink);fill(x-2,y-2,5,5,'#adb5a6');fill(x-2,y-2,4,2,cream);
  };
  for(const id of [5,8,13,14,15]){
    p.save();p.translate(id%4*256,(id>>2)*256);
    p.beginPath();p.rect(0,0,256,256);p.clip();
    if(id===15){
      fill(0,0,256,256,'#233c2c');
      const leaves=['#214532','#506c2b','#37934a','#92b346','#608033','#94a841','#275038'];
      for(let j=0;j<1100;j++){
        const x=noise()*256,y=noise()*256,w=5+noise()*10,h=6+noise()*17,s=(noise()-.5)*27;
        const c=leaves[Math.floor(noise()*leaves.length)];
        poly([[x,y],[x+w+s*.63,y+h*.54],[x+s,y+h],[x-w+s*.3,y+h*.59]],c);
        poly([[x,y],[x+s,y+h],[x-w+s*.3,y+h*.59]],'rgba(8,45,36,.40)');
      }
      for(let j=0;j<65;j++){
        const x=noise()*256,y=noise()*256;
        for(let i=0;i<8;i++){
          const a=x+noise()*22,b=y+noise()*27,h=3+noise()*7;
          poly([[a-h,b],[a-h*.6,b-h*.7],[a,b-h*.34],[a+h,b-h],[a+h*.8,b],[a,b+h]],i%2?'#b90b59':'#ec2878');
          poly([[a-h,b],[a,b],[a,b+h]],i%2?'#f54688':'#ff9193');
          fill(a-.7,b-1,2.4,2,'#ffb283');
        }
      }
      p.restore();
      continue;
    }
    const steel=id===8||id===14;
    fill(0,0,256,256,steel?'#213845':'#463429');
    if(steel){
      for(let x=14;x<242;x+=28){
        fill(x,8,28,239,id===8?'#296184':'#ab4b31');
        fill(x+18,10,9,233,id===8?'#1c4156':'#6d3428');
        fill(x+1,8,3,242,id===8?'#5690a7':'#ed9368');fill(x+17,10,2,228,id===8?'#387493':'#d55231');
      }
      if(id===14){
        fill(43,54,164,50,'#723224');label('DOCK 09',124,94,43,cream,150);
        for(const x of [57,88])poly([[x,173],[x,150],[x-8,150],[x+5,131],[x+19,150],[x+10,150],[x+10,173]],cream);
        fill(50,177,70,6,cream);
      }else{
        fill(24,36,207,56,'#153343');fill(25,36,44,55,ochre);
        poly([[35,55],[51,55],[51,48],[63,62],[51,77],[51,70],[35,70]],ink);
        label('NORTH',150,76,37,cream,136);
        fill(39,112,96,39,'#c45b2a');label('N  084',87,139,25,cream,82);
      }
      fill(31,204,192,15,ochre);
      for(let x=34;x<210;x+=24)poly([[x,204],[x+11,204],[x+20,219],[x+9,219]],ink);
    }else{
      const tones=['#b27543','#c38a50','#bd7e49','#d59556','#a96b40','#cb9058','#c8814b','#b87945'];
      for(let j=0;j<8;j++){
        const y=j*31;
        fill(10,y,236,29,tones[j]);fill(10,y+1,236,2,'#f1bd76');fill(10,y+26,236,3,'#905631');
        for(let k=0;k<78;k++)fill(6+noise()*245,y+noise()*28,noise()*55,noise()*1.7,k%3?'rgba(75,41,20,.23)':'rgba(255,215,154,.3)');
      }
      if(id===13){
        fill(24,28,209,59,'#67452c');fill(24,32,209,46,'#356669');
        label('MEDINA',129,66,33,cream,148);
        for(const x of [54,89]){
          poly([[x,175],[x,140],[x-9,140],[x+8,116],[x+24,140],[x+15,140],[x+15,175]],ink);
        }
        fill(48,180,69,7,ink);
        fill(22,203,210,6,'#513828');fill(22,210,210,5,'#d7ad71');
      }else{
        poly([[17,185],[232,18],[241,54],[24,223]],'#71422b');
        poly([[20,176],[232,15],[239,44],[23,211]],'#cb9257');
        poly([[19,177],[231,14],[233,18],[20,181]],'#ebbc78');
        fill(38,40,82,57,'#714128');fill(40,42,78,53,'#e3bf7b');
        label('✦',79,81,39,'#83432b',58);
        label('27',83,176,49,'#543320',58);
        label('A M B E R',86,197,14,'#543320',75);
      }
    }
    const rim=steel?'#425c65':'#664e36';
    for(const s of [0,1]){
      const x=12+s*216,y=9+s*222;
      fill(x-3,0,22,256,ink);fill(x,0,13,256,rim);fill(x,0,2,256,'#aa9c7d');
      fill(0,y-3,256,22,ink);fill(0,y,256,14,rim);fill(0,y,256,2,'#ab9a79');
      for(const k of [18,79,177,236]){bolt(x+6,k);bolt(k,y+7)}
      for(const u of [16,218]){
        fill(u,y-1,21,17,ink);bolt(u+10,y+6);
      }
    }
    fill(146,114,66,79,ink);fill(148,115,62,74,'#e3dec1');
    label(id===14?'DK 09':steel?'DK 07':id===13?'AS 012':'AS 027',179,136,15,ink,56);
    for(let j=154;j<206;j+=3)if(noise()>.21)fill(j,145,noise()*2+1,21,ink);
    label('744 105 0',178,181,9,ink,55);
    for(let j=0;j<810;j++)fill(noise()*256,noise()*256,1+noise()*3,1+noise()*2,j%2?'rgba(255,227,186,.20)':'rgba(42,29,18,.28)');
    p.restore();
  }
}

function makeSigns(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=2048;
  const pen=canvas.getContext('2d');
  for(let i=0;i<13;i++){
    if(i===5||i===8)continue;
    pen.save();pen.translate((i%4)*256,(i>>2)*256);
    const fill=(x,y,w,h,c)=>{pen.fillStyle=c;pen.fillRect(x,y,w,h)};
    const label=(text,y,size,c='#fff1cb')=>{
      pen.fillStyle=c;pen.font='900 '+size+'px system-ui, sans-serif';pen.textAlign='center';pen.fillText(text,128,y,216);
    };
    const dark='#172e38',cream='#ffefcb',gold='#ffbb41';
    const bg=[ '#ae3921','#0d6267','#174956','#a44121',dark,null,gold,'#204256',null,'#7b371f','#174554','#b86126',dark][i];
    fill(0,0,256,256,bg);
    pen.strokeStyle=i===6?dark:cream;pen.lineWidth=4;pen.strokeRect(13,13,230,230);
    if(i<2){
      label(i?'B':'A',202,213);
    }else if(i<5){
      label('NORTH DEPOT',57,23);fill(31,71,194,3,cream);label(['02','07','13'][i-2],213,151);
    }else if(i===6){
      pen.beginPath();pen.rect(0,0,256,256);pen.clip();
      for(let j=-4;j<5;j++){
        pen.beginPath();pen.moveTo(j*65,0);pen.lineTo(j*65+34,0);pen.lineTo(j*65+151,256);pen.lineTo(j*65+117,256);pen.fillStyle=dark;pen.fill();
      }
    }else if(i===7){
      fill(15,15,226,137,gold);label('!',132,137,dark);
      label('CAUTION',217,52);
    }else if(i<12){
      label('✦',71,58,gold);label(['MARKET','MEDINA','BAZAAR'][i-9],193,117);fill(50,213,156,3,cream);
    }else{
      fill(0,0,256,256,dark);
      pen.strokeRect(10,9,236,108);label('C   04',93,87);
      for(const j of [0,1]){
        fill(j*128,128,128,128,j?'#8a452c':'#126463');
        pen.strokeRect(10+j*128,139,107,105);
        pen.fillStyle=cream;pen.font='900 72px system-ui';pen.fillText(j?'24':'17',64+j*128,216,94);
      }
    }
    for(const x of [22,234])for(const y of [22,234]){fill(x-3,y-3,7,8,dark);fill(x-3,y-3,6,4,'#aaa592')}
    pen.restore();
  }
  cityAtlas(pen);
  detailTiles(pen);
  return canvas;
}
function uploadSurfaces(){
  const ext=gl.getExtension('EXT_texture_filter_anisotropic');
  const strength=ext?Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  const textures=makeSurfaces();
  for(const [i,name] of ['walls','ground','glaze','letters'].entries()){
    gl.activeTexture(gl.TEXTURE0+4+i);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    if(i===3)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,makeSigns());
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,i===0?1024:512,i===0?1024:512,0,gl.RGBA,gl.UNSIGNED_BYTE,textures[i]);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,strength);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1i(gl.getUniformLocation(program,name),4+i);
  }
  gl.activeTexture(gl.TEXTURE0);
}

function grainTexture() {
  const pixels=new Uint8Array(256*256*4);
  for(const [ch,size] of [[0,256],[1,55],[2,9]]) {
    const samples=Array.from({length:size*size},()=>decor()*255);
    const sample=(x,y)=>samples[(y%size)*size+x%size];
    for(let i=0;i<256*256;i++) {
      const u=(i%256)*size/256,v=Math.floor(i/256)*size/256;
      const x=Math.floor(u),y=Math.floor(v);
      const row=j=>sample(x,j)*(1+x-u)+sample(x+1,j)*(u-x);
      pixels[i*4+ch]=row(y)*(1+y-v)+row(y+1)*(v-y);
    }
  }
  return pixels;
}
// Bake contact shading once, including the sides of each stack of crates.
function groundLight() {
  const size=256,pixels=new Uint8Array(size*size);
  const obstacles=blocks.map(b=>[b.x*S,b.z*S,(b.x+b.w)*S,(b.z+b.d)*S]);
  for(const c of crates)obstacles.push([c.x-1.31,c.z-1.31,c.x+1.31,c.z+1.31]);
  pixels.fill(255);
  const dx=W*S/size,dz=H*S/size;
  for(const [left,near,right,far] of obstacles) {
    const minX=Math.max(0,Math.floor((left-2)/dx)),minZ=Math.max(0,Math.floor((near-2)/dz));
    const maxX=Math.min(size,(right+2)/dx),maxZ=Math.min(size,(far+2)/dz);
    for(let j=minZ;j<maxZ;j++)for(let i=minX;i<maxX;i++) {
      const x=(i+.5)*dx,z=(j+.5)*dz;
      const d=Math.hypot(Math.max(0,left-x,x-right),Math.max(0,near-z,z-far));
      const k=j*size+i;
      pixels[k]=Math.min(pixels[k],255*(1-Math.exp(-d*2)));
    }
  }
  return pixels;
}
let zoom=1,zoomLoc,overlayLoc,contactTexture,sunTexture,attributes;
// Share vertices without welding seams, different normals, UVs or animation weights.
// Source triangle order stays intact, including the optional muzzle flash at the end.
const uintIndices=gl&&gl.getExtension('OES_element_index_uint');
const multiDraw=gl&&gl.getExtension('WEBGL_multi_draw');
function meshBuffer(vertices,stride,buffer=null){
  const count=vertices.length/stride;
  const slots=new Int32Array(1<<Math.ceil(Math.log2(count*2)));
  const mask=slots.length-1, bits=new Int32Array(vertices.buffer,vertices.byteOffset,vertices.length);
  const index=new (count>65535?Uint32Array:Uint16Array)(count);
  let distinct=0;
  // Compact disposable vertex data in place. Preserve the unindexed fallback
  // on WebGL implementations which cannot address large meshes by index.
  const words=count>65535&&!uintIndices?new Int32Array(bits.length):bits;
  for(let i=0,v=0;i<vertices.length;i+=stride,v++){
    let hash=0;
    for(let n=0;n<stride;n++)hash=Math.imul(hash^bits[i+n],16777619);
    let at=(hash^(hash>>>16))&mask;
    while(slots[at]){
      const old=(slots[at]-1)*stride;
      let j=0;
      while(j<stride&&words[old+j]===bits[i+j])j++;
      if(j===stride)break;
      at=(at+1)&mask;
    }
    if(!slots[at]){
      const dst=distinct*stride;
      if(words!==bits||dst!==i)for(let j=0;j<stride;j++)words[dst+j]=bits[i+j];
      slots[at]=++distinct;
    }
    index[v]=slots[at]-1;
  }
  const compact=distinct<=65535;
  const indexed=compact||!!uintIndices;
  const mesh={buffer:buffer||gl.createBuffer(),count,stride:stride*4,
    indices:indexed?gl.createBuffer():null,type:compact?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,unit:compact?2:4};
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
  gl.bufferData(gl.ARRAY_BUFFER,indexed?new Float32Array(words.buffer,words.byteOffset,distinct*stride):vertices,gl.STATIC_DRAW);
  if(indexed){
    const elements=compact&&count>65535?new Uint16Array(index):index;
    if(buffer===staticBuffer&&buffer!=null&&!multiDraw?.multiDrawElementsWEBGL){
      // Keep geometry resident even without multi-draw. Only a short list
      // of visible indices changes when the camera moves.
      mesh.source=elements;
      mesh.visible=new elements.constructor(elements.length);
      mesh.queue={capacity:0,slot:0};
    }else{
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,elements,gl.STATIC_DRAW);
    }
  }
  return mesh;
}
function bindMesh(mesh,layout){
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);
  for(let i=0;i<layout.length;i++){
    gl.vertexAttribPointer(layout[i],Math.min(3,mesh.stride/4-i*3),gl.FLOAT,false,mesh.stride,i*12);
  }
}
function drawMesh(mesh,start=0,count=mesh.count){
  if(mesh.indices)gl.drawElements(gl.TRIANGLES,count,mesh.type,start*mesh.unit);
  else gl.drawArrays(gl.TRIANGLES,start,count);
}
let mapMesh=null,heldMesh=null,observerLoc,cloudLoc,windLoc;

// Reuse storage across frames and rounds. Rotate the write offset to avoid
// overwriting the last two submissions while the GPU is still using them.
const effectQueue={capacity:0,slot:0};
function uploadStream(queue,target,data,stride){
  const count=data.length/stride;
  if(count>queue.capacity){
    queue.capacity=2**Math.ceil(Math.log2(Math.max(1024,count)));
    queue.slot=0;
    gl.bufferData(target,3*queue.capacity*stride*data.BYTES_PER_ELEMENT,gl.STREAM_DRAW);
  }
  const first=queue.slot*queue.capacity;
  gl.bufferSubData(target,first*stride*data.BYTES_PER_ELEMENT,data);
  queue.slot=(queue.slot+1)%3;
  return first;
}
let stream=new Float32Array(65536);
if(gl){
  function shader(type,src){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertexSource));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragmentSource));
  gl.linkProgram(program);
  gl.useProgram(program);
  zoomLoc=gl.getUniformLocation(program,'zoom');
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,grainTexture());
  gl.generateMipmap(gl.TEXTURE_2D);

  uploadSurfaces();
  cloudLoc=gl.getUniformLocation(program,'cloud');
  windLoc=gl.getUniformLocation(program,'wind');
  observerLoc=gl.getUniformLocation(program,'observer');
  coldLoc=gl.getUniformLocation(program,'cold');
  daylightLoc=gl.getUniformLocation(program,'daylight');
  ambientLoc=gl.getUniformLocation(program,'ambient');
  contactTexture=gl.createTexture();
  sunTexture=gl.createTexture();
  gl.uniform1i(gl.getUniformLocation(program,'occlusion'),1);
  gl.uniform1i(gl.getUniformLocation(program,'sun'),2);
  lightLoc=gl.getUniformLocation(program,'viewLight');
  lowCostLoc=gl.getUniformLocation(program,'lowCost');
  motionLoc=gl.getUniformLocation(program,'motion');
  gestureLoc=gl.getUniformLocation(program,'gesture');
  hasStencil=gl.getParameter(gl.STENCIL_BITS)>0;
  actorPoseLoc=gl.getUniformLocation(program,'actorPose');
  actorPassLoc=gl.getUniformLocation(program,'actorPass');
  overlayLoc=gl.getUniformLocation(program,'overlay');
  attributes=['p','c','surface'].map(name=>gl.getAttribLocation(program,name));
  poseAttributes=['lowDelta','walkDelta'].map(name=>gl.getAttribLocation(program,name));
  actorAttributes=attributes.concat(poseAttributes);
  for(const loc of attributes)gl.enableVertexAttribArray(loc);
 staticBuffer=gl.createBuffer();dynamicBuffer=gl.createBuffer();camLoc=gl.getUniformLocation(program,'cam');rotLoc=gl.getUniformLocation(program,'rot');aspLoc=gl.getUniformLocation(program,'asp');gl.enable(gl.DEPTH_TEST);
}else soft=world.getContext('2d');
const gearAttributes=gl?attributes.concat(poseAttributes[0]):null;
let width,height,camera={x:55,y:12,z:65,yaw:-2.75,pitch:-.25};
// Only the defenders change difficulty. All tiers use the same sight lines,
// movement physics, ammunition, damage and health as the regular match.
const skills={
  easy:  {react:1.75,scan:1.45,aim:-.23,head:.45,pause:1.41,strafe:.26,cover:.055,grenade:.23,focus:25,memory:.68},
  normal:{react:1,   scan:1,   aim:0,   head:1,  pause:1,   strafe:.5, cover:.13, grenade:.58,focus:52,memory:1},
  hard:  {react:.79, scan:.84, aim:.07, head:1.4,pause:.82, strafe:.64,cover:.19, grenade:.74,focus:62,memory:1.17},
  elite: {react:.56, scan:.65, aim:.13, head:2,  pause:.66, strafe:.74,cover:.24, grenade:.91,focus:72,memory:1.35}
};
function skillFor(a){return a.team?skills[prefs.difficulty]:skills.normal}
const defaults={difficulty:'normal',sense:100,fov:67,size:6,aimColor:'#b9ffcf',showFps:true,unlocked:true,shadows:true,bob:true,intro:true,quality:'intel'};
const prefs={...defaults},preferenceKey='jantarova-stanica.options.1';
const panel=document.querySelector('#settings');
const qualityModes=['auto','sharp','fast','intel'];
const options=Object.keys(defaults).filter(k=>k!=='quality');
function savePreferences(){
  try{localStorage.setItem(preferenceKey,JSON.stringify(prefs))}
  catch{document.querySelector('#prefsNote').textContent='Browser storage is unavailable. Your settings will reset when you close the game.'}
}
function showValues(){
  for(const name of options){
    const input=document.querySelector('#'+name);
    if(typeof defaults[name]==='boolean')input.checked=prefs[name];
    else input.value=prefs[name];
  }
  for(const key of ['sense','fov','size']){
    document.querySelector('#'+key+'Value').textContent=prefs[key]+({sense:'%',fov:'°',size:' px'})[key];
  }
  for(const value of qualityModes){
    document.querySelector('#'+value).classList.toggle('active',value===prefs.quality);
  }
}
try{
  const saved=JSON.parse(localStorage.getItem(preferenceKey));
  if(saved){
    for(const name of options){
      const input=document.querySelector('#'+name),v=saved[name];
      if(typeof v!==typeof defaults[name])continue;
      if(name==='difficulty'&&!Object.prototype.hasOwnProperty.call(skills,v))continue;
      if(name==='aimColor'&&!/^#[a-f0-9]{6}$/i.test(v))continue;
      if(typeof v==='number'&&(!Number.isFinite(v)||v<+input.min||v>+input.max))continue;
      prefs[name]=v;
    }
    if(qualityModes.includes(saved.quality))prefs.quality=saved.quality;
  }
}catch{}
for(const name of options){
  const input=document.querySelector('#'+name);
  input.oninput=()=>{
    if(name==='difficulty'&&!Object.prototype.hasOwnProperty.call(skills,input.value))return;
    prefs[name]=typeof defaults[name]==='boolean'?input.checked:typeof defaults[name]==='string'?input.value:+input.value;
    showValues();savePreferences();
    redraw=true;
  };
}
document.querySelector('#openPrefs').onclick=()=>panel.showModal();
document.querySelector('#closePrefs').onclick=document.querySelector('#done').onclick=()=>panel.close();
document.querySelector('#restore').onclick=()=>{
  Object.assign(prefs,defaults);resetScaling();
  savePreferences();showValues();resize();
};
showValues();
let fps=0,fpsFrom=null,fpsFrames=0;
// F3 is opt-in. Time one GPU pass at a time and only collect completed queries.
let profiler=null;
function toggleProfiler(){
  if(profiler){
    if(profiler.pending)profiler.ext.deleteQueryEXT(profiler.pending);
    profiler=null;
    return;
  }
  const ext=gl&&gl.getExtension('EXT_disjoint_timer_query');
  profiler={ext:ext?.createQueryEXT?ext:null,pending:null,active:false,phase:0,stage:0,
    gpu:[null,null,null],cpu:[0,0,0,0],count:0,display:[0,0,0,0],last:0,triangles:0,characters:0};
}
function sampleFrame(ms,dt){
  const m=profiler;
  if(m.pending&&m.ext.getQueryObjectEXT(m.pending,m.ext.QUERY_RESULT_AVAILABLE_EXT)){
    if(gl.getParameter(m.ext.GPU_DISJOINT_EXT))m.gpu.fill(null);
    else m.gpu[m.stage]=m.ext.getQueryObjectEXT(m.pending,m.ext.QUERY_RESULT_EXT)/1e6;
    m.ext.deleteQueryEXT(m.pending);
    m.stage=(m.stage+1)%3;
    m.pending=null;
  }
  m.phase++;
  if(!m.pending&&m.stage===2&&(scoped||!player.hp))m.stage=0;
  if(ms-m.last>=600&&m.count){
    m.display=m.cpu.map(v=>v/m.count);
    m.cpu.fill(0);m.last=ms;m.count=0;
  }
  m.count++;
  m.cpu[0]+=dt;
  m.mark=performance.now();
}
function measurePart(part){
  const now=performance.now();
  profiler.cpu[part]+=now-profiler.mark;
  profiler.mark=now;
}
function beginGpu(stage){
  const m=profiler;
  if(!m.ext||m.pending||m.phase%4!==0||m.stage!==stage)return;
  m.pending=m.ext.createQueryEXT();
  if(!m.pending)return;
  m.ext.beginQueryEXT(m.ext.TIME_ELAPSED_EXT,m.pending);
  m.active=true;
}
function endGpu(){
  if(!profiler.active)return;
  profiler.ext.endQueryEXT(profiler.ext.TIME_ELAPSED_EXT);
  profiler.active=false;
}
function timingHud(){
  const m=profiler;
  const x=18,y=Math.max(8,Math.min(height-322,64+H*4*Math.min(2.15,width/420)));
  const ms=v=>v==null?'–':v.toFixed(2)+' ms';
  const lines=[
    ['F3   PERFORMANCE',world.width+' × '+world.height],
    ['Frame time',ms(m.display[0])],
    ['Frame pacing',canRunFree()?'Uncapped':'Browser sync'],
    ['Browser refresh',callbackRate?callbackRate+' Hz':'–'],
    ['CPU   Game and bots',ms(m.display[1])],
    ['CPU   Render setup',ms(m.display[2])],
    ['CPU   Interface',ms(m.display[3])]
  ];
  if(m.ext){
    for(let i=0;i<3;i++)lines.push([['GPU   Map and sky','GPU   Bots + effects','GPU   Weapon'][i],ms(i===2&&(scoped||!player.hp)?null:m.gpu[i])]);
  }else lines.push(['GPU   Timing unavailable','']);
  if(gl)lines.push(['Map triangles',String(m.triangles)],['Visible players',String(m.characters)]);
  lines.push(['Position X / Z',Math.round(camera.x)+' / '+Math.round(camera.z)]);
  rect(x,y,248,lines.length*16+14,'#101c24ed');
  for(let i=0;i<lines.length;i++){
    const [label,value]=lines[i],c=i===0?'#ffcd79':'#e3f2f2';
    txt(label,x+10,y+i*16+17,12,c);
    txt(value,x+237,y+i*16+17,12,c,'right');
  }
}

function measureFPS(now){
  if(fpsFrom===null){fpsFrom=now;return}
  fpsFrames++;
  if(now-fpsFrom>=550){
    fps=Math.round(1000*fpsFrames/(now-fpsFrom));
    fpsFrom=now;fpsFrames=0;
  }
}
function fpsHud(){
  if(!prefs.showFps)return;
  rect(width-105,14,88,25,'#102127de');
  rect(width-105,14,3,25,fps&&fps<35?'#ffab63':'#73e0c1');
  txt((fps||'–')+' FPS',width-28,32,14,'#e1fff6','right');
}
function fieldScale(){
  return prefs.fov===67?1:1/(1.5*Math.tan(prefs.fov*Math.PI/360));
}

let targetScale=1;
const nativeScale=()=>clamp(globalThis.devicePixelRatio||1,1,1.35);
let resolution=nativeScale(),frameCount=0,frameDuration=0,fastFrames=0;
function resetScaling(){
  resolution=nativeScale();
  targetScale=1;
  frameCount=frameDuration=fastFrames=0;
}
function resetTimings(){
  fpsFrom=null;fps=fpsFrames=0;
  frameCount=frameDuration=fastFrames=0;
  if(profiler){
    profiler.last=0;profiler.count=0;
    profiler.cpu.fill(0);profiler.display.fill(0);
  }
}
function resize() {
  width=innerWidth; height=innerHeight;
  const density=typeof devicePixelRatio==='number'?devicePixelRatio:1;
  const scale=prefs.quality==='sharp'?Math.min(1.6,Math.max(1.2,density)):prefs.quality==='fast'?.7:resolution;
  // Scale by pixel budget, independent of OS display scaling and HUD resolution.
  const ratio=prefs.quality==='intel'?Math.min(1,Math.sqrt(921600/(width*height)))*targetScale:Math.min(scale,Math.sqrt((prefs.quality==='sharp'?4200000:2200000)/(width*height)));
  const pixelWidth=Math.round(width*ratio),pixelHeight=Math.round(height*ratio);
  if(world.width!==pixelWidth)world.width=pixelWidth;
  if(world.height!==pixelHeight)world.height=pixelHeight;
  if(!gl)soft.setTransform(world.width/width,0,0,world.height/height,0,0);
  const hudScale=Math.min(2,density);
  if(hud.width!==Math.round(width*hudScale))hud.width=Math.round(width*hudScale);
  if(hud.height!==Math.round(height*hudScale))hud.height=Math.round(height*hudScale);
  ctx.setTransform(hudScale,0,0,hudScale,0,0);
  weaponBitmap=null;
  redraw=true;
}
// Estimate the display interval independently of how many frames the game
// produces. Ignore isolated missed refreshes and long gaps in background tabs.
let refreshMs=1000/60,refreshAt=0,refreshSamples=0;
let callbackRate=0,nextExtraFrame=0;
const refreshWindow=new Float32Array(48);
function sampleRefresh(ms){
  const dt=ms-refreshAt;
  refreshAt=ms;
  // Back off immediately if extra work causes the compositor to miss
  // a refresh. Recovery uses wall time, independent of the frame counter.
  if(dt>refreshMs*1.65&&dt<250)nextExtraFrame=lastRefresh+240;
  if(dt<=0||dt>250)return;
  refreshWindow[refreshSamples++]=dt;
  if(refreshSamples===refreshWindow.length){
    refreshSamples=0;
    let span=0;
    for(const delta of refreshWindow)span+=delta;
    callbackRate=Math.round(1000*refreshWindow.length/span);
    refreshWindow.sort();
    const interval=refreshWindow[12];
    if(interval>0)refreshMs=Math.min(1000/60,interval);
  }
}
function adapt(ms) {
  const intel=prefs.quality==='intel';
  if(!gl||(!intel&&prefs.quality!=='auto')||ms>160||ms<=0)return;
  // A quiet countdown, the death camera and round end must not increase
  // the pixel budget of the next fight. Keep the last working scale.
  if(countdown>0||ending||!player.hp||flight)return;
  frameCount++;
  frameDuration+=ms;
  if(frameDuration<900)return;
  const avg=frameDuration/frameCount;
  frameCount=frameDuration=0;
  const scale=intel?targetScale:resolution;
  const ceiling=intel?1:nativeScale();
  let next=scale;
  if(avg>refreshMs*1.1){
    fastFrames=0;
    next=Math.max(intel?.68:.78,scale*Math.max(.84,Math.sqrt(refreshMs/avg)));
  }else if(avg<=refreshMs*1.015&&scale<ceiling){
    if(++fastFrames>=6){
      next=Math.min(ceiling,scale+.04);
      fastFrames=0;
    }
  }else fastFrames=0;
  if(next===scale)return;
  if(intel)targetScale=next;else resolution=next;
  resize();
}
let weaponBitmap=null,redraw=true;
resize();
onresize=()=>{resize();previewDirty=true};
function view(p){const dx=p[0]-camera.x,dy=p[1]-camera.y,dz=p[2]-camera.z,s=Math.sin(camera.yaw),c=Math.cos(camera.yaw),f=dx*s+dz*c,a=Math.sin(camera.pitch),b=Math.cos(camera.pitch);return [dx*c-dz*s,dy*b-f*a,f*b+dy*a]}
function project(v){return [width/2+v[0]*height*.75*zoom/v[2],height/2-v[1]*height*.75*zoom/v[2]]}
// Test each batch against all four view planes using its true horizontal
// and vertical bounds. This includes tall roof ornaments and low footpaths.
const planes=new Float32Array(24);
function updateFrustum(){
  const s=Math.sin(camera.yaw),c=Math.cos(camera.yaw);
  const v=Math.sin(camera.pitch),h=Math.cos(camera.pitch);
  const vertical=1/(1.5*zoom),horizontal=vertical*width/height;
  const plane=(index,x,y,z)=>{
    const i=index*6;
    planes[i]=x;planes[i+1]=y;planes[i+2]=z;
    planes[i+3]=Math.abs(x);planes[i+4]=Math.abs(y);planes[i+5]=Math.abs(z);
  };
  plane(0,s*h*horizontal+c,v*horizontal,c*h*horizontal-s);
  plane(1,s*h*horizontal-c,v*horizontal,c*h*horizontal+s);
  plane(2,s*(h*vertical-v),v*vertical+h,c*(h*vertical-v));
  plane(3,s*(h*vertical+v),v*vertical-h,c*(h*vertical+v));
}
function inView(x,y,z,w,h,d){
  x-=camera.x;y-=camera.y;z-=camera.z;
  for(let i=0;i<24;i+=6){
    if(planes[i]*x+planes[i+1]*y+planes[i+2]*z+
       planes[i+3]*w+planes[i+4]*h+planes[i+5]*d<-.001)return false;
  }
  return true;
}
// A solid facade casts an occluded region behind it. Reject a box only when
// all of it lies behind one wall, between both side planes and below its roof.
// Raised gates, awnings, crates and other open geometry never hide a batch.
const coverX=new Float64Array(W*H*5),coverZ=new Float64Array(W*H*5);
let nxCover=0,nzCover=0;
function wallPlanes(){
  nxCover=nzCover=0;
  for(const c of crates){
    const roof=c.height-.15-camera.y;
    if(roof<=0)continue;
    const dx=c.x-camera.x,dz=c.z-camera.z,r=1.28;
    if(Math.abs(dx)>r)nxCover=wallEdge(coverX,nxCover,dx-Math.sign(dx)*r,dz-r,dz+r,roof);
    if(Math.abs(dz)>r)nzCover=wallEdge(coverZ,nzCover,dz-Math.sign(dz)*r,dx-r,dx+r,roof);
  }
  for(let i=0;i<blocks.length;i++){
    const b=blocks[i],roof=b.height-.13-camera.y;
    if(roof<=0)continue;
    const x0=b.x*S-camera.x,x1=x0+b.w*S,z0=b.z*S-camera.z,z1=z0+b.d*S;
    if(x0>0||x1<0)nxCover=wallEdge(coverX,nxCover,x0>0?x0:x1,z0,z1,roof);
    if(z0>0||z1<0)nzCover=wallEdge(coverZ,nzCover,z0>0?z0:z1,x0,x1,roof);
  }
}
function wallEdge(out,i,depth,lo,hi,roof){
  const d=Math.abs(depth);
  out[i++]=Math.sign(depth);out[i++]=d+.008;
  out[i++]=(lo+.006)/d;out[i++]=(hi-.006)/d;out[i++]=roof/d;
  return i;
}
function behindWall(planes,end,depth,radius,side,extent,top){
  for(let i=0;i<end;i+=5){
    const near=depth*planes[i]-radius;
    if(near<=planes[i+1]||top>=near*planes[i+4])continue;
    const l=planes[i+2],h=planes[i+3],far=near+2*radius;
    if(side-extent>l*(l>0?far:near)&&side+extent<h*(h>0?near:far))return true;
  }
  return false;
}
function hidden(x,y,z,w,h,d){
  x-=camera.x;z-=camera.z;
  const top=y+h-camera.y;
  return behindWall(coverX,nxCover,x,w,z,d,top)||behindWall(coverZ,nzCover,z,d,x,w,top);
}
// Subdivide by spatial extent without joining coarse and detailed meshes.
// Shorter vertical bounds on facades let a low view skip the upper floors.
function splitBatch(chunk,staticData){
  const list=[];
  const end=chunk.start+chunk.count;
  let minX,minY,minZ,maxX,maxY,maxZ,start;
  function flush(until){
    if(start===undefined)return;
    list.push({first:start,count:until-start,mx:(minX+maxX)*.5,my:(minY+maxY)*.5,mz:(minZ+maxZ)*.5,
      hw:(maxX-minX)*.5,hh:(maxY-minY)*.5,hd:(maxZ-minZ)*.5});
  }
  const relief=chunk.bay?end-chunk.bay.relief:-1;
  const size=chunk.bay?1.63:4.6;
  for(let i=chunk.start;i<end;i+=3){
    const j=i*9;
    const x0=Math.min(staticData[j],staticData[j+9],staticData[j+18]);
    const y0=Math.min(staticData[j+1],staticData[j+10],staticData[j+19]);
    const z0=Math.min(staticData[j+2],staticData[j+11],staticData[j+20]);
    const x1=Math.max(staticData[j],staticData[j+9],staticData[j+18]);
    const y1=Math.max(staticData[j+1],staticData[j+10],staticData[j+19]);
    const z1=Math.max(staticData[j+2],staticData[j+11],staticData[j+20]);
    if(i===chunk.start||i===chunk.start+chunk.coarse||i===relief||
        (i-start>=24&&(x1-minX>4.5||maxX-x0>4.5||z1-minZ>4.5||maxZ-z0>4.5||
                        y1-minY>size||maxY-y0>size))){
      flush(i);
      start=i;minX=x0;maxX=x1;minY=y0;maxY=y1;minZ=z0;maxZ=z1;
    }else{
      minX=Math.min(minX,x0);minY=Math.min(minY,y0);minZ=Math.min(minZ,z0);
      maxX=Math.max(maxX,x1);maxY=Math.max(maxY,y1);maxZ=Math.max(maxZ,z1);
    }
  }
  flush(end);
  chunk.parts=list;
  return list.length;
}
let startsGPU,countsGPU,draws,facadeStart;
function setupBatches(staticData){
  let total=1;
  facadeStart=chunks.find(g=>g.bay)?.start??Infinity;
  for(const g of chunks){
    total+=g.bay?.plain ? 1 : splitBatch(g,staticData);
  }
  startsGPU=new Int32Array(total);
  countsGPU=new Int32Array(total);
}
function enqueue(start,count){
  if(draws){
    const last=draws-1,delta=start-startsGPU[last]-countsGPU[last];
    // Merge consecutive ranges, including tiny gaps on WebGL without multi-draw.
    if(delta===0||(!mapMesh.source&&!multiDraw&&start<facadeStart&&delta>0&&delta<=96)){
      countsGPU[last]+=count+delta;
      return;
    }
  }
  startsGPU[draws]=start;countsGPU[draws++]=count;
}
function collectBatches(limit,reliefRange){
  draws=0;
  for(let i=0;i<drawQueue.length;i++){
    const g=drawQueue[i],distant=g.range>limit;
    if(g.bay?.plain){enqueue(g.start,g.count);continue}
    if(g.bay&&distant){
      if(g.coarse)enqueue(g.start,g.coarse);
      continue;
    }
    const first=g.bay?g.start+g.coarse:g.start;
    const skip=g.bay&&g.range>reliefRange?g.bay.relief:0;
    const end=g.start+(distant?g.coarse:g.count)-skip;
    for(let n=0;n<g.parts.length;n++){
      const p=g.parts[n];
      if(p.first<first)continue;
      if(p.first>=end)break;
      if(inView(p.mx,p.my,p.mz,p.hw,p.hh,p.hd)&&!hidden(p.mx,p.my,p.mz,p.hw,p.hh,p.hd))enqueue(p.first,p.count);
    }
  }
  enqueue(mapMesh.count-3,3);
  mapMesh.changed=true;
  if(multiDraw?.multiDrawElementsWEBGL&&mapMesh.indices){
    for(let i=0;i<draws;i++)startsGPU[i]*=mapMesh.unit;
  }
}
function submitBatches(){
  if(multiDraw?.multiDrawElementsWEBGL&&mapMesh.indices){
    multiDraw.multiDrawElementsWEBGL(gl.TRIANGLES,countsGPU,0,mapMesh.type,startsGPU,0,draws);
  }else if(mapMesh.source){
    if(mapMesh.changed){
      const {source,visible}=mapMesh;
      let end=0;
      for(let i=0;i<draws;i++){
        const start=startsGPU[i],count=countsGPU[i];
        if(count<64){
          for(let j=0;j<count;j++)visible[end+j]=source[start+j];
        }else visible.set(source.subarray(start,start+count),end);
        end+=count;
      }
      mapMesh.firstVisible=uploadStream(mapMesh.queue,gl.ELEMENT_ARRAY_BUFFER,visible.subarray(0,end),1);
      mapMesh.visibleCount=end;
      mapMesh.changed=false;
    }
    drawMesh(mapMesh,mapMesh.firstVisible,mapMesh.visibleCount);
  }else if(multiDraw?.multiDrawArraysWEBGL&&!mapMesh.indices){
    multiDraw.multiDrawArraysWEBGL(gl.TRIANGLES,startsGPU,0,countsGPU,0,draws);
  }else{
    for(let i=0;i<draws;i++)drawMesh(mapMesh,startsGPU[i],countsGPU[i]);
  }
}

function behindFacade(bay){
  // Keep the projecting awnings and balconies when passing a corner.
  if(bay.top!==undefined)return camera.y<=bay.top;
  if(bay.nx===undefined)return false;
  const side=(camera.x-bay.cx)*bay.nx+(camera.z-bay.cz)*bay.nz;
  return bay.plain?side<=0:side<-.85;
}
const drawQueue=[];
const lastView={};
function updateVisibility(){
  const v=lastView;
  if(v.map===mapMesh&&v.x===camera.x&&v.y===camera.y&&v.z===camera.z&&
     v.yaw===camera.yaw&&v.pitch===camera.pitch&&v.zoom===zoom&&v.aspect===width/height&&v.quality===prefs.quality)return;
  v.map=mapMesh;v.x=camera.x;v.y=camera.y;v.z=camera.z;
  v.yaw=camera.yaw;v.pitch=camera.pitch;v.zoom=zoom;v.aspect=width/height;v.quality=prefs.quality;
  updateFrustum();
  const detail=prefs.quality==='fast'?24:prefs.quality==='sharp'?80:prefs.quality==='intel'?23:34;
  const limit=detail*detail*zoom*zoom;
  wallPlanes();
  drawQueue.length=0;
  for(const g of chunks){
    const bay=g.bay;
    if(bay&&behindFacade(bay))continue;
    if(!inView(g.mx,g.my,g.mz,g.hw,g.hh,g.hd))continue;
    const dx=Math.max(0,Math.abs(g.mx-camera.x)-g.hw),dz=Math.max(0,Math.abs(g.mz-camera.z)-g.hd);
    g.range=dx*dx+dz*dz;
    if(bay){
      if(!bay.plain&&!g.coarse&&g.range>limit)continue;
      if(hidden(g.mx,g.my,g.mz,g.hw,g.hh,g.hd))continue;
    }
    drawQueue.push(g);
  }
  // Rasterize near geometry first, so the depth buffer rejects hidden pixels early.
  drawQueue.sort((a,b)=>a.range-b.range);
  const relief=prefs.quality==='sharp'?24:10;
  collectBatches(limit,relief*relief*zoom*zoom);
}
function drawMap(){
  updateVisibility();
  submitBatches();
  for(let i=visibleBots.length-1;i>=0;i--){
    const a=visibleBots[i];
    if(!inView(a.x+.91,.98,a.z+.64,2.12,1.08,1.86)||
       hidden(a.x+.91,.98,a.z+.64,2.12,1.08,1.86))visibleBots.splice(i,1);
  }
}

function draw3D(overlay) {
  if(profiler&&!paused)beginGpu(overlay?2:0);
  gl.viewport(0,0,world.width,world.height);
  gl.clearColor(0,0,0,0);
  gl.clear(overlay?gl.DEPTH_BUFFER_BIT:gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
  if(!overlay){
    gl.uniform1f(coldLoc,harbor?1:0);
    if(harbor){
      gl.uniform3f(daylightLoc,1.245,1.012,.806);
      gl.uniform3f(ambientLoc,.472,.614,.834);
    }else{
      gl.uniform3f(daylightLoc,1.144,1.049,.891);
      gl.uniform3f(ambientLoc,.575,.678,.864);
    }
  }
  gl.uniform1f(zoomLoc,zoom);
  gl.uniform1f(overlayLoc,overlay?1:0);
  gl.uniform1f(lowCostLoc,!prefs.shadows?2:prefs.quality==='fast'||(prefs.quality==='intel'&&targetScale<.91)||(prefs.quality==='auto'&&resolution<.85)?1:0);
  if(overlay)gl.uniform2f(lightLoc,paused||!prefs.shadows?0:weaponShade,paused?0:flash/.065);
  if(!overlay&&smoke){
    gl.uniform4f(cloudLoc,smoke.x,smoke.y,smoke.z,smoke.radius);
    gl.uniform1f(windLoc,age);
  }else gl.uniform4f(cloudLoc,0,0,0,0);
  gl.uniform3f(observerLoc,camera.x,camera.y,camera.z);
  gl.uniform3f(camLoc,camera.x,camera.y,camera.z);
  gl.uniform4f(rotLoc,Math.sin(camera.yaw),Math.cos(camera.yaw),Math.sin(camera.pitch),Math.cos(camera.pitch));
  gl.uniform1f(aspLoc,width/height);
  function bind(buf) {
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    for(let i=0;i<attributes.length;i++)gl.vertexAttribPointer(attributes[i],3,gl.FLOAT,false,36,i*12);
  }
  if(!overlay) {
    bindMesh(mapMesh,attributes);
    drawMap();
    if(profiler&&!paused){
      endGpu();
      profiler.triangles=0;
      for(let i=0;i<draws;i++)profiler.triangles+=countsGPU[i]/3;
      profiler.characters=visibleBots.length;
      beginGpu(1);
    }
  }
  const ownShadow=!overlay&&hasStencil&&prefs.shadows&&started&&!paused&&player.hp&&!lift&&
    (-Math.sin(yaw)*1.09-Math.cos(yaw)*.77<.96||pitch<-.45);
  if(!overlay&&(visibleBots.length||ownShadow)) {
    for(const loc of poseAttributes)gl.enableVertexAttribArray(loc);
    function drawActors(pass){
      gl.uniform1f(actorPassLoc,pass);
      let bound=null;
      for(const bot of visibleBots){
        const mesh=pass===2?bot.shadow:bot.mesh;
        if(mesh!==bound){bound=mesh;bindMesh(bound,actorAttributes)}
        gl.uniform4f(actorPoseLoc,bot.x,bot.z,bot.co,bot.si);
        gl.uniform4f(motionLoc,bot.duck,bot.step,bot.side,bot.lift);
        gl.uniform2f(gestureLoc,bot.sway,bot.kick);
        drawMesh(bound);
      }
    }
    // Project the animated silhouette once on the ground, without layering opacity.
    if(hasStencil&&prefs.shadows){
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.EQUAL,0,255);
      gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.DST_COLOR,gl.ZERO);
      if(ownShadow){
        submitActor(0,null,meshFor(0),player.x,player.z,Math.cos(yaw),Math.sin(yaw),
          crouch,Math.sin(walkPhase)*Math.min(1,Math.hypot(vx,vz)/5),0,0,0,flash/.065);
      }
      drawActors(2);
      if(ownShadow)visibleBots.pop();
      gl.disable(gl.BLEND);
      gl.disable(gl.STENCIL_TEST);
      gl.depthMask(true);
    }
    drawActors(1);
    for(const loc of poseAttributes)gl.disableVertexAttribArray(loc);
    gl.uniform1f(actorPassLoc,0);
    visibleBots.length=0;
  }
  if(overlay&&modelToDraw){
    for(const loc of poseAttributes)gl.enableVertexAttribArray(loc);
    bindMesh(modelToDraw,actorAttributes);
    gl.enable(gl.CULL_FACE);
    drawMesh(modelToDraw);
    gl.disable(gl.CULL_FACE);
    for(const loc of poseAttributes)gl.disableVertexAttribArray(loc);
    if(!heldMesh)gl.uniform1f(actorPassLoc,0);
    modelToDraw=null;
  }
  if(overlay&&heldMesh){
    const gun=heldMesh.stride===52;
    const layout=gun?actorAttributes:gearAttributes;
    gl.enableVertexAttribArray(poseAttributes[0]);
    if(gun)gl.enableVertexAttribArray(poseAttributes[1]);
    bindMesh(heldMesh,layout);
    drawMesh(heldMesh,0,gun&&flash/.065<=.18?heldMesh.rest:heldMesh.count);
    gl.disableVertexAttribArray(poseAttributes[0]);
    if(gun)gl.disableVertexAttribArray(poseAttributes[1]);
    gl.uniform1f(actorPassLoc,0);
    heldMesh=null;
  }
  const opaqueCount=points.length/9;
  if(!overlay&&fires.length)drawFire();
  if(points.length){
    bind(dynamicBuffer);
    let data=points;
    if(!(data instanceof Float32Array)){
      if(stream.length<points.length)stream=new Float32Array(points.length*2);
      stream.set(points);
      data=stream.subarray(0,points.length);
    }
    const first=uploadStream(effectQueue,gl.ARRAY_BUFFER,data,9);
    if(opaqueCount)gl.drawArrays(gl.TRIANGLES,first,opaqueCount);
    if(points.length/9>opaqueCount){
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.uniform1f(windLoc,age);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      gl.drawArrays(gl.TRIANGLES,first+opaqueCount,points.length/9-opaqueCount);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }
  if(profiler)endGpu();
}
function render(overlay=false){
  if(gl){
    draw3D(overlay);
    if(Array.isArray(points))points.length=0;else points=[];
  }else{
    drawCanvas(overlay);
    faces=[];
  }
}
function drawCanvas(overlay){
  const forwardX=Math.sin(camera.yaw),forwardZ=Math.cos(camera.yaw);
  const maxSide=width/(height*1.5*zoom);
  const range=prefs.quality==='sharp'?48:prefs.quality==='fast'?17:28;
  function visible(f) {
    const dx=f.cx-camera.x,dz=f.cz-camera.z;
    const forward=dx*forwardX+dz*forwardZ,side=Math.abs(dx*forwardZ-dz*forwardX);
    if(Math.abs(camera.pitch)>.65)return true;
    return forward>-(f.radius+7)&&side<(forward+f.radius+9)*maxSide+f.radius;
  }
  if(!overlay)soft.clearRect(0,0,width,height);
  const list=[];
  const paintPattern=overlay?soft.createPattern(paintTiles[paintedSkin],'repeat'):null;
  function projectFace(f) {
    const v=f.v.map(view);
    if(v.every(p=>p[2]<.12)||v.every(p=>p[0]>p[2]*width/height*.7/zoom)||v.every(p=>p[0]<-p[2]*width/height*.7/zoom))return;
    const clip=[];
    for(let i=0;i<v.length;i++){
      const a=v[i],b=v[(i+1)%v.length];
      if(a[2]>=.12)clip.push(a);
      if((a[2]>=.12)!==(b[2]>=.12)){
        const t=(.12-a[2])/(b[2]-a[2]);
        clip.push(a.map((n,j)=>n+t*(b[j]-n)));
      }
    }
    if(clip.length>2) {
      f.paint??='rgb('+f.c.map(n=>Math.min(255,n*255|0)).join(',')+')';
      list.push([clip.reduce((s,p)=>s+p[2],0)/clip.length,clip.map(project),f.mat===6&&paintPattern?paintPattern:f.paint]);
    }
  }
  if(!overlay)for(const group of chunks)if(visible(group)) {
    for(const f of group.faces) {
      if(!visible(f)||(f.bay&&behindFacade(f.bay)))continue;
      const dx=camera.x-f.cx,dz=camera.z-f.cz;
      if(!f.bay?.plain&&f.radius<3&&dx*dx+dz*dz>range*range&&f.v[0][1]<5)continue;
      if(!f.bay?.plain&&f.radius<4&&f.v[0][1]<4&&!wallsClear(camera,{x:f.cx+dx*.02,z:f.cz+dz*.02}))continue;
      projectFace(f);
    }
  }
  for(const f of faces)projectFace(f);
  list.sort((a,b)=>b[0]-a[0]);
  for(const [,v,color] of list) {
    soft.beginPath();
    for(const p of v)soft.lineTo(p[0],p[1]);
    soft.closePath();soft.fillStyle=color;soft.fill();
  }
}
const guns=[
  {name:'AK-47',mag:30,dmg:36,gap:.100,kick:.016,reload:2.35,speed:5.25,spread:.0019,pattern:[0,0,-1,-1,1,2,4,5,4,2,-1,-4,-6,-6,-5,-3,0,3,5,6,5,3,1,-2,-4,-4,-3,-1,1,3]},
  {name:'M4-S',mag:20,dmg:32,gap:.094,kick:.011,reload:2.1,speed:5.4,spread:.0014,pattern:[0,0,1,1,2,1,-1,-2,-3,-4,-3,-2,0,1,3,4,3,2,0,-1]},
  {name:'P9',mag:18,dmg:27,gap:.15,kick:.014,reload:1.55,speed:5.95,spread:.0035,semi:true},
  {name:'Desert .50',mag:7,dmg:54,gap:.27,kick:.042,reload:2.15,speed:5.6,spread:.002,semi:true},
  {name:'Vector 7.62',mag:5,dmg:114,gap:1.32,kick:.057,reload:3.1,speed:4.7,spread:.0005,semi:true,scope:true},
  {name:'Lynx-9',mag:32,dmg:21,gap:.066,kick:.009,reload:1.74,speed:5.85,spread:.004,range:20,pattern:[0,1,1,3,4,3,0,-2,-4,-2,0,1]},
  {name:'Buckshot 12',mag:7,dmg:16,gap:.78,kick:.05,reload:2.86,speed:5.1,spread:.049,pellets:9,semi:true,range:12},
  {name:'Falcon DMR',mag:12,dmg:61,gap:.29,kick:.032,reload:2.34,speed:5.05,spread:.0015,scope:true,semi:true},
  {name:'Cobra Auto',mag:22,dmg:18,gap:.083,kick:.013,reload:1.68,speed:5.87,spread:.006,range:16,pattern:[0,-1,-3,-5,-3,1,3,5,4,2]}
];
// The same repeatable paint fields drive the menu swatches and the 3D surfaces.
const skins=[
  {name:'Solar Flare',colors:[0x241322,0xa31c24,0xff5022,0xffd675],rate:1.08,pace:.97,kick:1.10,path:[0,1,3,5,4,0,-3,-5,-3,1,4,2]},
  {name:'Polar Ice',colors:[0x092e58,0x3784a8,0x87edff,0xecffff],rate:.91,pace:1.04,kick:.79,path:[-.4,-1,-2,-1,0,1,2,2,1,0,-1,-1]},
  {name:'Honeycomb',colors:[0x17181c,0x34353a,0xffa51b,0xffde74],rate:1.04,pace:1.02,kick:1.03,path:[.7,1,2,3,2,0,-2,-3,-2,-1,0,1]},
  {name:'Jade',colors:[0x062b32,0x076058,0x36c68b,0xd4f2aa],rate:.94,pace:1.08,kick:.88,path:[-.7,-2,-3,-2,1,2,4,3,1,-1,-3,-2]},
  {name:'Neon Surge',colors:[0x1e0a37,0x6f26ba,0xfa48be,0x46f9ee],rate:1.15,pace:.93,kick:1.22,path:[1,3,5,3,-2,-5,-4,0,3,5,1,-3]},
  {name:'Desert Patrol',colors:[0x362925,0x76513b,0xc6935e,0xffe6ae],rate:.97,pace:1.06,kick:.94,path:[.2,.5,1,2,1,-1,-3,-4,-3,-2,0,1]},
  {name:'Porcelain',colors:[0x082561,0x2353ae,0xa7ccee,0xfffaf0],rate:.88,pace:1.10,kick:.73,path:[-.2,.5,.9,1.3,1,.6,0,-.8,-1.3,-1,-.7,0]},
  {name:'Carbon Fiber',colors:[0x121921,0x344657,0x81949e,0xe6462b],rate:1.01,pace:1,kick:.98,path:[.45,-1,-2,-2,0,3,3,1,-1,-2,0,1]},
  {name:'Coral Reef',colors:[0x0b2843,0x047788,0x3cd7ca,0xff725e],rate:1.11,pace:.95,kick:1.15,path:[-1,-3,-4,-4,-2,2,4,5,3,0,-2,-4]},
  {name:'Violet Haze',colors:[0x251936,0x603a86,0xb56bd6,0xffc7cf],rate:.99,pace:1.01,kick:.96,path:[.3,1,0,-1,-2,1,3,2,0,-2,-3,0]}
];
const tau=Math.PI*2;
const fract=x=>x-Math.floor(x);
const wave=x=>Math.sin(tau*x);
function patternAt(id,x,y){
  const u=fract(x),v=fract(y);
  switch(id){
    case 0:{
      const heat=wave(u+v+.11*wave(v*3)+.052*wave(4*u-2*v)+.02*wave(9*v+u));
      return heat>.87?3:heat>.26?2:heat>-.63?1:0;
    }
    case 1:{
      const a=fract(u*4+v*2),b=fract(4*v);
      return a+b<.84?2+(a>b?1:0):a-b<.25?1:0;
    }
    case 2:{
      const p=u*4,q=v*4;
      const d=(a,b)=>Math.max(a,a*.5+b*1.5);
      const h=Math.min(d(Math.abs(fract(p)-.5),Math.abs(fract(q)-.5)),d(Math.abs(fract(p+.5)-.5),Math.abs(fract(q+.5)-.5)));
      return h>.455?2:h>.424?3:h>.37?1:Math.floor(p+q)%4===1?2:0;
    }
    case 3:{
      const contours=fract(2.4*wave(u)+1.4*wave(v)+.52*wave(2*u+v)+.15*wave(u-4*v));
      return contours<.085?3:contours<.21?2:contours<.58?1:0;
    }
    case 4:{
      const pulse=fract(u*2+v*3+.16*Math.abs(wave(u*2)));
      return pulse<.08?3:pulse<.25?0:pulse<.48?2:pulse<.65?1:0;
    }
    case 5:{
      const f=wave(2*u+v+.1*wave(v*4))+wave(v*3-u)+.48*wave(5*u+6*v)+.22*wave(9*u-v*8);
      return f>.9?0:f>.12?1:f>-.85?2:3;
    }
    case 6:{
      const a=fract(u*3)-.5,b=fract(v*3)-.5;
      const r=Math.hypot(a,b),petal=.29+.13*Math.cos(6*Math.atan2(b,a));
      return r<.07?0:Math.abs(r-petal)<.025?0:r<petal?2:r>.55?1:3;
    }
    case 7:{
      const a=(u+v)*8,b=(u-v)*8;
      if(fract(u-v)<.055)return 3;
      const fiber=(Math.floor(a)+Math.floor(b))%2?fract(a):fract(b);
      return fiber<.14?0:fiber<.55?1:2;
    }
    case 8:{
      const r=fract(5*v+.4*wave(2*u)+.1*wave(5*u+v));
      return r<.14?3:r<.37?0:r<.76?1:2;
    }
    default:{
      const f=wave(u+v+.17*wave(3*v))+.8*wave(2*u-v+.14*wave(2*u+3*v))+.32*wave(5*v-u);
      return f>1.3?3:f>.5?2:f>-.54?1:0;
    }
  }
}
function paintPixels(id,size){
  const pixels=new Uint8ClampedArray(size*size*4);
  const palette=skins[id].colors;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const color=palette[patternAt(id,x/size,y/size)];
    const j=(y*size+x)*4;
    pixels[j]=color>>16;
    pixels[j+1]=(color>>8)&255;
    pixels[j+2]=color&255;
    pixels[j+3]=255;
  }
  return pixels;
}
const paintCache=new Map();
let paintSampler,paintIndex=-1;
function bindPaint(id){
  if(!gl||paintIndex===id)return;
  if(!paintSampler){
    paintSampler=gl.createTexture();
    gl.uniform1i(gl.getUniformLocation(program,'paint'),3);
  }
  if(!paintCache.has(id))paintCache.set(id,paintPixels(id,512));
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D,paintSampler);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(paintCache.get(id).buffer));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  paintIndex=id;
}
let chosenSkin=0,activeSkin=0,previewSlot=0,previewAngle=.32,previewDirty=true;
const skinButtons=[],paintTiles=[];
const preview=document.querySelector('#preview');
function triggerInterval(g,id=activeSkin){
  return g.gap/skins[id].rate;
}
function spray(g,skin,n){
  const p=skin.path;
  const base=g.pattern?.[n%g.mag]||0;
  const side=.54*base+.78*p[n%p.length];
  const climb=skin.kick*(1+.07*p[(n+3)%p.length]);
  return {side,climb};
}
function refreshSkin(){
  warmMenu();
  const blade=previewSlot===2;
  const skin=skins[chosenSkin],gun=guns[selected[blade?0:previewSlot]];
  document.querySelector('#stats').hidden=blade;
  document.querySelector('#hint').textContent=blade
    ?'Drag to rotate. In a match, left-click to slash or right-click to spin.'
    :'Drag to rotate. The selected skin changes the stats of both guns.';
  for(let i=0;i<skinButtons.length;i++){
    const button=skinButtons[i];
    button.classList.toggle('active',i===chosenSkin);
    button.setAttribute('aria-pressed',String(i===chosenSkin));
  }
  document.querySelector('#skinName').textContent=blade?blades[knifeChoice]:skin.name;
  document.querySelector('#weaponName').textContent=blade?'Knife':gun.name;
  document.querySelector('#rate').textContent=Math.round(60/triggerInterval(gun,chosenSkin))+' RPM';
  document.querySelector('#pace').textContent=(gun.speed*skin.pace).toFixed(2)+' m/s';
  const plot=document.querySelector('#spray').getContext('2d');
  plot.clearRect(0,0,122,80);
  plot.fillStyle='#bad0d135';
  plot.fillRect(61,2,1,76);
  let y=75;
  for(let i=0;i<12;i++){
    const shot=spray(gun,skin,i);
    y-=shot.climb*4.15;
    plot.fillStyle=i===0?'#fff':'#ffbb6c';
    plot.beginPath();
    plot.arc(61+shot.side*8,y,2.4,0,tau);
    plot.fill();
  }
  if(started&&!over)document.querySelector('#note').textContent='Your new loadout and skin will take effect next round.';
  previewDirty=redraw=true;
}
function skinMenu(){
  const row=document.querySelector('#skins');
  skins.forEach((skin,i)=>{
    const button=document.createElement('button');
    button.title=skin.name;
    button.setAttribute('aria-label',skin.name);
    const swatch=document.createElement('canvas');
    swatch.width=swatch.height=128;
    const brush=swatch.getContext('2d');
    const image=brush.createImageData(128,128);
    image.data.set(paintPixels(i,128));
    brush.putImageData(image,0,0);
    paintTiles.push(swatch);
    button.append(swatch);
    button.onclick=()=>{chosenSkin=i;refreshSkin()};
    skinButtons.push(button);
    row.append(button);
  });
  let dragX=null;
  preview.onpointerdown=e=>{
    dragX=e.clientX;
    preview.setPointerCapture(e.pointerId);
  };
  preview.onpointermove=e=>{
    if(dragX===null)return;
    previewAngle+=(e.clientX-dragX)*.013;
    dragX=e.clientX;
    previewDirty=redraw=true;
  };
  preview.onlostpointercapture=()=>dragX=null;
  preview.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      previewAngle+=e.key==='ArrowRight'?.2:-.2;
      previewDirty=redraw=true;
    }
  };
  refreshSkin();
}

let burst=0,sinceShot=1,crouch=0,landing=0,walkPhase=0,drawTime=0,scoped=false;
let headHit=false,planName='',reports=[],tracers=[],impacts=[];
function aimError() {
  const g=guns[load[slot].id];
  const running=Math.max(0,Math.hypot(vx,vz)-.7);
  const scatter=g.spread+running**1.5*(g.scope?.006:.0028)+.002*burst;
  return scatter*(1-.08*levels[0])*(1-.39*crouch)+(g.scope&&!scoped?.051:0)+(lift>.01?.095:0)+landing*.12;
}
const selected=[0,2],labels=['You','Maple','Iris','Lynx','Cobalt','Falcon','Delta','Nox','Vega','Atlas'];
let actors=[],player,started=false,paused=true,over=false,round=0,score=[0,0],target,armed=null,armTime=0,defuse=0,clock=0,ending=0,result='',fire=false,trigger=false,slot=0,load=[],reload=0,yaw=Math.PI,pitch=0,vx=0,vz=0,lift=0,vy=0,recoil=0,flash=0,hit=0,hurt=0,kickSide=0,look=false,manual=false,age=0,events=[],spectator,eyeLevel=1.65;
const keys=new Set();
// The flying observer is never part of the match's actors or collision system.
let flight=null;
function flyFrom(actor){
  flight={x:actor.x,y:eye(actor),z:actor.z,yaw:actor===player?yaw:actor.facing,pitch:actor===player?pitch:0};
  spectator=null;
  fire=trigger=scoped=false;
}
function toggleView(){
  if(!flight){flyFrom(spectator);return}
  const ally=actors.find(a=>!a.team&&a.hp);
  if(ally){spectator=ally;flight=null}
}
function turnView(dx,dy){
  if(flight){
    flight.yaw+=dx;
    flight.pitch=clamp(flight.pitch+dy,-1.568,1.568);
  }else if(player.hp){
    yaw+=dx;
    pitch=clamp(pitch+dy,-1.12,1.12);
  }
}
function moveFlight(dt){
  const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
  const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const down=keys.has('KeyC')||keys.has('ControlLeft')||keys.has('ControlRight');
  const rise=Number(keys.has('Space'))-Number(down);
  if(!forward&&!side&&!rise)return;
  const s=Math.sin(flight.yaw),c=Math.cos(flight.yaw);
  const along=forward*Math.cos(flight.pitch);
  const dy=rise+forward*Math.sin(flight.pitch);
  const speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?24:9;
  const step=dt*speed/Math.max(1,Math.hypot(along,side,dy));
  flight.x=clamp(flight.x+step*(s*along+c*side),.25,W*S-.25);
  flight.z=clamp(flight.z+step*(c*along-s*side),.25,H*S-.25);
  flight.y=clamp(flight.y+step*dy,.28,40);
}
function spectatorHud(){
  if(keys.has('Tab'))return;
  const mid=width/2,w=Math.min(width-20,554),y=height-76;
  rect(mid-w/2,y,w,59,'#10232bef');
  rect(mid-w/2,y,3,59,'#ffc06b');
  const ally=actors.some(a=>!a.team&&a.hp);
  const title=flight?'FREE CAMERA   ·   '+flight.y.toFixed(1)+' m':'SPECTATING   ·   '+spectator.name;
  txt(title,mid,y+21,14,'#ffcb83','center');
  const label=flight?'WASD Move · Space Up · Ctrl / C Down · Shift Boost'+(ally?' · F Spectate':''):'F   ·   Free camera';
  ctx.font='600 13px system-ui';ctx.textAlign='center';ctx.fillStyle='#e2f1f1';
  ctx.fillText(label,mid,y+43,w-18);
}

// Pick every start once before shuffling again. The formation fits a single free tile.
const teamStarts=[
  [[6,54,'West Alley'],[14,42,'Market Square'],[22,66,'South Gate'],
   [38,50,'Archway'],[54,58,'East Apartments'],[66,46,'Side Entrance']],
  [[6,58,'West Pier'],[14,46,'Service Road'],[26,62,'Crane'],
   [38,42,'Freight Yard'],[50,58,'Side Warehouse'],[66,54,'East Ramp']]
];
let starts=[],lastStart=-1,startName='';
function formation(){
  if(!starts.length){
    starts=shuffle([0,1,2,3,4,5]);
    if(starts[0]===lastStart)[starts[0],starts[1]]=[starts[1],starts[0]];
  }
  lastStart=starts.shift();
  const [x,z,name]=teamStarts[Number(harbor)][lastStart];
  startName=name;
  const leader={x,z};
  // Look down the most open route towards the objectives.
  let heading=Math.PI,longest=-1;
  for(const angle of [0,-.42,.42,-.9,.9,-1.47,1.47]){
    let depth=1;
    for(;depth<=16;depth++){
      const point={x:x-Math.sin(angle)*depth,z:z-Math.cos(angle)*depth};
      if(!clear(point.x,point.z)||!corridor(leader,point))break;
    }
    const value=depth-4*Math.abs(angle);
    if(value>longest){longest=value;heading=Math.PI+angle}
  }
  const offsets=shuffle([[-1.28,-.85],[1.28,-.85],[-1.25,1.15],[1.25,1.15]]);
  return {heading,positions:[leader,...offsets.map(([dx,dz])=>({x:x+dx,z:z+dz}))]};
}

const upgrades=[
  {key:'KeyZ',label:'Accuracy',effect:'−8% spread'},
  {key:'KeyX',label:'Damage',effect:'+6% damage'},
  {key:'KeyV',label:'Handling',effect:'−9% switch time'}
];
const levels=[0,0,0];
let upgradeTime=0;
function chooseUpgrade(index){
  if(paused||ending||!player.hp||upgradeTime<=0||levels[index]>=5)return;
  levels[index]++;
  upgradeTime=0;
  log(upgrades[index].label+' · Level '+levels[index]+'/5');
}
function responseTime(){return 1-.09*levels[2]}
let countdown=0,goTime=0;
function beginAction(){
  countdown=0;goTime=.8;
  fire=trigger=false;
  log(startName+' · '+planName+' · Site '+target.name);
}
function roundHud(){
  if(ending||keys.has('Tab'))return;
  const x=width/2;
  if(countdown>0){
    const y=Math.max(225,height*.49),w=Math.min(368,width-24),left=x-w/2;
    const pulse=countdown%1;
    rect(left,y-49,w,98,'#10252bf2');
    rect(left,y-49,w,3,'#334d52');
    rect(left,y-49,w*countdown/3,3,'#ffb858');
    ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(left+43,y,26,0,Math.PI*2);ctx.strokeStyle='#40585c';ctx.stroke();
    ctx.beginPath();ctx.arc(left+43,y,26,-Math.PI/2,Math.PI*(2*pulse-.5));ctx.strokeStyle='#ffc06b';ctx.stroke();
    txt(Math.ceil(countdown),left+43,y+9,24+4*pulse,'#fff6dd','center');
    txt('ROUND '+round+'    /    ATTACK SITE '+target.name,left+89,y-20,12,'#ffc06b');
    txt(startName,left+89,y+3,19);
    txt(planName+'   ·   Enter to skip',left+89,y+24,12,'#c7e0da','left',false);
  }else if(goTime>0&&prefs.intro){
    ctx.globalAlpha=Math.min(1,goTime*3);
    const y=height*.5+58;
    rect(x-66,y-23,132,34,'#0d2328db');
    txt('GO TO '+target.name,x,y,17,'#ffcd82','center');
    ctx.globalAlpha=1;
  }
}

function upgradeHud(){
  if(!player.hp||upgradeTime<=0||ending||keys.has('Tab'))return;
  const w=Math.min(456,width-28),left=(width-w)/2,top=height>570?101:91;
  rect(left,top,w,76,'#0c191ef2');
  rect(left,top,w*upgradeTime/10,2,'#ffb65c');
  txt(countdown?'CHOOSE ONE UPGRADE':'CHOOSE ONE UPGRADE   /   '+Math.ceil(upgradeTime)+' s',width/2,top+18,11,'#ffd289','center');
  upgrades.forEach((u,i)=>{
    const x=left+(i+.5)*w/3,full=levels[i]>=5;
    if(i)rect(x-w/6,top+26,1,41,'#526367');
    txt('['+u.key.slice(-1)+']  '+u.label,x,top+39,13,full?'#889395':'#fff','center');
    txt(full?'Max level':u.effect,x,top+54,11,'#c7d7d9','center',false);
    for(let j=0;j<5;j++)rect(x-34+j*14,top+63,11,3,j<levels[i]?'#ffbf6d':'#45565c');
  });
}
const blades=['Dawn','Raven','Breaker'];
let knifeChoice=0,activeKnife=0,slashTime=0,swingSide=1,inspectTime=0;
let equipped=0,toolHint=0,mouseLean=0;
function knifeMenu(){
  const row=document.querySelector('#blades');
  blades.forEach((name,index)=>{
    const button=document.createElement('button');
    button.textContent=name;
    button.classList.toggle('active',index===knifeChoice);
    button.onclick=()=>{
      knifeChoice=index;
      Array.from(row.children).forEach((b,i)=>b.classList.toggle('active',i===index));
      previewSlot=2;
      refreshSkin();
    };
    row.append(button);
  });
}
function itemName(item){
  if(item<2)return guns[load[item].id].name;
  if(item===2)return 'Knife · '+blades[activeKnife];
  return utility[item-3].name;
}
function hasItem(item){
  return item<3||stock[item-3]>0;
}
function equip(item){
  if(paused||ending||!player.hp||item===equipped||!hasItem(item))return;
  equipped=item;
  if(item<2)slot=item;
  reload=flash=kickSide=recoil=burst=slashTime=inspectTime=0;
  fire=trigger=scoped=false;
  drawTime=(item<2?.27:.19)*responseTime();
  player.cd=Math.max(drawTime,load[slot].readyAt-age);
  toolHint=1.35;
}
function cycle(e){
  if(paused||!player.hp||ending||!e.deltaY)return;
  e.preventDefault();
  const step=Math.sign(e.deltaY);
  let next=equipped;
  do next=(next+step+7)%7;while(!hasItem(next));
  equip(next);
}
function useHeldItem(){
  if(drawTime>0||ending||!player.hp)return;
  if(equipped<2){shoot();return}
  if(equipped!==2){useGrenade(equipped);return}
  if(slashTime>0)return;
  inspectTime=0;
  slashTime=.41;
  swingSide*=-1;
  const foes=actors.filter(t=>t.team&&t.hp&&dist(player,t)<1.76&&line(player,t));
  const victim=foes.sort((a,b)=>dist(player,a)-dist(player,b)).find(t=>{
    const angle=Math.atan2(t.x-player.x,t.z-player.z);
    const vertical=Math.atan2(eye(t)-.27-eye(player),dist(player,t));
    return Math.cos(angle-yaw)>.77&&Math.abs(vertical-pitch)<.91;
  });
  if(victim){headHit=false;damage(player,victim,47)}
}
function toolHud(){
  const x=width-208,y=height-76;
  rect(x,y,190,57,'#101d22ef');
  rect(x,y,3,57,'#ffc274');
  const label=equipped<2?itemName(slot)+' · '+skins[activeSkin].name:itemName(equipped);
  txt(label,x+14,y+20,11,'#ffd289','left',true,162);
  if(equipped<2){
    const m=load[slot];
    txt(reload?'Reloading…':m.ammo+' / '+m.stock,width-33,y+46,21,'#fff9e9','right');
    if(reload)rect(x+3,y+54,187*(1-reload/guns[m.id].reload),3,'#8fe7ce');
  }else txt(equipped===2?'LMB Slash · RMB Spin':'Left-click to throw',x+14,y+42,13);
  if(toolHint<=0||!player.hp||keys.has('Tab'))return;
  for(let i=0;i<7;i++){
    const top=y-191+i*26;
    rect(x+31,top,159,24,i===equipped?'#eeb161':'#142125e8');
    const color=i===equipped?'#101b1e':hasItem(i)?'#fff':'#829196';
    txt(String(i+1),x+43,top+17,12,color);
    txt(itemName(i),x+66,top+17,12,color);
  }
}

for(const [group,ids] of [[0,[0,1,5,6,7,4]],[1,[2,3,8]]]){let row=document.querySelector(group?'#pistols':'#rifles');for(const id of ids){const b=document.createElement('button');b.textContent=guns[id].name;b.className=id===selected[group]?'active':'';b.onclick=()=>{selected[group]=id;previewSlot=group;refreshSkin();Array.from(row.children).forEach(n=>n.classList.toggle('active',n===b));if(started&&!over)document.querySelector('#note').textContent='Your new loadout will take effect next round.'};row.append(b)}}
function wallsClear(a,b){const dx=b.x-a.x,dz=b.z-a.z;let x=Math.floor(a.x/S),z=Math.floor(a.z/S),endX=Math.floor(b.x/S),endZ=Math.floor(b.z/S);
 const sx=Math.sign(dx),sz=Math.sign(dz),tx=dx?S/Math.abs(dx):Infinity,tz=dz?S/Math.abs(dz):Infinity;
 let u=dx?((sx>0?x+1:x)*S-a.x)/dx:Infinity,v=dz?((sz>0?z+1:z)*S-a.z)/dz:Infinity;
 while(x!==endX||z!==endZ){if(Math.min(u,v)>=1-1e-10)return !solid(b.x,b.z);if(u<v){x+=sx;u+=tx}else{z+=sz;v+=tz}if(grid[z]?.[x]==='#')return false}return true}
const bodyRadius=.32, crateRadius=1.31;
function clear(x,z) {
  const left=x-bodyRadius,right=x+bodyRadius,near=z-bodyRadius,far=z+bodyRadius;
  if(solid(left,near)||solid(left,far)||solid(right,near)||solid(right,far))return false;
  // A crate and the player's clearance fit entirely in its 4 m cell.
  const b=crateAt[cell(x,z)];
  return !b||Math.abs(x-b.x)>=1.64||Math.abs(z-b.z)>=1.64;
}
function move(a,dx,dz) {
  if(clear(a.x+dx,a.z))a.x+=dx;
  if(clear(a.x,a.z+dz))a.z+=dz;
}
function eye(a) {
  return a===player?eyeLevel+lift:a.y??(1.65-(a.duck||0)*.62);
}
// Intersect both horizontal slabs and test the shot height along the overlap.
function blocked(a,b,h1,h2,padding=0) {
  const dx=b.x-a.x,dz=b.z-a.z,r=crateRadius+padding;
  for(const box of crates) {
    if(Math.min(h1,h2)>box.height)continue;
    const x=box.x-a.x,z=box.z-a.z;
    if(Math.abs(x)>Math.abs(dx)+r||Math.abs(z)>Math.abs(dz)+r)continue;
    const x1=(x-r)/(dx||1e-10),x2=(x+r)/(dx||1e-10);
    const z1=(z-r)/(dz||1e-10),z2=(z+r)/(dz||1e-10);
    const near=Math.max(0,Math.min(x1,x2),Math.min(z1,z2));
    const far=Math.min(1,Math.max(x1,x2),Math.max(z1,z2));
    if(near<=far && h1+(h2-h1)*(h1<h2?near:far)<=box.height)return true;
  }
  return false;
}
function line(a,b,h1=eye(a),h2=eye(b)) {
  return wallsClear(a,b)&&!blocked(a,b,h1,h2);
}
function corridor(a,b) {
  if(blocked(a,b,0,0,.33))return false;
  for(const dx of [-.325,.325]) for(const dz of [-.325,.325]) {
    if(!wallsClear({x:a.x+dx,z:a.z+dz},{x:b.x+dx,z:b.z+dz}))return false;
  }
  return true;
}
// The graph is fixed for the duration of a map. Bots search it sequentially,
// so they can share the A* workspace while keeping independent preferences.
let nodes,neighbors,metric;
const nodeAt=new Int16Array(W*H),crateAt=new Array(W*H);
const pathCost=new Float64Array(W*H),estimate=new Float64Array(W*H);
const previousNode=new Int16Array(W*H),frontier=new Int16Array(W*H),visited=new Uint8Array(W*H);
function buildPaths(){
  metric=nodes.map(a=>Float64Array.from(nodes,b=>dist(a,b)));
  neighbors=nodes.map((a,i)=>{
    const edges=[];
    for(let n=0;n<nodes.length;n++){
      if(metric[i][n]<5.7&&n!==i&&corridor(a,nodes[n]))edges.push(n);
    }
    return edges;
  });
}
function nearestNode(a){
  const local=nodeAt[cell(a.x,a.z)];
  if(local>=0&&corridor(a,nodes[local]))return local;
  let best=-1,range=Infinity;
  for(let i=0;i<nodes.length;i++){
    const dx=a.x-nodes[i].x,dz=a.z-nodes[i].z,d=dx*dx+dz*dz;
    if(d<range&&corridor(a,nodes[i])){best=i;range=d}
  }
  return best;
}
function route(a,b){
  if(corridor(a,b))return [b];
  const start=nearestNode(a),goal=nearestNode(b);
  if(start<0||goal<0)return [];
  const remaining=metric[goal],weights=a.weights;
  // 0.68 is the minimum terrain multiplier assigned in nextRound.
  const scale=weights ? .68 : 1;
  pathCost.fill(Infinity);visited.fill(0);
  pathCost[start]=estimate[start]=0;
  previousNode[start]=-1;
  frontier[0]=start;visited[start]=1;
  let count=1;
  while(count){
    let chosen=0;
    for(let k=1;k<count;k++)if(estimate[frontier[k]]<estimate[frontier[chosen]])chosen=k;
    const i=frontier[chosen];
    if(i===goal)break;
    frontier[chosen]=frontier[--count];
    visited[i]=2;
    const edges=neighbors[i];
    for(let k=0;k<edges.length;k++){
      const n=edges[k];
      if(visited[n]===2)continue;
      const candidate=pathCost[i]+metric[i][n]*(weights?weights[n]:1);
      if(candidate>=pathCost[n])continue;
      pathCost[n]=candidate;
      previousNode[n]=i;
      estimate[n]=candidate+remaining[n]*scale;
      if(!visited[n]){frontier[count++]=n;visited[n]=1}
    }
  }
  if(!Number.isFinite(pathCost[goal]))return [];
  const path=[b];
  for(let n=goal;n>=0;n=previousNode[n])path.push(nodes[n]);
  return path.reverse();
}
const stationBriefing=document.querySelector('#desc').textContent;
const pauseText='Match paused. Adjust your settings or choose your loadout for the next round.';
let mapChoice=false;
function setMap(port) {
  harbor=port;
  grid=port?harborGrid:stationGrid;
  seed=port?9159:7283;
  sites.length=crates.length=blocks.length=0;
  nodes=[];nodeAt.fill(-1);crateAt.fill(null);
  for(let i=0;i<W*H;i++){
    const ch=grid[Math.floor(i/W)][i%W];
    if(ch==='A'||ch==='B')sites.push({...center(i),name:ch});
    if(ch==='l'||ch==='c'){
      crateAt[i]={...center(i),height:ch==='c'?2.64:1.32};
      crates.push(crateAt[i]);
    }else if(ch!=='#'){
      nodeAt[i]=nodes.length;
      nodes.push(center(i));
    }
  }
  buildPaths();
  buildWorld();
  redraw=true;
}
setMap(false);
function chooseMap(port) {
  mapChoice=port;
  document.querySelector('#port').classList.toggle('active',port);
  document.querySelector('#station').classList.toggle('active',!port);
  if(started&&!over){
    document.querySelector('#desc').textContent=harbor===port
      ?pauseText
      :'Switching maps will end this match and start a new one.';
  }else{
    if(harbor!==port)setMap(port);
    document.querySelector('#desc').textContent=port?'Use the side alleys to flank the defenders and plant the bomb at A or B. Win seven rounds to take the match.':stationBriefing;
  }
  document.querySelector('#start').textContent=over||started&&harbor!==port?'New Match →':started?'Resume →':'Play Match →';
}
document.querySelector('#port').onclick=()=>chooseMap(true);
document.querySelector('#station').onclick=()=>chooseMap(false);
for(const value of qualityModes){
  document.querySelector('#'+value).onclick=()=>{
    prefs.quality=value;
    resetScaling();previewDirty=true;
    savePreferences();showValues();resize();
  };
}
const utility=[
  {name:'Frag',key:'G',body:0x485033,band:0xfbb445,fuse:1.61,stock:1},
  {name:'Flashbang',key:'Q',body:0x566570,band:0xbbebff,fuse:1.18,stock:2},
  {name:'Smoke',key:'E',body:0x2d594d,band:0x8effd0,fuse:1.45,stock:1},
  {name:'Incendiary',key:'B',body:0x8e3422,band:0xff8641,fuse:1.7,stock:1}
];
const stock=utility.map(type=>type.stock);
let grenades=[],flashes=[],smoke=null,fires=[],blind=0,damageYaw=0;
function throwGrenade(owner,kind,dir,elevation,speed) {
  grenades.push({owner,kind,x:owner.x,z:owner.z,y:eye(owner)-.09,
    dx:Math.sin(dir)*speed,dz:Math.cos(dir)*speed,dy:elevation,remaining:utility[kind-3].fuse});
}
function useGrenade(kind){
  if(ending||!player.hp||drawTime||reload||!stock[kind-3])return;
  stock[kind-3]--;
  scoped=false;
  if(equipped>=2)equipped=slot;
  trigger=fire=false;
  slashTime=inspectTime=0;
  player.cd=drawTime=.44*responseTime();
  toolHint=1.1;
  throwGrenade(player,kind,yaw,4.4+Math.sin(pitch)*12,15*Math.cos(pitch));
}
// Match the ray segment used by the fog shader. Smoke stops sight, never bullets.
function smokeBlocks(a,b,h1,h2){
  if(!smoke)return false;
  const dx=b.x-a.x,dy=h2-h1,dz=b.z-a.z;
  const x=smoke.x-a.x,y=smoke.y-h1,z=smoke.z-a.z;
  const len=Math.hypot(dx,dy,dz)||.001,mid=(dx*x+dy*y+dz*z)/len;
  const half2=smoke.radius**2-x*x-y*y-z*z+mid*mid;
  if(half2<=0)return false;
  const half=Math.sqrt(half2);
  return Math.min(len,mid+half)-Math.max(0,mid-half)>1.28;
}
function sees(a,b,h1=eye(a),h2=eye(b)){
  return line(a,b,h1,h2)&&!smokeBlocks(a,b,h1,h2);
}
function ignite(g){
  const floor=crates.find(b=>Math.abs(g.x-b.x)<1.36&&Math.abs(g.z-b.z)<1.36);
  const y=(floor?.height||0)+.07;
  const fire={...g,y,life:5,next:0,radius:2.9,flames:[]};
  for(let i=0;i<56;i++){
    const r=2.78*Math.sqrt(i/56),angle=i*2.4;
    const pos={x:g.x+r*Math.sin(angle),z:g.z+r*Math.cos(angle)};
    if(line(fire,pos,y+.06,y+.06)&&!solid(pos.x,pos.z))fire.flames.push(pos);
  }
  fires.push(fire);
}
function inFire(f,a){
  return dist(f,a)<f.radius&&f.y<eye(a)&&line(f,a,f.y+.08,.45);
}
function tickZones(dt){
  if(smoke){
    smoke.life-=dt;
    smoke.radius=3.55*clamp(Math.min((11-smoke.life)*1.8,smoke.life*.73),0,1);
    if(smoke.life<=0)smoke=null;
  }
  for(const f of fires){
    f.life-=dt;f.next-=dt;
    if(smoke&&dist(smoke,f)<smoke.radius&&line(smoke,f)){f.life=0;continue}
    if(f.next>0||f.life<=0)continue;
    f.next+=.27;
    for(const a of actors)if(a.hp&&(a.team!==f.owner.team||a===f.owner)&&inFire(f,a)){
      headHit=false;damage(f.owner,a,9);
    }
  }
  let active=0;
  for(const fire of fires)if(fire.life>0)fires[active++]=fire;
  fires.length=active;
}
function drawZones(){
  if(!gl&&smoke){
    const s=smoke;
    for(let i=0;i<5;i++)cylinderY(s.x,s.y-s.radius+i*.4*s.radius,s.z,
      s.radius*Math.sin(i*Math.PI/5),s.radius*Math.sin((i+1)*Math.PI/5),s.radius*.4,0x939698);
  }
  if(!gl)drawFire();
}
function drawFire(){
  const co=Math.cos(camera.yaw),si=Math.sin(camera.yaw);
  const corners=[[-1,0],[1,0],[1,1],[-1,1]];
  for(const f of fires){
    const fade=clamp(Math.min((5-f.life)*6,f.life*2),0,1);
    for(let i=0;i<f.flames.length;i++){
      const {x,z}=f.flames[i],y=f.y;
      const t=age*9+i*3.47,dx=.105*Math.sin(t);
      const h=fade*(.91+.26*Math.sin(t)+.15*Math.sin(1.71*t)),r=.39*fade;
      const p=(u,v)=>[x+co*u,y+v,z-si*u];
      if(!gl){
        face([p(-r*.64,0),p(r*.64,0),p(r*.35,h*.38),p(dx,h),p(-r*.5,h*.42)],rgb(0xff7621));
        continue;
      }
      const params=[i*.139,fade,0];
      material=26;
      face([p(-r,0),p(r,0),p(r+dx,h),p(-r+dx,h)],params,corners);
      material=27;
      face([[x-.65,y,z-.65],[x+.65,y,z-.65],[x+.65,y,z+.65],[x-.65,y,z+.65]],params,corners);
    }
  }
  material=0;
}

function explode(g) {
  if(g.kind===5){
    smoke={x:g.x,y:Math.max(1.23,g.y+.66),z:g.z,radius:.05,life:11};
    return;
  }
  if(g.kind===6){ignite(g);return}
  flashes.push({...g,life:.29});
  for(const a of actors) {
    if(!a.hp)continue;
    const d=Math.hypot(a.x-g.x,a.z-g.z,eye(a)-g.y);
    if(d>(g.kind===4?14:7)||!line(a,g,eye(a),g.y+.1))continue;
    if(g.kind===4) {
      if(smokeBlocks(a,g,eye(a),g.y))continue;
      const dir=Math.atan2(g.x-a.x,g.z-a.z);
      const facing=Math.cos(dir-(a===player?yaw:a.angle));
      const time=(facing>.25?2.45:.48)*(1-d/16);
      if(a===player)blind=Math.max(blind,time);
      else {a.stun=time;a.foe=null;a.action=0;a.think=time}
    }else if(a.team!==g.owner.team||a===g.owner){
      headHit=false;
      damage(g.owner,a,Math.round((1-d/7)*112));
    }
  }
}
function tickUtility(dt) {
  blind=Math.max(0,blind-dt);
  if(flashes.length)expireEffects(flashes,dt);
  tickZones(dt);
  if(!grenades.length)return;
  for(const g of grenades) {
    g.remaining-=dt;
    const free=(x,z)=>!solid(x,z)&&!crates.some(b=>g.y<b.height+.08&&Math.abs(x-b.x)<1.36&&Math.abs(z-b.z)<1.36);
    if(free(g.x+g.dx*dt,g.z))g.x+=g.dx*dt;
    else g.dx*=-.54;
    if(free(g.x,g.z+g.dz*dt))g.z+=g.dz*dt;
    else g.dz*=-.54;
    const crate=crates.find(b=>Math.abs(g.x-b.x)<1.36&&Math.abs(g.z-b.z)<1.36);
    const floor=(crate?.height||0)+.09;
    g.dy-=17*dt;
    g.y+=g.dy*dt;
    if(g.y<floor){if(g.kind===6)g.remaining=0;g.y=floor;g.dy=Math.abs(g.dy)*.4;g.dx*=.72;g.dz*=.72}
    if(g.remaining<=0)explode(g);
  }
  let active=0;
  for(const g of grenades)if(g.remaining>0)grenades[active++]=g;
  grenades.length=active;
}
function botUtility(a,dt) {
  if(a.stun>0){a.stun-=dt;return true}
  const threat=(fires.length&&fires.find(f=>f.owner.team!==a.team&&dist(f,a)<3.8))||
    (grenades.length&&grenades.find(g=>(g.kind===3||g.kind===6)&&g.owner.team!==a.team&&dist(a,g)<6));
  if(threat){
    if(a.threat!==threat) {
      a.threat=threat;
      const cover=nodes.filter(n=>dist(a,n)<7&&dist(threat,n)>6&&corridor(a,n));
      a.escape=pick(cover);
      if(!a.escape&&threat.flames){
        let best=0;
        for(const n of nodes)if(dist(a,n)<6&&dist(n,threat)>best&&corridor(a,n)){
          best=dist(n,threat);a.escape=n;
        }
      }
    }
    if(a.escape){
      a.action=0;
      navigate(a,a.escape,dt,5.25);
      return true;
    }
  }
  const b=a.foe;
  if(!a.hasFrag||!b?.hp||a.react>0||a.cd>0)return false;
  const d=dist(a,b);
  if(d<9||d>18||!sees(a,b)||actors.some(c=>c.team===a.team&&c.hp&&dist(c,b)<6))return false;
  a.hasFrag=false;
  a.cd=.81;
  throwGrenade(a,3,Math.atan2(b.x-a.x,b.z-a.z),4.3,d/1.26);
  return true;
}
function drawUtility(){
  drawZones();
  for(const g of grenades) {
    box(g.x,g.y-.09,g.z,.18,.18,.18,utility[g.kind-3].body);
    box(g.x,g.y+.05,g.z,.19,.04,.19,utility[g.kind-3].band);
    if(prefs.shadows)quadFloor(g.x+g.y*1.09,g.z+g.y*.77,.23,.19,.058,0x645d54);
  }
  for(const f of flashes){
    const t=1-f.life/.29;
    for(let i=0;i<14;i++){
      const angle=i*2.4,r=t*(1+i%3);
      const size=.03+f.life*.88;
      box(f.x+Math.sin(angle)*r,f.y+t*(i%5)*.57,f.z+Math.cos(angle)*r,size,size,size,
        f.kind===4?0xfefefa:t>.56?0x71665c:i%2?0xff932d:0xffe691);
    }
  }
}
function combatHud() {
  if(!player.hp)return;
  rect(18,height-156,136,80,'#122229cf');
  for(let i=0;i<utility.length;i++){
    const g=utility[i],y=height-141+i*19;
    const c=stock[i]?['#ffde97','#c5edfa','#8effd0','#ff9664'][i]:'#889490';
    txt(g.key+'  '+g.name.toUpperCase(),24,y,11,c);
    txt('×'+stock[i],146,y,11,c,'right');
  }
  if(hurt>0){
    const a=damageYaw-yaw-Math.PI/2;
    ctx.beginPath();
    ctx.strokeStyle='#ff7554';
    ctx.lineWidth=5;
    ctx.arc(width/2,height/2,58,a-.53,a+.53);
    ctx.stroke();
  }
  if(fires.some(f=>inFire(f,player)))txt('GET OUT OF THE FIRE!',width/2,height*.39,17,'#ff9348','center');
  else if(grenades.some(g=>(g.kind===3||g.kind===6)&&dist(g,player)<6))txt('GRENADE!',width/2,height*.39,17,'#ff9348','center');
  if(blind>0)rect(0,0,width,height,'rgba(244,242,219,'+Math.min(.99,blind*1.7)+')');
}
function log(msg){events.unshift({msg,t:4.2});if(events.length>3)events.length=3}
function nextRound() {
  const group=formation();
  upgradeTime=10;countdown=prefs.intro?3:0;goTime=0;
  activeKnife=knifeChoice;
  equipped=slashTime=inspectTime=mouseLean=toolHint=0;
  activeSkin=chosenSkin;
  bindPaint(activeSkin);
  weaponBitmap=null;
  resetTimings();
  age=armTime=weaponShade=0;
  headHit=false;
  grenades.length=flashes.length=fires.length=0;
  smoke=null;blind=0;
  utility.forEach((g,i)=>stock[i]=g.stock);
  round++;
  clock=100; armed=null; defuse=0; ending=0; result='';
  reports.fill(null);tracers.length=impacts.length=0;
  target=pick(sites);
  const left=target===sites[0];
  const lanes=left?[14,30,6,46]:[50,70,42,30];
  const entry=pick([0,1,2,3]);
  const attacks=[
    [0,0,0,1],[0,1,1,2],[0,1,2,3],[1,1,0,3]
  ];
  planName=['Rush','Split push','Wide flank','Mid push'][entry];
  const attackRoutes=shuffle(attacks[entry]);
  const posts=shuffle([0,1,0,1,Math.random()<.5?0:1]);
  const roles=shuffle(['guard','roam','push','flank',pick(['push','guard','roam'])]);
  const defenseLanes=shuffle([6,14,30,50,70]);
  const spawn=shuffle([10,26,38,54,66]);
  const previous=actors;
  actors=labels.map((name,i)=>{
    const team=Number(i>=5),k=i%5,base=sites[posts[k]];
    const role=team?roles[k]:pick(['entry','support','entry']);
    const position=team?{x:spawn[k],z:10}:group.positions[k];
    const facing=team?0:group.heading;
    const lane=team?defenseLanes[k]:lanes[attackRoutes[k-1]??0];
    const checkpoints=nodes.filter(n=>n.z>=34&&n.z<=42&&Math.abs(n.x-lane)<5);
    const post=pick(nodes.filter(n=>dist(n,base)<9&&n.z>=14&&n.z<=26));
    const gun=i===0?selected[0]:pick([0,1,0,1,5]);
    return {...position,name,team,id:i,role,base,post,gun,hp:100,hasFrag:team&&role==='push'&&Math.random()<skills[prefs.difficulty].grenade,stun:0,
      kills:previous[i]?.kills||0,deaths:previous[i]?.deaths||0,
      ammo:guns[gun].mag,cd:i?rand(.15,.55):0,react:0,foe:null,memory:null,seen:0,
      tempo:rand(.88,1.14),think:0,plan:0,path:[],weights:nodes.map(()=>rand(.68,1.52)),
      via:team&&['guard','roam'].includes(role)?null:pick(checkpoints),
      rush:pick(nodes.filter(n=>n.z>=54&&Math.abs(n.x-lane)<9)),
      hold:rand(2,7),delay:entry===0&&!team?0:rand(0,1.35),
      action:0,angle:facing,facing,lastX:position.x,lastZ:position.z,
      run:0,strafe:0,gait:rand(0,tau),kick:0,blast:0,duck:0,tactic:0,
      side:0,shots:0,hide:null,hideTime:0,alert:0
    };
  });
  if(player&&!player.hp)keys.clear();
  flight=null;
  player=actors[0]; spectator=player; yaw=group.heading; pitch=0; eyeLevel=1.65;
  vx=vz=lift=vy=recoil=flash=hurt=hit=reload=kickSide=0;
  burst=crouch=landing=walkPhase=drawTime=0;
  sinceShot=1; scoped=false; zoom=1;
  load=selected.map(id=>({id,readyAt:0,ammo:guns[id].mag,stock:guns[id].mag*4}));
  slot=0; events.length=0; fire=trigger=false;
  if(!countdown)beginAction();
}
function finish(team,msg){if(ending)return;score[team]++;result=msg;ending=3.7;fire=trigger=false}
function damage(a,b,n){b.hp=Math.max(0,b.hp-n);b.alert=1.6;if(b===player){hurt=.32;damageYaw=Math.atan2(a.x-b.x,a.z-b.z)}if(a===player&&a!==b)hit=.17;if(b.hp===0){if(a!==b)a.kills++;b.deaths++;log(a.name+(a===player&&headHit?'  ◎  ':'  ›  ')+b.name);if(b===player)flyFrom(player)}}
function beginReload(){const m=load[slot];if(!reload&&m.stock&&m.ammo<guns[m.id].mag){reload=guns[m.id].reload;scoped=false}}
function shoot() {
  const m=load[slot],g=guns[m.id];
  if(player.cd>0||age+1e-8<m.readyAt||reload||!player.hp)return;
  if(!m.ammo){beginReload();return}
  const interval=triggerInterval(g);
  const residual=fire&&!g.semi&&sinceShot<interval+.035?Math.min(0,player.cd):0;
  m.ammo--; player.cd=interval+residual; m.readyAt=age+player.cd; flash=.065;
  const pellets=g.pellets||1;
  for(let i=0;i<pellets;i++)traceShot(g,i===0);
  const factor=1-.27*crouch;
  const profile=spray(g,skins[activeSkin],burst);
  kickSide=profile.side*.005*factor;
  recoil=Math.min(g.kick*6.4,recoil+g.kick*factor*profile.climb);
  burst++; sinceShot=0;
  if(g.scope&&m.id!==7)scoped=false;
  if(!m.ammo)beginReload();
}
function traceShot(g,first) {
  const radius=Math.sqrt(Math.random())*aimError(),angle=rand(0,2*Math.PI);
  const a=yaw+kickSide+radius*Math.cos(angle),b=pitch+recoil+radius*Math.sin(angle);
  const sx=Math.sin(a),sz=Math.cos(a),slope=Math.tan(b),start=eye(player)+cameraBob();
  let nearest=Infinity,victim=null,power=0;
  for(const t of actors) {
    if(!t.team||!t.hp)continue;
    const dx=t.x-player.x,dz=t.z-player.z,f=dx*sx+dz*sz,side=Math.abs(dx*sz-dz*sx);
    if(f<=0||f>=nearest||side>.36)continue;
    const y=start+slope*f,top=eye(t)+.23;
    if(y<.03||y>top||y>top-.4&&side>.21)continue;
    const point={x:player.x+sx*f,z:player.z+sz*f};
    if(!line(player,point,start,y))continue;
    victim=t; nearest=f;
    headHit=y>top-.4;
    const falloff=g.range?Math.min(1,g.range/f):1;
    power=g.dmg*(1+.06*levels[1])*(headHit?(g.pellets?1.45:3.5):y<.72-t.duck*.4?.74:1)*falloff;
  }
  if(victim)damage(player,victim,Math.round(power));
  else {
    for(let d=.15;d<76;d+=.13) {
      const x=player.x+d*sx,z=player.z+d*sz,y=start+d*slope;
      if(y>4)break;
      const c=crateAt[cell(x,z)];
      if(y<0||solid(x,z)||(c&&y<=c.height&&Math.abs(c.x-x)<1.32&&Math.abs(c.z-z)<1.32)){
        impacts.push({x:x-.14*sx,y:Math.max(.02,y-.14*slope),z:z-.14*sz,life:.45});
        break;
      }
    }
  }
  if(!first)return;
  for(const bot of actors.slice(5)) {
    if(bot.hp&&dist(player,bot)<(g===guns[1]?10:21)&&!bot.foe) {
      bot.memory={x:player.x,z:player.z}; bot.seen=2; bot.alert=1;
    }
  }
}
function navigate(a,goal,dt,speed) {
  if(!goal||dist(a,goal)<.42)return true;
  // Team reports may arrive repeatedly about the same target. Keep the route
  // to that cell and update its endpoint instead of re-planning at every report.
  if(a.destination!==goal&&a.path.length&&a.destination&&
     cell(a.destination.x,a.destination.z)===cell(goal.x,goal.z)&&
     (a.path.length>1?corridor(a.path[a.path.length-2],goal):corridor(a,goal))){
    a.destination=goal;
    a.path[a.path.length-1]=goal;
  }
  // A blocked goal can stay unreachable for many frames. Retry at a
  // short interval, immediately if the target changes.
  if(a.destination===goal&&a.routeFailed&&a.plan>0)return false;
  if(a.destination!==goal||!a.path.length||a.plan<=0) {
    a.destination=goal;
    a.path=route(a,goal);
    a.routeFailed=!a.path.length;
    a.plan=a.routeFailed?.15:rand(1,2.2);
  }
  while(a.path.length>1&&corridor(a,a.path[1]))a.path.shift();
  const next=a.path[0];
  if(!next)return false;
  const r=dist(a,next);
  if(r<.12){a.path.shift();return false}
  const angle=Math.atan2(next.x-a.x,next.z-a.z);
  const step=Math.min(r,speed*dt);
  // Steer to a free shoulder when the next waypoint lies behind a teammate.
  const forwardX=Math.sin(angle),forwardZ=Math.cos(angle);
  for(const other of actors) {
    if(other===a||!other.hp)continue;
    const dx=other.x-a.x,dz=other.z-a.z;
    const along=forwardX*dx+forwardZ*dz,across=forwardZ*dx-forwardX*dz;
    if(along<=0||along>1.3||Math.abs(across)>.72)continue;
    let side=across>0?-1:1;
    if(!clear(a.x+forwardZ*side*.48,a.z-forwardX*side*.48))side=-side;
    move(a,forwardZ*side*step,-forwardX*side*step);
    break;
  }
  if(!a.foe)a.angle=angle;
  move(a,forwardX*step,forwardZ*step);

  return false;
}
function scan(a) {
  const skill=skillFor(a);
  let best=null,priority=48;
  for(const b of actors) {
    if(!b.hp||b.team===a.team)continue;
    const r=dist(a,b);
    const facing=Math.cos(Math.atan2(b.x-a.x,b.z-a.z)-a.angle);
    if(facing<-.32&&r>8&&a.alert<=0)continue;
    const value=r-(a.foe===b?5:0)-(b.action?7:0);
    if(value<priority&&sees(a,b)){priority=value;best=b}
  }
  if(best!==a.foe) {
    a.react=rand(.18,.4)*a.tempo*skill.react;
    a.shots=0; a.tactic=0;
  }
  a.foe=best;
  if(!best)return;
  a.memory={x:best.x,z:best.z};
  a.seen=rand(2,4.7)*skill.memory;
  reports[a.team]={point:a.memory,expires:age+3.6};
}
function botFire(a,enemy) {
  const skill=skillFor(a);
  const d=dist(a,enemy),gun=guns[a.gun];
  const highOnly=!line(a,enemy,eye(a),eye(enemy)-.42);
  const running=enemy===player?Math.hypot(vx,vz)>3.2:!!enemy.side;
  const accuracy=(a.team?.84:.74)-d*.012-(running?.1:0)-(highOnly?.2:0)
    -(a.side?.065:0)+a.duck*.08-(enemy===player&&lift>.1?.15:0);
  const success=Math.random()<clamp(accuracy+skill.aim,.09,.93);
  const head=success&&Math.random()<(highOnly?.19:.065)*skill.head;
  const aimY=eye(enemy)-(head?0:highOnly?.1:.37);
  a.blast=.061;a.kick=1;
  a.ammo--;
  if(!a.shots)a.shots=pick(d>20?[2,3]:[3,4,5]);
  a.cd=--a.shots?gun.gap*a.tempo:rand(.26,.55)*skill.pause;
  if(!a.ammo){a.ammo=gun.mag;a.cd=gun.reload}
  if(success&&line(a,enemy,eye(a),aimY))damage(a,enemy,Math.round(gun.dmg*(head?1.7:rand(.69,.94))));
  const offset=success?0:pick([-1,1])*rand(.48,1);
  tracers.push({from:[a.x,eye(a)-.14,a.z],to:[enemy.x+offset,aimY,enemy.z+offset],life:.065});
}
function fight(a,enemy,dt) {
  const d=dist(a,enemy);
  a.angle=Math.atan2(enemy.x-a.x,enemy.z-a.z);
  a.react-=dt;
  if(a.tactic<=0) {
    const skill=skillFor(a);
    a.tactic=rand(.45,1.3)*Math.sqrt(skill.react);
    a.side=Math.random()<skill.strafe?(Math.random()<.5?1:-1):0;
    a.low=!a.side&&Math.random()<.54&&sees(a,enemy,1.03,eye(enemy));
    if((a.hp<skill.focus||a.cd>1||Math.random()<skill.cover)&&d>6&&!a.action) {
      const hides=nodes.filter(n=>dist(n,a)<6.8&&corridor(a,n)&&!sees(n,enemy));
      a.hide=pick(hides);
      a.hideTime=rand(1.1,2)*Math.sqrt(skill.pause);
    }
  }
  a.duck=clamp(a.duck+(a.low?dt:-dt)*5,0,1);
  if(a.react<=0&&a.cd<=0)botFire(a,enemy);
  if(a.side&&!a.action) {
    const step=a.side*dt*2.5;
    move(a,Math.cos(a.angle)*step,-Math.sin(a.angle)*step);

  }
}
function destination(a,dt) {
  if(armed) {
    if(a.team||dist(a,armed)>8||defuse>0)return armed;
    if(!a.watch)a.watch=pick(nodes.filter(n=>dist(n,armed)<7&&line(n,armed)));
    return a.watch;
  }
  if(a.seen>0&&dist(a,a.memory)>1.3)return a.memory;
  const call=reports[a.team];
  if(call?.expires>age&&a.role!=='guard'&&dist(a,call.point)<29)return call.point;
  if(a.via&&dist(a,a.via)<1.1)a.via=null;
  if(!a.team)return clock<33?target:a.via||target;
  if(clock<49&&a.role!=='guard') {
    if(!a.sweep||dist(a,a.sweep)<1.1) {
      const zones=nodes.filter(n=>n.z>=54&&dist(n,a)>7);
      a.sweep=pick(zones);
    }
    return a.sweep;
  }
  if(a.via)return a.via;
  if(a.role==='flank'&&a.rush) {
    if(dist(a,a.rush)>1)return a.rush;
    a.rush=null;
  }
  if(dist(a,a.post)<.7) {
    a.hold-=dt;
    a.angle+=dt*.95;
    if(a.hold<=0) {
      const patrol=a.role!=='guard'||clock<49;
      a.post=pick(nodes.filter(n=>dist(n,a)>4&&(patrol?dist(n,a)<27:dist(n,a.base)<10)));
      a.hold=rand(.5,patrol?2.3:5.5);
    }
  }
  return a.post;
}
function bot(a,dt) {
  a.cd-=dt;a.think-=dt;a.plan-=dt;a.seen-=dt;a.blast-=dt;
  a.delay-=dt;a.alert-=dt;a.tactic-=dt;a.hideTime-=dt;
  if(botUtility(a,dt))return;
  if(a.think<=0){a.think=rand(.09,.18)*skillFor(a).scan;scan(a)}
  if(a.hide&&a.hideTime>0&&!armed) {
    navigate(a,a.hide,dt,4.7);
    return;
  }
  a.hide=null;
  if(a.foe?.hp&&sees(a,a.foe)) {
    fight(a,a.foe,dt);
    return;
  }
  a.duck=Math.max(0,a.duck-dt*6);
  if(a.delay>0||(!armed&&a.action))return;
  const goal=destination(a,dt);
  const speed=a.role==='guard'?3.55:a.role==='support'?4:4.7;
  navigate(a,goal,dt,speed/a.tempo);
}
// Keep teammates from stacking while they queue at a gate.
function separate() {
  for(const a of actors)if(a!==player&&a.hp&&!a.action) {
    for(const b of actors)if(b.hp&&a!==b){
      const dx=a.x-b.x,dz=a.z-b.z;
      if(dx*dx+dz*dz<.69*.69) {
        const d=Math.sqrt(dx*dx+dz*dz);
        const angle=d?Math.atan2(a.x-b.x,a.z-b.z):a.id*2.4;
        move(a,Math.sin(angle)*(.69-d)*.48,Math.cos(angle)*(.69-d)*.48);
      }
    }
  }
}
function cameraBob(){
  return lift?0:Math.sin(walkPhase*2)*.012*Math.min(1,Math.hypot(vx,vz)/5);
}
function expireEffects(effects,dt){
  let active=0;
  for(let i=0;i<effects.length;i++){
    const e=effects[i];
    e.life-=dt;
    if(e.life>0)effects[active++]=e;
  }
  effects.length=active;
}
function update(dt){
 if(ending){ending-=dt;if(ending<=0){if(Math.max(...score)>=7){over=true;pauseGame();document.querySelector('#desc').textContent=(score[0]>score[1]?'Victory':'Defeat')+' · '+score.join('–');document.querySelector('#start').textContent='New Match →'}else nextRound()}return}
 // Equipment animations also run during the countdown.
 drawTime=Math.max(0,drawTime-dt);
 toolHint=Math.max(0,toolHint-dt);
 inspectTime=Math.max(0,inspectTime-dt);
 mouseLean*=Math.exp(-dt*11);
 if(countdown>0){
   countdown-=dt;
   player.cd=Math.max(0,player.cd-dt);
   if(countdown<=1e-8)beginAction();
   return;
 }
 goTime=Math.max(0,goTime-dt);
 clock-=dt;age+=dt;tickUtility(dt);for(const e of events)e.t-=dt;
 player.cd-=dt;flash=Math.max(0,flash-dt);hurt=Math.max(0,hurt-dt);hit=Math.max(0,hit-dt);
  if(tracers.length)expireEffects(tracers,dt);
  if(impacts.length)expireEffects(impacts,dt);
  upgradeTime=Math.max(0,upgradeTime-dt);
  slashTime=Math.max(0,slashTime-dt);
  sinceShot+=dt;
  const gun=guns[load[slot].id];
  const interval=triggerInterval(gun);
  const recovering=sinceShot>interval+.04||gun.semi;
  recoil*=Math.exp(-dt*(recovering?12/responseTime():1.28));
  kickSide*=Math.exp(-dt*(recovering?12/responseTime():.6));
  if(sinceShot>Math.max(.3,interval+.24))burst=0;
  if(player.hp) {
    const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
    const strafe=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    const low=keys.has('KeyC')||keys.has('ControlLeft')||keys.has('ControlRight');
    crouch=clamp(crouch+(low?5.4:-4.8)*dt,0,1);
    const walk=keys.has('ShiftLeft')||keys.has('ShiftRight');
    const speed=(equipped===2?6.35:equipped>2?5.75:gun.speed*skins[activeSkin].pace)*(1-.66*crouch)*(walk?.49:1)*(scoped?.57:1);
    const scale=speed/Math.max(1,Math.hypot(forward,strafe));
    const dx=(Math.sin(yaw)*forward+Math.cos(yaw)*strafe)*scale;
    const dz=(Math.cos(yaw)*forward-Math.sin(yaw)*strafe)*scale;
    const stopping=dx*vx+dz*vz<0;
    const accel=lift>.01?2:stopping?30:dx||dz?12:18;
    const change=1-Math.exp(-dt*accel);
    vx+=(dx-vx)*change; vz+=(dz-vz)*change;
    const beforeX=player.x,beforeZ=player.z;
    move(player,vx*dt,vz*dt);
    if(beforeX===player.x)vx=0;
    if(beforeZ===player.z)vz=0;
    const wasAirborne=lift>0;
    vy-=dt*18;
    lift=Math.max(0,lift+vy*dt);
    if(!lift) {
      vy=0;
      walkPhase+=Math.hypot(vx,vz)*dt*2.45;
      if(wasAirborne)landing=.24;
    }
    landing=Math.max(0,landing-dt);
    eyeLevel=1.65-.62*crouch*crouch*(3-2*crouch)-.087*Math.sin(landing/.24*Math.PI);
 if(reload){reload-=dt;if(reload<=0){reload=0;let m=load[slot],n=Math.min(m.stock,guns[m.id].mag-m.ammo);m.ammo+=n;m.stock-=n}}
    if(!drawTime){
      if(trigger||(fire&&equipped<2&&!gun.semi))useHeldItem();
      trigger=false;
    }
  }
 for(const a of actors)if(a!==player&&a.hp)bot(a,dt);
 separate();
 for(const a of actors)if(a!==player&&a.hp)animateBot(a,dt);
 if(!armed){for(const a of actors){if(a.team||!a.hp)continue;const s=sites.find(b=>dist(a,b)<3.15);if(s&&!(a.stun>0)&&(a===player?keys.has('KeyF')&&!lift&&!reload&&!fire&&Math.hypot(vx,vz)<.55:!a.foe?.hp)){a.action+=dt;if(a.action>=2.2){for(const ally of actors)ally.action=0;armed=s;armTime=30;log('Bomb planted at '+s.name);break}}else a.action=0}}
 else{armTime-=dt;let defender=actors.find(a=>a.team&&a.hp&&a.stun<=0&&dist(a,armed)<2.9&&!a.foe?.hp);defuse=defender?defuse+dt:0;if(defuse>=4)finish(1,'Round lost · Bomb defused');else if(armTime<=0)finish(0,'Round won · Bomb detonated')}
 if(!actors.some(a=>a.team&&a.hp))finish(0,'Round won · Defenders eliminated');else if(!armed&&!actors.some(a=>!a.team&&a.hp))finish(1,'Round lost · Attackers eliminated');else if(clock<=0&&!armed)finish(1,'Round lost · Time ran out')}
// Articulated torso, limbs and equipment in the character's local space.
// The vertex shader blends the standing, crouching and walking poses continuously.
const poses=new Map(),visibleBots=[];
// A draw record contains numbers and shared meshes only, never a round's actors.
const drawRecords=labels.map(()=>({}));
function submitActor(id,mesh,shadow,x,z,co,si,duck,step,side,lift,sway,kick){
  const record=drawRecords[id];
  record.mesh=mesh;record.shadow=shadow;record.x=x;record.z=z;
  record.co=co;record.si=si;record.duck=duck;record.step=step;
  record.side=side;record.lift=lift;record.sway=sway;record.kick=kick;
  visibleBots.push(record);
}
function animateBot(a,dt){
  const dx=a.x-a.lastX,dz=a.z-a.lastZ;
  const travel=Math.hypot(dx,dz);
  a.lastX=a.x;a.lastZ=a.z;
  const delta=a.angle-a.facing;
  a.facing+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*15));
  a.gait+=travel*3.65;
  const damping=1-Math.exp(-dt*12);
  const speedScale=1/Math.max(.0001,travel,dt*3.7);
  const forward=(Math.sin(a.facing)*dx+Math.cos(a.facing)*dz)*speedScale;
  const side=(Math.cos(a.facing)*dx-Math.sin(a.facing)*dz)*speedScale;
  a.run+=(forward-a.run)*damping;
  a.strafe+=(side-a.strafe)*damping;
  a.kick=Math.max(0,a.kick-dt*7);
}
function meshFor(team,detail=false) {
  const key=team+(detail?2:0);
  if(poses.has(key))return poses.get(key);
  const saved=points;
  function pose(stride,duck){
    points=[];
    makeModel(team,stride,duck,detail);
    return points;
  }
  const stand=pose(0,0),low=pose(0,1),step=pose(1,0);
  if(stand.length!==low.length||stand.length!==step.length)throw Error('Character poses have mismatched vertex counts');
  const interleaved=new Float32Array(stand.length/9*15);
  for(let i=0,j=0;i<stand.length;i+=9,j+=15){
    for(let k=0;k<9;k++)interleaved[j+k]=stand[i+k];
    for(let k=0;k<3;k++){
      interleaved[j+9+k]=low[i+k]-stand[i+k];
      interleaved[j+12+k]=step[i+k]-stand[i+k];
    }
  }
  const mesh=meshBuffer(interleaved,15);
  points=saved;
  poses.set(key,mesh);
  return mesh;
}
function model(a){
  const dx=a.x-camera.x,dz=a.z-camera.z;
  const forward=dx*Math.sin(camera.yaw)+dz*Math.cos(camera.yaw);
  if(!flight&&forward< -3)return;
  const co=Math.cos(a.facing),si=Math.sin(a.facing);
  const swing=Math.sin(a.gait);
  const step=swing*a.run;
  if(gl){
    const lift=Math.cos(a.gait)*Math.hypot(a.run,a.strafe);
    const sway=.013*Math.sin(age*3.8+a.id)+.027*Math.abs(lift);
    const shadow=meshFor(a.team);
    // Keep fine gear while scoped. Shadows only need the outline.
    const near=dx*dx+dz*dz+(camera.y-1)**2<(7.5*zoom)**2;
    submitActor(a.id,near?meshFor(a.team,true):shadow,shadow,a.x,a.z,co,si,a.duck,step,
      swing*a.strafe,lift,sway,a.kick);
  }else if(flight||wallsClear(camera,a)){
    const stride=Math.round(step*3),duck=Math.round(a.duck*3);
    const key=[a.team,stride,duck].join('/');
    if(!poses.has(key)){
      const saved=faces;faces=[];
      makeModel(a.team,stride/3,duck/3);
      poses.set(key,faces);
      faces=saved;
    }
    for(const f of poses.get(key))faces.push({c:f.c,v:f.v.map(([x,y,z])=>[a.x+x*co+z*si,y,a.z-x*si+z*co])});
  }
  if(a.blast>0)box(a.x+.14*co+.93*si,eye(a)-.28,a.z-.14*si+.93*co,.126,.112,.14,0xffd57a);
}
// Cross-sections are baked in the three poses once. Packed normals use the
// two UV slots. Cloth UVs are derived from the rest pose in the vertex shader.
function makeModel(team,stride,duck,detail=false) {
  const cloth=team?0xc55934:0x237387,clothLight=team?0xea8646:0x41949b;
  const pants=team?0x685346:0x334657,helmet=team?0xbd8356:0x39536a;
  const armor=team?0x53463d:0x2d4556,gear=team?0x80614c:0x475f69;
  const web=team?0x9d7759:0x577782,trim=team?0xff9a34:0x48e8e4;
  const rubber=0x19232d,black=0x111921,steel=0x556772,edge=0x8c9da1;
  const down=.62*duck,eye=1.65-down,sy=1.36-down;
  function panel(v,n,col,mat=0) {
    if(!gl){
      const a=n[0];
      face(v,rgb(col,.86+.22*a[1]-.15*a[0]));
      return;
    }
    const red=(col>>16)/255,green=(col>>8&255)/255,blue=(col&255)/255;
    for(let i=2;i<v.length;i++){
      for(const j of [0,i-1,i]){
        const [x,y,z]=v[j],[nx,ny,nz]=n[j];
        const div=Math.abs(nx)+Math.abs(ny)+Math.abs(nz)||1;
        const u=nz<0?(1-Math.abs(ny)/div)*(nx<0?-1:1):nx/div;
        const t=nz<0?(1-Math.abs(nx)/div)*(ny<0?-1:1):ny/div;
        points.push(x,y,z,red,green,blue,u,t,mat);
      }
    }
  }
  function flat(v,n,col,mat){panel(v,v.map(()=>n),col,mat)}
  // Radii along a bone. A rounded rectangular profile fits fabric over
  // hard plates. Neighbouring loops share their normals, including folds.
  function part(a,b,profile,col,mat=16,segments=8,power=1,caps=0){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
    const len=Math.hypot(dx,dy,dz)||1,perp=Math.hypot(dy,dz)||1;
    const axis=[dx/len,dy/len,dz/len];
    const axisX=[perp/len,-dy*dx/(len*perp),-dz*dx/(len*perp)];
    const axisZ=[0,-dz/perp,dy/perp];
    const count=detail?segments:Math.min(segments,6);
    const curve=x=>Math.sign(x)*Math.pow(Math.abs(x),power);
    let last,previous;
    for(let index=0;index<profile.length;index++){
      const [t,w,d=w]=profile[index],v=[],n=[];
      const lo=profile[Math.max(index-1,0)],hi=profile[Math.min(index+1,profile.length-1)];
      const dh=(hi[0]-lo[0])*len;
      for(let i=0;i<count;i++){
        const angle=i*tau/count,l=Math.sin(angle),h=Math.cos(angle);
        const x=curve(l),z=curve(h);
        const u=Math.sign(l)*Math.pow(Math.abs(l),2-power),r=Math.sign(h)*Math.pow(Math.abs(h),2-power)*w/d;
        const slope=(u*x*(lo[1]-hi[1])+r*z*((lo[2]??lo[1])-(hi[2]??hi[1])))/dh;
        v.push(a.map((p,j)=>p+axis[j]*len*t+axisX[j]*w*x+axisZ[j]*d*z));
        n.push(axis.map((p,j)=>axisX[j]*u+axisZ[j]*r+p*slope));
      }
      if(last){
        for(let i=0;i<count;i++){
          const j=(i+1)%count;
          panel([last[i],last[j],v[j],v[i]],[previous[i],previous[j],n[j],n[i]],col,mat);
        }
      }else if(caps&1)flat(v,axis.map(p=>-p),col,mat);
      last=v;previous=n;
    }
    if(caps&2)flat(last,axis,col,mat);
  }
  function band(a,b,w,d,col,mat=0,steps=8,caps=0){
    part(a,b,[[0,w,d],[1,w,d]],col,mat,steps,.76,caps);
  }
  function plate(x,y,z,w,h,d,col,mat=0,lean=0){
    const v=[];
    for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1]){
      v.push([x+i*w*.5,y+j*h*.5,z+k*d*.5+j*lean*.5]);
    }
    for(const s of [0,1]){
      const t=2*s-1;
      flat([v[s],v[s+2],v[s+6],v[s+4]],[0,-t*lean/h,t],col,mat);
      flat([v[s*4],v[s*4+1],v[s*4+3],v[s*4+2]],[t,0,0],col,mat);
      flat([v[s*2],v[s*2+1],v[s*2+5],v[s*2+4]],[0,t,0],col,mat);
    }
  }
  for(const s of [-1,1]){
    const x=s*(.166+.048*duck);
    const foot=s*stride*.23-s*.104-.035*duck;
    const ankle=[x,.13,foot];
    const knee=[x*1.08,.46-.14*duck-.024*s,.044+foot*.54+.24*duck];
    const hip=[s*.123,.858-down*.84,-.067-.091*duck];
    part(ankle,knee,detail?[[0,.079],[.26,.105],[.32,.095],[.59,.111],[.82,.095],[1.14,.097]]:[[0,.084],[1.11,.105]],pants);
    part(knee,hip,detail?[[-.1,.089],[.14,.114],[.21,.105],[.6,.139],[.88,.141],[1.12,.117]]:[[-.12,.1],[1.12,.142]],pants);
    part([x,.011,foot+.035],[x,.175,foot+.035],detail?[[0,.096,.177],[.26,.101,.183],[.57,.097,.171],[.9,.091,.109],[1.25,.091,.099]]:[[0,.104,.18],[1.25,.087,.116]],rubber,0,8,.61,3);
    const [kx,ky,kz]=knee;
    if(detail){
      band([x,.006,foot+.039],[x,.047,foot+.039],.104,.187,black,0,8,1);
      for(let j=0;j<3;j++)plate(x,.107+j*.025,foot+.188-j*.029,.099,.009,.035,armor,0,-.013);
      band([x,.174,foot],[x,.21,foot],.104,.109,black);
      band([kx,ky-.048,kz],[kx,ky+.035,kz],.108,.11,rubber);
      part([kx,ky-.102,kz+.075],[kx,ky+.107,kz+.079],
        [[0,.055,.032],[.23,.084,.057],[.74,.083,.061],[1,.064,.03]],armor,0,8,.61,3);
      plate(kx,ky+.012,kz+.136,.103,.069,.019,gear);
      const thighZ=(hip[2]+kz)*.5;
      plate(x*1.46,ky+.178-.108*duck,thighZ,.086,.181,.177,armor,16,-.024);
      plate(x*1.5,ky+.222-.108*duck,thighZ,.092,.057,.183,gear,16,-.009);
      plate(x*1.764,ky+.175-.108*duck,thighZ,.012,.07,.041,black);
    }else plate(kx,ky,kz+.093,.144,.152,.068,armor);
  }
  const waist=.898-down*.85;
  part([0,waist-.131,-.073-.085*duck],[0,sy+.101,.045],
    detail?[[0,.174,.111],[.14,.237,.157],[.43,.216,.151],[.82,.292,.169],[.94,.27,.15],[1,.16,.118]]:
      [[0,.196,.146],[.85,.29,.17],[1,.167,.124]],cloth,16,10,.79,3);
  band([0,waist-.075,-.061-.075*duck],[0,waist+.024,-.054-.05*duck],.244,.18,rubber,0,10,3);
  part([0,sy-.406,-.042],[0,sy+.082,.028],
    detail?[[0,.196,.161],[.14,.221,.197],[.64,.257,.197],[.86,.239,.181],[1,.157,.145]]:
      [[0,.221,.167],[.79,.255,.195],[1,.179,.149]],armor,16,10,.64,3);
  part([0,sy-.367,-.192],[0,sy+.009,-.151],
    detail?[[0,.152,.073],[.114,.193,.111],[.76,.188,.113],[1,.148,.085]]:
      [[0,.184,.101],[1,.169,.108]],gear,16,8,.53,3);
  plate(0,sy-.103,detail?-.29:-.27,.219,.049,.015,trim);
  if(detail){
    plate(0,waist-.023,.128-.06*duck,.102,.069,.022,steel);
    plate(0,sy-.102,-.263,.283,.1,.041,rubber,16,.014);
    plate(0,sy-.227,-.295,.255,.129,.054,armor,16,.012);
    for(let i=0;i<3;i++)plate(0,sy-.267+i*.036,-.32,.252,.016,.013,gear,16);
    for(let j=-1;j<=1;j++){
      plate(j*.124,sy-.285,.187-Math.abs(j)*.013,.111,.163,.089,gear,16,.026);
      plate(j*.124,sy-.237,.213-Math.abs(j)*.013,.116,.073,.065,web,16,.02);
      plate(j*.124,sy-.266,.239-Math.abs(j)*.013,.024,.088,.017,rubber,0,.013);
      plate(j*.124,sy-.277,.249-Math.abs(j)*.013,.039,.037,.014,steel);
      plate(j*.055,sy-.103,-.301,.013,.05,.009,black,0,.014);
    }
    plate(-.214,sy-.122,-.169,.077,.208,.088,rubber,16);
    band([-.22,sy-.032,-.179],[-.227,sy+.177,-.187],.009,.009,black,0,5);
    plate(.113,sy-.136,.2,.103,.056,.018,trim);
  }
  for(const s of [-1,1]){
    if(detail){
      plate(.158*s,sy-.053,.184,.068,.207,.04,gear,16,.015);
      plate(.158*s,sy-.071,.211,.075,.037,.021,steel);
      plate(.143*s,sy+.049,.014,.072,.043,.336,gear,16);
      plate(.152*s,sy-.219,-.288,.035,.231,.031,rubber,16,.029);
      plate(.152*s,sy-.199,-.307,.043,.039,.014,web);
      plate(.244*s,waist-.021,-.024,.084,.155,.137,gear,16);
      plate(.249*s,waist+.024,-.022,.088,.055,.146,armor,16);
    }
    const shoulder=[s*.242,sy-.006,s*.044+.052];
    const elbow=[s*.341,sy-.238,s<0?.255:.184];
    const hand=s<0?[.068,sy-.035,.584]:[.126,sy-.065,.298];
    const along=(a,b,t)=>a.map((p,i)=>p+t*(b[i]-p));
    part(shoulder,elbow,detail?[[-.27,.064],[-.08,.114],[.19,.126],[.55,.105],[.66,.111],[.83,.083],[1.15,.082]]:
      [[-.22,.085],[.14,.124],[1.15,.087]],cloth,16,8,1,3);
    band(along(shoulder,elbow,.27),along(shoulder,elbow,.47),.134,.131,trim,16);
    part(elbow,hand,detail?[[-.105,.074],[.23,.099],[.66,.08],[.72,.085],[.89,.063],[1,.058]]:
      [[-.12,.087],[1,.067]],cloth,16,8,1,1);
    part(hand,[.12,sy+.006,hand[2]+.057],detail?[[-.65,.054],[.28,.074],[1.1,.054]]:[[-.5,.063],[1.2,.06]],rubber,16,8,.69,3);
    if(detail){
      band(along(elbow,hand,.737),along(elbow,hand,.952),.081,.077,armor,0,8,3);
      band(along(elbow,hand,.858),along(elbow,hand,.944),.084,.078,rubber);
      band(shoulder,along(shoulder,elbow,.22),.129,.129,gear,16);
      plate(s*.375,sy-.072,shoulder[2]+.041,.023,.082,.084,armor);
      plate(s*.388,sy-.067,shoulder[2]+.042,.006,.02,.055,trim);
      for(let i=0;i<3;i++)plate(hand[0]+.043,hand[1]+.016,hand[2]+.006+i*.024,.077,.065,.019,armor,16);
    }
  }
  // Neck guard, face mask and a curved wraparound lens.
  const hx=.041,hz=.096;
  part([.013,sy+.011,.042],[hx,eye-.091,hz],
    [[0,.145,.12],[.36,.18,.148],[1,.128,.116]],team?0xb45531:armor,16,10);
  part([hx,eye-.156,hz+.012],[hx,eye+.09,hz],
    [[0,.087,.105],[.29,.125,.146],[.69,.144,.145],[1,.141,.136]],rubber,16,12,.85,1);
  part([hx,eye+.022,hz-.017],[hx,eye+.195,hz-.022],
    detail?[[0,.171,.187],[.28,.173,.188],[.6,.15,.166],[.86,.105,.122],[1,.047,.074]]:
      [[0,.172,.181],[.54,.154,.172],[1,.089,.092]],helmet,16,12,.9,3);
  band([hx,eye+.018,hz-.017],[hx,eye+.048,hz-.017],.176,.188,black,0,12);
  function visor(r,d,height,col,mat){
    const count=detail?12:4;
    let last;
    for(let j=0;j<=count;j++){
      const a=(2*j/count-1)*1.23,s=Math.sin(a),c=Math.cos(a);
      const x=hx+r*s,z=hz+d*c+.027;
      const t=height*(1-.23*s*s),y=eye-.009+.012*s*s;
      const v=[[x,y-t+(a===0?.017:0),z-.004],[x,y+t,z]];
      const n=[[s,-.36,c],[s,.37,c]];
      if(detail&&mat===11){
        v.splice(1,0,[x,y+t*.15,z+.002],[x,y+t*.59,z+.001]);
        n.splice(1,0,[s,.011,c],[s,.23,c]);
      }
      if(last)for(let k=1;k<v.length;k++){
        panel([last.v[k-1],v[k-1],v[k],last.v[k]],[last.n[k-1],n[k-1],n[k],last.n[k]],col,mat);
      }
      last={v,n};
    }
  }
  visor(.172,.159,.059,black,0);
  visor(.169,.171,.037,team?0xfe8420:0x1dadd3,11);
  for(const s of [-1,1]){
    const x=hx+s*.15;
    band([x,eye-.083,hz-.023],[x,eye+.035,hz-.018],.052,.074,armor,0,8,3);
    if(detail){
      plate(x+s*.014,eye+.045,hz-.023,.027,.093,.125,black);
      plate(x+s*.038,eye-.024,hz-.022,.033,.098,.082,gear);
      plate(x+s*.056,eye-.014,hz-.023,.007,.026,.057,rubber);
      plate(hx+s*.132,eye+.091,hz-.054,.041,.046,.128,armor,16);
      plate(hx+s*.154,eye+.092,hz-.051,.008,.014,.081,trim);
    }
  }
  if(detail){
    if(team){
      band([hx,eye+.051,hz-.017],[hx,eye+.092,hz-.018],.174,.19,cloth,16,12);
      plate(hx,eye+.074,hz+.178,.076,.036,.012,black);
      plate(hx,eye+.076,hz+.186,.05,.009,.006,trim);
    }else{
      plate(hx,eye+.105,hz+.154,.104,.081,.047,black,0,-.035);
      plate(hx,eye+.099,hz+.181,.068,.042,.023,steel,4,-.014);
      plate(hx,eye+.105,hz+.195,.039,.022,.008,rubber);
    }
    part([hx,eye-.146,hz+.111],[hx,eye-.044,hz+.129],
      [[0,.044,.035],[.45,.094,.057],[1,.077,.049]],armor,0,8,.69,3);
    for(let i=-1;i<=1;i++)plate(hx,eye-.093+.021*i,hz+.175+.004*i,.094-.014*Math.abs(i),.01,.012,black);
    band([hx-.18,eye-.036,hz],[hx-.145,eye-.109,hz+.106],.01,.01,black,0,5);
    band([hx-.145,eye-.109,hz+.106],[hx-.075,eye-.124,hz+.161],.011,.011,black,0,5);
    plate(hx-.072,eye-.119,hz+.161,.04,.033,.031,black);
  }
  // Buttstock against the shoulder, trigger and support hand below the rail.
  const gy=sy+.034,gx=.132;
  plate(gx,gy,.372,.088,.112,.344,rubber,4);
  plate(gx,gy-.021,.178,.098,.114,.169,black);
  plate(gx,gy-.128,.439,.069,.164,.099,steel,4,-.039);
  plate(gx,gy,.613,.083,.084,.233,team?0xa35b35:gear,4);
  band([gx,gy,.687],[gx,gy,.928],.022,.022,black,4,8,2);
  if(detail){
    plate(gx,gy-.088,.316,.065,.126,.069,black,0,.035);
    plate(gx,gy+.06,.466,.054,.022,.442,steel,4);
    band([gx,gy+.095,.352],[gx,gy+.095,.471],.044,.044,black,4,8,3);
    band([gx,gy+.095,.471],[gx,gy+.095,.476],.031,.031,0x457785,4,8,2);
    plate(gx,gy+.042,.721,.021,.104,.037,rubber);
    band([gx,gy,.833],[gx,gy,.912],.036,.036,steel,4,8,3);
    for(let i=0;i<5;i++)plate(gx,gy+.031,.566+i*.032,.089,.036,.014,black);
    for(let i=0;i<3;i++)plate(gx,gy-.103-i*.038,.435+i*.009,.072,.012,.102,black);
    plate(gx+.047,gy+.012,.413,.014,.029,.109,steel);
    plate(gx-.046,gy+.009,.345,.013,.018,.104,edge);
  }
}

function rect(x,y,w,h,fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}
function txt(str,x,y,size=14,color='#fff9e9',align='left',bold=true,maxWidth){ctx.font=(bold?'700 ':'500 ')+size+'px system-ui';ctx.textAlign=align;ctx.fillStyle=color;if(maxWidth)ctx.fillText(str,x,y,maxWidth);else ctx.fillText(str,x,y)}
// The first-person model uses its own projection and depth pass.
function tube(x,y,z,r,length,metal,sides=12) {
  const ring=(i,depth)=>[x+r*Math.cos(i*2*Math.PI/sides),y+r*Math.sin(i*2*Math.PI/sides),depth];
  for(let i=0;i<sides;i++) {
    const k=.74+.37*Math.sin((i+.5)*2*Math.PI/sides);
    face([ring(i,z),ring(i+1,z),ring(i+1,z+length),ring(i,z+length)],rgb(metal,k),
         material===16?[[i*.021,0],[(i+1)*.021,0],[(i+1)*.021,length],[i*.021,length]]:null);
  }
  face(Array.from({length:sides},(_,i)=>ring(i,z)),rgb(metal,.55));
}
// Sweep rounded cross-sections along the weapon. Each section gives its
// longitudinal position, vertical centre, half width and half height.
function shell(sections,roundness=.55,metal=null) {
  const count=gl?24:12;
  const power=(n,e)=>Math.sign(n)*Math.abs(n)**e;
  const rings=sections.map(([z,y,w,h])=>Array.from({length:count},(_,i)=>{
    const a=tau*i/count,c=Math.cos(a),s=Math.sin(a);
    const x=w*power(c,roundness),v=y+h*power(s,roundness);
    const nx=power(c,2-roundness)/w,ny=power(s,2-roundness)/h;
    const length=Math.hypot(nx,ny);
    return {p:[x,v,z],n:[nx/length,ny/length,0]};
  }));
  function panel(vertices,end=0) {
    if(!gl){
      const ps=vertices.map(v=>v.p);
      const n=vertices[0].n;
      const brightness=.8+.23*n[1]-.12*n[0];
      const f=ps[0],swatch=patternAt(paintedSkin,f[2]*3.6,f[1]*3.6);
      const c=metal??skins[paintedSkin].colors[swatch];
      face(ps,rgb(c,brightness));
      if(metal===null)faces[faces.length-1].mat=6;
      return;
    }
    for(let i=1;i<vertices.length-1;i++){
      for(const vertex of [vertices[0],vertices[i],vertices[i+1]]){
        const [x,y,z]=vertex.p;
        const [nx,ny,nz]=end?[0,0,end]:vertex.n;
        const u=(z+.72*x)*3.6,v=(y+.8*x)*3.6;
        if(metal===null)points.push(x,y,z,nx,ny,nz,u,v,6);
        else {
          const tint=rgb(metal,.77+.28*ny-.17*nx+.12*Math.abs(nz));
          points.push(x,y,z,...tint,u,v,material===16?16:4);
        }
      }
    }
  }
  for(let k=1;k<rings.length;k++)for(let i=0;i<count;i++){
    const j=(i+1)%count;
    panel([rings[k-1][i],rings[k-1][j],rings[k][j],rings[k][i]]);
  }
  panel(rings[0],-1);
  panel(rings[rings.length-1],1);
}
function beveled(x,y,z,w,h,d,color){
  const r=Math.min(w,h,d)*.22;
  const start=z-d/2,end=z+d/2,cy=y+h/2;
  const a=w/2,b=h/2;
  const first=points.length,index=faces.length;
  shell([[start,cy,a-r,b-r],[start+r,cy,a,b],[end-r,cy,a,b],[end,cy,a-r,b-r]],.68,color);
  if(gl)for(let i=first;i<points.length;i+=9)points[i]+=x;
  else for(let j=index;j<faces.length;j++)faces[j].v=faces[j].v.map(([u,v,w])=>[u+x,v,w]);
}
let paintedSkin=0;
function previewWeapon() {
  const savedCamera=camera,savedZoom=zoom;
  camera={x:0,y:0,z:0,pitch:0,yaw:0};
  zoom=1;
  if(gl)gl.clear(gl.COLOR_BUFFER_BIT);
  else soft.clearRect(0,0,width,height);
  weaponModel(true);
  render(true);
  const surface=preview.getContext('2d');
  const boxWidth=Math.min(world.width,world.height*2.35);
  const boxHeight=boxWidth/2.35;
  surface.clearRect(0,0,preview.width,preview.height);
  surface.drawImage(world,(world.width-boxWidth)/2,(world.height-boxHeight)/2,boxWidth,boxHeight,0,0,preview.width,preview.height);
  camera=savedCamera;
  zoom=savedZoom;
  previewDirty=false;
}
function positionPreview(id,pistol){
  const mid=id===-1?.48:pistol?.51:id===5?.525:id===6?.685:id===0?.602:.75;
  const extent=id===-1?.86:pistol?.85:id===5?1.16:id===0?1.28:1.52;
  const angle=previewAngle,cos=Math.cos(angle),sin=Math.sin(angle);
  const fit=Math.min(width/height,2.35);
  const scale=fit*1.05/extent;
  const gunOffset=guns[id]?.scope ? -.055 : id===6 ? .014 : .058;
  function place(x,y,z) {
    const along=(z-mid)*(pistol?1.48:1);
    const u=(-along*cos+x*sin)*scale;
    const d=(along*sin+x*cos)*scale;
    const offset=id===8?.022:pistol?-.02:gunOffset;
    const v=(y+offset)*scale;
    return [u*.992-v*.125,v*.992+u*.103+.105*d,1-.19*v+d*.32];
  }
  if(gl){
    for(let i=0;i<points.length;i+=9){
      const p=place(points[i],points[i+1],points[i+2]);
      points[i]=p[0];points[i+1]=p[1];points[i+2]=p[2];
      if(points[i+8]===6) {
        const nx=points[i+3],nz=points[i+5];
        points[i+3]=nx*sin-nz*cos;
        points[i+5]=nx*cos+nz*sin;
      }
    }
  }else for(const f of faces)f.v=f.v.map(p=>place(...p));
}

const weapons=new Map(),showroom=new Map();
function weaponDetails(id,pistol,magazine,black,steel,edge){
  // Rivets, trigger guard and controls sit proud of the receiver.
  const pivot=pistol?.45:.49;
  const bottom=pistol?-.058:-.095;
  beveled(0,bottom,pivot+.036,.031,.011,.13,steel);
  beveled(0,bottom,pivot+.095,.034,-bottom+.019,.015,steel);
  beveled(0,bottom+.026,pivot+.034,.018,-bottom-.017,.011,black);
  if(pistol){
    for(let i=0;i<5;i++)beveled(0,-.071+i*.015,.388,.069,.004,.067,steel);
    for(const dir of [-1,1]){
      beveled(dir*.041,.034,.438,.013,.012,.05,edge);
      box(dir*.044,.068,.525,.003,.022,.076,black);
      box(dir*.046,.075,.528,.003,.005,.052,edge);
    }
    tube(0,.083,.63,.022,.022,black,18);
    return;
  }
  for(const dir of [-1,1]){
    for(let i=0;i<3;i++) {
      const z=.466+.081*i;
      beveled(dir*.05,.013,z,.008,.013,.014,steel);
      box(dir*.054,.019,z,.002,.002,.009,black);
    }
    if(id!==6&&id!==5){
      box(dir*.049,.055,.59,.006,.035,.129,black);
      box(dir*.053,.065,.59,.004,.015,.11,steel);
      for(let i=0;i<4;i++)beveled(dir*.048,.02,.733+i*.042,.007,.022,.025,black);
    }
  }
  for(let i=0;i<6;i++)beveled(0,-.145+i*.017,.437,.072,.005,.076,black);
  if(id===6||id===5){
    beveled(0,-.049,.119,.084,.111,.038,black);
    return;
  }
  const ak=id===0,short=id===4||id===7;
  const count=short?6:11;
  for(let i=0;i<count;i++){
    const z=.606+(ak?i*i*.00066:0);
    const y=-.074-magazine-i*.0185;
    const base=i===count-1;
    box(0,y,z,base?.08:.072,.021,base?.13:.116,base?black:steel);
    for(const dir of [-1,1])for(const offset of [-.032,0,.032]){
      box(dir*.037,y,z+offset,.004,.02,.008,black);
    }
  }
}

function finishMetal(id,pistol,black,steel,edge){
  const brass=0xb48b54;
  if(pistol){
    for(let i=0;i<6;i++)box(0,.082,.362+.008*i,.089,.009,.003,0x191d21);
    for(const dir of [-1,1]){
      beveled(dir*.041,.016,.471,.012,.022,.054,steel);
      box(dir*.029,.113,.342,.009,.008,.01,0x91d5bb);
    }
    tube(0,.082,.646,.013,.011,0x111519);
    return;
  }
  const marksman=id===4||id===7;
  if(id===0||id===1||marksman){
    for(let i=0;i<5;i++) {
      const z=.438+i*.039;
      const shade=i%2?edge:steel;
      box(-.049,.064,z,.007,.008,.021,shade);
      box(.049,.064,z,.007,.008,.021,shade);
    }
    for(const dir of [-1,1]){
      beveled(dir*.054,.008,.429,.016,.04,.045,0x343b3c);
      box(dir*.059,.022,.429,.009,.014,.013,brass);
      box(dir*.052,.037,.495,.005,.009,.119,black);
      for(let i=0;i<7;i++)box(dir*.049,.052,.744+.023*i,.009,.011,.013,black);
    }
    shell([[.372,.026,.043,.071],[.392,.026,.053,.08],[.414,.026,.053,.079]],.48,0x30383d);
    box(0,.096,.419,.072,.014,.045,black);
    tube(0,.038,.365,.019,.012,black,18);
    tube(0,.038,.362,.012,.008,edge,18);
    box(0,.035,.358,.017,.004,.006,black);
    for(const side of [-1,1]) {
      box(side*.037,.012,.366,.009,.049,.006,0x111820);
      box(side*.037,.068,.37,.012,.009,.006,edge);
    }
  }
  if(id===0){
    tube(0,.068,.916,.015,.086,steel,18);
    for(let i=0;i<3;i++)tube(0,.03,1.052+.022*i,.026,.009,0x151b20,18);
  }
  if(id===1||marksman){
    for(let i=0;i<5;i++)tube(0,.03,1.16+.026*i,.039,.006,0x13181c);
  }
  if(marksman){
    const r=id===4?.077:.052,y=id===4?.182:.173,z=id===4?.318:.44;
    for(let j=0;j<3;j++)tube(0,y,z-.006*j,r-j*.006,.006,j===1?steel:black,20);
    tube(0,y,z-.019,r*.71,.006,0x1d4149,24);
    tube(.004,y-.004,z-.021,r*.57,.005,0x132937,24);
    tube(-.022,y+.023,z-.023,r*.11,.004,0x89bbcf);
    for(let i=0;i<9;i++)box(0,.245,.54+i*.007,.072,.013,.003,steel);
  }
}
const gearMeshes=new Map();
function bladeMesh(index){
  const steel=[0xd4e7e9,0x4c6076,0x63d5c7][index];
  const spine=[0x697b8e,0x232e41,0x166c82][index];
  const accent=[0xffb957,0xe85437,0x83ffde][index];
  material=4;
  shell([[.158,0,.03,.046],[.18,0,.038,.049],[.22,0,.036,.044],
         [.375,0,.029,.037],[.397,0,.04,.05]],.74,0x272d32);
  for(let i=0;i<8;i++)tube(0,0,.19+i*.024,.037,.008,i===0?accent:0x434c51);
  tube(0,0,.384,.046,.017,accent);
  beveled(0,-.074,.409,.062,.157,.028,0x46525b);
  const stations=[
    [[0,-.043,.056],[.24,-.05,.056],[.7,-.034,.058],[.84,-.016,.03],[1,.023,.024]],
    [[0,-.048,.043],[.24,-.044,.045],[.55,-.055,.019],[.8,-.091,-.029],[1,-.158,-.157]],
    [[0,-.046,.043],[.26,-.041,.048],[.55,-.012,.075],[.85,.017,.089],[1,.052,.053]]
  ][index];
  const length=[.385,.31,.36][index];
  for(const sign of [-1,1]){
    const sections=stations.map(([t,low,high])=>{
      const z=.42+length*t,x=sign*(1-.95*t*t);
      return [[0,low,z],[x*.009,low+.24*(high-low),z],[x*.014,low+.69*(high-low),z],[x*.006,high,z],[0,high,z]];
    });
    for(let i=1;i<sections.length;i++)for(let k=0;k<4;k++){
      const a=sections[i-1],b=sections[i];
      face([a[k],a[k+1],b[k+1],b[k]],rgb([0xf6ffff,steel,spine,0xc3d1d9][k],sign<0?1:.82));
    }
    for(let i=0;i<3;i++)box(sign*.033,-.006,.225+i*.056,.011,.014,.013,accent);
  }
  if(index===1)for(let i=0;i<6;i++)box(0,.039,.442+i*.017,.011,.014,.009,blackMetal);
  material=0;
}
const blackMetal=0x202830;
function grenadeMesh(item){
  material=4;
  const {body:color,band}=utility[item-3];
  const rings=item!==3?[[.18,.065],[.2,.073],[.36,.073],[.376,.064]]:
    [[.18,.047],[.21,.074],[.25,.089],[.317,.086],[.36,.067],[.38,.041]];
  shell(rings.map(([z,r])=>[z,0,r,r]),1,color);
  for(let i=0;i<5;i++){
    const r=item!==3?.075:.092-Math.abs(2-i)*.006;
    tube(0,0,.218+.031*i,r,.009,i===4||item>4&&i<2?band:blackMetal);
  }
  tube(0,0,.368,.049,.044,blackMetal);
  box(0,-.022,.412,.12,.044,.023,0x909791);
  box(.076,-.023,.336,.02,.046,.17,0x444c52);
  for(let i=0;i<18;i++){
    const a=i*tau/18;
    box(-.061+Math.cos(a)*.035,-.005,.42+Math.sin(a)*.035,.013,.012,.014,0xabb3b1);
  }
  material=0;
}
function gearMesh(previewing,item,variant){
  const knife=previewing||item===2;
  const key=previewing?'view'+variant:knife?'knife'+variant:'grenade'+item;
  let mesh=gearMeshes.get(key);
  if(!mesh){
    if(knife)bladeMesh(variant);else grenadeMesh(item);
    const handleEnd=gl?points.length:faces.length;
    if(!previewing){
      material=4;
      beveled(.058,-.068,.274,.097,.123,.209,0x303636);
      for(let i=0;i<4;i++){
        const z=.20+i*.042;
        beveled(-.015,knife?-.072:-.104,z,.114,.057,.042,0x3e4543);
        beveled(knife?-.058:-.09,-.054,z,.038,.085,.04,0x29302f);
        beveled(knife?-.062:-.091,-.023,z,.038,.039,.033,0x525b52);
      }
      beveled(.01,knife?.033:.068,.315,.125,.061,.071,0x252f30);
      for(let j=0;j<3;j++)beveled(.102,-.062,.194+j*.032,.031,.064,.021,0x596153);
      beveled(.091,-.074,.195,.162,.145,.143,0x252c2e);
      beveled(.128,-.107,.10,.176,.192,.212,0x65634c);
      material=0;
    }
    if(gl&&!previewing){
      const data=new Float32Array(points.length/9*10);
      for(let i=0,j=0;i<points.length;i+=9,j+=10){
        for(let k=0;k<9;k++)data[j+k]=points[i+k];
        data[j+9]=i<handleEnd?1:0;
      }
      mesh=meshBuffer(data,10);
      points=[];
    }else mesh={end:handleEnd,data:gl?new Float32Array(points):null};
    if(gl)gearMeshes.set(key,mesh);
  }
  return mesh;
}
function gearModel(previewing=false){
  const knife=previewing||equipped===2;
  const mesh=gearMesh(previewing,equipped,previewing?knifeChoice:activeKnife);
  if(previewing){
    if(gl)points=mesh.data.slice();
    positionPreview(-1,false);
    return;
  }
  const swipe=Math.sin(slashTime/.41*Math.PI);
  const flourish=inspectTime>0?1-inspectTime/.95:0;
  const spin=tau*flourish;
  const angle=(knife?-.65:-.13)+swingSide*swipe*.95;
  const tilt=knife?.76:1.28;
  const ca=Math.cos(angle),sa=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt);
  const moveX=(knife?.302:.246)-swipe*.31+.008*Math.sin(walkPhase)-mouseLean;
  const moveY=(knife?-.264:-.214)-drawTime*.53+.008*Math.cos(walkPhase)+.081*Math.sin(spin/2);
  const cs=Math.cos(angle+spin),ss=Math.sin(angle+spin);
  if(gl){
    heldMesh=mesh;
    gl.uniform1f(actorPassLoc,-2);
    gl.uniform4f(actorPoseLoc,ct,st,moveX,moveY);
    gl.uniform4f(motionLoc,ca,sa,cs,ss);
    gl.uniform2f(gestureLoc,.487+.15*swipe,0);
    return;
  }
  function place(x,y,z,blade){
    const t=z-.27;
    const rise=y*ct+t*st,depth=t*ct-y*st;
    const c=blade?cs:ca,s=blade?ss:sa;
    return [moveX+x*c+depth*s,moveY+rise,.487+depth*c-x*s+.15*swipe];
  }
  faces.forEach((f,i)=>{f.v=f.v.map(p=>place(...p,i<mesh.end))});
}

// Interleaved position, normal, UV, finish and animation deltas, then 16-bit indices.
const importedModels=new Map();
let modelToDraw=null;
function weaponAsset(id){
  if(importedModels.has(id))return importedModels.get(id);
  const [size,encoded]=gameAssets.weapons[id];
  const data=decodeAsset(encoded).buffer;
  const vertices=new Float32Array(data,0,size*13),indices=new Uint16Array(data,size*52);
  const mesh={buffer:gl.createBuffer(),indices:gl.createBuffer(),count:indices.length,
    stride:52,unit:2,type:gl.UNSIGNED_SHORT};
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  importedModels.set(id,mesh);
  return mesh;
}
function showAsset(id){
  const pistol=previewSlot===1;
  const center=pistol?.471:id===5?.52:id===0?.59:id===1?.696:.74;
  const scale=Math.min(width/height,2.35)*1.045/(pistol?.8:id===5?1.12:id===0?1.32:1.55);
  const offset=pistol?.014:id===5?.055:guns[id].scope?-.01:.048;
  gl.uniform1f(actorPassLoc,-3);
  gl.uniform4f(actorPoseLoc,center,scale,offset,pistol?1.48:1);
  gl.uniform4f(motionLoc,Math.cos(previewAngle),Math.sin(previewAngle),0,0);
}

function buildGun(id,previewing,magazine,kick){
  const gun=guns[id],pistol=[2,3,8].includes(id);
  const dark=0x20232b,steel=0x424a50,edge=0x7d8481,black=0x12161a;
  const grip=0x3c4443,cloth=0x71664e;
  const muzzle=pistol?.64:id===5?.96:id===6?1.24:id===0?1.12:id===1?1.33:1.41;
  if(!gl||!gameAssets.weapons[id]){
    material=4;
    if(pistol) {
      const silver=id===3;
      const slide=silver?0xb7afa2:id===8?0x9c6637:steel;
      if(id===8){
        box(0,-.17-magazine,.389,.072,.089,.092,black);
        tube(0,.082,.625,.029,.056,steel);
        box(0,.001,.551,.088,.011,.11,0xf2ab4b);
      }
      beveled(0,-.083,.388,.068,.136,.092,dark);
      box(0,-.1-magazine,.389,.072,.022,.087,steel);
      box(0,.01,.49,.079,.049,.255,dark);
      const action=.047*kick,h=silver?.039:.029;
      shell([[.349-action,.052+h,.034,h*.9],[.365-action,.052+h,.043,h],[.599-action,.052+h,.043,h],[.64-action,.052+h,.035,h*.8]],.35);
      box(0,.052,.51-kick*.047,.084,.013,.252,silver?edge:black);
      for(let i=0;i<8;i++)box(0,.061,.365+i*.008-kick*.047,.085,.037,.004,silver?steel:black);
      const top=silver?.13:.11;
      box(0,top,.49,.046,.006,.27,slide);
      for(const sign of [-1,1]) {
        box(sign*.026,top,.36,.018,.022,.026,dark);
        box(sign*.026,top+.009,.345,.007,.006,.003,0xe6ddac);
      }
      box(0,top,.613,.01,.022,.022,black);
      box(0,top+.01,.6,.006,.009,.005,0xf57d38);
      box(0,top-.009,.496,.034,.016,.072,black);
    } else if(id===5||id===6) {
      const pump=id===6;
      const pumpGrip=pump?0x874325:0x46534c;
      shell([[.126,.005,.038,.06],[.184,.005,.041,.046],[.347,.018,.036,.042],[.407,.024,.044,.055],[.647,.024,.047,.055]],.46);
      box(0,.076,.52,.076,.023,.276,black);
      for(let i=0;i<11;i++)box(0,.099,.395+.025*i,.08,.008,.013,edge);
      for(const side of [-1,1])box(.025*side,.105,.39,.015,.029,.026,black);
      if(pump) {
        tube(0,.059,.632,.033,.609,steel);
        tube(0,-.01,.636,.03,.504,dark);
        tube(0,-.014,.658,.052,.25,pumpGrip);
        for(let i=0;i<12;i++)tube(0,-.014,.675+i*.018,.053,.005,black);
        for(let i=0;i<4;i++){
          tube(-.058,.048,.39+i*.06,.018,.052,0xb83420);
          tube(-.058,.048,.389+i*.06,.018,.013,0xf9bd50);
        }
        box(0,.092,1.19,.015,.022,.021,0xffac20);
      } else {
        box(0,-.24-magazine,.542,.061,.215,.081,black);
        tube(0,.045,.63,.048,.244,grip);
        tube(0,.045,.86,.021,.105,steel);
        for(let i=0;i<9;i++)tube(0,.045,.675+i*.02,.049,.008,dark);
        box(0,.081,.838,.036,.059,.024,black);
        box(0,.12,.826,.009,.012,.008,0xef7532);
        box(-.052,.014,.47,.012,.024,.094,0xd9903e);
      }
    } else {
      const ak=id===0,sniper=gun.scope;
  
      shell([[.068,-.04,.04,.084],[.104,-.032,.044,.086],[.234,-.007,.043,.063],[.328,.001,.04,.044],[.384,.004,.046,.054]],.6);
      beveled(0,-.127,.067,.093,.178,.028,black);
      for(const side of [-1,1]) {
        box(side*.043,-.021,.285,.008,.024,.185,ak?0x71391e:steel);
        box(side*.046,-.016,.364,.01,.012,.014,edge);
      }
      if(!ak){
        for(let j=0;j<4;j++)tube(0,.012,.275+j*.022,.051,.011,steel);
      }
      box(0,-.04,.394,.103,.119,.065,steel);
      box(0,.079,.394,.081,.013,.047,black);
      box(0,.091,.406,.042,.006,.013,edge);
      shell([[.388,.033,.044,.066],[.414,.036,.05,.074],[.671,.036,.05,.074],[.699,.032,.044,.064]],.46);
      for(let i=0;i<3;i++)tube(-.051,.004,.42+i*.068,.006,.007,edge,8);
      box(-.05,.034,.558,.009,.012,.242,edge);
      box(-.052,.008,.555,.008,.018,.133,black);
      box(-.06,.02,.49-kick*.042,.03,.019,.019,steel);
      for(let i=0;i<4;i++)tube(-.051,.004,.424+i*.05,.004,.005,edge,6);
      box(0,-.07,.586,.074,.061,.144,black);
      shell([[.676,.03,.044,.049],[.711,.03,.047,.063],[.872,.03,.044,.06],[.95,.03,.039,.047]],.59);
      for(let i=0;i<(ak?4:11);i++) {
        const z=.715+i*(ak?.059:.021);
        box(0,.042,z,.088,.012,.014,black);
        if(!ak)box(0,.091,z,.064,.013,.013,steel);
      }
      for(const z of [.691,.946])box(0,-.025,z,.09,.124,.021,dark);
      tube(0,.03,.945,.019,muzzle-.947,steel);
      tube(0,.03,muzzle-.068,.024,.069,dark);
      if(id===1) {
        shell([[1.076,.03,.038,.038],[1.33,.03,.038,.038]],1);
        for(let j=0;j<4;j++)tube(0,.03,1.078+j*.012,.039,.006,steel);
      }
      if(id===7){
        tube(0,.173,.437,.052,.245,black);
        tube(0,.173,.429,.04,.019,0x1d626b);
        box(0,.096,.54,.055,.049,.119,steel);
        for(let i=0;i<5;i++)tube(0,.028,1.15+.04*i,.028,.027,black);
      }else if(sniper){
        for(const z of [.475,.689])box(0,.1,z,.055,.063,.043,black);
        tube(0,.182,.345,.052,.446,steel);
        tube(0,.182,.316,.079,.113,dark);
        tube(0,.182,.313,.062,.007,0x28616a);
        tube(0,.182,.312,.049,.004,0x18333a);
        tube(0,.182,.729,.074,.137,dark);
        box(0,.222,.57,.066,.054,.06,black);
        for(let j=0;j<6;j++)tube(0,.182,.32+j*.01,.081,.005,steel);
      }else{
        box(0,.105,.57,.063,.018,.172,dark);
        for(let j=0;j<8;j++)box(0,.122,.499+j*.02,.06,.006,.008,edge);
        for(const side of [-1,1]){
          box(side*.025,.122,.505,.017,.024,.024,black);
          box(side*.019,.073,.984,.01,.077,.022,dark);
        }
        box(0,.046,.984,.044,.058,.027,steel);
        box(0,.102,.984,.006,.045,.009,black);
        box(0,.138,.979,.006,.01,.008,0xeeb670);
      }
    }
    weaponDetails(id,pistol,magazine,black,steel,edge);
    finishMetal(id,pistol,black,steel,edge);
    if(!pistol){
      beveled(0,-.16,.437,.071,.152,.091,grip);
      box(0,-.088,.51,.026,.013,.091,dark);
      box(0,-.072,.549,.024,.042,.012,black);
    }
  }
  if(previewing) {
    material=0;
    return;
  }
  // Rounded glove and cuff. Each fore-end sits at a different height.
  const hand=pistol?.427:id===1?.79:id===5?.813:id===4?.742:.762;
  const handY=(pistol?-.108:id===0?-.069:id===1?-.118:id===4?-.058:id===5?-.07:id===7?-.073:-.087)-magazine*.65;
  material=16;
  tube(-.118,handY-.056,hand-.35,.085,.275,cloth,24);
  for(let i=0;i<5;i++)tube(-.118,handY-.056,hand-.245+.034*i,.087,.011,0x514b3c,24);
  material=4;
  tube(-.118,handY-.056,hand-.149,.09,.045,0x2a2b27,22);
  tube(-.118,handY-.056,hand-.11,.082,.063,grip);
  material=16;
  beveled(-.098,handY-.109,hand-.029,.135,.136,.164,0x383e3c);
  beveled(-.045,handY-.043,hand,.145,.096,.134,0x262b29);
  for(let i=0;i<4;i++){
    const u=hand-.049+.032*i, rise=handY+.03-(i-2)**2*.002;
    beveled(.024,rise-.067,u,.049,.097,.03,0x2c3532);
    beveled(.02,rise+.016,u,.043,.039,.03,grip);
  }
  // The thumb lies along the near side of the handguard.
  beveled(-.084,handY-.046,hand-.028,.067,.117,.103,0x292f2f);
  beveled(-.06,handY+.023,hand+.009,.05,.058,.124,grip);
  material=4;
  beveled(-.069,handY+.033,hand+.038,.039,.042,.054,0x202725);
  for(let i=0;i<3;i++)beveled(-.092,handY+.015,hand-.068+i*.02,.047,.021,.013,0x545848);
  beveled(.016,-.138,.401,.129,.124,.131,grip);
  material=16;
  beveled(.054,-.218,.29,.15,.149,.245,cloth);
  material=0;
  if(kick>.18) {
    const size=id===1?.036:.096;
    for(let i=0;i<7;i++) {
      const p=i*.898;
      face([[0,.01,muzzle],[Math.cos(p)*size,.04+Math.sin(p)*size,muzzle+.09],[0,.067,muzzle]],rgb(i%2?0xffbe40:0xfff2ae));
    }
  }
}
function gunMesh(id){
  if(weapons.has(id))return weapons.get(id);
  const saved=points;
  // Sample the two ends of the linear part movements once. The slide moves
  // along Z and the magazine/hand along Y. UVs follow their original parts.
  points=[];buildGun(id,false,0,0);
  const base=points;
  points=[];buildGun(id,false,1,1);
  const moving=points;
  points=saved;
  const data=new Float32Array(moving.length/9*13);
  for(let i=0,j=0;i<moving.length;i+=9,j+=13){
    const fixed=i<base.length;
    const source=fixed?base:moving;
    for(let k=0;k<9;k++)data[j+k]=source[i+k];
    if(fixed){
      data[j+9]=moving[i+1]-base[i+1];
      data[j+10]=moving[i+2]-base[i+2];
      data[j+11]=moving[i+6]-base[i+6];
      data[j+12]=moving[i+7]-base[i+7];
    }
  }
  const mesh=meshBuffer(data,13);
  mesh.rest=base.length/9;
  weapons.set(id,mesh);
  return mesh;
}
function weaponModel(previewing=false){
  if(previewing?previewSlot===2:equipped>=2){
    gearModel(previewing);
    return;
  }
  const id=previewing?selected[previewSlot]:load[slot].id;
  const gun=guns[id];
  paintedSkin=previewing?chosenSkin:activeSkin;
  bindPaint(paintedSkin);
  if(gl&&gameAssets.weapons[id]){
    modelToDraw=weaponAsset(id);
    if(previewing){showAsset(id);return}
  }
  if(previewing){
    if(gl&&showroom.has(id))points=showroom.get(id).slice();
    else{
      buildGun(id,true,0,0);
      if(gl)showroom.set(id,new Float32Array(points));
    }
    positionPreview(id,previewSlot===1);
    return;
  }
  const progress=reload?1-reload/gun.reload:0;
  const drop=Math.sin(progress*Math.PI);
  const magazine=Math.max(0,Math.sin((progress-.09)*Math.PI*1.35))*.32;
  const kick=flash/.065;
  if(!gl)buildGun(id,false,magazine,kick);
  const moving=Math.min(1,Math.hypot(vx,vz)/5);
  const x=.198+moving*.012*Math.sin(walkPhase)+drop*.086-mouseLean*.47;
  const breath=.0024*Math.sin(age*2.6)*(1-moving);
  const y=(gun.scope?-.259:-.215)+breath+moving*.009*Math.cos(walkPhase*2)-drawTime*.58-.055*drop+.013*crouch-landing*.08;
  const angle=drop*.79+mouseLean+.024*moving*Math.cos(walkPhase),si=Math.sin(angle),co=Math.cos(angle);
  if(gl){
    heldMesh=gunMesh(id);
    gl.uniform1f(actorPassLoc,-1);
    gl.uniform4f(actorPoseLoc,magazine,kick,kick*gun.kick*1.7,-.036*kick+.12*drop);
    gl.uniform4f(motionLoc,x,y,co,si);
    return;
  }
  const transform=(u,v,w)=>[x+co*u-si*v-.09*(w-.4),y+si*u+co*v+(w-.3)*kick*gun.kick*1.7,w-.036*kick+.12*drop];
  for(const f of faces)f.v=f.v.map(p=>transform(...p));
}
function effects() {
  drawUtility();
  if(!hasStencil&&prefs.shadows)for(const a of actors)if(a.hp&&a!==spectator){
    const x=a.x,z=a.z,r=1.08-.32*a.duck;
    face([[x-.35,.052,z-.12],[x+.26,.052,z-.21],[x+r+.28,.052,z+.64],[x+r-.16,.052,z+.96]],rgb(0x655f57));
  }
  for(const t of tracers){
    const from=t.from,to=t.to;
    const point=f=>from.map((x,i)=>x+(to[i]-x)*f);
    const fraction=1-t.life/.065;
    const a=point(fraction),b=point(Math.min(1,fraction+.26));
    face([a,b,[b[0]+.016,b[1]+.027,b[2]]],rgb(0xffde82));
  }
  for(const t of impacts) {
    const r=t.life*.12;
    box(t.x,t.y,t.z,r,r,r,0x463624);
    if(t.life>.34)box(t.x,t.y+.45-t.life,t.z,.048,.057,.052,0xffdb94);
  }
}

let weaponShade=0;
function drawWeapon() {
  if(gl&&lightMap&&prefs.shadows){
    const ix=Math.floor((camera.x+1.09*camera.y+3)*lightSize/96);
    const iz=Math.floor((camera.z+.77*camera.y+3)*lightSize/96);
    const shadow=Number(lightMap[iz*lightSize+ix]/8>camera.y+.45);
    weaponShade+=(shadow-weaponShade)*.21;
  }
  const saved=camera,oldZoom=zoom;
  zoom=1;
  camera={x:0,y:0,z:0,yaw:0,pitch:0};
  if(gl){
    weaponModel();
    render(true);
  }else{
    const id=equipped<2?load[slot].id:equipped+10;
    if(weaponBitmap?.id!==id){
      const canvas=document.createElement('canvas');
      canvas.width=width;canvas.height=height;
      const main=soft;
      soft=canvas.getContext('2d');
      const oldDraw=drawTime,oldReload=reload,oldFlash=flash;
      drawTime=reload=flash=0;
      weaponModel();
      render(true);
      drawTime=oldDraw;reload=oldReload;flash=oldFlash;
      soft=main;
      weaponBitmap={id,canvas};
    }
    const dy=(reload?height*.16*Math.sin(reload/guns[id].reload*Math.PI):0)+height*drawTime*.42;
    soft.save();
    const spin=inspectTime>0?tau*(1-inspectTime/.95):0;
    const swipe=Math.sin(slashTime/.41*Math.PI);
    soft.translate(width*.72,height*.77);
    soft.rotate(spin+swipe*swingSide*.74);
    soft.drawImage(weaponBitmap.canvas,-width*.72-swipe*width*.1,-height*.77+dy-flash*120+Math.sin(walkPhase)*2);
    soft.restore();
  }
  camera=saved;zoom=oldZoom;
}
function scopeOverlay() {
  const x=width/2,y=height/2,r=Math.min(height,width)*.458;
  ctx.fillStyle='#070808';
  ctx.beginPath();ctx.rect(0,0,width,height);ctx.arc(x,y,r,0,Math.PI*2);ctx.fill('evenodd');
  rect(x-r,y-1,r*2,2,'#141411');
  rect(x-1,y-r,2,r*2,'#141411');
  rect(x-1,y-1,3,3,'#e24826');
}
// Only markers and heading change each frame. Keep the floorplan and crates
// at the same device-pixel scale as the HUD.
const radar=document.createElement('canvas');
let radarMap,radarScale,radarDensity;
function drawRadar(x,y,scale){
  const density=Math.min(2,globalThis.devicePixelRatio||1);
  if(radarMap!==grid||radarScale!==scale||radarDensity!==density){
    radarMap=grid;radarScale=scale;radarDensity=density;
    radar.width=Math.ceil((W*scale*4+8)*density);
    radar.height=Math.ceil((H*scale*4+8)*density);
    const pen=radar.getContext('2d');
    pen.setTransform(density,0,0,density,0,0);
    pen.fillStyle='#15231fe0';
    pen.fillRect(0,0,W*scale*4+8,H*scale*4+8);
    pen.fillStyle='#697367';
    for(let j=0;j<H;j++)for(let i=0;i<W;i++)if(grid[j][i]!=='#'){
      pen.fillRect(4+i*4*scale,4+j*4*scale,4*scale+.1,4*scale+.1);
    }
    for(const c of crates){
      pen.fillStyle=c.height>2?'#44382b':'#ab8256';
      pen.fillRect(4+(c.x-1.3)*scale,4+(c.z-1.3)*scale,2.6*scale,2.6*scale);
    }
    pen.font='700 12px system-ui';pen.textAlign='center';pen.fillStyle='#ffd181';
    for(const s of sites)pen.fillText(s.name,4+s.x*scale,8+s.z*scale);
  }
  ctx.drawImage(radar,x-4,y-4,radar.width/density,radar.height/density);
}

function ui(){let mid=width/2;
 if(scoped&&player.hp)scopeOverlay();
 let allies=0,enemies=0;
 for(const a of actors)if(a.hp){if(a.team)enemies++;else allies++}
 rect(mid-112,14,224,53,'#172420e8');rect(mid-112,14,4,53,'#64bdb6');rect(mid+108,14,4,53,'#e68c65');
 txt(score[0],mid-82,48,25,'#98dcd0','center');txt(score[1],mid+82,48,25,'#f3a185','center');let time=Math.ceil(Math.max(0,armed?armTime:clock));txt(Math.floor(time/60)+':'+String(time%60).padStart(2,'0'),mid,42,22,armed?'#ffbf6a':'#fff9e9','center');txt('ROUND '+round,mid,59,10,'#c7c9bc','center');
 rect(mid-62,67,124,21,'#172420d6');
 txt(allies+'  vs  '+enemies+'  ALIVE',mid,82,11,'#fff9ec','center');
 const scale=Math.min(2.15,width/420,Math.max(.66,(width/2-250)/76)),X=18,Y=18;
 drawRadar(X,Y,scale);
 for(const a of actors){if(!a.hp||(a.team&&!actors.some(b=>!b.team&&b.hp&&dist(a,b)<35&&sees(a,b))))continue;ctx.fillStyle=a===player?'#fff':a.team?'#ff9473':'#91d6cc';ctx.beginPath();ctx.arc(X+a.x*scale,Y+a.z*scale,2.9,0,Math.PI*2);ctx.fill()}
 const mx=X+camera.x*scale,mz=Y+camera.z*scale;
 ctx.save();
 ctx.strokeStyle=player.hp?'#fff':'#ffce77';
 ctx.lineWidth=2;
 if(!player.hp){ctx.beginPath();ctx.arc(mx,mz,4,0,tau);ctx.stroke()}
 ctx.beginPath();ctx.moveTo(mx,mz);
 ctx.lineTo(mx+Math.sin(camera.yaw)*9,mz+Math.cos(camera.yaw)*9);
 ctx.stroke();ctx.restore();
 const labelWidth=W*scale*4+8;
 rect(X-4,Y+H*4*scale+4,labelWidth,23,'#15231fe0');
 const goal=armed?armed.name:target.name;
 txt(labelWidth<115?(armed?'DEFEND ':'SITE ')+goal:armed?'DEFEND '+goal:'ATTACK SITE '+goal,X-4+labelWidth*.5,Y+H*4*scale+20,12,'#ffdea3','center');
 for(const a of actors){
   if(!a.hp||a.team||a===spectator)continue;
   const v=view([a.x,2.25,a.z]);
   if(v[2]>1&&sees(camera,a)){let [x,y]=project(v);txt('◆ '+a.name,x,y,12,'#a5fff0','center')}}
 for(const s of sites){let v=view([s.x,3.8,s.z]);if(v[2]>1){let [x,y]=project(v);if(x>20&&x<width-20&&y>90&&y<height-50){rect(x-13,y-17,26,25,'#423821cc');txt(s.name,x,y+2,17,'#ffd281','center')}}}
 if(player.hp&&!countdown){if(!scoped){let gap=equipped<2?3+Math.min(30,aimError()*height*.52):5;for(const color of ['#1a302be0',prefs.aimColor]){ctx.strokeStyle=color;ctx.lineWidth=color.length===9?3:1.4;ctx.beginPath();for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){ctx.moveTo(mid+a*gap,height/2+b*gap);ctx.lineTo(mid+a*(gap+prefs.size),height/2+b*(gap+prefs.size))}ctx.stroke()}
 }if(hit>0)txt('×',mid,height/2+7,27,headHit?'#ff7850':'#ffd180','center');}
 if(player.hp){rect(18,height-70,136,51,'#192621df');txt(crouch>.85?'CROUCHED':'HEALTH',30,height-51,10,'#b3c9b9');txt(player.hp,30,height-26,24);toolHud()}
 else spectatorHud();
 upgradeHud();roundHud();fpsHud();
 let hint=player.hp?(armed?(defuse?'Stop the defuse!':'Defend site '+armed.name):sites.some(s=>dist(s,player)<3.15)?(player.action?'Planting '+Math.floor(player.action/2.2*100)+'%':'Stand still and hold F to plant'):''):'';
 if(ending)hint=result;if(hint){let y=ending?height*.32:height*.74;ctx.font='700 18px system-ui';let w=ctx.measureText(hint).width+30;rect(mid-w/2,y-26,w,38,'#18251feb');txt(hint,mid,y,18,'#ffce87','center')}
 const compact=width<1060;
 if(!countdown||!compact)for(let i=0;i<events.length;i++){
    const e=events[i];
    if(e.t<=0)continue;
    const y=compact&&upgradeTime>0?199+i*26:(prefs.showFps?63:35)+i*27;
    const size=compact?11:13;
    ctx.font='700 '+size+'px system-ui';
    const available=compact&&upgradeTime>0?width*.48:width*.5-136;
    const w=Math.min(available,ctx.measureText(e.msg).width+20);
    rect(width-17-w,y-17,w,23,'#17231eca');
    ctx.fillStyle='#fff5df';ctx.textAlign='right';
    ctx.fillText(e.msg,width-27,y,Math.max(60,w-20));
 }
 if(hurt>0){ctx.strokeStyle='rgba(190,64,43,'+hurt*1.6+')';ctx.lineWidth=20;ctx.strokeRect(0,0,width,height)}
 if(keys.has('Tab')){
    const top=Math.max(15,height/2-195);rect(mid-176,top,352,389,'#111f1df5');
    const line=upgrades.map((u,i)=>u.label+' '+levels[i]+'/5').join('   ·   ');
    txt(line,mid,top+375,11,'#ffd289','center');txt('SCOREBOARD',mid-157,top+29,17);txt('KILLS / DEATHS',mid+155,top+29,11,'#cbd1c2','right');actors.forEach((a,i)=>{let y=top+62+i*28+(i>4?9:0);txt(a.name,mid-151,y,15,a.team?'#efa089':'#94d4c7');txt(a.kills+'     /     '+a.deaths,mid+142,y,14,'#fff','right')})}}
function pauseGame(){paused=true;previewDirty=true;redraw=true;keys.clear();fire=trigger=false;menu.hidden=false;document.querySelector('#start').textContent='Resume →';if(document.pointerLockElement)document.exitPointerLock()}
// Upload the chosen kit and both character rigs before combat. In the menu
// prepare one mesh per idle callback, even when the preview uses another skin.
function prepareItem(n){
  if(n<2){
    const id=selected[n];
    if(gameAssets.weapons[id])weaponAsset(id);
    gunMesh(id);
  }
  else if(n<7)gearMesh(false,n,knifeChoice);
  else {meshFor(n-7);meshFor(n-7,true)}
}
let warmVersion=0;
function warmMenu(){
  if(!gl||!globalThis.requestIdleCallback)return;
  const ticket=++warmVersion;
  let next=0;
  function step(){
    if(!paused||ticket!==warmVersion)return;
    prepareItem(next++);
    if(next<9)requestIdleCallback(step);
  }
  requestIdleCallback(step);
}
function start(){
 if(gl)for(let i=0;i<9;i++)prepareItem(i);
 if(mapChoice!==harbor) {setMap(mapChoice);over=true}
 if(!started||over){actors=[];score=[0,0];round=0;levels.fill(0);starts=[];nextRound();started=true;over=false}
 resetTimings();prev=performance.now();
 paused=false;menu.hidden=true;document.querySelector('#note').textContent='';document.querySelector('#desc').textContent=pauseText;manual=false;
 try{const p=world.requestPointerLock();if(p?.catch)p.catch(()=>manual=true)}catch{manual=true}}
document.querySelector('#start').onclick=start;
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===world)look=true;else if(look){look=false;if(!paused)pauseGame()}});
document.addEventListener('pointerlockerror',()=>manual=true);
addEventListener('blur',()=>{if(started&&!paused)pauseGame()});
addEventListener('keydown',e=>{
  if(paused)return;
  if(e.code==='Enter'||e.code==='NumpadEnter')e.preventDefault();
  if(e.ctrlKey&&['KeyW','KeyS','KeyR','KeyA','KeyD'].includes(e.code))e.preventDefault();
  if(['Tab','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(e.repeat)return;
  if(e.code==='F3'){e.preventDefault();toggleProfiler();return}
  if(e.code==='Escape'){pauseGame();return}
  if(!player.hp){
    if(e.code==='KeyF')toggleView();
    return;
  }
  if(ending)return;
  const index=upgrades.findIndex(u=>u.key===e.code||u.key.slice(-1)===e.key?.toUpperCase());
  if(index>=0)chooseUpgrade(index);
  if(/^Digit[1-7]$/.test(e.code))equip(Number(e.code.slice(-1))-1);
  if(countdown>0){
    if(e.code==='Enter'||e.code==='NumpadEnter')beginAction();
    return;
  }
  const quick=utility.findIndex(g=>e.code==='Key'+g.key);
  if(quick>=0)useGrenade(quick+3);
  if(e.code==='Space'&&!lift)vy=6.3;
  if(e.code==='KeyR'&&equipped<2)beginReload();
});
addEventListener('wheel',cycle,{passive:false});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('mousemove',e=>{
  if(!paused&&(player.hp||flight)&&(look||manual)){
    const sensitivity=.0021*prefs.sense*.01*fieldScale()/zoom;
    turnView(e.movementX*sensitivity,-e.movementY*sensitivity);
    if(player.hp)mouseLean=clamp(mouseLean+e.movementX*.00022,-.035,.035);
  }
});
world.oncontextmenu=e=>e.preventDefault();
world.onmousedown=e=>{
  if(paused||!player.hp||ending)return;
  if(e.button===0&&!countdown)fire=trigger=true;
  if(e.button===2&&equipped===2&&!slashTime)inspectTime=.95;
  if(!countdown&&e.button===2&&equipped<2&&guns[load[slot].id].scope&&!reload&&!drawTime)scoped=!scoped;
};
addEventListener('mouseup',e=>{if(!e||e.button===0)fire=false});
let prev=0;
knifeMenu();
skinMenu();
// A single paused frame borrows the actual map, lighting, equipment and rig.
// No extra actor is added to the match or animated while the menu is idle.
function lobbyView(){
  zoom=1;
  camera=harbor?{x:22,y:2.4,z:66,yaw:2.98,pitch:.16}:{x:22,y:1.75,z:66,yaw:3.1,pitch:.07};
  const aspect=width/height;
  if(!gl||width<1050||aspect<1.38)return;
  const angle=harbor?.11:-.204;
  const distance=2.06*Math.max(1,1.71/aspect);
  camera={x:22,y:1.19,z:66,yaw:Math.PI+angle,pitch:-.06};
  model({id:1,team:harbor?1:0,x:22-Math.sin(angle)*distance+.047,z:66-Math.cos(angle)*distance,
    facing:angle-.463,gait:0,run:0,strafe:0,duck:0,kick:0});
}
function frame(ms){
 const elapsed=ms-prev;
 prev=ms;
 if(paused&&!redraw)return;
 redraw=false;
 if(paused&&previewDirty){
   previewWeapon();
 }
 if(!paused){measureFPS(ms);adapt(elapsed);if(profiler)sampleFrame(ms,elapsed)}
 const dt=clamp(elapsed/1000,0,.1);
 if(!started||over)lobbyView();
 else{if(!paused){
 turnView((Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')))*dt*1.9,
          (Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown')))*dt*1.4);
 if(flight)moveFlight(dt);
 let remaining=dt;
 while(remaining>0&&!paused){
   const slice=Math.min(.025,remaining);
   update(slice);
   remaining-=slice;
 }}
 if(profiler&&!paused)measurePart(1);
 if(!player.hp)scoped=false;zoom=fieldScale()*(scoped?(load[slot].id===7?2:3.5):1);
 if(!flight&&!spectator.hp)flyFrom(spectator);
 if(flight)camera=flight;
 else{
   const headBob=prefs.bob&&spectator===player?cameraBob():0;
   camera={x:spectator.x,y:eye(spectator)+headBob,z:spectator.z,
     yaw:spectator===player?yaw+kickSide:spectator.facing,pitch:spectator===player?pitch+recoil:0};
 }
 for(const a of actors)if(a.hp&&a!==spectator)model(a);
 effects();
 }
 render();
 if(started&&!paused&&player.hp&&!scoped)drawWeapon();
 if(profiler&&!paused)measurePart(2);
 ctx.clearRect(0,0,width,height);
 if(started&&!paused){
   ui();combatHud();
   if(profiler){measurePart(3);timingHud()}
 }
}

// The browser still presents at its own cadence. With unlocked rendering,
// process input, simulate and draw a complete frame in each queued task.
// Keep at most one task outstanding and yield to the next display callback
// when the tab stops presenting. Menus and the Canvas fallback use RAF only.
const frameChannel=gl&&typeof MessageChannel==='function'?new MessageChannel():null;
let frameQueued=false,lastRefresh=0;
function canRunFree(){
  return !!frameChannel&&prefs.unlocked&&!document.hidden&&!paused;
}
function renderTick(){
  frameQueued=false;
  if(document.hidden)return;
  frame(performance.now());
  if(canRunFree()){
    gl.flush();
    const now=performance.now();
    if(now>=nextExtraFrame&&now-lastRefresh<50){
      frameQueued=true;
      frameChannel.port2.postMessage(0);
    }
  }
}
function displayTick(ms){
  lastRefresh=performance.now();
  sampleRefresh(ms);
  if(!frameQueued)renderTick();
  requestAnimationFrame(displayTick);
}
if(frameChannel)frameChannel.port1.onmessage=renderTick;
document.addEventListener('visibilitychange',()=>{
  refreshSamples=refreshAt=callbackRate=nextExtraFrame=0;
  if(document.hidden&&started&&!paused)pauseGame();
});
requestAnimationFrame(displayTick);
