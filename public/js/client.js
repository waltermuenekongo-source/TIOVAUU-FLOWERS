'use strict';

const $ = (id) => document.getElementById(id);
const state = { store: null, category: 'Todos', maxPrice: 0, search: '', selectedProduct: null };
const FALLBACK_IMAGE = '/assets/bouquet-placeholder.svg';

const PROVINCES = {
  'Bengo': ['Ambriz','Bula Atumba','Dande','Dembos','Nambuangongo','Pango Aluquém'],
  'Benguela': ['Balombo','Baía Farta','Benguela','Bocoio','Caimbambo','Catumbela','Chongorói','Cubal','Ganda','Lobito'],
  'Bié': ['Andulo','Camacupa','Catabola','Chinguar','Chitembo','Cuemba','Cunhinga','Cuíto','Nharea'],
  'Cabinda': ['Belize','Buco-Zau','Cabinda','Cacongo'],
  'Cuando': ['Cuito Cuanavale','Dirico','Mavinga','Rivungo'],
  'Cuanza Norte': ['Ambaca','Banga','Bolongongo','Cambambe','Cazengo','Golungo Alto','Gonguembo','Lucala','Quiculungo','Samba Cajú'],
  'Cuanza Sul': ['Amboim','Cassongue','Cela','Conda','Ebo','Libolo','Mussende','Porto Amboim','Quibala','Quilenda','Seles','Sumbe'],
  'Cubango': ['Calai','Cuangar','Cuchi','Menongue','Nancova'],
  'Cunene': ['Cahama','Cuanhama','Curoca','Cuvelai','Namacunde','Ombadja'],
  'Huambo': ['Bailundo','Caála','Cachiungo','Chicala-Choloanga','Chinjenje','Ecunha','Huambo','Londuimbali','Longonjo','Mungo','Ucuma'],
  'Huíla': ['Caconda','Cacula','Caluquembe','Chiange','Chibia','Chicomba','Chipindo','Cuvango','Humpata','Jamba','Lubango','Matala','Quilengues','Quipungo'],
  'Icolo e Bengo': ['Bom Jesus','Cabiri','Cabo Ledo','Calumbo','Catete','Quiçama','Sequele'],
  'Luanda': ['Belas','Cacuaco','Camama','Cazenga','Hoji ya Henda','Ingombota','Kilamba','Kilamba Kiaxi','Maianga','Mulenvos','Mussulo','Rangel','Samba','Sambizanga','Talatona','Viana'],
  'Lunda Norte': ['Cambulo','Capenda-Camulemba','Caungula','Chitato','Cuango','Cuílo','Lóvua','Lubalo','Lucapa','Xá-Muteba'],
  'Lunda Sul': ['Cacolo','Dala','Muconda','Saurimo'],
  'Malanje': ['Cacuso','Calandula','Cambundi-Catembo','Cangandala','Caombo','Cunda-Dia-Baze','Luquembo','Malanje','Marimba','Massango','Mucari','Quela','Quirima'],
  'Moxico': ['Bundas','Camanongue','Cameia','Léua','Luchazes','Moxico'],
  'Moxico Leste': ['Alto Zambeze','Luacano','Luau'],
  'Namibe': ['Bibala','Camucuio','Moçâmedes','Tômbua','Virei'],
  'Uíge': ['Ambuíla','Bembe','Buengas','Bungo','Damba','Mucaba','Negage','Puri','Quimbele','Quitexe','Sanza Pombo','Songo','Uíge','Zombo'],
  'Zaire': ['Cuimba','Mbanza Congo','Nóqui','Nzeto','Soyo','Tomboco']
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
}
function money(value) { return new Intl.NumberFormat('pt-PT').format(Number(value) || 0) + ' Kz'; }
function imageFor(product) { return product.foto || FALLBACK_IMAGE; }
async function api(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
  return data;
}

