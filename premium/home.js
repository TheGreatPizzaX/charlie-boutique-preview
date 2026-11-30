(() => {
  const words = {
    he: ['הכול לחברים','הכי טובים שלכם','מזון, חטיפים ואביזרים לחיות המחמד שלכם.','לקטלוג המוצרים','החנות שלנו','קטגוריות מובילות','לכל המוצרים','בוטיק לחיות מחמד באשקלון'],
    en: ['Everything for','your best friends','Food, treats and accessories for your pets.','Shop the catalog','Our store','Shop by category','All products','Pet boutique in Ashkelon'],
    ru: ['Всё для ваших','лучших друзей','Корма, лакомства и аксессуары для ваших питомцев.','В каталог','Наш магазин','Категории','Все товары','Зообутик в Ашкелоне']
  };
  const categories = new Map([
    ['כלבים',['dog','Dogs','Собаки']], ['חתולים',['cat','Cats','Кошки']],
    ['דגים',['fish','Fish','Рыбы']], ['ציפורים',['bird','Birds','Птицы']],
    ['מכרסמים',['hamster','Small pets','Грызуны']], ['חטיפים',[null,'Treats','Лакомства']]
  ]);
  const shortcuts = document.querySelector('#shortcuts');
  const language = document.querySelector('#entryLanguage');
  const find = selector => document.querySelector(selector);
  function localize() {
    const lang = language.querySelector('[aria-pressed="true"]')?.dataset.language || 'he';
    const copy = words[lang] || words.he;
    for(const img of document.querySelectorAll('[data-shop-alt]')) {
      img.alt=uiText(img.dataset.shopAlt);
      img.parentElement.setAttribute('aria-label',uiText('הגדלת תמונה')+' · '+img.alt);
    }
    for (const region of [find('.hero'),find('.cat-section')]) {
      region.lang = lang;
      region.dir = lang === 'he' ? 'rtl' : 'ltr';
    }
    const title = find('#heroTitle');
    const accent = document.createElement('em');
    accent.textContent = copy[1];
    title.replaceChildren(copy[0], document.createElement('br'), accent);
    find('.hero-copy p').textContent = copy[2];
    find('.hero-actions .primary').textContent = copy[3];
    find('.hero-actions .text-link').textContent = copy[4];
    find('.cat-section h2').textContent = copy[5];
    find('.cat-section .text-link').textContent = copy[6];
    find('.hero .location').lastChild.textContent = ' ' + copy[7];
    for (const button of shortcuts.children) {
      const label = button.querySelector('span');
      if (!label) continue;
      const name = button.dataset.originalName ||= label.textContent;
      const entry = categories.get(name);
      if (!entry) continue;
      if (entry[0] && !button.querySelector('img')) {
        const photo = new Image(240,240);
        photo.src = './premium/assets/' + entry[0] + '.jpg';
        photo.alt = '';
        photo.loading = 'lazy';
        button.querySelector('svg')?.replaceWith(photo);
      }
      label.textContent = lang === 'en' ? entry[1] : lang === 'ru' ? entry[2] : name;
    }
  }
  const viewer=find('#shop-photo-viewer');
  const closePhoto=viewer.querySelector('button');
  let opener;
  for(const button of document.querySelectorAll('.shop-shot')) {
    button.addEventListener('click',()=>{
      opener=button;
      const full=viewer.querySelector('img'),alt=button.querySelector('img').alt;
      full.src=button.dataset.full;
      full.alt=alt;
      find('#shop-photo-caption').textContent=alt;
      viewer.showModal();
      closePhoto.focus({preventScroll:true});
    });
  }
  viewer.addEventListener('keydown',event=>{
    if(event.key==='Tab'){
      event.preventDefault();
      closePhoto.focus({preventScroll:true});
    }
  });
  viewer.addEventListener('close',()=>opener?.focus({preventScroll:true}));
  new MutationObserver(localize).observe(shortcuts,{childList:true});
  new MutationObserver(localize).observe(language,{attributes:true,subtree:true,attributeFilter:['aria-pressed']});
  localize();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      let index = 0;
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting) continue;
        target.style.setProperty('--arrival-delay', Math.min(index++, 4) * 36 + 'ms');
        target.classList.add('entered');
        observer.unobserve(target);
      }
    });
    const grids = [shortcuts, find('#products')];
    function watch(card) {
      if (card.matches?.('.category-card,.product')) observer.observe(card);
    }
    const changes = new MutationObserver(records => {
      for (const record of records) {
        for (const card of record.removedNodes) if (card.nodeType === 1) observer.unobserve(card);
        record.addedNodes.forEach(watch);
      }
    });
    for (const grid of grids) {
      Array.from(grid.children).forEach(watch);
      changes.observe(grid, {childList:true});
    }
  }
})();
