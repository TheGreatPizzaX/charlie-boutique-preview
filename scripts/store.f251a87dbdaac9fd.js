const base=catalogue.origin;
const cloudflareStore = location.origin === 'https://charlie-boutique-store.pages.dev' &&
  ['/', '/index', '/index.html'].includes(location.pathname);
const purchaseTermsEnabled=false;
const entry=window.CharlieStoreEntry.mount({
  termsEnabled: purchaseTermsEnabled, termsVersion: 'v0.2.1-1',
});
const $=id=>document.getElementById(id);
let activeOffer=null;
let products=[],cats=[],promos=[],promoError=false,active='',selected=new Set();
function node(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
function belongs(id,root){const seen=new Set();while(id&&!seen.has(id)){if(id===root)return true;seen.add(id);id=cats.find(c=>c.id===id)?.parent_id;}return false;}
function filters(){const box=$('categories');box.replaceChildren();for(const c of [{id:'',name:'הכול'},...cats.filter(c=>!c.parent_id)]){const b=node('button',uiText(c.name),'chip'+(active===c.id?' active':''));b.onclick=()=>{activeOffer=null;active=c.id;selected.clear();filters();render()};box.append(b);}const f=$('filters');f.replaceChildren();if(active)for(const c of cats.filter(c=>c.id!==active&&belongs(c.id,active))){const l=node('label');const i=node('input');i.type='checkbox';i.checked=selected.has(c.id);i.onchange=()=>{i.checked?selected.add(c.id):selected.delete(c.id);render()};l.append(i,document.createTextNode(uiText(c.name)));f.append(l);}}
const price=v=>Number(v.sale_price??v.price);const min=p=>Math.min(...p.product_variants.map(price));const money=n=>new Intl.NumberFormat(document.documentElement.lang,{style:'currency',currency:'ILS'}).format(n);
function productPhoto(product) {
  const photo=node('div',null,'photo');
  try {
    const url=new URL(product.image_url);
    if(url.origin===base && url.pathname.startsWith('/storage/v1/object/public/product-images/')){
      const img=node('img');
      img.src=url.href;
      img.alt=product.name;
      img.loading='lazy';
      img.decoding='async';
      img.addEventListener('error',()=>{photo.replaceChildren(node('span',product.brand || product.name,'photo-fallback'));});
      photo.append(img);
    }
  } catch {}
  if(!photo.childNodes.length)photo.append(node('span',product.brand || product.name,'photo-fallback'));
  return photo;
}

function productCard(product) {
  const card=node('article',null,'product');
  const body=node('div',null,'pbody');
  card.dataset.productId=String(product.id);

  body.append(node('small',product.brand || ''),node('h3',product.name));
  if(product.description){
    const details=node('details');
    details.append(node('summary',uiText('פרטי המוצר')),node('p',product.description,'desc'));
    body.append(details);
  }
  const variants=product.product_variants;
  const select=node('select',null,'variant');
  select.setAttribute('aria-label',uiText('גודל או משקל'));
  variants.forEach((variant,index)=>{
    const option=node('option',variant.size);
    option.value=index;
    select.append(option);
  });
  if(variants.length)body.append(select);
  for(const offer of activePromos().filter(rule=>variants.some(v=>eligible(rule,v)))){
    body.append(node('div',offer.name,'promo'));
  }
  const cost=node('div',null,'price'),stock=node('div'),button=node('button',null,'btn');
  function showVariant(){
    const variant=variants[Number(select.value)];
    cost.replaceChildren();
    if(variant){
      if(variant.sale_price!=null && Number(variant.sale_price)<Number(variant.price))
        cost.append(node('del',money(Number(variant.price))),document.createTextNode(' '));
      cost.append(document.createTextNode(money(price(variant))));
    } else cost.textContent=uiText('מחיר בבירור');
    stock.textContent=variant?.in_stock?uiText('זמין במלאי'):uiText('אזל מהמלאי');
    stock.className=variant?.in_stock?'stock':'stock out';
    button.disabled=!variant?.in_stock;
    button.textContent=variant?.in_stock?uiText('הוספה לסל'):uiText('אזל מהמלאי');
  }
  button.onclick=()=>addCart(product,variants[Number(select.value)],button);
  select.onchange=showVariant;
  showVariant();
  body.append(cost,stock,button);
  card.append(productPhoto(product),body);
  return card;
}

function render(){
  const query=$('search').value.trim().toLowerCase();
  const offer=activeOffer && activePromos().find(rule=>rule.id===activeOffer);
  const visible=products.filter(product=>{
    const inCategory=!active || belongs(product.category_id,active);
    const inSubcategory=!selected.size || [...selected].some(id=>belongs(product.category_id,id));
    return (!activeOffer || (offer && product.product_variants.some(v=>eligible(offer,v)))) && inCategory && inSubcategory && [product.name,product.brand].join(' ').toLowerCase().includes(query);
  });
  const sort=$('sort').value;
  if(sort==='low')visible.sort((a,b)=>min(a)-min(b));
  if(sort==='high')visible.sort((a,b)=>min(b)-min(a));
  $('resultCount').textContent=uiText(activeOffer?'מוצרים במבצע':'מוצרים')+' · '+visible.length;
  const box=$('products');
  box.replaceChildren(...visible.map(productCard));
  if(!visible.length)box.append(node('div',uiText('לא נמצאו מוצרים מתאימים'),'empty'));

}
$('year').textContent=new Date().getFullYear();$('search').oninput=render;$('sort').onchange=render;
// Shortcuts are visible on the welcome screen. Reuse that read on entry.
let categoryRequest;
function loadCategories() {
  if (!categoryRequest) {
    categoryRequest=catalogue.read('categories').then(rows=>{
      cats=rows;
      showShortcuts(rows);
      return rows;
    }).catch(error=>{categoryRequest=undefined; throw error;});
  }
  return categoryRequest;
}
async function loadCatalog() {
  const loading=node('div',uiText('טוען מוצרים…'),'loading');
  loading.dataset.ui='טוען מוצרים…';
  loading.setAttribute('role','status');
  $('products').replaceChildren(loading);
  try {
    const [, productRows, offers] = await Promise.all([
      loadCategories(),
      catalogue.read('products'),
      catalogue.read('promotions').catch(() => null),
    ]);
    products=productRows;
    promoError=offers===null;
    promos=offers ?? [];
    restoreCart();filters();render();drawCart();renderMerchandising();
  } catch {
    const status=node('p',uiText('לא ניתן לטעון את הקטלוג כרגע.'));
    status.dataset.ui='לא ניתן לטעון את הקטלוג כרגע.';
    status.setAttribute('role','status');
    const retry=node('button',uiText('טעינה מחדש'),'btn');
    retry.dataset.ui='טעינה מחדש';
    retry.onclick=loadCatalog;
    $('products').replaceChildren(status,retry);
  }
}

const cart=new Map();
const cartLabels = {
  "he": {
    "cart": "סל הקניות שלי",
    "close": "סגירה",
    "unit": "ליחידה",
    "quantity": "כמות",
    "remove": "הסרה",
    "empty": "הסל ריק",
    "subtotal": "לפני הנחות",
    "total": "סה״כ",
    "deliveryYes": "הסל זכאי למשלוח חינם באשקלון.",
    "method": "שיטת אספקה",
    "pickup": "איסוף עצמי מהחנות",
    "delivery": "משלוח חינם באשקלון בלבד",
    "deliveryNo": "איסוף עצמי בלבד. חסרים {amount} למשלוח חינם באשקלון.",
    "greeting": "שלום צ׳ארלי בוטיק, אשמח לבצע הזמנה.",
    "confirm": "אשמח לאישור ההזמנה.",
    "promo": "לא ניתן לבדוק מבצעים כעת. טענו את הקטלוג מחדש לפני הזמנה.",
    "checkout": "המשך להזמנה בוואטסאפ"
  },
  "ru": {
    "cart": "Моя корзина",
    "close": "Закрыть",
    "unit": "за единицу",
    "quantity": "Количество",
    "remove": "Удалить",
    "empty": "Корзина пуста",
    "subtotal": "До скидок",
    "total": "Итого",
    "deliveryYes": "Бесплатная доставка по Ашкелону доступна.",
    "method": "Способ получения",
    "pickup": "Самовывоз из магазина",
    "delivery": "Бесплатная доставка только по Ашкелону",
    "deliveryNo": "Доступен только самовывоз. До бесплатной доставки по Ашкелону не хватает {amount}.",
    "greeting": "Здравствуйте! Хочу оформить заказ в Чарли Бутик.",
    "confirm": "Пожалуйста, подтвердите заказ.",
    "promo": "Скидки временно недоступны. Обновите каталог перед оформлением.",
    "checkout": "Заказать через WhatsApp"
  },
  "en": {
    "cart": "My cart",
    "close": "Close",
    "unit": "each",
    "quantity": "Quantity",
    "remove": "Remove",
    "empty": "Your cart is empty.",
    "subtotal": "Before discounts",
    "total": "Total",
    "deliveryYes": "Your order qualifies for free delivery in Ashkelon.",
    "method": "Fulfillment method",
    "pickup": "Store pickup",
    "delivery": "Free delivery within Ashkelon only",
    "deliveryNo": "Store pickup only. Add {amount} for free delivery in Ashkelon.",
    "greeting": "Hello Charlie Boutique, I would like to place an order.",
    "confirm": "Please confirm my order.",
    "promo": "Offers could not be loaded. Refresh the catalog before placing your order.",
    "checkout": "Order via WhatsApp"
  }
};

const smartLabels = {
  he:['צ׳ארלי ממליץ במיוחד בשבילך','הוספה לסל','החיסכון שלך','ביטול ההסרה','המוצר הוסר מהסל','הסל עודכן לפי המחירים, המבצעים והזמינות הנוכחיים.','עם המוצר הזה מגיעים למשלוח חינם באשקלון.'],
  en:['Charlie’s picks for you','Add to cart','Your savings','Undo removal','Item removed','Your cart was updated to reflect current prices, offers and availability.','Adding this item qualifies your cart for free delivery in Ashkelon.'],
  ru:['Чарли рекомендует для вас','В корзину','Ваша экономия','Отменить удаление','Товар удалён','Корзина обновлена с учётом текущих цен, акций и наличия.','С этим товаром вам доступна бесплатная доставка по Ашкелону.']
};
const storageKey='charlie.shopping-cart.v1';
let restored=false, restoreNotice=false, removedItem=null;
function persistCart() {
  if (!restored) return;
  try {
    if (!cart.size) {localStorage.removeItem(storageKey);return;}
    const sum=totals();
    const lines=Array.from(cart,([id,{v,qty}])=>({id,qty,price:price(v),discount:promoError?null:sum.lineDiscount.get(id)}));
    localStorage.setItem(storageKey,JSON.stringify(lines));
  } catch {}
}
function restoreCart() {
  if (restored) return;
  let lines;
  try {lines=JSON.parse(localStorage.getItem(storageKey));} catch {}
  restored=true;
  if (!Array.isArray(lines)) return;
  const variants=new Map(products.flatMap(p=>p.product_variants.map(v=>[v.id,{p,v}])));
  for(const line of lines) {
    if (!line || !Number.isSafeInteger(line.qty) || line.qty<=0) continue;
    const item=variants.get(line.id);
    if (!item?.v.in_stock) {restoreNotice=true;continue;}
    if (price(item.v)!==line.price) restoreNotice=true;
    cart.set(line.id,{...item,qty:line.qty});
  }
  const sum=totals();
  if (!promoError && lines.some(line=>line && line.discount!==null && cart.has(line.id) && line.discount!==sum.lineDiscount.get(line.id))) restoreNotice=true;
  persistCart();
}
function shoppingProfile(p) {
  const ancestry=[];
  let cat=cats.find(c=>c.id===p.category_id);
  while(cat && !ancestry.includes(cat)) {ancestry.push(cat);cat=cats.find(c=>c.id===cat.parent_id);}
  const speciesNames=['כלבים','חתולים','דגים','ציפורים','מכרסמים'];
  let species=ancestry.at(-1)?.name;
  if (!speciesNames.includes(species)) {
    const matches=[['כלבים',/לכלב|for dogs?\b/i],['חתולים',/לחתול|for cats?\b/i],['דגים',/לדגים|for fish\b/i],['ציפורים',/לציפור|for birds?\b/i],['מכרסמים',/למכרסמ|for rodents?\b/i]].filter(([,re])=>re.test(p.name));
    if(matches.length!==1) return null;
    species=matches[0][0];
  }
  const text=[...ancestry.map(c=>c.name),p.name].join(' ');
  let kind;
  if (/חטיפ|חטיף|treat|snack|лакомств/i.test(text)) kind='treat';
  else if (/מזון|שימור|אוכל|כופתיות|food|kibble|корм/i.test(text) || /מזון (יבש|רטוב|מלא)|complete (pet |dog |cat )?food/i.test(p.description || '')) kind='food';
  else if (/צעצוע|משחק|toy|игрушк/i.test(text)) kind='toy';
  return kind ? {species,kind} : null;
}
function cartSuggestions(sum) {
  if (!cart.size || promoError) return [];
  const profiles=[], present=new Set();
  for(const {p} of cart.values()) {present.add(p.id);const profile=shoppingProfile(p);if(profile)profiles.push(profile);}
  const candidates=[];
  for(const p of products) {
    if (present.has(p.id)) continue;
    const profile=shoppingProfile(p);
    if (!profile || !profiles.some(x=>x.species===profile.species && x.kind!==profile.kind)) continue;
    for(const v of p.product_variants) {
      if (!v.in_stock || !Number.isFinite(price(v)) || price(v)<=0) continue;
      const projected=new Map(cart);
      projected.set(v.id,{p,v,qty:1});
      const next=totals(projected);
      const unlock=!canDeliver(sum) && canDeliver(next);
      candidates.push({p,v,unlock,distance:canDeliver(sum)?next.total-sum.total:Math.abs(next.total-freeDeliveryMinimum),offer:next.discount>sum.discount || price(v)<Number(v.price)});
    }
  }
  candidates.sort((a,b)=>Number(b.unlock)-Number(a.unlock)||a.distance-b.distance||Number(b.offer)-Number(a.offer)||a.v.id.localeCompare(b.v.id));
  const seen=new Set();
  return candidates.filter(({p})=>!seen.has(p.id)&&seen.add(p.id)).slice(0,2);
}
function smartExtras(box,sum,labels) {
  if (restoreNotice) box.prepend(node('p',labels[5],'smart-notice'));
  if (removedItem) {
    const notice=node('div',null,'smart-notice');
    const undo=node('button',labels[3],'mini');
    undo.id='undoCartRemoval';
    undo.onclick=()=>{
      const {p,v,qty}=removedItem;
      const existing=cart.get(v.id);
      cart.set(v.id,{p,v,qty:qty+(existing?.qty||0)});
      removedItem=null;persistCart();drawCart();
      box.querySelector('[data-variant-id="'+CSS.escape(v.id)+'"] button')?.focus();
    };
    notice.append(node('span',labels[4]+' · '+removedItem.p.name),undo);box.append(notice);
  }
  const picks=cartSuggestions(sum);
  if (!picks.length) return;
  const section=node('section',null,'smart-picks');
  section.append(node('h3',labels[0]));
  for (const {p,v,unlock} of picks) {
    const row=node('div',null,'smart-pick'),details=node('div');
    details.append(node('strong',p.name),node('div',v.size+' · '+money(price(v))));
    if (unlock) details.append(node('small',labels[6]));
    const add=node('button',labels[1],'mini');
    add.setAttribute('aria-label',labels[1]+' · '+p.name);
    add.onclick=()=>{
      cart.set(v.id,{p,v,qty:1});persistCart();drawCart();
      box.querySelector('[data-variant-id="'+CSS.escape(v.id)+'"] button')?.focus();
      window.cartQuantityChanged?.(v.id);
    };
    row.append(productPhoto(p),details,add);section.append(row);
  }
  box.append(section);
}
const freeDeliveryMinimum = 25000; // Agorot, after discounts.
function canDeliver(sum) {
  return !promoError && sum.total >= freeDeliveryMinimum;
}

function addCart(p, v, source) {
  if (!v?.in_stock) return;
  const item = cart.get(v.id);
  if (item) item.qty++;
  else cart.set(v.id, {p,v,qty:1});
  persistCart();drawCart();
  if (window.presentCartAddition) window.presentCartAddition(()=>openCart(source?.matches('button') ? source : document.activeElement),source);
  else openCart(source);
}

function drawCart() {
  const lang = document.querySelector('#entryLanguage [aria-pressed="true"]')?.dataset.language || 'he';
  const t = cartLabels[lang] || cartLabels.he;
  const modal = $('cartOverlay').querySelector('.modal');
  modal.lang = lang;
  modal.dir = lang === 'he' ? 'rtl' : 'ltr';
  modal.setAttribute('aria-label',t.cart);
  modal.querySelector('h2').textContent = t.cart;
  $('cartOpen').querySelector('span').textContent = t.cart;
  const dockLabel = $('dockCart').lastChild;
  if (dockLabel?.nodeType === Node.TEXT_NODE) dockLabel.nodeValue = t.cart;
  $('cartClose').textContent = t.close;
  $('checkout').textContent = t.checkout;
  const box = $('cartItems');
  const sum=totals(), labels=smartLabels[lang] || smartLabels.he;
  box.replaceChildren();
  for (const [id,item] of cart) {
    const {p,v,qty} = item;
    const row = node('div',null,'cart-row');
    row.dataset.variantId = id;
    const copy=node('div',null,'smart-details');
    copy.append(node('strong',p.name),node('div',v.size+' · '+money(price(v))+' '+t.unit));
    row.append(productPhoto(p),copy);
    const actions = node('div',null,'cart-actions');
    function change(delta) {
      if (item.qty+delta<=0) removedItem={...item};
      item.qty += delta;
      if (item.qty <= 0) cart.delete(id);
      persistCart();
      const index=Array.from(actions.querySelectorAll('button')).indexOf(document.activeElement);
      drawCart();
      if (index>=0) {
        const next=box.querySelector('[data-variant-id="'+CSS.escape(id)+'"]');
        (next?.querySelectorAll('button')[index] || $('undoCartRemoval') || $('cartClose')).focus({preventScroll:true});
      }
      window.cartQuantityChanged?.(id);
    }
    for (const [label,delta] of [['-',-1],['+',1]]) {
      const button=node('button',label,'mini');
      button.setAttribute('aria-label',t.quantity+' '+label+' · '+p.name);
      button.onclick=()=>change(delta);
      actions.append(button);
    }
    actions.insertBefore(node('span',String(qty)),actions.lastChild);
    const original=Math.round(Number(v.price)*100)*qty;
    const final=Math.round(price(v)*100)*qty-sum.lineDiscount.get(id);
    const cost=node('div',null,'smart-cost');
    if (original>final) cost.append(node('del',money(original/100)));
    cost.append(node('strong',money(final/100)));
    copy.append(cost);
    const remove=node('button',null,'mini cart-remove');
    remove.setAttribute('aria-label',t.remove+' · '+p.name);
    remove.title=t.remove;
    remove.innerHTML='<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v6m4-6v6"/></svg>';
    remove.onclick=()=>change(-qty);
    actions.append(remove);
    row.append(actions);
    box.append(row);
  }
  $('cartCount').textContent=sum.count;
  $('cartOpen').setAttribute('aria-label',t.cart+' ('+sum.count+')');
  $('deliveryStatus').parentElement.hidden=!sum.count;
  const delivery = $('supply-delivery');
  const eligible = canDeliver(sum);
  $('supplyField').hidden = !sum.count;
  $('supplyLabel').textContent = t.method;
  $('pickupLabel').textContent=t.pickup;
  $('deliveryLabel').textContent=t.delivery;
  delivery.disabled=!eligible;
  if (!eligible) $('supply-pickup').checked=true;
  $('deliveryStatus').parentElement.classList.toggle('eligible',eligible);
  const remaining = Math.max(0, freeDeliveryMinimum - sum.total);
  $('deliveryStatus').textContent = promoError ? t.pickup + '. ' + t.promo :
    eligible ? t.deliveryYes : t.deliveryNo.replace('{amount}', money(remaining / 100));
  window.updateDeliveryMeter?.(sum);
  if (!sum.count) box.append(node('p',t.empty));
  smartExtras(box,sum,labels);
  function summaryRow(label,amount,cls) {
    const line=node('div',null,cls);
    line.append(node('span',label),node('bdi',money(amount/100)));
    return line;
  }
  $('cartTotal').replaceChildren(summaryRow(t.subtotal,sum.original,'summary-line'),
    ...sum.applied.map(r=>summaryRow(r.name,-r.discount,'summary-line')),
    ...(sum.original>sum.total?[summaryRow(labels[2],sum.original-sum.total,'smart-saving')]:[]),
    ...(promoError?[node('div',t.promo,'notice')]:[]),summaryRow(t.total,sum.total,'summary-total'));
  $('checkout').disabled=!sum.count;
}
new MutationObserver(()=>{
  drawCart();
  if (products.length || !document.querySelector('#products [role="status"]')) {filters();render();renderMerchandising();}
  else for(const el of $('products').children) if(el.dataset.ui) el.textContent=uiText(el.dataset.ui);
}).observe($('entryLanguage'),{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
$('cartOpen').onclick=()=>{drawCart();openCart($('cartOpen'));};$('cartClose').onclick=()=>closeCart();$('cartOverlay').onclick=e=>{if(e.target===$('cartOverlay'))closeCart();};document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCart();});
$('checkout').onclick = () => entry.checkout(() => {
  const sum = totals();
  if (!sum.count) return;
  const method = $('supplyField').querySelector('input:checked')?.value;
  if (method !== 'pickup' && (method !== 'delivery' || !canDeliver(sum))) {
    drawCart();
    return;
  }
  const t = cartLabels[document.documentElement.lang] || cartLabels.he;
  const lines = [t.greeting, '*' + t.method + ': ' + t[method] + '*', ''];
  for (const {p,v,qty} of cart.values()) {
    lines.push(p.name + ' | ' + v.size + ' × ' + qty + ' — ' + money(price(v) * qty));
  }
  lines.push('', t.subtotal + ': ' + money(sum.subtotal / 100));
  for (const rule of sum.applied) lines.push(rule.name + ': ' + money(rule.discount / 100));
  if (promoError) lines.push(t.promo);
  lines.push(t.total + ': ' + money(sum.total / 100), t.confirm);
  window.open('https://wa.me/972546375055?text=' + encodeURIComponent(lines.join('\n')),
    '_blank', 'noopener,noreferrer');
});
drawCart();


bindPresentation();

loadCatalog();
