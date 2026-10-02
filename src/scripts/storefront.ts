export {};
// Native scroll choreography adapted from the reference's staggered entrances,
// horizontal galleries and pinned product scenes. No Apple runtime is loaded.
const one = <T extends Element = HTMLElement>(selector:string) => document.querySelector<T>(selector);
const all = <T extends Element = HTMLElement>(selector:string) => Array.from(document.querySelectorAll<T>(selector));
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const normalize = (text:string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const cards = all<HTMLElement>('[data-book-card]');
const validIds = new Set(cards.map(card=>card.dataset.bookId!));
const saved = new Set<string>();
let canPersist = true;
try {
  const value = JSON.parse(localStorage.getItem('folio-reading-list') || '[]');
  if (Array.isArray(value)) value.forEach(id=>{if(typeof id==='string' && validIds.has(id))saved.add(id);});
} catch { canPersist = false; }
let genre = 'Todos', savedOnly = false, toastTimer = 0;
const search = one<HTMLInputElement>('#book-search')!;
const catalog = one<HTMLElement>('#colecao')!;
const status = one<HTMLElement>('[data-catalog-status]')!;
const toast = one<HTMLElement>('[data-toast]')!;

function announce(message:string) {
  clearTimeout(toastTimer);toast.textContent=message;toast.classList.add('visible');
  toastTimer=window.setTimeout(()=>toast.classList.remove('visible'),2800);
}
function updateSaved() {
  all<HTMLButtonElement>('[data-save]').forEach(button=>{
    const id=button.dataset.save!,active=saved.has(id);
    button.setAttribute('aria-pressed',String(active));
    if(button.classList.contains('dialog-save'))button.textContent=active?'Salvo na sua lista ✓':'Salvar na minha lista ＋';
    else {
      const title=cards.find(card=>card.dataset.bookId===id)?.querySelector('h3')?.textContent || 'livro';
      button.setAttribute('aria-label',`${active?'Remover':'Salvar'} ${title} ${active?'da':'na'} lista`);
    }
  });
  all('[data-saved-count]').forEach(el=>{el.textContent=String(saved.size);});
}
function filterBooks() {
  const query=normalize(search.value.trim());let count=0;
  cards.forEach(card=>{
    const visible=(genre==='Todos'||card.dataset.category===genre)
      && (!savedOnly||saved.has(card.dataset.bookId!))
      && normalize(card.dataset.search || '').includes(query);
    card.hidden=!visible;if(visible)count++;
  });
  all<HTMLButtonElement>('[data-filter]').forEach(button=>button.setAttribute('aria-pressed',String(!savedOnly&&button.dataset.filter===genre)));
  status.textContent=savedOnly?`Sua lista de leitura · ${count} ${count===1?'livro':'livros'}`:`${count} ${count===1?'livro selecionado':'livros selecionados'}`;
  one<HTMLElement>('[data-clear-filters]')!.hidden=genre==='Todos'&&!query&&!savedOnly;
  one<HTMLElement>('[data-empty]')!.hidden=count!==0;
}
function scrollCatalog(focusSearch=false) {
  catalog.scrollIntoView({behavior:motion.matches?'instant':'smooth',block:'start'});
  if(focusSearch)search.focus({preventScroll:true});
}
function reset() { genre='Todos';savedOnly=false;search.value='';filterBooks(); }
search.addEventListener('input',filterBooks);

// Delegation also covers the original DOM pages when GlassBook moves its slots.
document.addEventListener('click',event=>{
  if(!(event.target instanceof Element))return;
  const save=event.target.closest<HTMLButtonElement>('[data-save]');
  if(save){
    const id=save.dataset.save!;if(!validIds.has(id))return;
    if(saved.has(id))saved.delete(id);else saved.add(id);
    try { localStorage.setItem('folio-reading-list',JSON.stringify([...saved]));canPersist=true; }
    catch { canPersist=false; }
    updateSaved();if(savedOnly)filterBooks();
    announce(canPersist?(saved.has(id)?'Livro salvo na sua lista.':'Livro removido da sua lista.'):'Lista atualizada nesta visita. O navegador não permitiu salvar.');
    return;
  }
  const detail=event.target.closest<HTMLElement>('[data-detail]');
  if(detail){
    const dialog=document.getElementById(`detail-${detail.dataset.detail}`) as HTMLDialogElement|null;
    if(dialog&&!dialog.open){dialog.showModal();document.body.classList.add('dialog-open');}
    return;
  }
  if(event.target.closest('[data-dialog-close]')){event.target.closest('dialog')?.close();return;}
  const filter=event.target.closest<HTMLElement>('[data-filter]');
  if(filter){genre=filter.dataset.filter!;savedOnly=false;filterBooks();return;}
  const collection=event.target.closest<HTMLElement>('[data-collection]');
  if(collection){genre=collection.dataset.collection!;savedOnly=false;search.value='';filterBooks();scrollCatalog();return;}
  if(event.target.closest('[data-saved-open]')){genre='Todos';savedOnly=true;search.value='';filterBooks();scrollCatalog();return;}
  if(event.target.closest('[data-search-open]')){scrollCatalog(true);return;}
  if(event.target.closest('[data-clear-filters],[data-reset-catalog]')){reset();return;}
});
all<HTMLDialogElement>('dialog').forEach(dialog=>{
  dialog.addEventListener('close',()=>document.body.classList.remove('dialog-open'));
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
});
const menuButton=one<HTMLButtonElement>('[data-menu-toggle]')!;
const menu=one<HTMLElement>('#main-nav')!;
function closeMenu(){menu.classList.remove('open');menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-label','Abrir menu');}
menuButton.addEventListener('click',()=>{
  const open=menu.classList.toggle('open');menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');
});
menu.addEventListener('click',event=>{if(event.target instanceof Element&&event.target.closest('a'))closeMenu();});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});

