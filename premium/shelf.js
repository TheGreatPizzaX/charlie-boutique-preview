(() => {
  const region = document.getElementById('recommended');
  const view = region.querySelector('.shelf-window');
  const track = region.querySelector('.shelf-track');
  const controls = region.querySelector('.shelf-controls');
  const rotation = controls.querySelector('.rotation');
  const position = region.querySelector('.shelf-position');
  const languages = document.getElementById('entryLanguage');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const lessMotion=()=>reduced.matches || document.documentElement.classList.contains('access-motion');
  const copy = {
    he:['הבחירות של צ׳ארלי','המוצר הקודם','המוצר הבא','השהיית תנועה','הפעלת תנועה','הוספה לסל','בחירת גודל','קרוסלה'],
    en:['Charlie’s Picks','Previous product','Next product','Pause rotation','Start rotation','Add to cart','Select size','carousel'],
    ru:['Выбор Чарли','Предыдущий товар','Следующий товар','Остановить прокрутку','Включить прокрутку','В корзину','Выберите размер','карусель']
  };

  const selected = new Map();
  let items=[], lang='he', cycle=0, start=0, offset=0;
  let paused=false, hovering=false, touching=false, onscreen=false;
  let frame=0, previousTime=0, manualUntil=0, wakeTimer=0, layoutKey='';
  const speed=22; // CSS pixels per second, physically right to left in every language.
  const wrap=value=>((value%cycle)+cycle)%cycle;
  function canRun(){
    return cycle>0 && !paused && !lessMotion() && onscreen && !document.hidden &&
      !hovering && !touching && !region.contains(document.activeElement) &&
      !document.querySelector('#cartOverlay.open') && performance.now()>=manualUntil;
  }
  function tick(time){
    frame=0;
    if(!canRun())return;
    if(previousTime){
      offset=wrap(offset+Math.min(time-previousTime,64)*speed/1000);
      view.scrollLeft=start+offset;
    }
    previousTime=time;frame=requestAnimationFrame(tick);
  }
  function schedule(){
    cancelAnimationFrame(frame);clearTimeout(wakeTimer);previousTime=0;
    if(performance.now()<manualUntil){
      wakeTimer=setTimeout(schedule,manualUntil-performance.now()+10);return;
    }
    if(canRun()){offset=wrap(view.scrollLeft-start);frame=requestAnimationFrame(tick);}
  }
  function manual(){
    manualUntil=performance.now()+1100;schedule();
  }
  function label(){
    rotation.textContent=paused?'▷':'Ⅱ';
    rotation.setAttribute('aria-label',copy[lang][paused?4:3]);
    rotation.title=rotation.getAttribute('aria-label');
    rotation.hidden=lessMotion();
  }
  const originals=new Map();
  const subtitle={he:'מוצרים שאנחנו אוהבים במיוחד',en:'Products we especially love',ru:'Товары, которые мы особенно любим'};
  const title=region.querySelector('h2');
  const heading=document.createElement('div');
  const description=document.createElement('p');
  heading.className='shelf-heading';description.className='shelf-subtitle';
  title.before(heading);heading.append(title,description);

  // Mirrors contain only presentation elements. All input is handled by the
  // original product card, including availability, variant selection and cart feedback.
  function mirror(original){
    const el=original.cloneNode(true);
    el.dataset.mirror='';
    el.setAttribute('aria-hidden','true');
    for(const control of el.querySelectorAll('button,select')){
      const visual=node('span',null,control.className);
      if(control.tagName==='SELECT'){
        visual.dataset.forward='select';visual.textContent=control.selectedOptions[0]?.textContent;
      }else{
        visual.dataset.forward='button';visual.append(...control.childNodes);
      }
      control.replaceWith(visual);
    }
    return el;
  }
  track.addEventListener('click',event=>{
    const proxy=event.target.closest('[data-forward]');
    if(!proxy)return;
    const original=originals.get(proxy.closest('.shelf-card').dataset.productId);
    const control=original?.querySelector(proxy.dataset.forward);
    if(!control)return;
    if(control.tagName==='SELECT'){
      control.focus();
      try{control.showPicker()}catch{}
    }else{
      control.focus({preventScroll:true});
      control.addFrom(proxy);
    }
  });
  function card(product){
    const variants=product.product_variants.filter(v=>v.in_stock);
    const slide=node('article',null,'shelf-card');
    const body=node('div',null,'shelf-body');
    if(product.brand)body.append(node('small',product.brand));
    const name=node('h3',product.name);name.dir='auto';body.append(name);
    const picker=node('select',null,'variant');
    picker.setAttribute('aria-label',copy[lang][6]+' · '+product.name);
    variants.forEach(v=>picker.add(new Option(v.size,v.id)));
    let variant=variants.find(v=>v.id===selected.get(product.id)) || variants[0];
    picker.value=variant.id;
    if(variants.length>1)body.append(picker);
    else body.append(node('span',variant.size,'shelf-size'));
    const amount=node('strong',null,'shelf-price');
    const format=new Intl.NumberFormat(lang==='he'?'he-IL':lang,{style:'currency',currency:'ILS'});
    const show=()=>{amount.textContent=format.format(price(variant))};
    slide.dataset.productId=product.id;
    slide.updateVariant=id=>{
      variant=variants.find(v=>v.id===id) || variants[0];
      picker.value=variant.id;show();
    };
    picker.onchange=()=>{
      selected.set(product.id,picker.value);
      slide.updateVariant(picker.value);
      for(const other of track.querySelectorAll('[data-mirror]')){
        if(other.dataset.productId!==product.id)continue;
        other.querySelector('.shelf-price').textContent=amount.textContent;
        other.querySelector('.variant').textContent=picker.selectedOptions[0].textContent;
      }
    };
    show();
    const buy=node('button',copy[lang][5],'btn');
    buy.type='button';
    const ns='http://www.w3.org/2000/svg';
    const icon=document.createElementNS(ns,'svg');
    icon.setAttribute('viewBox','0 0 24 24');
    icon.setAttribute('aria-hidden','true');
    for(const [kind,d] of [['bag','M5 8h14l1 13H4z M9 9V6a3 3 0 0 1 6 0v3'],['check','M5 12l4 4L19 6']]){
      const path=document.createElementNS(ns,'path');
      path.setAttribute('class',kind);path.setAttribute('d',d);icon.append(path);
    }
    buy.prepend(icon);
    buy.addFrom = source => addCart(product,variant,source);
    buy.onclick = () => buy.addFrom(buy);
    body.append(amount,buy);slide.dir=region.dir;slide.append(productPhoto(product),body);return slide;
  }

  function layout(force=false){
    if(!items.length || !view.clientWidth)return;
    const columns=Number(getComputedStyle(view).getPropertyValue('--cards'));
    const key=columns+'-'+view.clientWidth;
    if(!force && key===layoutKey)return;
    layoutKey=key;
    const active=document.activeElement;
    const oldProduct=active.closest('.shelf-card')?.dataset.productId;
    const focusedTag=active.tagName;
    const phase=cycle?wrap(view.scrollLeft-start)/cycle:0;
    const gap=parseFloat(getComputedStyle(track).columnGap);
    const width=(view.clientWidth-gap*(columns-1))/columns;
    track.style.setProperty('--card-width',width+'px');
    const looping=items.length>1;
    region.classList.toggle('shelf-static',!looping);

    if(looping)region.setAttribute('aria-roledescription',copy[lang][7]);
    else region.removeAttribute('aria-roledescription');
    controls.hidden=!looping && items.length<=columns;
    const ordered=lang==='he'?[...items].reverse():items;
    const copies=looping?2*Math.ceil(columns/items.length)+3:1;
    const center=Math.floor(copies/2);
    originals.clear();
    for(const product of ordered)originals.set(product.id,card(product));
    const cards=document.createDocumentFragment();
    for(let i=0;i<copies;i++)for(const original of originals.values()){
      cards.append(i===center?original:mirror(original));
    }
    track.replaceChildren(cards);
    cycle=copies>1?track.children[items.length].getBoundingClientRect().left-track.children[0].getBoundingClientRect().left:0;
    start=cycle*Math.floor(copies/2);
    offset=cycle*phase;
    view.scrollLeft=start+offset;
    if(oldProduct){
      const match=Array.from(track.children).slice(Math.floor(copies/2)*items.length)
        .find(el=>el.dataset.productId===oldProduct);
      match?.querySelector(focusedTag==='SELECT'?'select':'button')?.focus({preventScroll:true});
    }
    schedule();
  }
  function render(){
    lang=languages.querySelector('[aria-pressed="true"]')?.dataset.language || 'he';
    const t=copy[lang]; region.dir=lang==='he'?'rtl':'ltr';region.lang=lang;
    region.setAttribute('aria-roledescription',t[7]);title.textContent=t[0];description.textContent=subtitle[lang];
    controls.querySelectorAll('[data-step]').forEach((button,i)=>{
      const forward=i===1;
      button.textContent=forward?'←':'→';
      button.title=t[i+1];button.setAttribute('aria-label',t[i+1]);
    });
    region.hidden=!items.length;position.hidden=true;
    label();
    if(items.length)layout(true);
    else{cycle=0;originals.clear();track.replaceChildren();schedule();}
  }
  document.addEventListener('store-recommendations',({detail:{products,featured}})=>{
    const available=products.filter(p=>p.product_variants.some(v=>v.in_stock));
    const ordered=featured && available.some(p=>p.id===featured.id)?[featured,...available]:available;
    items=Array.from(new Map(ordered.map(p=>[p.id,p])).values()).slice(0,8);
    render();
  });
  controls.addEventListener('click',e=>{
    const button=e.target.closest('button');if(!button)return;
    if(button===rotation){paused=!paused;label();schedule();return;}
    manual();
    const width=cycle?cycle/items.length:track.children[1].offsetLeft-track.children[0].offsetLeft;
    view.scrollBy({left:width*Number(button.dataset.step),behavior:lessMotion()?'instant':'smooth'});
  });
  view.addEventListener('scrollend',()=>{
    if(!cycle || touching || region.contains(document.activeElement) && view.contains(document.activeElement))return;
    if(view.scrollLeft<start-1 || view.scrollLeft>=start+cycle+1)view.scrollLeft=start+wrap(view.scrollLeft-start);
  });
  region.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovering=true;schedule()}});
  region.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hovering=false;schedule()}});
  region.addEventListener('pointerdown',()=>{touching=true;schedule()});
  function release(){if(touching){touching=false;manual()}}
  window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release);
  view.addEventListener('wheel',manual,{passive:true});
  view.addEventListener('scroll',()=>{if(!frame && !canRun() && !document.hidden && !reduced.matches && performance.now()<manualUntil)manual()},{passive:true});
  region.addEventListener('focusin',schedule);
  region.addEventListener('focusout',()=>queueMicrotask(schedule));
  new ResizeObserver(()=>layout()).observe(view);
  new IntersectionObserver(([entry])=>{onscreen=entry.isIntersecting;schedule()},{threshold:.1}).observe(region);
  new MutationObserver(render).observe(languages,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
  new MutationObserver(schedule).observe(document.getElementById('cartOverlay'),{attributes:true,attributeFilter:['class']});
  let siteMotion=document.documentElement.classList.contains('access-motion');
  new MutationObserver(()=>{
    const next=document.documentElement.classList.contains('access-motion');
    if (next!==siteMotion) {siteMotion=next;label();schedule();}
  }).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  reduced.addEventListener('change',()=>{label();layout(true)});
  document.addEventListener('visibilitychange',schedule);
})();