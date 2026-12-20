import fs from 'fs'; import path from 'path'; import http from 'http';
const D = '/tmp/claude-0/s/226561400190/scratchpad/ads', NM = '/tmp/claude-0/s/226561400190/scratchpad/dance/node_modules', BR = '/root/projects/Potential/public';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = u.startsWith('/three/') ? path.join(NM, u.slice(1)) : u.startsWith('/brand/') ? path.join(BR, u) : path.join(D, u);
  fs.readFile(file, (e, b) => { if (e) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(b); });
}).listen(8766, '127.0.0.1');
