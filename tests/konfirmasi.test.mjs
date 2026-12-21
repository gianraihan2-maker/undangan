import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import "../scripts/pack.mjs";
const {default:app} = await import("../dist/server/index.js");
const html = readFileSync("public/index.html","utf8");
const script = readFileSync("public/script.js","utf8");
const css = readFileSync("public/style.css","utf8");
const url = "https://undangan.example";
const ambil = (path,options={})=>app.fetch(new Request(url+path,options));

test("Sampul, amplop, tanggal dan lokasi",async()=>{
  assert.equal(await (await ambil("/")).text(),html);
  assert.match(html,/<title>Family Gathering 2026 \| CV Kunikita Persada<\/title>/);
  assert.match(html,/aria-label="Family Gathering 2026"/);
  assert.match(html,/aria-controls="amplop".*Buka Undangan/);
  assert.match(html,/<dialog id="amplop"/);
  assert.match(script,/amplop\.showModal\(\)/);
  assert.match(css,/@keyframes bentang/);
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.ok(html.includes("2026-12-25T08:00:00+07:00"));
  assert.ok(html.includes("Graha Patriot (Gedung Bela Negara)"));
  assert.ok(html.includes("https://maps.app.goo.gl/H9tyLdZkAPDDnRb3A"));
  assert.match(html,/Earth Tone/);
  assert.doesNotMatch(html,/masjid.webp|Jadwal sementara|menunggu konfirmasi panitia/i);
});

test("Semua sesi persis sesuai susunan terakhir",()=>{
  const judul = Array.from(html.matchAll(/<li><time datetime="(\d\d:\d\d)">(\d\d\.\d\d)<\/time> <span>([^<]+)<\/span><\/li>/g),
    m=>{assert.equal(m[1],m[2].replace(".",":"));return m[2]+" "+m[3].replaceAll("&amp;","&");});
  assert.deepEqual(judul,[
    "08.00 Check-in & Photobooth Moment",
    "09.00 Grand Opening",
    "09.15 Heart to Heart: The Purpose",
    "09.50 Circle of Growth",
    "10.25 Creative Stage: Team Akhwat",
    "11.00 Meet Our Captains",
    "11.35 ISHOMA",
    "13.05 Creative Stage: Team Ikhwan",
    "13.40 Time Travel: KUNIKITA 2013–2026",
    "14.40 Special Announcement",
    "15.00 Doa Bersama & Ramah Tamah"
  ]);
});

