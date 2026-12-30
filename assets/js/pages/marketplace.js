App.start(user => {
  const KEY = 'umurage-wishlist', readWishes = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
  const VIEWS = ['shop', 'saved', 'orders', 'mine'], now = () => (VIEWS.includes(param('view')) ? param('view') : 'shop');
  let products = null, shop = undefined, orders = null, view = now(), find = '', kind = 'All', sort = 'new', side = null, wish = readWishes(), win = null, winId = '', editing = null, buying = null, many = 1;
  const seller = () => !!shop && shop.status === 'approved';
  const pic = (src, cls) => (safeUrl(src) ? picture(src, '', cls) : html`<span class="weave-fill ${cls}">${icon('shopping-bag', 'i-28')}</span>`);
  const heart = (p, cls) => { const on = wish.includes(p.id); return html`<button type="button" class="heart ${cls}" data-act="wish" data-id="${p.id}" aria-pressed="${on ? 'true' : 'false'}" aria-label="${on ? 'Remove from saved' : 'Save for later'}">${icon('heart', on ? 'fill' : '')}</button>`; };
  const of = b => products.find(p => p.id === b.dataset.id);

  function draw() {
    if (!products) return;
    if (view === 'mine' && shop !== undefined && !seller()) view = 'shop';
    views.set(view); $('#view [data-value="mine"]').hidden = !seller(); tabCount('#view', 'saved', products.filter(p => wish.includes(p.id)).length);
    $('#shopTools').hidden = view === 'orders'; $('#side').hidden = true;
    show('#shopButton', seller() ? html`<button type="button" class="btn" data-act="newProduct">${icon('plus')} Add a product</button>` : shop === null && html`<button type="button" class="btn btn-line" data-act="openShop">${icon('store')} Open a shop</button>`);
    show('#shopNote', shop && shop.status === 'pending' ? html`<p class="notice-line">${icon('clock', 'gold')} ${shop.business_name} is waiting to be checked. You'll get a notification.</p>` : shop && shop.status === 'rejected' && html`<p class="notice-line plain">${shop.business_name} wasn't approved. The reason is in your notifications.</p>`);
    if (view === 'orders') { drawOrders(); return; }
    const kinds = ['All', ...new Set(products.map(p => p.category))]; if (!kinds.includes(kind)) kind = 'All'; $('#kind').hidden = kinds.length < 3; if ($$('#kind button').map(b => b.dataset.value).join() !== kinds.join()) kindTabs.items(kinds.map(k => [k, k])); kindTabs.set(kind);
    const narrowed = !!find || kind !== 'All', list = products.filter(p => (view === 'mine' ? p.seller_id === user.id : view === 'saved' ? wish.includes(p.id) : true) && (kind === 'All' || p.category === kind) && (!find || [p.title, p.description, p.category, p.shop && p.shop.business_name].some(v => v && v.toLowerCase().includes(find)))).sort((a, b) => (sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : 0));
    if (!list.length) { show('#list', empty({ sign: narrowed ? 'search-x' : view === 'saved' ? 'heart' : 'shopping-bag', title: narrowed ? 'Nothing matches' : view === 'saved' ? 'Nothing saved yet' : view === 'mine' ? 'Your shop is empty' : 'Nothing is for sale yet', text: view === 'shop' && !narrowed && !seller() && 'Do you make baskets, imigongo or clothes? Open the first shop.',
      action: narrowed ? html`<button type="button" class="btn btn-line" data-act="all">Show everything</button>` : seller() && view !== 'saved' && html`<button type="button" class="btn" data-act="newProduct">Add a product</button>` })); return; }
    if (!$('#list > .grid-4:not([aria-busy])')) show('#list', html`<div class="grid-4"></div>`);
    showList('#list > .grid-4', list, p => html`<article class="card lift product"><a href="?product=${p.id}" data-act="product" data-id="${p.id}">${pic(p.image_url, 'square')}<span class="product-text"><b class="clamp-2">${p.title}</b><small class="cut">${p.shop && p.shop.business_name}</small><span class="price">${money(p.price, p.currency)}</span>${p.stock_count < 1 ? html`<small class="bad">Sold out</small>` : p.stock_count < 4 && html`<small>Only ${p.stock_count} left</small>`}</span></a>
      ${view === 'mine' ? html`<span class="product-foot"><button type="button" class="btn btn-quiet btn-small grow" data-act="editProduct" data-id="${p.id}">${icon('pencil', 'i-14')} Edit</button><button type="button" class="btn-icon quiet-bad" data-act="dropProduct" data-id="${p.id}" aria-label="Remove ${p.title}">${icon('trash-2')}</button></span>` : heart(p, 'on-pic')}</article>`);
  }

  /* ── One product, in a window: marketplace.html?product=... ── */
  function look(id) {
    if (win) { const w = win; win = null; Modal.close(w); } winId = id; if (!id) return; const p = products.find(x => x.id === id);
    const closed = () => { if (win) { win = null; winId = ''; if (param('product')) setParams({ product: '' }); } };
    if (!p) { win = Modal.make({ body: empty({ plain: true, sign: 'search-x', title: 'This product is no longer for sale' }), onClose: closed }); return; }
    const where = p.shop && [...new Set([p.shop.city, p.shop.district].filter(Boolean))].join(', ');
    win = Modal.make({ wide: true, onClose: closed, body: html`<div class="product-one">${pic(p.image_url, 'square round-2')}<div class="product-side"><span class="badge">${p.category}</span><h2>${p.title}</h2><p class="price big">${money(p.price, p.currency)}</p><a class="row gap-2 small mt-3" href="${profileLink(p.seller_id)}">${icon('store', 'i-16')} ${(p.shop && p.shop.business_name) || 'The seller'}</a>${where && html`<p class="row gap-2 small muted">${icon('map-pin', 'i-16')} ${where}</p>`}${p.description && html`<p class="lines small muted mt-4">${p.description}</p>`}
      <div class="product-act">${p.seller_id === user.id ? html`<button type="button" class="btn btn-line wide" data-act="editProduct" data-id="${p.id}">${icon('pencil')} Edit</button>` : html`<button type="button" class="btn btn-big wide" data-act="buy" data-id="${p.id}" ${p.stock_count < 1 ? new Html('disabled') : ''}>${p.stock_count < 1 ? 'Sold out' : 'Order'}</button><p class="tiny subtle center">You pay when it's delivered.</p>`}
        <div class="row center-items mt-2">${p.seller_id !== user.id && html`<button type="button" class="btn btn-quiet" data-act="chat" data-id="${p.seller_id}">${icon('message-circle')} Ask the seller</button>`}<button type="button" class="btn btn-quiet" data-act="shareProduct" data-id="${p.id}">${icon('share-2')} Share</button>${heart(p, 'gold')}</div></div></div></div>` });
  }

  /* ── Orders ── */
  const STATE = { pending: ['Waiting for the seller', ''], confirmed: ['Confirmed', 'blue'], on_the_way: ['On the way', 'purple'], delivered: ['Delivered', 'green'], cancelled: ['Cancelled', 'red'] };
  const NEXT = { pending: ['confirmed', 'Confirm order'], confirmed: ['on_the_way', 'It\'s on the way'], on_the_way: ['delivered', 'Delivered and paid'] };
  function drawOrders() {
    if (!orders) { show('#list', waitingRows(3)); loadOrders(); return; }
    if (side === null) side = seller() ? 'sold' : 'bought'; const both = seller() || orders.sold.length > 0; if (!both) side = 'bought';
    $('#side').hidden = !both; sides.set(side); tabCount('#side', 'sold', orders.sold.filter(o => o.status !== 'delivered' && o.status !== 'cancelled').length); const list = orders[side];
    if (!list.length) { show('#list', empty({ sign: 'package', title: side === 'sold' ? 'No orders to deliver' : 'You haven\'t ordered anything yet' })); return; }
    if (!$('#list > .orders')) show('#list', html`<ul class="orders stack-3"></ul>`);
    showList('#list > .orders', list, o => { const [say, tone] = STATE[o.status], next = side === 'sold' && NEXT[o.status], stop = o.status === 'pending' || (side === 'sold' && o.status === 'confirmed'); return html`<li class="card pad-4"><div class="row top gap-3">${pic(o.image_url, 'order-pic')}<div class="grow"><b>${o.quantity > 1 && o.quantity + ' × '}${o.title}</b><p class="small muted">${money(o.total_amount, o.currency)} · ${timeAgo(o.created_at)}</p><span class="state ${tone}">${say}</span></div></div>
      ${o.status !== 'cancelled' && html`<div class="note mt-3">${side === 'sold' ? html`<b>${o.buyer_name}</b><p class="muted">${[o.delivery_address, o.city, o.district].filter(Boolean).join(', ')}</p>${o.delivery_instructions && html`<p class="muted">"${o.delivery_instructions}"</p>`}` : html`<b>${o.shop}</b>`}${o.phone && html`<p><a class="link row gap-1" href="tel:${o.phone.replace(/[^\d+]/g, '')}">${icon('phone', 'i-14')} ${o.phone}</a></p>`}</div>`}
      ${(next || stop) && html`<div class="row end mt-3">${stop && html`<button type="button" class="btn btn-quiet" data-act="cancelOrder" data-id="${o.id}">Cancel order</button>`}${next && html`<button type="button" class="btn" data-act="moveOrder" data-id="${o.id}" data-to="${next[0]}">${next[1]}</button>`}</div>`}</li>`; }, { key: o => side + o.id });
  }
  const loadOrders = () => remembered('orders', () => api('market.php'), d => { orders = d; if (view === 'orders' && products) draw(); }, e => { if (view === 'orders') show('#list', failed(e, 'retryOrders')); });
  const move = async (id, status) => { try { await api('market.php', { do: 'status', order_id: id, status }); } finally { await Promise.all([loadOrders(), load()]).catch(() => {}); } };

  async function ask() {
    const list = await db.from('marketplace_products').select().order('is_featured', { ascending: false }).order('created_at', { ascending: false }).limit(300);
    const shops = list.length ? await db.from('public_sellers').select().in('user_id', [...new Set(list.map(p => p.seller_id))]) : [], m = new Map(shops.map(s => [s.user_id, s])); return list.map(p => ({ ...p, shop: m.get(p.seller_id) }));
  }
  const loadShop = () => db.from('sellers').select('id,business_name,status').eq('user_id', user.id).first().then(s => { shop = s; draw(); }, e => console.error(e));
  const load = () => { if (!products) show('#list', waitingCards(8, 'grid-4')); return remembered('products', ask, l => { const first = !products; products = l; draw(); if (first && param('product')) look(param('product')); }, e => show('#list', failed(e))); };

  const views = tabs('#view', view, v => { view = v; setParams({ view: v === 'shop' ? '' : v }, true); draw(); if (v === 'orders' && orders) loadOrders(); });
  const kindTabs = tabs('#kind', kind, v => { kind = v; draw(); }), sides = tabs('#side', 'bought', v => { side = v; draw(); }), box = searchBox('#find', v => { find = v.toLowerCase(); draw(); }, 120);
  $('#sort').addEventListener('change', e => { sort = e.target.value; draw(); });
  window.addEventListener('popstate', () => { view = now(); if (products) { draw(); look(param('product')); } });

  /* ── Order, open a shop, add a product ── */
  const total = () => { const p = buying; $('#orderTotal').textContent = money(p.price * many, p.currency); show('#orderItem', html`${pic(p.image_url, 'order-pic')}<div class="grow"><b class="cut">${p.title}</b><p class="small muted">${money(p.price, p.currency)}</p></div><button type="button" class="btn-icon" data-act="less" aria-label="One less" ${many < 2 ? new Html('disabled') : ''}>${icon('minus', 'i-16')}</button><span class="how-many" aria-live="polite">${many}</span><button type="button" class="btn-icon" data-act="moreOf" aria-label="One more" ${many >= p.stock_count ? new Html('disabled') : ''}>${icon('plus', 'i-16')}</button>`); };
  const photo = filePick('#productPicture', { accept: 'image/*', label: 'Choose a picture', wrong: 'Choose a picture.' });
  function edit(p) {
    editing = p; const f = $('#productForm'), e = f.elements; f.reset(); formError(f, ''); photo.clear(); photo.setup({ label: p && p.image_url ? 'Choose another picture' : 'Choose a picture' }); $('#productWindow .modal-title').textContent = p ? 'Edit product' : 'Add a product';
    show('#productNow', p && p.image_url && picture(p.image_url, '', 'product-now')); show('#productKind', options(p && !Lists.crafts.includes(p.category) ? [p.category, ...Lists.crafts] : Lists.crafts));
    e.title.value = p ? p.title : ''; e.description.value = (p && p.description) || ''; e.category.value = p ? p.category : Lists.crafts[0]; e.price.value = p ? p.price : ''; e.stock_count.value = p ? p.stock_count : 1; Modal.open('productWindow');
  }
  Object.assign(Actions, {
    retry: load, retryOrders: () => { show('#list', waitingRows(3)); return loadOrders(); }, all: () => { box.set(''); find = ''; kind = 'All'; draw(); },
    product: b => { setParams({ product: b.dataset.id }, true); look(b.dataset.id); },
    wish: b => { const id = b.dataset.id; wish = wish.includes(id) ? wish.filter(x => x !== id) : [...wish, id]; try { localStorage.setItem(KEY, JSON.stringify(wish.slice(-300))); } catch (e) { /* not kept */ } $$(`.heart[data-id="${CSS.escape(id)}"]`).forEach(h => h.replaceWith(make(heart(of(b), h.classList.contains('on-pic') ? 'on-pic' : 'gold')))); draw(); },
    shareProduct: b => share('marketplace.html?product=' + b.dataset.id, of(b).title),
    buy: b => { buying = of(b); many = 1; const e = $('#orderForm').elements; e.buyer_name.value = e.buyer_name.value || nameOf(user); e.phone.value = e.phone.value || user.phone_number || ''; total(); Modal.open('orderWindow'); },
    less: () => { many--; total(); }, moreOf: () => { many++; total(); },
    openShop: () => { const e = $('#shopForm').elements; e.phone.value = e.phone.value || user.phone_number || ''; e.email.value = e.email.value || user.email || ''; Modal.open('shopWindow'); },
    newProduct: () => edit(null), editProduct: b => edit(of(b)),
    dropProduct: b => { const p = of(b); askFirst({ title: `Remove ${p.title}?`, text: 'Orders already placed stay as they are.', yes: 'Remove', run: async () => { await db.from('marketplace_products').delete().eq('id', p.id); await load(); toast.ok('Product removed.'); } }); },
    moveOrder: async b => { const done = busy(b); try { await move(b.dataset.id, b.dataset.to); } catch (e) { done(); throw e; } },
    cancelOrder: b => askFirst({ title: 'Cancel this order?', text: side === 'sold' ? 'The buyer will be told.' : 'The seller will be told.', yes: 'Cancel order', run: () => move(b.dataset.id, 'cancelled') }),
  });
  onSend('#orderForm', async f => { await api('market.php', { do: 'order', product_id: buying.id, quantity: many, ...f, email: user.email }); Modal.close('orderWindow'); toast.ok('Your order is with the seller.'); view = 'orders'; side = 'bought'; setParams({ product: '', view: 'orders' }); look(''); orders = null; Store.drop('orders'); draw(); load(); }, 'Sending');
  onSend('#shopForm', async f => { await db.from('sellers').insert(f); Modal.close('shopWindow'); toast.ok('Thank you. Your request will be checked.'); await loadShop(); }, 'Sending');
  onSend('#productForm', async (f, say) => {
    const v = { title: f.title, description: f.description || null, category: f.category, price: Number(f.price), stock_count: Number(f.stock_count) }; if (photo.file) v.image_url = await uploadFile(photo.file, p => say(`Uploading ${p}%`));
    if (editing) await db.from('marketplace_products').update(v).eq('id', editing.id); else await db.from('marketplace_products').insert(v);
    Modal.close('productWindow'); toast.ok(editing ? 'Saved.' : 'Your product is in the shop.'); await load(); if (winId) look(winId);
  }, 'Saving');
  load(); loadShop(); if (view === 'orders') loadOrders();
  setInterval(() => { if (!document.hidden && view === 'orders') loadOrders(); }, 60000);
});
