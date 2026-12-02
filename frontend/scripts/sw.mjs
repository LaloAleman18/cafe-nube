import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const name = process.env.VITE_APP_NAME || "Café Nube";
writeFileSync(
  "dist/manifest.webmanifest",
  JSON.stringify({
    id: "/",
    name,
    short_name: name,
    lang: "es-MX",
    start_url: "/",
    display: "standalone",
    background_color: "#faf8f3",
    theme_color: "#294e3d",
    icons: [192, 512].map((size) => ({
      src: "/icon-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
    })),
  }),
);
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? files(dir + "/" + f.name) : [dir + "/" + f.name],
  );
}
const paths = files("dist").filter((p) => !p.endsWith("/sw.js"));
const hash = createHash("sha256");
for (const p of paths) hash.update(p).update(readFileSync(p));
const cache = "cafeteria-" + hash.digest("hex").slice(0, 18);
writeFileSync(
  "dist/sw.js",
  `
const cache=${JSON.stringify(cache)}, assets=${JSON.stringify(paths.map((p) => p.slice(4)))};
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cafeteria-')&&k!==cache).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.origin!==location.origin)return;
 if(url.pathname.startsWith('/api/')||url.pathname.startsWith('/actuator/')||url.pathname.startsWith('/swagger')||url.pathname.startsWith('/v3/'))return;
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(cache).then(c=>c.match('/offline.html'))));return;}
 if(assets.includes(url.pathname))e.respondWith(caches.open(cache).then(async c=>(await c.match(url.pathname))||fetch(e.request)));
});
`,
);
