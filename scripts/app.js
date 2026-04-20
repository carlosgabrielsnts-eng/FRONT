const $ = (q, root=document) => root.querySelector(q);
const $$ = (q, root=document) => [...root.querySelectorAll(q)];
const APP = window.CONFIG || {};
const STORAGE = {
  user: 'argos_user_v2',
  cart: 'argos_cart_v2',
  selectedOrder: 'argos_selected_order_v2'
};
const SKIN_POOL = [
  { id:'ak-dragao', name:'AK Dragão', weapon:'AK-47', rarity:'Mythica', description:'Skin mythica inspirada em dragão roxo com acabamento premium.', image:'assets/ak-dragao-mythica.png' },
  { id:'m4-carbon', name:'M4 Carbon Veil', weapon:'M4', rarity:'Rara', description:'Visual escuro com linhas de carbono e contraste frio.', image:'assets/banner-profile.png' },
  { id:'deagle-royal', name:'Desert Eagle Royal Trace', weapon:'Desert Eagle', rarity:'Épica', description:'Traços fortes com brilho premium.', image:'assets/banner-main.png' },
  { id:'awp-crown', name:'AWP Crownline', weapon:'AWP', rarity:'Lendária', description:'Acabamento dourado refinado.', image:'assets/logo.png' }
];
const BOX_TABLE = {
  'box-rare': ['Rara','Rara','Rara','Épica'],
  'box-epic': ['Rara','Épica','Épica','Lendária'],
  'box-legend': ['Épica','Épica','Lendária','Mythica'],
  'box-mythic': ['Lendária','Lendária','Mythica','Mythica']
};
const state = {
  user: load(STORAGE.user, null),
  cart: load(STORAGE.cart, [])
};

