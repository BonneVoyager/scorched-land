// One floating list per dialog. Keep the existing form fields as the source
// of truth for rules, editor undo and presets. Only committing sends input.
function createChoices(dialog,preview) {
  const list=document.createElement('div');
  list.id=dialog.id+'-choices';
  list.className='choice-list';
  list.setAttribute('role','listbox');
  list.hidden=true;
  dialog.append(list);
  const triggers=new WeakMap();
  let field,trigger,active,up,reading,search='',typedAt=0;

  function close() {
    if(!field) return;
    trigger.setAttribute('aria-expanded','false');
    trigger.removeAttribute('aria-activedescendant');
    list.hidden=true;
    list.replaceChildren();
    window.removeEventListener('resize',close);
    preview?.(field,null);
    field=trigger=active=null;
    up=reading=null;
    search='';
  }

  function commit(row) {
    const select=field, value=row.dataset.value;
    close();
    if(select.value===value) return;
    select.value=value;
    select.dispatchEvent(new Event('input',{bubbles:true}));
    select.dispatchEvent(new Event('change',{bubbles:true}));
    sfx.play('select');
  }

  // The dialog owns the popup so it stays above the scrollable settings.
  // Prefer opening down, leaving the illustrated help panel unobstructed.
  function position() {
    const box=trigger.getBoundingClientRect(), panel=dialog.getBoundingClientRect();
    const hint=dialog.querySelector('.s-hint[data-key]');
    const gap=5, top=Math.max(0,panel.top)+gap;
    const bottom=Math.min(innerHeight,hint?.getBoundingClientRect().top??panel.bottom)-gap;
    const below=bottom-box.bottom-gap, above=box.top-top-gap;
    list.style.minWidth=box.width+'px';
    list.style.maxWidth=panel.width-2*gap+'px';
    // A longer hint can reduce the available height. Keep the menu on
    // the same side of the button as the player moves through the list.
    up??=below<list.scrollHeight+4 && above>below;
    list.style.maxHeight=Math.max(0,Math.floor(up?above:below))+'px';
    list.style.left=clamp(box.left,panel.left+gap,panel.right-list.offsetWidth-gap)+'px';
    list.style.top=(up?box.top-list.offsetHeight-gap:box.bottom+gap)+'px';
  }

  function highlight(row,scroll=false) {
    if(!row || active===row) return;
    active?.removeAttribute('data-highlight');
    active=row;
    row.setAttribute('data-highlight','');
    trigger.setAttribute('aria-activedescendant',row.id);
    const description=preview?.(field,field.options[row.dataset.index]);
    if(description) row.setAttribute('aria-description',description);
    position();
    if(scroll) {
      const top=row.offsetTop, bottom=top+row.offsetHeight;
      if(top<list.scrollTop) list.scrollTop=top;
      else if(bottom>list.scrollTop+list.clientHeight) list.scrollTop=bottom-list.clientHeight;
    }
  }

  function open(select) {
    close();
    field=select;
    trigger=triggers.get(select);
    trigger.focus({preventScroll:true});
    trigger.setAttribute('aria-expanded','true');
    list.setAttribute('aria-label',trigger.getAttribute('aria-label'));
    for(const option of select.options) {
      if(option.hidden || option.disabled) continue;
      const row=document.createElement('div');
      row.id=list.id+'-'+option.index;
      row.setAttribute('role','option');
      row.setAttribute('aria-selected',option.selected);
      row.dataset.index=option.index;
      row.dataset.value=option.value;
      row.textContent=option.title?option.label+' · '+option.title:option.label;
      list.append(row);
    }
    list.hidden=false;
    const selected=list.querySelector('[aria-selected=true]');
    if(selected) highlight(selected,true);
    else {
      // Mixed rosters have no selectable equivalent in the list.
      preview?.(field,select.selectedOptions[0]);
      position();
    }
    window.addEventListener('resize',close);
  }

  function keyboard(e,select) {
    const key=e.key;
    if(key==='Tab') return close();
    if(e.ctrlKey || e.metaKey || e.isComposing) return;
    if(key==='Escape' && field) {
      e.preventDefault();
      e.stopPropagation();
      return close();
    }
    if(key==='Enter' || key===' ') {
      e.preventDefault();
      if(e.repeat) return;
      if(!field) open(select);
      else if(active) commit(active);
      else close();
      return;
    }
    if(!['ArrowDown','ArrowUp','Home','End'].includes(key) && key.length!==1) return;
    e.preventDefault();
    if(!field) open(select);
    let next;
    if(key==='Home') next=list.firstElementChild;
    else if(key==='End') next=list.lastElementChild;
    else if(key==='ArrowDown') next=active?.nextElementSibling || list.firstElementChild;
    else if(key==='ArrowUp') next=active?.previousElementSibling || list.lastElementChild;
    else {
      const now=performance.now();
      search=(now-typedAt<650?search:'')+key.toLowerCase();
      typedAt=now;
      next=Array.from(list.children).find(row=>row.textContent.toLowerCase().startsWith(search));
    }
    highlight(next,true);
  }

  function mount(select) {
    const button=document.createElement('button');
    button.type='button';
    button.className='choice';
    button.setAttribute('role','combobox');
    button.setAttribute('aria-label',select.getAttribute('aria-label')||select.labels[0].querySelector('span').textContent);
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-controls',list.id);
    button.setAttribute('aria-haspopup','listbox');
    button.append(document.createElement('span'));
    button.onclick=e=>{
      e.stopPropagation();
      if(field===select) close();
      else open(select);
    };
    button.onkeydown=e=>keyboard(e,select);
    select.tabIndex=-1;
    select.setAttribute('aria-hidden','true');
    select.classList.add('choice-value');
    select.onfocus=()=>button.focus({preventScroll:true});
    select.before(button);
    triggers.set(select,button);
    return button;
  }
  function sync() {
    for(const select of dialog.querySelectorAll('select')) {
      const button=triggers.get(select) || mount(select);
      button.firstChild.textContent=select.selectedOptions[0]?.label || '';
      button.disabled=select.disabled;
      if(button.disabled && field===select) close();
    }
  }

  // Keep keyboard focus on the combobox while exploring its options.
  list.onmousedown=e=>e.preventDefault();
  list.onpointermove=e=>{if(e.pointerType!=='touch') highlight(e.target.closest('[role=option]'));};
  list.onpointerdown=e=>{
    reading=preview && e.pointerType==='touch'?e:null;
    highlight(e.target.closest('[role=option]'));
  };
  list.onpointercancel=()=>{reading=null;};
  list.onclick=e=>{
    if(reading && e.timeStamp-reading.timeStamp>=400) {
      reading=null;
      return;
    }
    const row=e.target.closest('[role=option]');
    if(row) commit(row);
  };
  function outside(e) {
    if(field && !trigger.contains(e.target) && !list.contains(e.target)) close();
  }
  dialog.addEventListener('pointerdown',outside,true);
  dialog.addEventListener('focusin',outside,true);
  dialog.addEventListener('scroll',outside,true);
  dialog.addEventListener('close',close);
  dialog.addEventListener('change',e=>{if(triggers.has(e.target)) sync();});
  sync();
  return {sync,close};
}
