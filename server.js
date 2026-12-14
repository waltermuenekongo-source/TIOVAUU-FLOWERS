'use strict';

/**
 * TIOVAUU Flowers — aplicação local para VS Code.
 * Requer apenas Node.js 18+ (sem dependências externas).
 * Site público: http://localhost:3000/
 * Painel ADM:   http://localhost:3000/admin
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const CONFIG_FILE = path.join(ROOT, 'config.json');
const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || '';
const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_SECRET_KEY);

async function supabaseRequest(endpoint, options = {}) {
  if (!USE_SUPABASE) throw new Error('Supabase não configurado. Define SUPABASE_URL e SUPABASE_SECRET_KEY nas variáveis de ambiente.');
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SECRET_KEY,
      Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Supabase (${response.status}): ${body.slice(0, 500)}`);
  return body ? JSON.parse(body) : null;
}
const HOST = process.env.HOST || '0.0.0.0';
const SESSION_HOURS = 8;
const MAX_JSON_BYTES = 8 * 1024 * 1024;
const ALLOWED_STATUSES = ['Pendente', 'Confirmado', 'Em preparação', 'Saiu para entrega', 'Concluído', 'Cancelado'];

for (const dir of [DATA_DIR, UPLOAD_DIR]) fs.mkdirSync(dir, { recursive: true });

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') console.error(`Aviso: não foi possível ler ${path.basename(file)}:`, error.message);
    return fallback;
  }
}

function writeJson(file, value) {
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(temp, file);
}

const defaultStore = {
  loja: 'TIOVAUU Flowers',
  whatsapp: '',
  telefone: '',
  email: '',
  logo: '',
  frase: 'Flores que falam por si. Há um buquê para cada momento da sua vida.',
  tipos: [
    'Flores', 'Chocolate', 'Bolacha', 'Dinheiro', 'Objeto',
    'Misto Flores e Chocolate', 'Misto Dinheiro e Flores',
    'Misto Objeto, Dinheiro, Flores e Chocolate',
    'Aniversariante', 'Finalista', 'Namorados', 'Casados'
  ],
  perto: ['Huíla|Matala', 'Huíla|Lubango'],
  extra: {},
  buques: [
    { id: 'bq-1', nome: 'Paixão vermelha', tipo: 'Flores', preco: 15000, preco2: 18000, foto: '' },
    { id: 'bq-2', nome: 'Doze rosas', tipo: 'Flores', preco: 22000, preco2: 25000, foto: '' },
    { id: 'bq-3', nome: 'Dia de sol', tipo: 'Flores', preco: 12000, preco2: 15000, foto: '' },
    { id: 'bq-4', nome: 'Jardim misto', tipo: 'Misto Flores e Chocolate', preco: 9000, preco2: 12000, foto: '' },
    { id: 'bq-5', nome: 'Doce surpresa', tipo: 'Chocolate', preco: 18000, preco2: 21000, foto: '' },
    { id: 'bq-6', nome: 'Buquê de notas (só o arranjo)', tipo: 'Dinheiro', preco: 30000, preco2: 33000, foto: '' },
    { id: 'bq-7', nome: 'Caixinha crocante', tipo: 'Bolacha', preco: 8000, preco2: 11000, foto: '' },
    { id: 'bq-8', nome: 'Feliz aniversário', tipo: 'Aniversariante', preco: 17000, preco2: 20000, foto: '' },
    { id: 'bq-9', nome: 'Meu diploma', tipo: 'Finalista', preco: 20000, preco2: 23000, foto: '' },
    { id: 'bq-10', nome: 'Meu amor', tipo: 'Namorados', preco: 19000, preco2: 22000, foto: '' }
  ],
  updatedAt: new Date().toISOString()
};

if (!fs.existsSync(STORE_FILE)) writeJson(STORE_FILE, defaultStore);
if (!fs.existsSync(ORDERS_FILE)) writeJson(ORDERS_FILE, []);

let config = readJson(CONFIG_FILE, null);
if (!config) {
  config = { adminUser: process.env.ADMIN_USER || 'admin', adminPassword: process.env.ADMIN_PASSWORD || 'TROQUE-ESTA-SENHA' };
  writeJson(CONFIG_FILE, config);
}
if (!config.adminUser) config.adminUser = 'admin';
if (!config.adminPassword || config.adminPassword === 'TROQUE-ESTA-SENHA') {
  console.error('ERRO: define ADMIN_PASSWORD no ambiente ou uma senha válida no ficheiro config.json.');
  if (process.env.RENDER) process.exit(1);
}

const sessions = new Map();
const loginAttempts = new Map();

async function getStore() {
  if (!USE_SUPABASE) return readJson(STORE_FILE, defaultStore);
  const rows = await supabaseRequest('app_state?id=eq.main&select=payload');
  if (rows && rows.length && rows[0].payload && Object.keys(rows[0].payload).length) return { ...defaultStore, ...rows[0].payload };
  await saveStore(defaultStore);
  return defaultStore;
}
async function saveStore(store) {
  if (!USE_SUPABASE) return writeJson(STORE_FILE, store);
  await supabaseRequest('app_state?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ id: 'main', payload: store, updated_at: new Date().toISOString() }) });
}
async function getOrders() {
  if (!USE_SUPABASE) return readJson(ORDERS_FILE, []);
  const rows = await supabaseRequest('orders?select=payload&order=created_at.desc');
  return (rows || []).map(row => row.payload).filter(Boolean);
}
async function saveOrder(order) {
  if (!USE_SUPABASE) {
    const orders = readJson(ORDERS_FILE, []);
    const index = orders.findIndex(item => item.id === order.id);
    if (index >= 0) orders[index] = order; else orders.push(order);
    return writeJson(ORDERS_FILE, orders);
  }
  await supabaseRequest('orders?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ id: order.id, payload: order, created_at: order.recebido }) });
}
function cleanText(value, max = 250) { return String(value ?? '').trim().slice(0, max); }
function money(value) { return new Intl.NumberFormat('pt-PT').format(Number(value) || 0) + ' Kz'; }
function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}
function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const index = part.indexOf('=');
    return index < 0 ? [part, ''] : [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
  }));
}
function sessionFor(req) {
  const token = parseCookies(req.headers.cookie || '').tiovau_session;
  if (!token) return null;
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  session.expiresAt = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
  return token;
}
function requireAdmin(req, res) {
  if (sessionFor(req)) return true;
  sendJson(res, 401, { error: 'A sessão terminou. Entra novamente no painel ADM.' });
  return false;
}
function sendJson(res, status, value, headers = {}) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers
  });
  res.end(body);
}
function sendText(res, status, text, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(text);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        reject(Object.assign(new Error('O pedido é demasiado grande.'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch { reject(Object.assign(new Error('O conteúdo enviado não é JSON válido.'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}
function requireFields(obj, keys) {
  for (const key of keys) if (!cleanText(obj[key])) throw Object.assign(new Error(`Preenche o campo: ${key}.`), { status: 400 });
}
function publicStore(store) {
  return {
    loja: store.loja, whatsapp: store.whatsapp, telefone: store.telefone,
    email: store.email, logo: store.logo, frase: store.frase,
    tipos: store.tipos || [], perto: store.perto || [], extra: store.extra || {},
    buques: store.buques || [], updatedAt: store.updatedAt
  };
}
function calculateReport(orders) {
  const result = {
    totalPedidos: orders.length, pendentes: 0, emAndamento: 0, concluidos: 0,
    cancelados: 0, valorConcluidosKz: 0, valorEmAndamentoKz: 0,
    pedidosSemValorDefinido: 0, meses: []
  };
  const months = new Map();
  for (const order of orders) {
    const status = order.estado || 'Pendente';
    const value = Number(order.valorNumerico);
    if (!Number.isFinite(value)) result.pedidosSemValorDefinido++;
    if (status === 'Pendente') result.pendentes++;
    if (['Confirmado', 'Em preparação', 'Saiu para entrega'].includes(status)) {
      result.emAndamento++;
      if (Number.isFinite(value)) result.valorEmAndamentoKz += value;
    }
    if (status === 'Concluído') {
      result.concluidos++;
      if (Number.isFinite(value)) result.valorConcluidosKz += value;
      const date = new Date(order.recebido);
      if (!Number.isNaN(date.getTime())) {
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const row = months.get(key) || { mes: `${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`, pedidos: 0, valorKz: 0 };
        row.pedidos++;
        if (Number.isFinite(value)) row.valorKz += value;
        months.set(key, row);
      }
    }
    if (status === 'Cancelado') result.cancelados++;
  }
  result.meses = [...months.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12).map(([, row]) => row);
  return result;
}

async function handleApi(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/store') {
    return sendJson(res, 200, publicStore(await getStore()));
  }

  if (req.method === 'POST' && pathname === '/api/orders') {
    const body = await readBody(req);
    requireFields(body, ['id', 'nome', 'tel', 'prov', 'mun', 'bairro', 'data', 'hora']);
    const store = await getStore();
    const product = store.buques.find(item => String(item.id) === String(body.id));
    if (!product) return sendJson(res, 404, { error: 'Este buquê já não está disponível. Atualiza o catálogo.' });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanText(body.data, 10))) throw Object.assign(new Error('A data de entrega é inválida.'), { status: 400 });
    if (!/^[0-9+() .-]{9,22}$/.test(cleanText(body.tel, 22))) throw Object.assign(new Error('Confirma o número de telefone.'), { status: 400 });
    const near = (store.perto || []).includes(`${cleanText(body.prov)}|${cleanText(body.mun)}`);
    const value = near ? Number(product.preco) : Number(product.preco2);
    const priceLabel = `${money(value)} (${near ? 'perto' : 'longe'})`;
    const order = {
      id: crypto.randomUUID(), recebido: new Date().toISOString(),
      produtoId: product.id, buque: product.nome, tipo: product.tipo,
      preco: priceLabel, valorNumerico: Number.isFinite(value) ? value : null,
      nome: cleanText(body.nome, 100), telefone: cleanText(body.tel, 30),
      provincia: cleanText(body.prov, 80), municipio: cleanText(body.mun, 100),
      bairro: cleanText(body.bairro, 160), data: cleanText(body.data, 10),
      hora: cleanText(body.hora, 5), objeto: cleanText(body.objeto, 160),
      dedicatória: cleanText(body.msg, 500), estado: 'Pendente'
    };
    await saveOrder(order);
    return sendJson(res, 201, { sucesso: true, mensagem: 'Pedido registado com sucesso.', pedido: { id: order.id, preco: order.preco }, whatsapp: store.whatsapp || '' });
  }

  if (req.method === 'POST' && pathname === '/api/admin/login') {
    const body = await readBody(req);
    const ip = req.socket.remoteAddress || 'local';
    const attempts = loginAttempts.get(ip) || { count: 0, reset: Date.now() + 10 * 60 * 1000 };
    if (attempts.reset < Date.now()) { attempts.count = 0; attempts.reset = Date.now() + 10 * 60 * 1000; }
    if (attempts.count >= 8) return sendJson(res, 429, { error: 'Muitas tentativas. Aguarda 10 minutos.' });
    if (!safeEqual(body.username || '', config.adminUser) || !safeEqual(body.password || '', config.adminPassword)) {
      attempts.count++;
      loginAttempts.set(ip, attempts);
      return sendJson(res, 401, { error: 'Utilizador ou senha incorretos.' });
    }
    loginAttempts.delete(ip);
    const token = crypto.randomBytes(32).toString('base64url');
    sessions.set(token, { expiresAt: Date.now() + SESSION_HOURS * 60 * 60 * 1000 });
    const secureCookie = req.socket.encrypted || req.headers['x-forwarded-proto'] === 'https';
    return sendJson(res, 200, { sucesso: true }, { 'Set-Cookie': `tiovau_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_HOURS * 3600}${secureCookie ? '; Secure' : ''}` });
  }

  if (req.method === 'GET' && pathname === '/api/admin/me') {
    return sendJson(res, 200, { autenticado: Boolean(sessionFor(req)) });
  }
  if (req.method === 'POST' && pathname === '/api/admin/logout') {
    const token = parseCookies(req.headers.cookie || '').tiovau_session;
    if (token) sessions.delete(token);
    return sendJson(res, 200, { sucesso: true }, { 'Set-Cookie': 'tiovau_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0' });
  }

  if (pathname.startsWith('/api/admin/')) {
    if (!requireAdmin(req, res)) return;

    if (req.method === 'GET' && pathname === '/api/admin/data') {
      const store = await getStore();
      const orders = (await getOrders()).slice().sort((a, b) => b.recebido.localeCompare(a.recebido));
      return sendJson(res, 200, { store, orders, report: calculateReport(orders) });
    }

    if (req.method === 'PUT' && pathname === '/api/admin/store') {
      const body = await readBody(req);
      const store = await getStore();
      for (const key of ['loja', 'whatsapp', 'telefone', 'email', 'logo', 'frase']) {
        if (body[key] !== undefined) store[key] = cleanText(body[key], key === 'frase' ? 500 : 300);
      }
      store.updatedAt = new Date().toISOString();
      await saveStore(store);
      return sendJson(res, 200, { sucesso: true, store });
    }

    if (req.method === 'POST' && pathname === '/api/admin/products') {
      const body = await readBody(req);
      requireFields(body, ['nome', 'tipo']);
      const store = await getStore();
      const preco = Number(body.preco);
      const preco2 = Number(body.preco2);
      if (!Number.isFinite(preco) || !Number.isFinite(preco2) || preco < 0 || preco2 < 0) throw Object.assign(new Error('Indica preços válidos para perto e longe.'), { status: 400 });
      const product = {
        id: body.id ? cleanText(body.id, 80) : crypto.randomUUID(),
        nome: cleanText(body.nome, 100), tipo: cleanText(body.tipo, 100),
        preco, preco2, foto: cleanText(body.foto, 500)
      };
      const index = store.buques.findIndex(item => item.id === product.id);
      if (index >= 0) store.buques[index] = product;
      else store.buques.push(product);
      store.updatedAt = new Date().toISOString();
      await saveStore(store);
      return sendJson(res, 200, { sucesso: true, product, store });
    }

    const productMatch = pathname.match(/^\/api\/admin\/products\/([^/]+)$/);
    if (req.method === 'DELETE' && productMatch) {
      const id = decodeURIComponent(productMatch[1]);
      const store = await getStore();
      const before = store.buques.length;
      store.buques = store.buques.filter(item => item.id !== id);
      if (store.buques.length === before) return sendJson(res, 404, { error: 'Buquê não encontrado.' });
      store.updatedAt = new Date().toISOString();
      await saveStore(store);
      return sendJson(res, 200, { sucesso: true });
    }

    if (req.method === 'PUT' && pathname === '/api/admin/categories') {
      const body = await readBody(req);
      if (!Array.isArray(body.tipos)) throw Object.assign(new Error('Lista de tipos inválida.'), { status: 400 });
      const types = [...new Set(body.tipos.map(item => cleanText(item, 100)).filter(Boolean))];
      if (types.length > 100) throw Object.assign(new Error('O limite é de 100 tipos.'), { status: 400 });
      const store = await getStore();
      store.tipos = types;
      store.updatedAt = new Date().toISOString();
      await saveStore(store);
      return sendJson(res, 200, { sucesso: true });
    }

    if (req.method === 'PUT' && pathname === '/api/admin/delivery-zones') {
      const body = await readBody(req);
      const store = await getStore();
      store.perto = Array.isArray(body.perto) ? body.perto.map(item => cleanText(item, 180)) : [];
      store.extra = body.extra && typeof body.extra === 'object' ? body.extra : {};
      store.updatedAt = new Date().toISOString();
      await saveStore(store);
      return sendJson(res, 200, { sucesso: true });
    }

    const orderMatch = pathname.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
    if (req.method === 'PUT' && orderMatch) {
      const id = decodeURIComponent(orderMatch[1]);
      const body = await readBody(req);
      if (!ALLOWED_STATUSES.includes(body.estado)) throw Object.assign(new Error('Estado do pedido inválido.'), { status: 400 });
      const orders = await getOrders();
      const order = orders.find(item => item.id === id);
      if (!order) return sendJson(res, 404, { error: 'Pedido não encontrado.' });
      order.estado = body.estado;
      order.atualizadoEm = new Date().toISOString();
      await saveOrder(order);
      return sendJson(res, 200, { sucesso: true });
    }

    if (req.method === 'POST' && pathname === '/api/admin/upload') {
      const body = await readBody(req);
      const match = String(body.dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) throw Object.assign(new Error('Usa uma imagem JPG, PNG, WEBP ou GIF.'), { status: 400 });
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 3 * 1024 * 1024) throw Object.assign(new Error('A imagem deve ter até 3 MB.'), { status: 413 });
      const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' })[match[1]];
      const filename = `${crypto.randomUUID()}.${extension}`;
      if (USE_SUPABASE) {
        const uploadResponse = await fetch(`${SUPABASE_URL}/storage/v1/object/tiovauu-images/${filename}`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_SECRET_KEY,
            Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
            'Content-Type': match[1],
            'x-upsert': 'true'
          },
          body: buffer
        });
        if (!uploadResponse.ok) {
          const detail = await uploadResponse.text();
          throw Object.assign(new Error(`Não foi possível guardar a imagem no Supabase Storage: ${detail.slice(0, 300)}`), { status: 502 });
        }
        return sendJson(res, 201, { url: `${SUPABASE_URL}/storage/v1/object/public/tiovauu-images/${filename}` });
      }
      fs.writeFileSync(path.join(UPLOAD_DIR, filename), buffer, { flag: 'wx' });
      return sendJson(res, 201, { url: `/uploads/${filename}` });
    }
  }

  return sendJson(res, 404, { error: 'Rota não encontrada.' });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon'
};
function serveFile(res, file) {
  fs.readFile(file, (error, data) => {
    if (error) return sendText(res, 404, 'Ficheiro não encontrado.');
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
    });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);
    if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
    if (pathname.startsWith('/uploads/')) {
      const name = path.basename(pathname);
      return serveFile(res, path.join(UPLOAD_DIR, name));
    }
    if (pathname === '/' || pathname === '/index.html') return serveFile(res, path.join(PUBLIC_DIR, 'index.html'));
    if (pathname === '/admin' || pathname === '/admin/') return serveFile(res, path.join(PUBLIC_DIR, 'admin.html'));
    const candidate = path.resolve(PUBLIC_DIR, `.${pathname}`);
    if (!candidate.startsWith(PUBLIC_DIR + path.sep)) return sendText(res, 403, 'Acesso recusado.');
    return serveFile(res, candidate);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) sendJson(res, error.status || 500, { error: error.message || 'Erro interno do servidor.' });
    else res.destroy();
  }
});

server.listen(PORT, HOST, () => {
  console.log('\n==========================================');
  console.log('       TIOVAUU FLOWERS — ONLINE');
  console.log('==========================================');
  console.log(`Site dos clientes: http://localhost:${PORT}/`);
  console.log(`Painel ADM:        http://localhost:${PORT}/admin`);
  console.log(`Utilizador ADM:    ${config.adminUser}`);
  console.log(`Armazenamento:      ${USE_SUPABASE ? 'Supabase' : 'local (JSON)'}`);
  if (!USE_SUPABASE) console.log('AVISO: define SUPABASE_URL e SUPABASE_SECRET_KEY para alojamento persistente.');
  console.log('Senha ADM:         consultar config.json');
  console.log('\nPara testar noutro dispositivo na mesma rede Wi-Fi:');
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const info of entries || []) {
      if (info.family === 'IPv4' && !info.internal) console.log(`Site: http://${info.address}:${PORT}/`);
    }
  }
  console.log('\nPara parar o servidor, pressiona CTRL + C.\n');
});

function cleanupSessions() {
  const now = Date.now();
  for (const [token, session] of sessions) if (session.expiresAt < now) sessions.delete(token);
}
setInterval(cleanupSessions, 15 * 60 * 1000).unref();
