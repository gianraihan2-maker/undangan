import {readdirSync,readFileSync,writeFileSync,cpSync,mkdirSync,rmSync,existsSync} from "node:fs";
import {extname} from "node:path";
import {fileURLToPath} from "node:url";

process.chdir(fileURLToPath(new URL("..",import.meta.url)));
const types = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",".woff":"font/woff",".txt":"text/plain; charset=utf-8",
  ".webp":"image/webp",".svg":"image/svg+xml",".mp3":"audio/mpeg",".m4a":"audio/mp4"};
const files = {};
const paths = ["index.html","style.css","script.js",...readdirSync("public/assets").sort().map(name => "assets/"+name)];
for (const name of paths) {
  const mime = types[extname(name)];
  if (!mime) throw new Error("Jenis file tidak dikenali " + name);
  const content = readFileSync("public/"+name);
  files["/"+name] = [mime, content.length, content.toString("base64")];
}
const source = readFileSync("worker/index.js","utf8");
if (!source.includes("/*ISI_BERKAS*/{}")) throw new Error("Penanda untuk berkas belum dipasang");
const worker = source.replace("/*ISI_BERKAS*/{}",()=>JSON.stringify(files));
rmSync("dist",{recursive:true,force:true});
mkdirSync("dist/server",{recursive:true});
writeFileSync("dist/server/index.js",worker);
cpSync("drizzle","dist/drizzle",{recursive:true});
if (existsSync(".openai/hosting.json")) {
  mkdirSync("dist/.openai",{recursive:true});
  cpSync(".openai/hosting.json","dist/.openai/hosting.json");
}
