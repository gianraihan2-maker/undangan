// Baca di komputer server saja. Jangan simpan hasil ekspor di folder public.
import {DatabaseSync} from "node:sqlite";
import {resolve} from "node:path";
const filename = resolve(process.env.DATA_DIR || "data", "kehadiran.sqlite");
import {existsSync} from "node:fs";
if (!existsSync(filename)) {
  console.error("Database lokal belum tersedia. Periksa lokasi arsip versi sebelumnya di DATA_DIR.");
  process.exit(1);
}
const db = new DatabaseSync(filename,{readOnly:true});
const baris = db.prepare(`SELECT datetime(dibuat_utc, '+7 hours') AS waktu, nama, kehadiran,
   pendamping, hubungan FROM konfirmasi ORDER BY dibuat_utc, rowid`).iterate();
const csv = v => '"' + String(v??"").replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""') + '"';
process.stdout.write("\ufeffWaktu WIB,Nama,Kehadiran,Nama pendamping,Hubungan\r\n");
for(const r of baris) process.stdout.write(Object.values(r).map(csv).join(",")+"\r\n");
db.close();
