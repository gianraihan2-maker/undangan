// Hanya aset publik terdaftar. Seluruh konfirmasi baru berlangsung di Google Form.
const berkas = /*ISI_BERKAS*/{};

function rentang(header, size) {
  if (!header) return {start:0,end:size-1};
  const m = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(size - Number(m[2]),0);
  const end = m[1] && m[2] ? Math.min(Number(m[2]),size-1) : size-1;
  if (start >= size || start > end) return null;
  return {start, end};
}

// Dekode hanya byte yang diminta oleh pemutar audio.
function baca(base64, start, end) {
  const awal = Math.floor(start / 3) * 4;
  const akhir = (Math.floor(end / 3)+1)*4;
  const blok = base64.slice(awal,akhir);
  let bytes;
  if (typeof Uint8Array.fromBase64 === "function") bytes = Uint8Array.fromBase64(blok);
  else {
    const raw = atob(blok);
    bytes = new Uint8Array(raw.length);
    for (let i=0; i<raw.length; i++) bytes[i] = raw.charCodeAt(i);
  }
  return bytes.subarray(start % 3,start % 3 + end - start + 1);
}
export default {
  async fetch(req) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return new Response(null,{status:405,headers:{Allow:"GET, HEAD"}});
    }
    const {pathname} = new URL(req.url);
    const file = pathname === "/" ? "/index.html" : pathname;
    if (!Object.hasOwn(berkas,file)) return new Response("Halaman tidak ditemukan.",{status:404});
    const [tipe,size,isi] = berkas[file];
    const headers = new Headers({
      "Content-Type":tipe, "X-Content-Type-Options":"nosniff",
      "Cache-Control":file.startsWith("/assets/") ? "public, max-age=86400" : "no-cache",
      "Referrer-Policy":"strict-origin-when-cross-origin",
      "Content-Security-Policy":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'self'; frame-src https://www.google.com https://maps.google.com; base-uri 'none'; object-src 'none'; form-action 'self'"
    });
    const audio = tipe.startsWith("audio/");
    if (audio) headers.set("Accept-Ranges","bytes");
    const range = audio && req.method === "GET" && req.headers.get("Range");
    const lokasi = rentang(range,size);
    if (!lokasi) {
      headers.set("Content-Range","bytes */" + size);
      return new Response(null,{status:416,headers});
    }
    const {start,end} = lokasi;
    headers.set("Content-Length",String(end-start+1));
    if (range) headers.set("Content-Range","bytes " + start + "-" + end + "/" + size);
    const body = req.method === "HEAD" ? null : baca(isi,start,end);
    return new Response(body,{status:range ? 206 : 200,headers});
  }
};