test("Konfirmasi di amplop dan di bagian bawah sama-sama menuju Google Form panitia",()=>{
  const tujuan="https://docs.google.com/forms/d/e/1FAIpQLSdGLnxeF471_dUJXOjxfdmPb85O4nb5g-AdArZaEPjely_IJQ/viewform";
  const links=Array.from(html.matchAll(/<a\b[^>]*href="(https:\/\/docs\.google\.com[^"]*)"[^>]*>([\s\S]*?)<\/a>/g));
  assert.equal(links.length,2);
  for (const [,href,isi] of links) {
    assert.equal(href,tujuan);
    assert.equal(isi.replace(/<[^>]+>/g,"").trim(),"Konfirmasi Kehadiran");
  }
  assert.doesNotMatch(html+script,/Isi di website|Isi Google Form|<form\b|\/api\/konfirmasi|form-tamu|sessionStorage/gi);
});
test("Website tidak menerima pendaftaran atau menyajikan data lama",async()=>{
  for(const path of ["/api/konfirmasi","/rekap","/.openai/hosting.json","/data/kehadiran.sqlite","/worker/index.js","/drizzle/0000_konfirmasi.sql"])
    assert.equal((await ambil(path)).status,404);
  assert.equal((await ambil("/api/konfirmasi",{method:"POST"})).status,405);
});
test("Gambar, font, gaya dan JavaScript dapat dimuat",async()=>{
  const refs=Array.from((html+css).matchAll(/['"](assets\/[a-z0-9_\-.]+|(?:style\.css|script\.js)\?[^"']+)['"]/ig),m=>m[1]);
  assert.ok(refs.includes("assets/makkah.webp") && refs.includes("assets/ciomy.webp"));
  for (const file of refs) {
    const r=await ambil("/"+file);
    assert.equal(r.status,200);
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),readFileSync("public/"+file.split("?")[0]));
  }
});
test("Lagu baru diputar otomatis dan berulang tanpa tombol suara atau jeda",async()=>{
  assert.match(html,/<audio id="lagu"[^>]*autoplay[^>]*loop[^>]*>/);
  assert.doesNotMatch(html,/<audio[^>]*\b(?:controls|muted)\b|music-note|info-lagu|class="control music|id="gerak"|Putar musik|Jeda animasi/);
  assert.match(html,/<source src="assets\/musik-undangan.m4a" type="audio\/mp4">/);
  assert.match(html,/<source src="assets\/musik-undangan.mp3" type="audio\/mpeg">/);
  assert.deepEqual([...html.matchAll(/<button\b[^>]*id="([^"]+)"/g)].map(v=>v[1]),["toggle","salin","tutup"]);
  assert.equal((await ambil("/assets/bersenja-gurau.mp3")).status,404);
});
for (const [ext,mime] of [["m4a","audio/mp4"],["mp3","audio/mpeg"]]) {
  test("Audio "+ext+" mendukung unduhan bertahap dan rentang byte",async()=>{
    const url="/assets/musik-undangan."+ext;
    const file=readFileSync("public"+url), n=file.length;
    const head=await ambil(url,{method:"HEAD"});
    assert.equal(head.headers.get("Content-Type"),mime);
    assert.equal(head.headers.get("Accept-Ranges"),"bytes");
    assert.equal(Number(head.headers.get("Content-Length")),n);
    for(const [range,start,end] of [["0-1",0,1],["1-5000",1,5000],["65536-135441",65536,135441],["-365",n-365,n-1],[(n-99)+"-",n-99,n-1],["0-",0,n-1]]) {
      const r=await ambil(url,{headers:{Range:"bytes="+range}});
      assert.equal(r.status,206);
      assert.equal(r.headers.get("content-range"),"bytes "+start+"-"+end+"/"+n);
      assert.deepEqual(Buffer.from(await r.arrayBuffer()),file.subarray(start,end+1));
    }
    assert.equal((await ambil(url,{headers:{Range:"bytes=999999999-"}})).status,416);
  });
}

test("Sambutan dan penutup terbaru muncul satu kali",()=>{
  const copy=html.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
  for(const phrase of [
    "Assalamu'alaikum Warahmatullahi Wabarakatuh,",
    "Halo Keluarga Besar CV Kunikita Persada!",
    "Alhamdulillah, akhirnya kita bisa kumpul lagi!",
    "Setelah sekian lama sibuk dengan pekerjaan masing-masing, Allah SWT kasih kita kesempatan untuk bertemu dan bersilaturahmi lagi.",
    "Ucap Rasulullah, silaturahmi bukan hanya membangun keakraban, tapi juga buat rezeki lancar dan umur berkah. MasyaAllah.",
    "Jadi, yuk luangkan waktu sejenak dari kesibukan. Kita tinggalkan dulu laptop dan pekerjaan, ganti dengan moment kebersamaan ini.",
    "Sampai jumpa di tempat"
  ]) assert.equal(copy.split(phrase).length,2,phrase);
  assert.doesNotMatch(copy,/Mari luangkan waktu untuk bersilaturahmi|Sampai jumpa di Garut|Undangan keluarga besar CV Kunikita Persada/i);
});

test("Aset animasi tetap tersedia tanpa tombol jeda di sampul",async()=>{
  assert.match(html,/class="panorama"[^>]*>.*id="tawaf"/);
  assert.doesNotMatch(html,/id="gerak"/);
  for(const file of ["jemaah.js","tawaf.js","langkah.webp"]){
    const res=await ambil("/assets/"+file+(file==="tawaf.js"?"?v=2":"?v=1"));
    assert.equal(res.status,200);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),readFileSync("public/assets/"+file));
  }
});