function load(key, fallback){ try{ return JSON.parse(localStorage.getItem(key)) ?? fallback; }catch{ return fallback; } }
function save(key, value){ localStorage.setItem(key, JSON.stringify(value)); }
function money(v){ return Number(v || 0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}); }
function nowIso(){ return new Date().toISOString(); }
function buildInitials(name='Argos RJ'){ return String(name).split(' ').filter(Boolean).slice(0,2).map(p=>p[0].toUpperCase()).join('') || 'AR'; }
function isLogged(){ return !!state.user?.discordId; }
function requireLogin(path='login.html'){ if(!isLogged()){ localStorage.setItem('argos_redirect_after_login', location.pathname.split('/').pop()); location.href = path; return false; } return true; }
function currentGameLink(){ return state.user?.gameLink || { gameId:'', confirmed:false, status:'idle', code:'' }; }
function gameConfirmed(){ return !!currentGameLink().confirmed; }
function userLabel(){ return isLogged() ? (state.user.global_name || state.user.username || state.user.name || 'Player Argos') : 'Visitante'; }
function userTag(){ return isLogged() ? `@${state.user.username || state.user.discordUser || 'discord'} • ${state.user.idTag || state.user.discordId}` : 'Discord desconectado'; }
function couponInfo(code){
  const clean = String(code || '').trim().toUpperCase();
  if(clean && APP.coupons && APP.coupons[clean]) return { valid:true, code:clean, discountPercent:Number(APP.coupons[clean]) };
  return { valid:false, code:clean, discountPercent:0 };
}
async function fetchJson(url, options){
  const res = await fetch(url, options);
  const text = await res.text();
  let json = null;
  try{ json = JSON.parse(text); }catch{}
  if(!res.ok) throw new Error((json && (json.error || json.message)) || text || `Erro ${res.status}`);
  return json;
}
function setUser(user){
  state.user = user;
  save(STORAGE.user, state.user);
}
function logout(){
  state.user = null;
  save(STORAGE.user, null);
  location.href = 'index.html';
}
function setCart(cart){
  state.cart = cart;
  save(STORAGE.cart, cart);
  renderHeader();
}
function addToCart(item){
  const current = [...state.cart];
  const found = current.find(x => x.id === item.id);
  if(found){ found.qty += 1; } else current.push({...item, qty:1});
  setCart(current);
  toast(`${item.name} adicionado ao carrinho.`);
}
function removeFromCart(id){
  setCart(state.cart.filter(item => item.id !== id));
}
function cartTotals(couponCode=''){
  const subtotal = state.cart.reduce((acc,item)=> acc + Number(item.price || 0) * Number(item.qty || 1), 0);
  const coupon = couponInfo(couponCode);
  const discount = coupon.valid ? subtotal * (coupon.discountPercent / 100) : 0;
  const total = Math.max(0, subtotal - discount);
  return { subtotal, discount, total, coupon };
}
function toast(message){
  alert(message);
}
function randomCode(){
  return Math.random().toString(36).slice(2,8).toUpperCase();
}
function generateSkinByRarity(target){
  const candidates = SKIN_POOL.filter(item => item.rarity === target);
  const chosen = (candidates.length ? candidates : SKIN_POOL)[Math.floor(Math.random() * (candidates.length ? candidates.length : SKIN_POOL.length))];
  return { ...chosen, inventoryId:`inv_${Date.now()}_${Math.random().toString(36).slice(2,8)}`, equipped:false, source:'box', acquiredAt:nowIso() };
}
async function syncUserData(){
  if(!window.argosDb?.enabled || !isLogged()) return;
  const payload = {
    profile: {
      discordId: state.user.discordId,
      username: state.user.username || '',
      global_name: state.user.global_name || '',
      email: state.user.email || '',
      avatar: state.user.avatar || '',
      idTag: state.user.idTag || state.user.discordId,
      updatedAt: nowIso()
    },
    gameLink: state.user.gameLink || { gameId:'', confirmed:false, status:'idle', code:'' },
    inventory: state.user.inventory || [],
    boxes: state.user.boxes || [],
    activity: state.user.activity || []
  };
  await window.argosDb.saveUserData(state.user.discordId, payload);
}
async function hydrateUser(){
  if(!window.argosDb?.enabled || !isLogged()) return;
  const dbUser = await window.argosDb.loadUserData(state.user.discordId);
  if(dbUser){
    state.user = {
      ...state.user,
      ...(dbUser.profile || {}),
      gameLink: dbUser.gameLink || state.user.gameLink || { gameId:'', confirmed:false, status:'idle', code:'' },
      inventory: Array.isArray(dbUser.inventory) ? dbUser.inventory : (state.user.inventory || []),
      boxes: Array.isArray(dbUser.boxes) ? dbUser.boxes : (state.user.boxes || []),
      activity: Array.isArray(dbUser.activity) ? dbUser.activity : (state.user.activity || [])
    };
    save(STORAGE.user, state.user);
  } else {
    state.user = {
      ...state.user,
      inventory: state.user.inventory || [],
      boxes: state.user.boxes || [],
      activity: state.user.activity || []
    };
    await syncUserData();
  }
}
function baseLayout(title, subtitle=''){
  const pageTitle = $('#pageTitle');
  if(pageTitle) pageTitle.textContent = title;
  const pageSubtitle = $('#pageSubtitle');
  if(pageSubtitle) pageSubtitle.textContent = subtitle;
}
function navActive(){
  const current = location.pathname.split('/').pop() || 'index.html';
  $$('.nav a').forEach(a => { if(a.getAttribute('href') === current) a.classList.add('active'); });
}
function renderHeader(){
  navActive();
  const auth = $('#headerAuth');
  const cartCount = $('#cartCount');
  if(cartCount) cartCount.textContent = String(state.cart.reduce((a,b)=>a+Number(b.qty||1),0));
  if(!auth) return;
  auth.innerHTML = isLogged()
    ? `<a class="btn-soft" href="dashboard.html">${buildInitials(userLabel())} ${userLabel()}</a><button class="btn-danger" id="logoutBtn">Sair</button>`
    : `<a class="btn-soft" href="login.html">Entrar</a><a class="btn" href="login.html">Login Discord</a>`;
  $('#logoutBtn')?.addEventListener('click', logout);
}
function renderHome(products){
  const grid = $('#featuredProducts');
  if(grid){
    grid.innerHTML = products.featured.map(item => productCard(item)).join('');
    bindProductActions(products);
  }
  $('#heroDiscordInvite') && ($('#heroDiscordInvite').href = APP.links.discordInvite);
  $('#heroDiscordText') && ($('#heroDiscordText').textContent = APP.links.discordInvite.replace(/^https?:\/\//,''));
  const statusEl = $('#serverHealth');
  if(statusEl){
    fetchJson(`${APP.app.backendUrl}/api/health`).then(data=>{
      statusEl.className = 'status success';
      statusEl.textContent = data.firebase.connected ? 'Backend online • Firebase conectado' : 'Backend online • Firebase pendente';
    }).catch(()=>{
      statusEl.className = 'status warning';
      statusEl.textContent = 'Backend respondendo parcialmente';
    });
  }
}
function productCard(item){
  return `<article class="product">
    <div class="product-media"><img src="${item.image}" alt="${item.name}"></div>
    <div class="product-body">
      <div class="product-meta"><span>${item.category}</span><span>${item.type}</span></div>
      <h3>${item.name}</h3>
      <p class="small">${item.description}</p>
      <div class="price">${money(item.price)}</div>
      <div class="inline">
        <button class="btn add-cart" data-id="${item.id}">Adicionar</button>
      </div>
    </div>
  </article>`;
}
function bindProductActions(products){
  $$('.add-cart').forEach(btn => btn.addEventListener('click', ()=>{
    if(!requireLogin()) return;
    const item = [...products.featured, ...products.all].find(x => x.id === btn.dataset.id);
    if(item) addToCart(item);
  }));
}
async function initLoginPage(){
  baseLayout('Login Discord','A autenticação usa callback no frontend e troca segura do código no backend.');
  const btn = $('#discordLoginBtn');
  const callbackText = $('#callbackText');
  if(callbackText) callbackText.textContent = APP.discord.redirectUri;
  btn?.addEventListener('click', async ()=>{
    try{
      const stateValue = Math.random().toString(36).slice(2) + Date.now().toString(36);
      sessionStorage.setItem('argos_oauth_state', stateValue);
      localStorage.setItem('argos_oauth_state', stateValue);
      const data = await fetchJson(`${APP.app.backendUrl}/auth/discord/url?state=${encodeURIComponent(stateValue)}&redirect_uri=${encodeURIComponent(APP.discord.redirectUri)}`);
      location.href = data.url;
    }catch(err){
      toast(`Erro ao iniciar login: ${err.message}`);
    }
  });
}
async function initDiscordCallback(){
  const result = $('#callbackResult');
  const params = new URLSearchParams(location.search);
  const code = params.get('code');
  const stateValue = params.get('state');
  const savedState = sessionStorage.getItem('argos_oauth_state') || localStorage.getItem('argos_oauth_state');
  if(!code){
    const err = params.get('error') || params.get('error_description');
    result.textContent = err ? `Login recusado pelo Discord: ${err}` : 'Código não encontrado na callback.';
    return;
  }
  if(savedState && stateValue && stateValue !== savedState){ result.textContent = 'State inválido. Tente logar novamente.'; return; }
  try{
    result.textContent = 'Concluindo login com o backend...';
    const payload = await fetchJson(`${APP.app.backendUrl}/auth/discord/exchange`, {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ code, redirect_uri: APP.discord.redirectUri })
    });
    const me = payload.user;
    setUser({
      discordId: me.id,
      username: me.username,
      global_name: me.global_name || me.username,
      email: me.email || '',
      avatar: me.avatar_url || '',
      idTag: me.discriminator && me.discriminator !== '0' ? me.discriminator : me.id,
      gameLink: state.user?.gameLink || { gameId:'', confirmed:false, status:'idle', code:'' },
      inventory: state.user?.inventory || [],
      boxes: state.user?.boxes || [],
      activity: [{ type:'login', text:'Login realizado com Discord.', at: nowIso() }, ...(state.user?.activity || [])].slice(0,20)
    });
    await hydrateUser();
    await syncUserData();
    sessionStorage.removeItem('argos_oauth_state');
    localStorage.removeItem('argos_oauth_state');
    result.textContent = 'Login concluído. Redirecionando...';
    setTimeout(()=>{
      const redirect = localStorage.getItem('argos_redirect_after_login') || 'dashboard.html';
      localStorage.removeItem('argos_redirect_after_login');
      location.href = redirect;
    }, 600);
  }catch(err){
    result.textContent = `Falha ao concluir login: ${err.message}`;
  }
}
function renderCartSummary(root, couponCode=''){
  const totals = cartTotals(couponCode);
  root.innerHTML = state.cart.length ? state.cart.map(item => `
    <div class="list-card">
      <div class="inline" style="justify-content:space-between">
        <div><strong>${item.name}</strong><div class="small">${item.qty}x • ${money(item.price)}</div></div>
        <button class="btn-danger remove-cart" data-id="${item.id}">Remover</button>
      </div>
    </div>
  `).join('') : `<div class="notice">Seu carrinho está vazio.</div>`;
  $$('.remove-cart', root).forEach(btn => btn.addEventListener('click', ()=>{ removeFromCart(btn.dataset.id); renderShopPage(window.__products); }));
  return totals;
}
function renderShopPage(products){
  window.__products = products;
  baseLayout('Loja Argos RJ','Loja liberada somente para usuário logado com validação no checkout.');
  if(!requireLogin()) return;
  const list = $('#shopProducts');
  if(list){ list.innerHTML = products.all.map(productCard).join(''); bindProductActions(products); }
  const cartRoot = $('#shopCart');
  const couponInput = $('#couponCode');
  if(cartRoot){
    const totals = renderCartSummary(cartRoot, couponInput?.value || '');
    $('#shopSubtotal') && ($('#shopSubtotal').textContent = money(totals.subtotal));
    $('#shopDiscount') && ($('#shopDiscount').textContent = `- ${money(totals.discount)}`);
    $('#shopTotal') && ($('#shopTotal').textContent = money(totals.total));
  }
  $('#goCheckoutBtn')?.addEventListener('click', ()=>{
    if(!state.cart.length){ toast('Adicione itens ao carrinho antes de continuar.'); return; }
    location.href = 'checkout.html';
  });
  couponInput?.addEventListener('input', ()=> renderShopPage(products));
  $('#shopLoginState') && ($('#shopLoginState').textContent = isLogged() ? `Conectado como ${userLabel()}` : 'Discord desconectado');
  $('#shopLinkState') && ($('#shopLinkState').textContent = gameConfirmed() ? `ID ${currentGameLink().gameId} confirmado` : 'ID do jogo pendente');
}
async function initCheckout(){
  baseLayout('Checkout','Pedido salvo no Firebase, QR lido do banco e monitorado em tempo real.');
  if(!requireLogin()) return;
  if(!state.cart.length){ $('#checkoutMain').innerHTML = '<div class="notice">Carrinho vazio.</div>'; return; }
  const couponCode = $('#checkoutCoupon');
  const redraw = ()=> {
    const totals = cartTotals(couponCode?.value || '');
    $('#checkoutItems').innerHTML = state.cart.map(item => `<tr><td>${item.name}</td><td>${item.qty}x</td><td>${money(Number(item.price) * Number(item.qty||1))}</td></tr>`).join('');
    $('#checkoutSubtotal').textContent = money(totals.subtotal);
    $('#checkoutDiscount').textContent = `- ${money(totals.discount)}`;
    $('#checkoutTotal').textContent = money(totals.total);
    $('#checkoutDiscord').value = `${userLabel()} • ${state.user.discordId}`;
    $('#checkoutGameId').value = currentGameLink().gameId || '';
    $('#checkoutStatus').textContent = !gameConfirmed() ? 'Confirme o ID no dashboard antes de finalizar.' : 'Conta liberada para finalizar compra.';
    $('#submitOrderBtn').disabled = !gameConfirmed();
  };
  redraw();
  couponCode?.addEventListener('input', redraw);
  $('#checkoutForm')?.addEventListener('submit', async (e)=>{
    e.preventDefault();
    if(!gameConfirmed()){ toast('Confirme o ID do jogo no dashboard antes de comprar.'); return; }
    const totals = cartTotals(couponCode?.value || '');
    const email = $('#checkoutEmail').value.trim();
    if(!email){ toast('Preencha o email do comprador.'); return; }
    const payload = {
      buyerEmail: email,
      discordId: state.user.discordId,
      discordUsername: state.user.username || '',
      gameId: currentGameLink().gameId,
      items: state.cart,
      subtotal: totals.subtotal,
      discount: totals.discount,
      total: totals.total,
      couponApplied: totals.coupon.valid ? totals.coupon.code : null,
      paymentMethod: 'pix',
      status: 'pending'
    };
    try{
      const created = await window.argosDb.createOrder(state.user.discordId, payload);
      localStorage.setItem(STORAGE.selectedOrder, JSON.stringify({ discordId: state.user.discordId, orderId: created.orderId }));
      state.user.activity = [{ type:'order', text:`Pedido ${created.orderId} criado no checkout.`, at: nowIso() }, ...(state.user.activity || [])].slice(0,20);
      await syncUserData();
      toast('Pedido salvo no Firebase. Aguarde o backend gerar o PIX.');
      monitorOrder(state.user.discordId, created.orderId);
      $('#postOrderArea').style.display = 'block';
      setCart([]);
    }catch(err){
      toast(`Erro ao salvar pedido: ${err.message}`);
    }
  });
  const saved = load(STORAGE.selectedOrder, null);
  if(saved?.discordId === state.user.discordId && saved?.orderId){
    $('#postOrderArea').style.display = 'block';
    monitorOrder(saved.discordId, saved.orderId);
  }
}
function paintPayment(order){
  $('#orderIdText') && ($('#orderIdText').textContent = order?.orderId || '—');
  $('#paymentStatus') && ($('#paymentStatus').textContent = order?.payment?.status || order?.status || 'pending');
  $('#paymentTicket') && ($('#paymentTicket').innerHTML = order?.payment?.ticket_url ? `<a class="btn-soft" target="_blank" href="${order.payment.ticket_url}">Abrir ticket</a>` : '');
  $('#paymentQrText') && ($('#paymentQrText').textContent = order?.payment?.qr_code || 'Aguardando geração do PIX pelo backend.');
  const qrImg = $('#paymentQrImage');
  if(qrImg){
    if(order?.payment?.qr_code_base64){
      qrImg.src = `data:image/png;base64,${order.payment.qr_code_base64}`;
      qrImg.style.display = 'block';
    } else {
      qrImg.style.display = 'none';
    }
  }
}
function monitorOrder(discordId, orderId){
  const target = $('#orderMonitorText');
  if(target) target.textContent = `Monitorando pedido ${orderId} no Firebase...`;
  window.argosDb.subscribeOrder(discordId, orderId, (order)=>{
    if(!order){ if(target) target.textContent = 'Pedido não encontrado.'; return; }
    paintPayment(order);
    if(target) target.textContent = order.payment?.id ? 'Pagamento encontrado no banco.' : 'Pedido criado. Aguardando worker gerar PIX.';
  });
}
async function initDashboard(){
  baseLayout('Dashboard','Resumo da conta, inventário, caixas, vínculo do ID e atividade em abas.');
  if(!requireLogin()) return;
  await hydrateUser();
  renderDashboard();
}
function renderDashboard(){
  $('#dashUser') && ($('#dashUser').textContent = userLabel());
  $('#dashDiscord') && ($('#dashDiscord').textContent = `${state.user.username || ''} • ${state.user.discordId}`);
  $('#kpiInventory') && ($('#kpiInventory').textContent = String((state.user.inventory || []).length));
  $('#kpiBoxes') && ($('#kpiBoxes').textContent = String((state.user.boxes || []).length));
  $('#kpiOrders') && window.argosDb.loadOrders(state.user.discordId).then(orders => { $('#kpiOrders').textContent = String(orders.length); });
  $('#kpiLink') && ($('#kpiLink').textContent = gameConfirmed() ? 'Confirmado' : 'Pendente');
  switchDashTab('tab-overview');
  $$('.dash-tab').forEach(btn => btn.addEventListener('click', ()=> switchDashTab(btn.dataset.tab)));
  $('#linkGameForm')?.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const gameId = $('#linkGameId').value.trim();
    if(!gameId){ toast('Informe o ID do jogo.'); return; }
    const code = randomCode();
    state.user.gameLink = { gameId, code, confirmed:false, status:'pending', requestedAt: nowIso() };
    state.user.activity = [{ type:'link', text:`Solicitação de vínculo enviada para o ID ${gameId}.`, at: nowIso() }, ...(state.user.activity || [])].slice(0,20);
    await window.argosDb.createLinkRequest(state.user.discordId, {
      discordId: state.user.discordId,
      discordUser: state.user.username,
      gameId,
      code,
      status:'pending'
    });
    await syncUserData();
    renderDashboard();
    toast('Solicitação de vínculo enviada ao Firebase.');
  });
  $('#simulateConfirmBtn')?.addEventListener('click', async ()=>{
    if(!state.user.gameLink?.gameId){ toast('Informe um ID primeiro.'); return; }
    state.user.gameLink = { ...state.user.gameLink, confirmed:true, status:'confirmed', confirmedAt: nowIso() };
    state.user.activity = [{ type:'link', text:`ID ${state.user.gameLink.gameId} confirmado.`, at: nowIso() }, ...(state.user.activity || [])].slice(0,20);
    await syncUserData();
    renderDashboard();
  });
}
function switchDashTab(tabId){
  $$('.dash-tab').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabId));
  $$('.dash-pane').forEach(pane => pane.style.display = pane.id === tabId ? 'block' : 'none');
  if(tabId === 'tab-overview') renderOverviewPane();
  if(tabId === 'tab-inventory') renderInventoryPane();
  if(tabId === 'tab-boxes') renderBoxesPane();
  if(tabId === 'tab-link') renderLinkPane();
  if(tabId === 'tab-activity') renderActivityPane();
}
function renderOverviewPane(){
  $('#overviewSummary').innerHTML = `
    <div class="grid-2">
      <div class="list-card"><strong>Conta</strong><p class="small">${userLabel()}<br>${userTag()}</p></div>
      <div class="list-card"><strong>Estado do vínculo</strong><p class="small">${gameConfirmed() ? `ID ${currentGameLink().gameId} confirmado` : 'ID do jogo ainda não confirmado'}</p></div>
    </div>`;
}
function inventoryCard(item){
  return `<div class="list-card">
    <div class="inline" style="justify-content:space-between;align-items:flex-start">
      <div class="inline">
        <img src="${item.image}" alt="${item.name}" style="width:72px;height:72px;object-fit:cover;border-radius:14px">
        <div>
          <strong>${item.name}</strong>
          <div class="small">${item.weapon} • ${item.rarity}</div>
          <div class="small">${item.description || ''}</div>
        </div>
      </div>
      <div class="inline">
        <button class="btn-soft inspect-skin" data-id="${item.inventoryId || item.id}">Inspecionar</button>
        <button class="btn-soft toggle-equip" data-id="${item.inventoryId || item.id}">${item.equipped ? 'Desequipar' : 'Equipar'}</button>
      </div>
    </div>
  </div>`;
}
function renderInventoryPane(){
  const root = $('#inventoryPane');
  const items = state.user.inventory || [];
  root.innerHTML = items.length ? items.map(inventoryCard).join('') : '<div class="notice">Nenhuma skin no inventário ainda.</div>';
  $$('.inspect-skin', root).forEach(btn => btn.addEventListener('click', ()=> openSkinModal((state.user.inventory || []).find(x => (x.inventoryId || x.id) === btn.dataset.id))));
  $$('.toggle-equip', root).forEach(btn => btn.addEventListener('click', async ()=>{
    const id = btn.dataset.id;
    state.user.inventory = (state.user.inventory || []).map(item => ({...item, equipped: (item.inventoryId || item.id) === id ? !item.equipped : item.equipped}));
    await syncUserData();
    renderInventoryPane();
  }));
}
function renderBoxesPane(){
  const root = $('#boxesPane');
  const boxes = state.user.boxes || [];
  root.innerHTML = boxes.length ? boxes.map(box => `<div class="list-card">
    <div class="inline" style="justify-content:space-between">
      <div><strong>${box.name}</strong><div class="small">${box.id}</div></div>
      <button class="btn open-box" data-id="${box.boxId}">Abrir caixa</button>
    </div>
  </div>`).join('') : '<div class="notice">Nenhuma caixa disponível.</div>';
  $$('.open-box', root).forEach(btn => btn.addEventListener('click', async ()=>{
    const box = (state.user.boxes || []).find(x => x.boxId === btn.dataset.id);
    if(!box) return;
    const table = BOX_TABLE[box.productId] || ['Rara','Épica'];
    const rarity = table[Math.floor(Math.random() * table.length)];
    const skin = generateSkinByRarity(rarity);
    state.user.boxes = (state.user.boxes || []).filter(x => x.boxId !== box.boxId);
    state.user.inventory = [skin, ...(state.user.inventory || [])];
    state.user.activity = [{ type:'box', text:`Caixa aberta e skin ${skin.name} recebida.`, at: nowIso() }, ...(state.user.activity || [])].slice(0,20);
    await syncUserData();
    openSkinModal(skin, true);
    renderBoxesPane();
    renderInventoryPane();
    $('#kpiInventory') && ($('#kpiInventory').textContent = String((state.user.inventory || []).length));
    $('#kpiBoxes') && ($('#kpiBoxes').textContent = String((state.user.boxes || []).length));
  }));
}
function renderLinkPane(){
  $('#linkGameId').value = currentGameLink().gameId || '';
  $('#linkCurrentStatus').textContent = gameConfirmed() ? `ID ${currentGameLink().gameId} confirmado` : (currentGameLink().gameId ? `Pendente • código ${currentGameLink().code}` : 'Nenhum ID enviado');
}
function renderActivityPane(){
  $('#activityPane').innerHTML = (state.user.activity || []).length
    ? (state.user.activity || []).map(row => `<div class="list-card"><strong>${row.text}</strong><div class="small">${new Date(row.at).toLocaleString('pt-BR')}</div></div>`).join('')
    : '<div class="notice">Nenhuma atividade ainda.</div>';
}
function openSkinModal(item, fromBox=false){
  if(!item) return;
  const modal = $('#skinModal');
  const body = $('#skinModalBody');
  body.innerHTML = `
    <div class="modal-grid">
      <div class="product-media"><img src="${item.image}" alt="${item.name}"></div>
      <div class="modal-content">
        <div class="inline"><span class="badge">${item.rarity}</span><span class="badge">${item.weapon}</span>${fromBox?'<span class="badge">Recebida agora</span>':''}</div>
        <h2>${item.name}</h2>
        <p class="small">${item.description || ''}</p>
        <div class="inline">
          <button class="btn" id="modalEquipBtn">${item.equipped ? 'Desequipar' : 'Equipar'}</button>
          <button class="btn-soft" id="modalCloseBtn">Fechar</button>
        </div>
      </div>
    </div>`;
  modal.classList.add('open');
  $('#modalCloseBtn')?.addEventListener('click', ()=> modal.classList.remove('open'));
  $('#modalEquipBtn')?.addEventListener('click', async ()=>{
    state.user.inventory = (state.user.inventory || []).map(s => ({...s, equipped: (s.inventoryId || s.id) === (item.inventoryId || item.id) ? !s.equipped : s.equipped}));
    await syncUserData();
    modal.classList.remove('open');
    renderInventoryPane();
  });
}
async function populateOrdersIntoInventory(){
  if(!isLogged()) return;
  const orders = await window.argosDb.loadOrders(state.user.discordId);
  const existingBoxRefs = new Set((state.user.boxes || []).map(x => x.orderId + ':' + x.itemId));
  const newBoxes = [];
  for(const order of orders){
    if(!['approved','paid','pending','in_process'].includes(String(order.status || '').toLowerCase())) continue;
    for(const item of (order.items || [])){
      if(item.type !== 'box') continue;
      const ref = `${order.orderId}:${item.id}`;
      if(existingBoxRefs.has(ref)) continue;
      for(let i=0;i<Number(item.qty || 1);i++){
        newBoxes.push({
          boxId:`box_${order.orderId}_${item.id}_${i}_${Math.random().toString(36).slice(2,7)}`,
          orderId: order.orderId,
          itemId: item.id,
          productId: item.id,
          name: item.name,
          createdAt: nowIso()
        });
      }
      existingBoxRefs.add(ref);
    }
  }
  if(newBoxes.length){
    state.user.boxes = [...newBoxes, ...(state.user.boxes || [])];
    await syncUserData();
  }
}
async function initFaq(){
  baseLayout('FAQ','Perguntas rápidas sobre login, checkout e funcionamento do sistema.');
  const faqData = await fetchJson('data/faq.json');
  $('#faqList').innerHTML = faqData.map(item => `<div class="list-card"><strong>${item.q}</strong><p class="small">${item.a}</p></div>`).join('');
}
async function initRules(){
  baseLayout('Regras','Regras centrais para uso do site e do servidor.');
  const rulesData = await fetchJson('data/rules.json');
  $('#rulesList').innerHTML = rulesData.map((text,idx) => `<div class="list-card"><strong>${idx+1}.</strong><p class="small">${text}</p></div>`).join('');
}
function initSupport(){
  baseLayout('Suporte','Canais para suporte, dúvidas e validações de compra.');
  $('#supportDiscord') && ($('#supportDiscord').href = APP.links.discordInvite);
  $('#supportBackend') && ($('#supportBackend').textContent = APP.app.backendUrl);
}
async function bootstrap(){
  renderHeader();
  try{ await window.argosDb.ready(); }catch(e){}
  if(isLogged()){ await hydrateUser(); await populateOrdersIntoInventory(); renderHeader(); }
  const pathname = location.pathname;
  const route = pathname.split('/').pop() || 'index.html';
  if(pathname.includes('/auth/discord/callback')){
    await initDiscordCallback();
    return;
  }
  if(route === 'index.html' || route === ''){
    const products = await fetchJson('data/products.json');
    renderHome(products);
  } else if(route === 'login.html') {
    await initLoginPage();
  } else if(route === 'loja.html') {
    const products = await fetchJson('data/products.json');
    renderShopPage(products);
  } else if(route === 'checkout.html') {
    await initCheckout();
  } else if(route === 'dashboard.html') {
    await initDashboard();
  } else if(route === 'faq.html') {
    await initFaq();
  } else if(route === 'regras.html') {
    await initRules();
  } else if(route === 'suporte.html') {
    initSupport();
  } else if(route === 'callback.html' || pathname.includes('/auth/discord/callback')) {
    await initDiscordCallback();
  }
}
window.addEventListener('DOMContentLoaded', bootstrap);