const reveals=all<HTMLElement>('[data-reveal]');
let revealObserver:IntersectionObserver|undefined;
function setupReveals(){
  revealObserver?.disconnect();
  if(motion.matches||!('IntersectionObserver' in window)){document.documentElement.classList.remove('motion-ready');return;}
  document.documentElement.classList.add('motion-ready');
  revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(entry.isIntersecting){entry.target.classList.add('is-visible');revealObserver?.unobserve(entry.target);}
  }),{threshold:.06,rootMargin:'0px 0px -25px 0px'});
  reveals.forEach(el=>revealObserver!.observe(el));
}
const hero=one<HTMLElement>('.hero')!;
const heroHasParallax=!!hero.querySelector('[data-parallax]');
let frame=0;
const clamp=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n));
function paintScroll(){
  frame=0;
  if(motion.matches){
    hero.style.removeProperty('--hero-y');hero.style.removeProperty('--hero-scale');return;
  }
  const h=hero.getBoundingClientRect();
  if(h.bottom>0&&!heroHasParallax){const p=clamp(-h.top/Math.max(1,h.height));hero.style.setProperty('--hero-y',`${p*55}px`);hero.style.setProperty('--hero-scale',String(1+p*.08));}
}
function queueScroll(){if(heroHasParallax)return;if(!frame)frame=requestAnimationFrame(paintScroll);}
window.addEventListener('scroll',queueScroll,{passive:true});
window.addEventListener('resize',()=>{queueScroll();},{passive:true});
motion.addEventListener('change',()=>{setupReveals();queueScroll();});
window.addEventListener('storage',event=>{
  if(event.key!=='folio-reading-list')return;
  try{const value=JSON.parse(event.newValue||'[]');if(Array.isArray(value)){saved.clear();value.forEach(id=>{if(validIds.has(id))saved.add(id);});updateSaved();filterBooks();}}catch{/* Keep the current list if another tab wrote invalid data. */}
});
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frame);clearTimeout(toastTimer);});
updateSaved();filterBooks();setupReveals();queueScroll();
