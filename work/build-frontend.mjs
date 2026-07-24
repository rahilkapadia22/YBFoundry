import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const origin = "https://venture-foundry--akapadiausa.replit.app";

const assets = {
  js: `${origin}/assets/index-slcDifZ4.js`,
  css: `${origin}/assets/index-Z_V-IFZs.css`,
  favicon: `${origin}/favicon.svg`
};

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Unable to download ${url}: ${response.status}`);
  return response.text();
}

const [originalJs, css, favicon] = await Promise.all([
  download(assets.js),
  download(assets.css),
  download(assets.favicon)
]);

const originalSubmit = 'o=c=>{if(c.website_url&&c.website_url.length>0){t(!0);return}if((Date.now()-s.current)/1e3<8){t(!0);return}console.log("Application submitted:",c),t(!0),window.scrollTo({top:0,behavior:"smooth"})}';
const connectedSubmit = 'o=async c=>{if(c.website_url&&c.website_url.length>0){t(!0);return}if((Date.now()-s.current)/1e3<8){t(!0);return}try{const u=await fetch("/api/applications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(c)});if(!u.ok)throw new Error("Unable to submit application");t(!0),window.scrollTo({top:0,behavior:"smooth"})}catch{window.alert("We could not submit your application. Please check your connection and try again.")}}';

const occurrences = originalJs.split(originalSubmit).length - 1;
if (occurrences !== 1) {
  throw new Error(`Expected one form handler to patch, found ${occurrences}`);
}

let connectedJs = originalJs.replace(originalSubmit, connectedSubmit);
if (connectedJs.includes('console.log("Application submitted:",c)')) {
  throw new Error("The placeholder form handler is still present");
}

const contactReplacements = [
  [
    "Contact email will be available here shortly.",
    "For questions, partnerships, and fellowship inquiries, email us directly."
  ],
  [
    'y.jsx("p",{className:"text-muted-foreground text-sm italic",children:"[Email address coming soon]"})',
    'y.jsx("a",{href:"mailto:info@ybventurefoundry.com",className:"text-primary underline hover:text-primary/80 transition-colors text-sm",children:"info@ybventurefoundry.com"})'
  ]
];

for (const [placeholder, replacement] of contactReplacements) {
  if (!connectedJs.includes(placeholder)) {
    throw new Error(`Expected contact placeholder to patch: ${placeholder}`);
  }
  connectedJs = connectedJs.replace(placeholder, replacement);
}

await mkdir(resolve(root, "assets"), { recursive: true });
await writeFile(resolve(root, "assets/index.js"), connectedJs);
await writeFile(resolve(root, "assets/index.css"), css);
await writeFile(resolve(root, "favicon.svg"), favicon);

console.log(`Captured exact frontend: ${connectedJs.length} JS bytes, ${css.length} CSS bytes.`);
