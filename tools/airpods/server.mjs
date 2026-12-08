import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { createSocket } from 'node:dgram';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';

const { WebSocketServer } = createRequire(import.meta.url)('./vendor/ws');
const host = '127.0.0.1';
const port = 4261;
const authority = `${host}:${port}`;
export const origin = `http://${authority}`;
const publicOrigin = 'https://cecilia-huu.github.io';
const contents = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2',
};
const files = new Set([
  'index.html', 'style.css', 'studio.mjs', 'i18n.mjs', 'earbud.mjs', 'motion.mjs',
  'hand-camera.mjs', 'hand-gesture.mjs', 'airpods-input.mjs', 'knob-turn.mjs', 'drop.mjs', 'draws.mjs', 'sound.mjs',
  'gifts.mjs', 'key.mjs', 'portrait.mjs', 'result-card.mjs', 'reveal.mjs',
  'assets/good-things-club.glb', 'assets/lilita.woff2', 'assets/catalog.json', 'assets/palettes.json',
  'vendor/three/build/three.core.min.js', 'vendor/three/build/three.module.min.js',
  'vendor/three/addons/loaders/GLTFLoader.js', 'vendor/three/addons/utils/BufferGeometryUtils.js',
]);
const headers = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/; connect-src 'self' blob: ws://127.0.0.1:4261 https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/ https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task; img-src 'self' blob: data:; media-src 'self' blob:; worker-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Permissions-Policy': 'camera=(self), microphone=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

function localRequest(request) {
  return request.headers.host === authority && request.socket.remoteAddress === host;
}

export function acceptsUpgrade(request, pairing) {
  if (!localRequest(request) || request.url !== '/motion') return false;
  if (request.headers.origin === origin) return true;
  if (request.headers.origin !== publicOrigin || !pairing) return false;
  const protocol = request.headers['sec-websocket-protocol'];
  if (typeof protocol !== 'string' || !/^gtc\.[a-f0-9]{32}$/.test(protocol)) return false;
  return timingSafeEqual(Buffer.from(protocol.slice(4)), pairing);
}

export async function serve(request, response) {
  if (!localRequest(request) || !['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(403, headers).end();
    return;
  }
  const path = request.url?.split('?', 1)[0];
  const file = path === '/' ? 'index.html' : path?.slice(1);
  if (!files.has(file)) {
    response.writeHead(404, headers).end();
    return;
  }
  try {
    const bytes = await readFile(new URL(`../../${file}`, import.meta.url));
    response.writeHead(200, {
      ...headers, 'Content-Type': contents[extname(file)], 'Content-Length': bytes.length,
    }).end(request.method === 'HEAD' ? undefined : bytes);
  } catch {
    response.writeHead(404, headers).end();
  }
}

export function readMotion(packet, address, token, now = Date.now()) {
  if (address !== host || packet.length > 384) return undefined;
  try {
    const value = JSON.parse(packet);
    if (typeof value.token !== 'string' || !/^[a-f0-9]{64}$/.test(value.token) ||
        !timingSafeEqual(Buffer.from(value.token), token) ||
        ![0, 1, 2].includes(value.source) || !Number.isFinite(value.tick) ||
        value.tick < 0 || value.tick >= 10000 || !Array.isArray(value.q) ||
        value.q.length !== 4 || !value.q.every(Number.isFinite) ||
        Math.abs(Math.hypot(...value.q) - 1) > .001) return undefined;
    return { input: 'real-udp', time: now, tick: value.tick, source: value.source, q: value.q };
  } catch {
    return undefined;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const token = Buffer.from(randomBytes(32).toString('hex'));
  const pairing = Buffer.from(randomBytes(16).toString('hex'));
  const server = createServer(serve);
  const sockets = new WebSocketServer({ noServer: true, perMessageDeflate: false, maxPayload: 256 });
  const sensor = createSocket('udp4');
  let bridge;
  let closing = false;
  let lastAck = 0;

  function end() {
    if (closing) return;
    closing = true;
    for (const client of sockets.clients) client.terminate();
    sockets.close();
    server.close();
    try { sensor.close(); } catch {}
    bridge?.kill();
  }

  server.on('upgrade', (request, connection, buffer) => {
    if (!acceptsUpgrade(request, pairing)) {
      connection.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, connection, buffer, client => {
      client.on('error', () => client.terminate());
      client.on('message', () => client.close(1008));
      client.send(JSON.stringify({ state: 'waiting' }));
    });
  });
  sensor.on('message', (packet, info) => {
    const motion = readMotion(packet, info.address, token);
    if (!motion) return;
    const active = [...sockets.clients].filter(client => client.readyState === client.OPEN);
    if (!active.length) return;
    if (motion.time - lastAck >= 400) {
      lastAck = motion.time;
      sensor.send(token, info.port, host, () => {});
    }
    const wire = JSON.stringify(motion);
    for (const client of active) {
      if (client.bufferedAmount < 1024) client.send(wire);
    }
  });

  for (const serverPart of [server, sensor]) {
    serverPart.on('error', error => {
      console.error(error.code === 'EADDRINUSE' ? '本地体验端口已占用，请先关闭旧的启动窗口。' : '无法启动本地连接。');
      process.exitCode = 1;
      end();
    });
  }

  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, end);
  sensor.bind(0, host, () => {
    server.listen(port, host, () => {
      console.log(`本地体验已开启：${origin}/  按 Ctrl+C 关闭。`);
      console.log(`线上页面连接码：${pairing}`);
      const app = process.argv[2];
      if (!app) return;
      const openPage = spawn('/usr/bin/open', [`${origin}/`], { stdio: 'ignore' });
      openPage.on('error', () => console.error('请手动打开终端中显示的本地地址。'));
      bridge = spawn('/usr/bin/open', ['-n', '-W', app, '--args',
        String(sensor.address().port), token.toString()], { stdio: 'ignore' });
      bridge.on('error', () => console.error('采集助手暂不可用，仍可使用鼠标或触屏。'));
    });
  });
}
