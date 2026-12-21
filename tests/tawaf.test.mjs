import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import "../public/assets/jemaah.js";
const t=globalThis.Tawaf3D;
const crowd=t.group();

test("Setiap langkah memiliki geometri 3D, indeks, dan normal yang valid",()=>{
  for(const dark of [false,true]){
    const initial=t.model(dark,0);
    for(let i=0;i<t.poses;i++){
      const {vertices,indices}=t.model(dark,t.tau*i/t.poses);
      assert.ok(vertices.every(Number.isFinite));
      assert.equal(indices.length%3,0);
      assert.ok(indices.every(id=>id<vertices.length/9));
      for(let k=0;k<vertices.length;k+=9){
        assert.ok(Math.abs(1-Math.hypot(...vertices.subarray(k+3,k+6)))<1e-5);
      }
      if(i)assert.notDeepEqual(vertices,initial.vertices);
    }
  }
});

test("Jemaah bergerak berlawanan arah jarum jam dan tidak masuk ke dasar Ka'bah",()=>{
  for(const person of crowd){
    const a=t.position(person,0),b=t.position(person,.05);
    assert.ok(a.x*b.z-a.z*b.x<0);
  }
  for(let s=0;s<=160;s+=.5) {
    const frame=t.scene(crowd,s);
    assert.ok(frame.length>300);
    for(const {u,v,z,view,pose} of frame) {
      assert.ok(view>=0&&view<t.atlas.views&&pose>=0&&pose<t.poses*2);
      if(z<0)assert.ok(u<=396||u>=772);
      if(z>=0&&u>382&&u<787){
        const base=204+63*(u<564?(u-382)/182:(787-u)/223);
        assert.ok(v>base);
      }
    }
  }
});

test("Posisi pusat tawaf tetap sesuai pada HP, tablet, dan layar lebar",()=>{
  for(const [w,h,x,y] of [[320,275,1,.56],[390,354,1,.56],[768,532,1,.56],
    [1024,768,.83,.5],[1440,900,.83,.5],[1900,1000,.8,.2]]){
    const {scale,left,top}=t.layout(w,h,x,y);
    const cx=left+583*scale,cy=top+204*scale;
    assert.ok(cx>0&&cx<w&&cy>0&&cy<h);
    assert.ok(Math.abs(cx-((w-1672*scale)*x+1255*scale))<1e-6);
    assert.ok(Math.abs(cy-((h-941*scale)*y+780*scale))<1e-6);
  }
});

test("Tawaf otomatis mengikuti pengaturan gerak, amplop dan visibilitas tab",async()=>{
  const docEvents={},callbacks=new Map();
  let id=0, drawn=0, change, attr, visible;
  const ctx={setTransform(){},clearRect(){},save(){},restore(){},beginPath(){},rect(){},
    clip(){},ellipse(){},fill(){},drawImage(){drawn++}};
  const view={getContext:name=>name==="2d"?ctx:null,cloneNode(){return this},replaceWith(){},
    style:{},classList:{add(){}}};
  const media={matches:true,addEventListener(event,fn){change=fn}};
  const env={open:false};
  const picture={complete:true,naturalWidth:1672,clientWidth:390,clientHeight:354,parentElement:{}};
  const document={hidden:false,querySelector:s=>({"#tawaf":view,".panorama img":picture,"#amplop":env})[s],
    addEventListener(n,f){docEvents[n]=f}};
  const globals={Tawaf3D:t,document,window:{devicePixelRatio:2,matchMedia:()=>media,addEventListener(){},IntersectionObserver:true},
    getComputedStyle:()=>({objectPosition:"100% 56%"}),
    requestAnimationFrame:fn=>{callbacks.set(++id,fn);return id},cancelAnimationFrame:frame=>callbacks.delete(frame),
    Image:class{set src(url){assert.equal(url,"assets/langkah.webp?v=1");this.onload()}},
    MutationObserver:class{constructor(fn){attr=fn}observe(){}},
    IntersectionObserver:class{constructor(fn){visible=fn}observe(){}}};
  runInNewContext(readFileSync("public/assets/tawaf.js","utf8"),globals);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(drawn>0);
  visible([{isIntersecting:true}]);
  assert.equal(callbacks.size,0);
  media.matches=false;change();assert.equal(callbacks.size,1);
  for(const ms of [100,141]){
    const [[key,fn]]=callbacks;callbacks.delete(key);fn(ms);
  }
  assert.ok(drawn>800);
  env.open=true;attr();assert.equal(callbacks.size,0);
  env.open=false;attr();assert.equal(callbacks.size,1);
  document.hidden=true;docEvents.visibilitychange();assert.equal(callbacks.size,0);
  document.hidden=false;docEvents.visibilitychange();assert.equal(callbacks.size,1);
  visible([{isIntersecting:false}]);assert.equal(callbacks.size,0);
  visible([{isIntersecting:true}]);assert.equal(callbacks.size,1);
  media.matches=true;change();assert.equal(callbacks.size,0);
});
