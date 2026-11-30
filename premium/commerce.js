(() => {
  const menu = document.querySelector('.menu-trigger');
  const nav = document.querySelector('#storeNav');
  const texts = {
    he:['חיפוש בקטלוג','משלוח חינם באשקלון','מ־250 ₪ אחרי הנחות','איסוף מהחנות','בקעת רימון 3 ב׳, אשקלון','שירות אישי','דברו עם צוות החנות','יצירת קשר','מידע ללקוחות','תפריט','קטגוריות','קטלוג','מבצעים','החנות שלנו'],
    en:['Search catalog','Free Ashkelon delivery','From ₪250 after discounts','Store pickup','3B Bikat Rimon, Ashkelon','Personal service','Contact the shop team','Contact','Customer information','Menu','Categories','Catalog','Offers','Our store'],
    ru:['Поиск по каталогу','Доставка по Ашкелону','Бесплатно от 250 ₪ после скидок','Самовывоз','Бикат Римон 3Б, Ашкелон','Помощь в выборе','Свяжитесь с магазином','Контакты','Информация','Меню','Категории','Каталог','Акции','Магазин']
  };
  const keys=['search','truck','truckSub','pickup','pickupSub','contact','contactSub','contactTitle','policies'];
  function update(){
    const lang=document.querySelector('#entryLanguage [aria-pressed="true"]')?.dataset.language || 'he';
    const t=texts[lang] || texts.he;
    for(const element of document.querySelectorAll('[data-copy]')) element.textContent=t[keys.indexOf(element.dataset.copy)];
    for(const el of [nav,document.querySelector('.benefits'),document.querySelector('.mast-start')]){el.lang=lang;el.dir=lang==='he'?'rtl':'ltr';}
    menu.setAttribute('aria-label',t[9]);
    Array.from(nav.querySelectorAll(':scope > a')).forEach((a,i)=>a.textContent=t[10+i]);
    const buttons=Array.from(document.querySelector('#shortcuts').children);
    nav.querySelector('.nav-animals').replaceChildren(...buttons.map(original=>{
      const button=document.createElement('button');button.type='button';button.textContent=original.textContent;
      button.onclick=()=>original.click();return button;
    }));
  }
  function closeMenu(){menu.setAttribute('aria-expanded','false');nav.classList.remove('expanded');}
  menu.onclick=()=>{const open=menu.getAttribute('aria-expanded')==='false';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('expanded',open)};
  nav.addEventListener('click',closeMenu);
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && nav.classList.contains('expanded')){closeMenu();menu.focus()}});
  document.addEventListener('click',e=>{if(!e.target.closest('.mast'))closeMenu()});
  new MutationObserver(update).observe(document.querySelector('#entryLanguage'),{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
  new MutationObserver(update).observe(document.querySelector('#shortcuts'),{childList:true});
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motionReduced=()=>reduced.matches || document.documentElement.classList.contains("access-motion");
  const labels = {he:'נוסף לסל',en:'Added to cart',ru:'Добавлено в корзину'};
  let opening, flight, badgeMotion;
  const resets = new WeakMap();
  window.presentCartAddition = (open, button) => {
    clearTimeout(opening);
    flight?.cancel();
    const card = button?.closest('article');
    const photo = card?.querySelector('.photo img');
    const lang = document.querySelector('#entryLanguage [aria-pressed="true"]')?.dataset.language || 'he';
    if (button) {
      let confirmation = button.querySelector('.cart-confirmation');
      if (!confirmation) {
        confirmation = document.createElement('span');
        confirmation.className = 'cart-confirmation';
        button.append(confirmation);
      }
      confirmation.textContent = '✓ ' + labels[lang];
      clearTimeout(resets.get(button));
      resets.set(button,setTimeout(()=>confirmation.remove(),1050));
    }
    const cart = document.getElementById('cartOpen');
    const badge = document.getElementById('cartCount');
    const target = cart.getBoundingClientRect().width ? cart : document.getElementById('dockCart');
    function arrive() {
      if (!motionReduced()) {
        badgeMotion?.cancel();
        badgeMotion=(badge.getBoundingClientRect().width ? badge : target).animate(
          [{transform:'scale(1)'},{transform:'scale(1.25)',offset:.45},{transform:'scale(1)'}],{duration:260});
      }
      open();
    }
    if (motionReduced() || !button) {arrive();return;}
    if (photo?.naturalWidth) {
      const src=photo.getBoundingClientRect(), dest=target.getBoundingClientRect();
      const thumb=photo.cloneNode(false);
      thumb.removeAttribute('loading');thumb.alt='';thumb.setAttribute('aria-hidden','true');
      thumb.className='cart-flight';
      const size=Math.min(68,src.width,src.height);
      const origin = src.bottom > 0 && src.top < innerHeight ? src : button.getBoundingClientRect();
      const x=Math.max(0,Math.min(innerWidth-size,origin.left+(origin.width-size)/2));
      const y=Math.max(0,Math.min(innerHeight-size,origin.top+(origin.height-size)/2));
      Object.assign(thumb.style,{left:x+'px',top:y+'px',width:size+'px',height:size+'px'});
      document.body.append(thumb);
      const dx=dest.left+dest.width/2-x-size/2,dy=dest.top+dest.height/2-y-size/2;
      flight=thumb.animate([{transform:'translate(0,0) scale(1)'},{transform:'translate('+dx+'px,'+dy+'px) scale(.25)',opacity:.5}],{duration:460,easing:'cubic-bezier(.4,0,.25,1)'});
      flight.onfinish=flight.oncancel=()=>thumb.remove();
    }
    opening=setTimeout(arrive,480);
  };
  document.addEventListener('keydown',event=>{if(event.key==='Escape')clearTimeout(opening)});
  document.getElementById('cartOpen').addEventListener('click',()=>clearTimeout(opening));
  const meter = document.createElement('div');
  meter.className = 'delivery-meter';
  meter.hidden = true;
  meter.setAttribute('aria-hidden','true');
  const fill = document.createElement('span');
  meter.append(fill);
  document.getElementById('deliveryStatus').after(meter);
  window.updateDeliveryMeter = ({count,total}) => {
    meter.hidden = !count;
    meter.classList.toggle('eligible',canDeliver({total}));
    fill.style.transform = 'scaleX('+Math.min(1,Math.max(0,total/freeDeliveryMinimum))+')';
  };
  window.updateDeliveryMeter(totals());
  window.cartQuantityChanged = id => {
    if (motionReduced() || !document.getElementById('cartOverlay').classList.contains('open')) return;
    const row = document.querySelector('.cart-row[data-variant-id="'+CSS.escape(id)+'"]');
    const amounts = [...(row?.querySelectorAll('.cart-actions span,.smart-cost strong') || []),
      document.querySelector('#cartTotal .summary-total bdi')];
    for (const value of amounts) value?.animate([{opacity:.45,transform:'translateY(3px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
  };
  window.addEventListener('load', () => {
    const anchor = document.getElementById('cartOpen');
    const copy = {
      he:['הודעות','אין לך הודעות כרגע','סגירה'],
      en:['Messages','You have no messages right now','Close'],
      ru:['Сообщения','У вас пока нет сообщений','Закрыть']
    };
    const icon = '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>';
    const envelope = document.createElement('button');
    envelope.type='button';
    envelope.className='inbox-trigger';
    envelope.setAttribute('aria-haspopup','dialog');
    envelope.setAttribute('aria-controls','store-inbox');
    envelope.innerHTML=icon;
    const panel=document.createElement('dialog');
    panel.id='store-inbox';
    panel.setAttribute('aria-labelledby','inbox-title');
    panel.innerHTML='<header><h2 id="inbox-title"></h2><button type="button" autofocus>×</button></header><div class="inbox-empty">'+icon+'<p></p></div>';
    document.body.append(panel);
    const close=panel.querySelector('button');
    const languages=document.getElementById('entryLanguage');
    function translate(){
      const lang=languages.querySelector('[aria-pressed="true"]')?.dataset.language || 'he';
      const [title,message,dismiss]=copy[lang] || copy.he;
      panel.lang=lang;
      panel.dir=lang==='he'?'rtl':'ltr';
      envelope.setAttribute('aria-label',title);
      panel.querySelector('h2').textContent=title;
      panel.querySelector('p').textContent=message;
      close.setAttribute('aria-label',dismiss);
    }
    translate();
    new MutationObserver(translate).observe(languages,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
    envelope.onclick=()=>{translate();panel.showModal()};
    close.onclick=()=>panel.close();
    panel.onclick=event=>{
      if(event.target!==panel)return;
      const r=panel.getBoundingClientRect();
      if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom)panel.close();
    };
    panel.addEventListener('close',()=>envelope.focus({preventScroll:true}));
    anchor.before(envelope);
  });
  update();
})();