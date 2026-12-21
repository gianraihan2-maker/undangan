// Dijalankan dengan Node.js 24 tanpa paket eksternal. Hanya untuk server mandiri.
import {createServer} from "node:http";
import {Readable} from "node:stream";
import "./pack.mjs";

const {default: app} = await import("../dist/server/index.js");
const opt = name => {
  const i = process.argv.indexOf("--"+name);
  return i === -1 ? undefined : process.argv[i+1];
};
const dev = process.argv.includes("--dev");
const port = Number(opt("port") || process.env.PORT || 3000);
const host = opt("host") || process.env.HOST || (dev ? "0.0.0.0" : "127.0.0.1");
const server = createServer(async (req, res) => {
  try {
    const origin = process.env.PUBLIC_ORIGIN || ("http://" + req.headers.host);
    const url = new URL(req.url,origin);
    if (url.origin !== new URL(origin).origin) {res.writeHead(400); res.end(); return;}
    const init = {method:req.method, headers:req.headers};
    if (!["GET","HEAD"].includes(req.method)) {
      init.body = Readable.toWeb(req);
      init.duplex = "half";
    }
    const result = await app.fetch(new Request(url,init));
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});
server.listen(port,host,()=>console.log("CV Kunikita Persada",host,port,dev ? "Uji lokal" : "Undangan"));
