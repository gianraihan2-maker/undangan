"use strict";
const $ = selector => document.querySelector(selector);
const menu = $("#menu");
const tombol = $("#toggle");
const ikonMenu = tombol.innerHTML;
function tampilMenu(buka) {
  menu.hidden = !buka;
  tombol.setAttribute("aria-expanded", String(buka));
  tombol.setAttribute("aria-label", buka ? "Tutup menu" : "Buka menu");
  tombol.innerHTML = buka ? '<svg aria-hidden="true"><use href="#close"/></svg>' : ikonMenu;
}
tombol.addEventListener("click", () => tampilMenu(menu.hidden));
document.addEventListener("click", e => {
  if (!menu.hidden && !e.composedPath().includes(tombol)) tampilMenu(false);
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && !menu.hidden) { tampilMenu(false); tombol.focus(); }
});
document.addEventListener("focusin", e => {
  if (!menu.hidden && !e.target.closest("header")) tampilMenu(false);
});

// Check-in pukul 08.00 WIB. Pukul 15.00 adalah awal sesi terakhir.
const awal = Date.parse(document.querySelector("#lokasi time[datetime*='T']").dateTime);
const akhir = Date.parse($("#beranda time").dateTime + "T00:00:00+07:00") + 86400000;
const bidang = document.querySelectorAll(".countdown b");
function hitungMundur() {
  const kini = Date.now();
  if (kini >= awal) {
    $(".countdown").hidden = true;
    $("#status").textContent = kini < akhir ? "Hari ini kita berkumpul di Graha Patriot (Gedung Bela Negara)" : "Terima kasih sudah berkumpul bersama kami!";
    if (kini < akhir) setTimeout(hitungMundur, akhir - kini + 10);
    return;
  }
  const sisa = Math.ceil((awal - kini) / 1000);
  const angka = [Math.floor(sisa / 86400), Math.floor(sisa / 3600) % 24, Math.floor(sisa / 60) % 60, sisa % 60];
  bidang.forEach((el, i) => el.textContent = String(angka[i]).padStart(2, "0"));
  setTimeout(hitungMundur, 1000);
}
hitungMundur();

// Arahkan tautan lama ke tombol Google Form yang baru.
if (location.hash === "#form-website") location.replace("#konfirmasi");
const peta = $("#map");
function cekPeta() {
  const luring = navigator.onLine === false;
  peta.hidden = luring;
  $("#offline").hidden = !luring;
}
cekPeta();
window.addEventListener("offline", cekPeta);
window.addEventListener("online", () => { cekPeta(); peta.src = peta.src; });

// Google Form langsung terbuka di tab tersendiri. Tautan bisa disalin untuk browser lain.
const salin = $("#salin");
salin.hidden = false;
salin.addEventListener("click", async () => {
  const pesan = $("#info-salin"), input = $("#tautan");
  try {
    await navigator.clipboard.writeText($("#google").href);
    input.hidden = true;
    pesan.textContent = "Tautan disalin. Tempel di browser pilihanmu.";
  } catch {
    input.value = $("#google").href;
    input.hidden = false;
    input.select();
    pesan.textContent = "Pilih dan salin tautan di bawah ini.";
  }
});

// Coba langsung. Bila autoplay bersuara ditahan, coba lagi pada interaksi tamu.
const lagu = $("#lagu");
lagu.volume = 0.48;
const interaksi = ["click", "touchend", "keydown"];
const opsiPemicu = {capture:true, passive:true};

async function mulaiLagu() {
  if (!lagu.paused) return;
  try {
    if (lagu.error) lagu.load();
    await lagu.play();
  } catch {
    // Biarkan undangan terbuka sekalipun browser belum mengizinkan audio.
  }
}

// Setelah pemutaran pertama, hormati jeda dari sistem atau perangkat tamu.
function lepasPemicu() {
  for (const jenis of interaksi) document.removeEventListener(jenis, mulaiLagu, opsiPemicu);
}
if (lagu.paused) {
  for (const jenis of interaksi) {
    document.addEventListener(jenis, mulaiLagu, opsiPemicu);
  }
  lagu.addEventListener("playing", lepasPemicu, {once:true});
  mulaiLagu();
}

// Amplop tetap terbuka hingga tamu selesai membaca atau memilih detail acara.
const amplop = $("#amplop");
const buka = $("#buka");
buka.addEventListener("click", event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (typeof amplop.showModal !== "function") return;
  event.preventDefault();
  if (!amplop.open) {
    amplop.showModal();
    amplop.scrollTop = 0;
  }
});
$("#tutup").addEventListener("click", () => amplop.close());
amplop.addEventListener("click", event => {
  if (event.target !== amplop) return;
  const kotak = amplop.getBoundingClientRect();
  if (event.clientX < kotak.left || event.clientX > kotak.right ||
      event.clientY < kotak.top || event.clientY > kotak.bottom) amplop.close();
});
$("#detail-surat").addEventListener("click", event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  amplop.close();
  $("#salam").focus({preventScroll:true});
});
