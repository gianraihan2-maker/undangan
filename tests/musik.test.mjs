import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const script=readFileSync("public/script.js","utf8");

// Jalankan kode halaman langsung dengan pemutar audio simulasi.
function halaman({tolak=0,aktif=false}={}) {
  const document=new EventTarget();
  const lagu=new EventTarget();
  let percobaan=0;
  lagu.paused=!aktif;
  lagu.play=async()=>{
    percobaan++;
    if(percobaan<=tolak)throw new Error("NotAllowedError");
    lagu.paused=false;
    lagu.dispatchEvent(new Event("playing"));
  };
  const amplop=Object.assign(new EventTarget(),{open:false,showModal(){this.open=true}});
  const buka=new EventTarget();
  const els={
    "#lagu":lagu,"#amplop":amplop,"#buka":buka,"#menu":{hidden:true},
    "#beranda time":{dateTime:"2026-12-25"},
    "#lokasi time[datetime*='T']":{dateTime:"2026-12-25T08:00:00+07:00"}
  };
  document.querySelector=name=>els[name]??new EventTarget();
  document.querySelectorAll=()=>[];
  runInNewContext(script,{document,window:new EventTarget(),location:{hash:""},
    navigator:{onLine:true},setTimeout(){}});
  const kirim=name=>document.dispatchEvent(new Event(name));
  return {lagu,kirim,jumlah:()=>percobaan,amplop,
    buka(){kirim("click");buka.dispatchEvent(new Event("click",{cancelable:true}))}};
}

test("Autoplay langsung tidak menduplikasi lagu dan menghormati jeda dari perangkat",()=>{
  const h=halaman();
  assert.equal(h.jumlah(),1);
  assert.equal(h.lagu.paused,false);
  h.lagu.paused=true;
  h.buka();
  assert.equal(h.amplop.open,true);
  assert.equal(h.jumlah(),1);
  assert.equal(halaman({aktif:true}).jumlah(),0);
});
test("Buka Undangan juga memulai lagu jika browser menahan autoplay",()=>{
  const h=halaman({tolak:1});
  assert.equal(h.lagu.paused,true);
  h.buka();
  assert.equal(h.jumlah(),2);
  assert.equal(h.amplop.open,true);
  assert.equal(h.lagu.paused,false);
});
test("Ketukan layar atau keyboard memulai musik satu kali",()=>{
  for(const jenis of ["touchend","keydown"]) {
    const h=halaman({tolak:1});
    h.kirim(jenis);
    assert.equal(h.lagu.paused,false);
    h.buka();
    assert.equal(h.jumlah(),2);
  }
});
test("Amplop tetap terbuka walaupun audio tidak bisa dimainkan",()=>{
  const h=halaman({tolak:Infinity});
  h.buka();
  assert.equal(h.amplop.open,true);
  assert.equal(h.lagu.paused,true);
});