function renderStoreIdentity() {
  const store = state.store;
  $('brand-name').textContent = store.loja || 'TIOVAUU Flowers';
  $('footer-store').textContent = store.loja || 'TIOVAUU Flowers';
  $('store-phrase').textContent = store.frase || 'Flores que falam por si.';
  if (store.logo) {
    $('brand-logo').src = store.logo;
    $('brand-logo').classList.remove('hidden');
    $('brand-mark').classList.add('hidden');
  } else {
    $('brand-logo').classList.add('hidden');
    $('brand-mark').classList.remove('hidden');
  }
  const contacts = [];
  if (store.whatsapp) contacts.push(`<div>WhatsApp: ${escapeHtml(store.whatsapp)}</div>`);
  if (store.telefone) contacts.push(`<div>Telefone: ${escapeHtml(store.telefone)}</div>`);
  if (store.email) contacts.push(`<div>Email: ${escapeHtml(store.email)}</div>`);
  $('footer-contacts').innerHTML = contacts.length ? contacts.join('') : 'Contactos da loja ainda não configurados.';
}

function renderChips() {
  const categories = ['Todos', ...(state.store.tipos || [])];
  $('category-chips').innerHTML = categories.map(category =>
    `<button class="chip ${state.category === category ? 'active' : ''}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`
  ).join('');
  $('category-chips').querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => {
    state.category = button.dataset.category;
    renderChips();
    renderProducts();
  }));
}

function renderProducts() {
  const products = (state.store.buques || []).filter(product => {
    const matchesCategory = state.category === 'Todos' || product.tipo === state.category;
    const matchesPrice = !state.maxPrice || Number(product.preco) <= state.maxPrice;
    const query = state.search.toLocaleLowerCase('pt');
    const matchesText = !query || `${product.nome} ${product.tipo}`.toLocaleLowerCase('pt').includes(query);
    return matchesCategory && matchesPrice && matchesText;
  }).sort((a, b) => Number(a.preco) - Number(b.preco));
  $('product-count').textContent = `${products.length} ${products.length === 1 ? 'buquê disponível' : 'buquês disponíveis'}`;
  $('empty-state').classList.toggle('hidden', products.length > 0);
  $('product-grid').innerHTML = products.map(product => `
    <article class="product-card">
      <img class="product-image" src="${escapeHtml(imageFor(product))}" alt="${escapeHtml(product.nome)}" loading="lazy" onerror="this.src='${FALLBACK_IMAGE}'">
      <div class="product-info">
        <div><h3 class="product-title">${escapeHtml(product.nome)}</h3><div class="product-type">${escapeHtml(product.tipo)}</div></div>
        <div class="price-row"><span>Perto<strong>${money(product.preco)}</strong></span><span>Longe<strong>${money(product.preco2)}</strong></span></div>
        <button class="btn btn-primary" type="button" data-order="${escapeHtml(product.id)}">Escolher este buquê</button>
      </div>
    </article>`).join('');
  $('product-grid').querySelectorAll('[data-order]').forEach(button => button.addEventListener('click', () => {
    const product = products.find(item => item.id === button.dataset.order);
    if (product) openOrder(product);
  }));
}

function setupLocations() {
  $('customer-province').innerHTML = '<option value="">Selecione a província</option>' + Object.keys(PROVINCES).map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
  $('customer-province').onchange = () => {
    const province = $('customer-province').value;
    const municipalities = [...new Set([...(PROVINCES[province] || []), ...((state.store.extra || {})[province] || [])])].sort((a,b) => a.localeCompare(b, 'pt'));
    $('customer-municipality').disabled = !province;
    $('customer-municipality').innerHTML = '<option value="">Selecione o município</option>' + municipalities.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('') + '<option value="__outro__">Outro município</option>';
  };
  $('customer-municipality').onchange = () => {
    const other = $('customer-municipality').value === '__outro__';
    $('other-municipality-wrap').classList.toggle('hidden', !other);
    $('other-municipality').required = other;
  };
}

