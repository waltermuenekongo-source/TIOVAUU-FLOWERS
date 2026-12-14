'use strict';

const $ = id => document.getElementById(id);
const ALLOWED_STATUSES = ['Pendente', 'Confirmado', 'Em preparação', 'Saiu para entrega', 'Concluído', 'Cancelado'];
const IMAGE_FALLBACK = '/assets/bouquet-placeholder.svg';
let adminData = { store: null, orders: [], report: null };
let activeTab = 'dashboard';
let editingProductId = null;
let toastTimer;

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
}
function money(value) { return new Intl.NumberFormat('pt-PT').format(Number(value) || 0) + ' Kz'; }
function dateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value || '—') : date.toLocaleString('pt-PT');
}
async function api(url, options = {}) {
  const response = await fetch(url, { ...options, credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
  return data;
}
function notify(message, error = false) {
  const toast = $('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  toast.style.background = error ? '#8e2424' : '#201820';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 3800);
}
function setGlobalStatus(message, isError = false) {
  $('global-status').textContent = message;
  $('global-status').className = `status-msg ${isError ? 'error' : 'success'}`;
}
function panel(title, content, right = '') {
  return `<section class="panel"><div class="panel-head"><h2>${title}</h2>${right}</div>${content}</section>`;
}
function showLogin() {
  $('login-screen').classList.remove('hidden');
  $('admin-app').classList.add('hidden');
}
function showApp() {
  $('login-screen').classList.add('hidden');
  $('admin-app').classList.remove('hidden');
}
function showTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab-view').forEach(section => section.classList.toggle('hidden', section.id !== `tab-${tab}`));
  document.querySelectorAll('.side-link[data-tab]').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
  renderTab(tab);
}
async function loadAdminData(keepTab = true) {
  const data = await api('/api/admin/data');
  adminData = data;
  $('admin-store-name').textContent = data.store.loja || 'TIOVAUU Flowers';
  renderTab(keepTab ? activeTab : 'dashboard');
}

function renderDashboard() {
  const { store, orders, report } = adminData;
  const recent = orders.slice(0, 6);
  $('tab-dashboard').innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">Bem-vindo ao painel</div><h1 class="page-title">Visão geral</h1><p class="page-subtitle">Aqui podes acompanhar a atividade da tua loja.</p></div><button class="btn btn-sm" id="refresh-dashboard">↻ Atualizar</button></div>
    <div class="stats-grid">
      <article class="stat-card"><div class="stat-top"><span>Total de encomendas</span><span class="stat-icon">🛒</span></div><div class="stat-num">${report.totalPedidos}</div></article>
      <article class="stat-card"><div class="stat-top"><span>Pendentes</span><span class="stat-icon">◷</span></div><div class="stat-num">${report.pendentes}</div></article>
      <article class="stat-card"><div class="stat-top"><span>Em andamento</span><span class="stat-icon">↗</span></div><div class="stat-num">${report.emAndamento}</div></article>
      <article class="stat-card"><div class="stat-top"><span>Buquês no catálogo</span><span class="stat-icon">✿</span></div><div class="stat-num">${store.buques.length}</div></article>
    </div>
    <div class="admin-grid">
      ${panel('Encomendas recentes', recent.length ? `<div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Buquê</th><th>Valor</th><th>Estado</th></tr></thead><tbody>${recent.map(order => `<tr><td>${esc(order.nome)}</td><td>${esc(order.buque)}</td><td>${esc(order.preco)}</td><td><span class="badge ${esc(order.estado)}">${esc(order.estado)}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Ainda não existem encomendas.</p>', '<button class="btn btn-sm" data-go="orders">Ver todas</button>')}
      ${panel('Ações rápidas', `<div class="list-stack"><button class="btn btn-soft" data-go="products">＋ Adicionar / editar buquê</button><button class="btn btn-soft" data-go="store">⚙ Alterar dados da loja</button><button class="btn btn-soft" data-go="categories">▤ Gerir tipos de buquê</button><button class="btn btn-soft" data-go="reports">▥ Consultar relatórios</button></div><p class="small muted" style="margin-top:14px">Os dados ficam guardados localmente na pasta <strong>data</strong> do projeto.</p>`)}
    </div>`;
  $('refresh-dashboard').addEventListener('click', () => loadAdminData().then(() => notify('Painel atualizado.')).catch(e => notify(e.message, true)));
  $('tab-dashboard').querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => showTab(button.dataset.go)));
}

function renderOrders() {
  const orders = adminData.orders;
  $('tab-orders').innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">Atendimento</div><h1 class="page-title">Encomendas</h1><p class="page-subtitle">Consulta os pedidos e atualiza o estado de cada encomenda.</p></div><button class="btn btn-sm" id="refresh-orders">↻ Atualizar</button></div>
    ${panel('Todos os pedidos', orders.length ? `<div class="table-wrap"><table><thead><tr><th>Recebido</th><th>Cliente</th><th>Telefone</th><th>Buquê</th><th>Preço</th><th>Entrega</th><th>Estado</th></tr></thead><tbody>${orders.map(order => `<tr><td>${dateTime(order.recebido)}</td><td><strong>${esc(order.nome)}</strong><div class="small muted">${esc(order.provincia)} · ${esc(order.municipio)}</div></td><td>${esc(order.telefone)}</td><td>${esc(order.buque)}<div class="small muted">${esc(order.tipo)}</div></td><td>${esc(order.preco)}</td><td>${esc(order.data)} · ${esc(order.hora)}</td><td><select class="form-control status-select" data-order="${esc(order.id)}">${ALLOWED_STATUSES.map(status => `<option ${status === order.estado ? 'selected' : ''}>${status}</option>`).join('')}</select></td></tr><tr class="order-extra"><td colspan="7"><span class="small muted">Bairro: ${esc(order.bairro)} · Objeto: ${esc(order.objeto || '—')} · Dedicatória: ${esc(order.dedicatória || '—')}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Ainda não recebeste encomendas.</p>')}`;
  $('refresh-orders').addEventListener('click', () => loadAdminData().then(() => notify('Encomendas atualizadas.')).catch(e => notify(e.message, true)));
  $('tab-orders').querySelectorAll('.status-select').forEach(select => select.addEventListener('change', async () => {
    select.disabled = true;
    try {
      await api(`/api/admin/orders/${encodeURIComponent(select.dataset.order)}/status`, { method: 'PUT', body: JSON.stringify({ estado: select.value }) });
      await loadAdminData();
      notify('Estado da encomenda atualizado.');
    } catch (error) { notify(error.message, true); select.disabled = false; }
  }));
}

async function uploadImage(file) {
  if (!file) return '';
  if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) throw new Error('Escolhe uma imagem JPG, PNG, WEBP ou GIF.');
  if (file.size > 3 * 1024 * 1024) throw new Error('A imagem deve ter até 3 MB.');
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });
  const result = await api('/api/admin/upload', { method: 'POST', body: JSON.stringify({ dataUrl }) });
  return result.url;
}

function renderProducts() {
  const { store } = adminData;
  const editing = store.buques.find(item => item.id === editingProductId) || null;
  const categoryOptions = (store.tipos || []).map(type => `<option ${editing?.tipo === type ? 'selected' : ''}>${esc(type)}</option>`).join('');
  $('tab-products').innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">Catálogo</div><h1 class="page-title">Gestão de buquês</h1><p class="page-subtitle">Adiciona produtos ou altera nomes, fotografias, categorias e preços.</p></div></div>
    <div class="admin-grid">
      ${panel(editing ? 'Editar buquê' : 'Adicionar novo buquê', `<form id="product-form" class="admin-form">
        <label class="field">Nome do buquê *<input id="product-name" required maxlength="100" value="${esc(editing?.nome || '')}" placeholder="Ex.: Buquê romântico"></label>
        <label class="field">Tipo *<select id="product-type" required>${categoryOptions || '<option value="">Cria primeiro um tipo de buquê</option>'}</select></label>
        <div class="form-grid"><label class="field">Preço perto (Kz) *<input id="product-near" required type="number" min="0" value="${editing ? editing.preco : ''}"></label><label class="field">Preço longe (Kz) *<input id="product-far" required type="number" min="0" value="${editing ? editing.preco2 : ''}"></label></div>
        <label class="field">Fotografia<input id="product-photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>
        <div class="small muted">${editing?.foto ? 'Este buquê já tem uma fotografia. Escolhe outra apenas se quiseres substituí-la.' : 'A fotografia é opcional. Tamanho máximo: 3 MB.'}</div>
        ${editing?.foto ? `<img src="${esc(editing.foto)}" style="width:140px;height:140px;object-fit:cover;border-radius:12px" alt="Fotografia atual">` : ''}
        <div class="row"><button class="btn btn-primary" type="submit">${editing ? 'Guardar alterações' : 'Adicionar buquê'}</button>${editing ? '<button class="btn" type="button" id="cancel-edit">Cancelar</button>' : ''}</div>
      </form>`, '')}
      ${panel(`Buquês existentes (${store.buques.length})`, `<div class="list-stack">${store.buques.map(item => `<div class="list-row"><img src="${esc(item.foto || IMAGE_FALLBACK)}" alt=""><div class="list-row-main"><strong>${esc(item.nome)}</strong><div class="small muted">${esc(item.tipo)} · ${money(item.preco)} perto · ${money(item.preco2)} longe</div></div><div class="list-actions"><button class="btn btn-sm" data-edit="${esc(item.id)}">Editar</button><button class="btn btn-danger btn-sm" data-delete="${esc(item.id)}">Apagar</button></div></div>`).join('') || '<p class="muted">Ainda não há buquês cadastrados.</p>'}</div>`)}
    </div>`;

  $('product-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('product-form').querySelector('button[type="submit"]');
    button.disabled = true; button.textContent = 'A guardar...';
    try {
      const file = $('product-photo').files[0];
      const foto = file ? await uploadImage(file) : (editing?.foto || '');
      const product = {
        id: editing?.id,
        nome: $('product-name').value.trim(), tipo: $('product-type').value,
        preco: Number($('product-near').value), preco2: Number($('product-far').value), foto
      };
      await api('/api/admin/products', { method: 'POST', body: JSON.stringify(product) });
      editingProductId = null;
      await loadAdminData();
      notify(editing ? 'Buquê atualizado.' : 'Buquê adicionado.');
    } catch (error) { notify(error.message, true); button.disabled = false; button.textContent = editing ? 'Guardar alterações' : 'Adicionar buquê'; }
  });
  $('tab-products').querySelectorAll('[data-edit]').forEach(button => button.addEventListener('click', () => { editingProductId = button.dataset.edit; renderProducts(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
  $('tab-products').querySelectorAll('[data-delete]').forEach(button => button.addEventListener('click', async () => {
    const product = store.buques.find(item => item.id === button.dataset.delete);
    if (!product || !confirm(`Queres apagar o buquê "${product.nome}"?`)) return;
    try { await api(`/api/admin/products/${encodeURIComponent(product.id)}`, { method: 'DELETE' }); await loadAdminData(); notify('Buquê apagado.'); }
    catch (error) { notify(error.message, true); }
  }));
  if ($('cancel-edit')) $('cancel-edit').addEventListener('click', () => { editingProductId = null; renderProducts(); });
}

function renderStore() {
  const store = adminData.store;
  $('tab-store').innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">Identidade e contactos</div><h1 class="page-title">Dados da loja</h1><p class="page-subtitle">As alterações guardadas serão apresentadas no site público.</p></div></div>
    ${panel('Configurações gerais', `<form id="store-form" class="admin-form">
      <div class="form-grid"><label class="field">Nome da loja *<input id="store-name" required maxlength="100" value="${esc(store.loja || '')}"></label><label class="field">WhatsApp com código do país<input id="store-whatsapp" type="tel" maxlength="40" placeholder="244 9XX XXX XXX" value="${esc(store.whatsapp || '')}"></label><label class="field">Telefone<input id="store-phone" type="tel" maxlength="40" value="${esc(store.telefone || '')}"></label><label class="field">Email<input id="store-email" type="email" maxlength="150" value="${esc(store.email || '')}"></label></div>
      <label class="field">Frase de boas-vindas<textarea id="store-phrase" maxlength="500">${esc(store.frase || '')}</textarea></label>
      <label class="field">Logotipo da loja<input id="store-logo-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif"></label>
      ${store.logo ? `<div class="row"><img src="${esc(store.logo)}" alt="Logotipo atual" style="width:100px;height:100px;object-fit:contain;border:1px solid var(--line);border-radius:12px;padding:5px"><button class="btn btn-danger btn-sm" type="button" id="remove-logo">Remover logotipo</button></div>` : '<p class="small muted">Ainda não foi carregado um logotipo.</p>'}
      <button class="btn btn-primary" type="submit">Guardar dados da loja</button>
    </form>`)}
  `;
  let removeLogo = false;
  if ($('remove-logo')) $('remove-logo').addEventListener('click', () => { removeLogo = true; $('remove-logo').textContent = 'Logotipo será removido ao guardar'; $('remove-logo').disabled = true; });
  $('store-form').addEventListener('submit', async event => {
    event.preventDefault();
    const button = $('store-form').querySelector('button[type="submit"]');
    button.disabled = true; button.textContent = 'A guardar...';
    try {
      const file = $('store-logo-file').files[0];
      const logo = file ? await uploadImage(file) : (removeLogo ? '' : store.logo);
      const body = {
        loja: $('store-name').value.trim(), whatsapp: $('store-whatsapp').value.trim(),
        telefone: $('store-phone').value.trim(), email: $('store-email').value.trim(),
        frase: $('store-phrase').value.trim(), logo
      };
      await api('/api/admin/store', { method: 'PUT', body: JSON.stringify(body) });
      await loadAdminData();
      notify('Dados da loja atualizados.');
    } catch (error) { notify(error.message, true); button.disabled = false; button.textContent = 'Guardar dados da loja'; }
  });
}

function renderCategories() {
  $('tab-categories').innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">Organização do catálogo</div><h1 class="page-title">Tipos de buquê</h1><p class="page-subtitle">Um tipo por linha. Estes tipos aparecem como filtros no site dos clientes.</p></div></div>
    ${panel('Editar tipos de buquê', `<form id="categories-form" class="admin-form"><label class="field">Tipos de buquê<textarea id="categories-list" rows="15" required>${esc((adminData.store.tipos || []).join('\n'))}</textarea></label><button class="btn btn-primary" type="submit">Guardar tipos</button></form>`)}
  `;
  $('categories-form').addEventListener('submit', async event => {
    event.preventDefault();
    const tipos = [...new Set($('categories-list').value.split('\n').map(item => item.trim()).filter(Boolean))];
    try { await api('/api/admin/categories', { method: 'PUT', body: JSON.stringify({ tipos }) }); await loadAdminData(); notify('Tipos de buquê atualizados.'); }
    catch (error) { notify(error.message, true); }
  });
}

function renderDelivery() {
  const near = (adminData.store.perto || []).join('\n');
  $('tab-delivery').innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">Entrega</div><h1 class="page-title">Zonas de entrega</h1><p class="page-subtitle">Indica os municípios que usam o preço de perto. Cada linha deve seguir o formato Província|Município.</p></div></div>
    ${panel('Municípios com preço de perto', `<form id="delivery-form" class="admin-form"><label class="field">Província|Município<textarea id="delivery-list" rows="14" placeholder="Huíla|Lubango\nHuíla|Matala">${esc(near)}</textarea></label><p class="small muted">Os municípios não incluídos nesta lista usam o preço de longe. Podes acrescentar municípios novos mantendo o formato indicado.</p><button class="btn btn-primary" type="submit">Guardar zonas</button></form>`)}
  `;
  $('delivery-form').addEventListener('submit', async event => {
    event.preventDefault();
    const perto = [...new Set($('delivery-list').value.split('\n').map(item => item.trim()).filter(item => item.includes('|')))];
    try { await api('/api/admin/delivery-zones', { method: 'PUT', body: JSON.stringify({ perto, extra: adminData.store.extra || {} }) }); await loadAdminData(); notify('Zonas de entrega atualizadas.'); }
    catch (error) { notify(error.message, true); }
  });
}

function renderReports() {
  const report = adminData.report;
  const max = Math.max(1, ...report.meses.map(item => item.valorKz));
  $('tab-reports').innerHTML = `
    <div class="section-heading"><div><div class="eyebrow">Análise da loja</div><h1 class="page-title">Relatórios</h1><p class="page-subtitle">Resumo calculado a partir das encomendas registadas.</p></div><button class="btn btn-sm" id="refresh-reports">↻ Atualizar</button></div>
    <div class="stats-grid">
      <article class="stat-card"><div class="stat-top"><span>Total de pedidos</span><span class="stat-icon">▦</span></div><div class="stat-num">${report.totalPedidos}</div></article>
      <article class="stat-card"><div class="stat-top"><span>Concluídos</span><span class="stat-icon">✓</span></div><div class="stat-num">${report.concluidos}</div></article>
      <article class="stat-card"><div class="stat-top"><span>Estimativa concluída</span><span class="stat-icon">Kz</span></div><div class="stat-num" style="font-size:1.28rem">${money(report.valorConcluidosKz)}</div></article>
      <article class="stat-card"><div class="stat-top"><span>Cancelados</span><span class="stat-icon">×</span></div><div class="stat-num">${report.cancelados}</div></article>
    </div>
    ${panel('Resumo mensal — encomendas concluídas', report.meses.length ? `<div class="report-bars">${report.meses.map(item => `<div class="report-row"><strong>${esc(item.mes)}</strong><div class="bar-track"><div class="bar-fill" style="width:${Math.max(1, item.valorKz / max * 100)}%"></div></div><strong>${money(item.valorKz)}</strong></div>`).join('')}</div>` : '<p class="muted">Ainda não há encomendas concluídas para apresentar.</p>')}
    <div class="notice small">Os valores são estimativas calculadas a partir dos preços registados nas encomendas. Não representam confirmação de pagamento recebido. Pedidos com preço não definido não entram nas somas.</div>
  `;
  $('refresh-reports').addEventListener('click', () => loadAdminData().then(() => notify('Relatórios atualizados.')).catch(error => notify(error.message, true)));
}

function renderTab(tab) {
  const renderers = {
    dashboard: renderDashboard, orders: renderOrders, products: renderProducts,
    store: renderStore, categories: renderCategories, delivery: renderDelivery,
    reports: renderReports
  };
  (renderers[tab] || renderDashboard)();
}

async function login(event) {
  event.preventDefault();
  $('login-button').disabled = true;
  $('login-error').textContent = '';
  try {
    await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: $('login-user').value.trim(), password: $('login-password').value }) });
    $('login-password').value = '';
    await loadAdminData(false);
    showApp();
    showTab('dashboard');
  } catch (error) { $('login-error').textContent = error.message; }
  finally { $('login-button').disabled = false; }
}
async function logout() {
  try { await api('/api/admin/logout', { method: 'POST', body: '{}' }); } catch {}
  showLogin();
  notify('Sessão terminada.');
}

$('login-form').addEventListener('submit', login);
$('logout-button').addEventListener('click', logout);
document.querySelectorAll('.side-link[data-tab]').forEach(button => button.addEventListener('click', () => showTab(button.dataset.tab)));

(async function init() {
  try {
    const session = await api('/api/admin/me');
    if (session.autenticado) {
      await loadAdminData(false);
      showApp();
      showTab('dashboard');
    } else showLogin();
  } catch { showLogin(); }
})();

// Atualiza o painel enquanto o separador estiver aberto.
setInterval(() => {
  // Não atualiza separadores com formulários abertos para não apagar edições ainda não guardadas.
  if (!document.hidden && !$('admin-app').classList.contains('hidden') && ['dashboard', 'orders', 'reports'].includes(activeTab)) {
    loadAdminData().catch(error => { if (/sessão/i.test(error.message)) showLogin(); });
  }
}, 30000);
