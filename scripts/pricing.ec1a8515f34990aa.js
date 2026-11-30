function activePromos(){const now=Date.now();return promos.filter(r=>r.is_active&&(!r.starts_at||Date.parse(r.starts_at)<=now)&&(!r.ends_at||Date.parse(r.ends_at)>now)&&Number(r.discount_percent)>0&&Number(r.discount_percent)<=100&&Number.isInteger(Number(r.required_quantity))&&Number(r.required_quantity)>=2);}
function eligible(r,v){return v.in_stock&&price(v)===Number(v.price)&&(r.promotion_products||[]).some(x=>x.variant_id===v.id);}
function totals(items = cart) {
  let subtotal = 0, original = 0, count = 0, discount = 0;
  const remaining = new Map(), lineDiscount = new Map(), applied = [];
  for (const [id, {v,qty}] of items) {
    subtotal += Math.round(price(v)*100)*qty;
    original += Math.round(Number(v.price)*100)*qty;
    count += qty;
    remaining.set(id,qty);
    lineDiscount.set(id,0);
  }
  const rules = activePromos().sort((a,b)=>Number(b.discount_percent)-Number(a.discount_percent)||a.id.localeCompare(b.id));
  for (const r of rules) {
    const groups = new Map();
    for (const [id,{v}] of items) {
      if (!eligible(r,v)) continue;
      const cents = Math.round(price(v)*100);
      if (!groups.has(cents)) groups.set(cents,[]);
      groups.get(cents).push(id);
    }
    let saved = 0;
    for (const [cents,ids] of groups) {
      const n = Number(r.required_quantity);
      const units = ids.reduce((sum,id)=>sum+remaining.get(id),0);
      let used = Math.floor(units/n)*n, consumed = 0;
      const perSet = Math.round(cents*Number(r.discount_percent)/100);
      for (const id of ids) {
        const take = Math.min(used,remaining.get(id));
        const amount = (Math.floor((consumed+take)/n)-Math.floor(consumed/n))*perSet;
        saved += amount;
        lineDiscount.set(id,lineDiscount.get(id)+amount);
        remaining.set(id,remaining.get(id)-take);
        consumed += take;
        used -= take;
      }
    }
    if (saved) { discount += saved; applied.push({name:r.name,discount:saved}); }
  }
  return {subtotal,original,count,discount,applied,lineDiscount,total:subtotal-discount};
}