function openOrder(product) {
  state.selectedProduct = product;
  $('order-form').querySelectorAll('input,select,textarea,button').forEach(control => control.disabled = false);
  $('order-form').reset();
  $('customer-municipality').disabled = true;
  $('customer-municipality').innerHTML = '<option value="">Escolha primeiro a província</option>';
  $('other-municipality-wrap').classList.add('hidden');
  $('other-municipality').required = false;
  $('order-product-id').value = product.id;
  $('order-title').textContent = product.nome;
  $('order-price').textContent = `Perto: ${money(product.preco)} · Longe: ${money(product.preco2)} (conforme o município)`;
  $('object-wrap').classList.toggle('hidden', !/objeto/i.test(product.tipo));
  $('order-status').textContent = '';
  $('order-status').className = 'status-msg';
  const minDate = new Date();
  const localDate = new Date(minDate.getTime() - minDate.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  $('delivery-date').min = localDate;
  $('order-modal').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  $('customer-name').focus();
}
function closeOrder() {
  $('order-modal').classList.add('hidden');
  document.body.style.overflow = '';
  state.selectedProduct = null;
}

async function submitOrder(event) {
  event.preventDefault();
  const municipality = $('customer-municipality').value === '__outro__' ? $('other-municipality').value.trim() : $('customer-municipality').value;
  const body = {
    id: $('order-product-id').value,
    nome: $('customer-name').value.trim(), tel: $('customer-phone').value.trim(),
    prov: $('customer-province').value, mun: municipality,
    bairro: $('customer-neighborhood').value.trim(), data: $('delivery-date').value,
    hora: $('delivery-time').value, objeto: $('order-object').value.trim(),
    msg: $('order-message').value.trim()
  };
  $('submit-order').disabled = true;
  $('submit-order').textContent = 'A enviar...';
  $('order-status').textContent = '';
  try {
    const result = await api('/api/orders', { method: 'POST', body: JSON.stringify(body) });
    $('order-status').textContent = `${result.mensagem} Valor calculado: ${result.pedido.preco}. A loja entrará em contacto para confirmar.`;
    $('order-status').className = 'status-msg success';
    $('order-form').querySelectorAll('input,select,textarea,button[type="submit"]').forEach(control => control.disabled = true);
    if (result.whatsapp) {
      const number = result.whatsapp.replace(/\D/g, '');
      const message = `Olá! Acabei de enviar uma encomenda no site ${state.store.loja}. Pedido: ${result.pedido.id}. Buquê: ${state.selectedProduct?.nome || ''}. Cliente: ${body.nome}. Telefone: ${body.tel}.`;
      const link = document.createElement('a');
      link.className = 'btn btn-primary'; link.target = '_blank'; link.rel = 'noopener';
      link.href = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
      link.textContent = 'Contactar a loja pelo WhatsApp';
      $('order-form').querySelector('.form-actions').append(link);
    }
  } catch (error) {
    $('order-status').textContent = error.message;
    $('order-status').className = 'status-msg error';
  } finally {
    $('submit-order').disabled = false;
    $('submit-order').textContent = 'Enviar encomenda';
  }
}

async function loadStore() {
  const store = await api('/api/store');
  state.store = store;
  renderStoreIdentity();
  renderChips();
  renderProducts();
  setupLocations();
}

$('max-price').addEventListener('change', event => { state.maxPrice = Number(event.target.value); renderProducts(); });
$('search-product').addEventListener('input', event => { state.search = event.target.value.trim(); renderProducts(); });
$('order-form').addEventListener('submit', submitOrder);
$('close-order').addEventListener('click', closeOrder);
$('cancel-order').addEventListener('click', closeOrder);
$('order-modal').addEventListener('click', event => { if (event.target === $('order-modal')) closeOrder(); });
$('year').textContent = new Date().getFullYear();

loadStore().catch(error => {
  $('product-grid').innerHTML = `<div class="empty-state">Não foi possível carregar o catálogo: ${escapeHtml(error.message)}. Confirma se o servidor está em execução.</div>`;
});
setInterval(() => { if (!$('order-modal').classList.contains('hidden')) return; loadStore().catch(() => {}); }, 60000);
