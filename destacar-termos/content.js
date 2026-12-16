(() => {
  const KEY = '__johnnyMultiFindV1';
  if (globalThis[KEY]) { globalThis[KEY].open(); return; }
  const host = document.createElement('div');
  host.id = 'johnny-multifind-panel';
  host.style.cssText = 'all:initial!important;position:fixed!important;top:16px!important;right:16px!important;z-index:2147483647!important;display:block!important;';
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>
    :host {color-scheme:light} *{box-sizing:border-box} .panel{width:370px;max-width:calc(100vw - 32px);background:#fff;color:#17233b;border:1px solid #dce3ee;border-radius:16px;max-height:calc(100vh - 24px);overflow:auto;box-shadow:0 12px 48px #14213d40;font:14px/1.5 system-ui,sans-serif;padding:18px}
    header{cursor:move;touch-action:none;user-select:none;display:flex;align-items:center;justify-content:space-between;margin-bottom:12px} strong{font-size:16px} p{margin:8px 0;color:#65728a;font-size:12px} textarea{display:block;width:100%;height:148px;resize:vertical;max-height:45vh;border:1px solid #bdc9db;border-radius:8px;padding:10px;font:13px/1.5 system-ui;color:#17233b;background:#f8fafc} textarea:focus{outline:2px solid #2563eb;outline-offset:1px}
    button{border:1px solid #dce3ee;background:white;color:#17233b;border-radius:8px;padding:7px 11px;font:600 13px system-ui;cursor:pointer} button:hover{background:#edf3ff} button:disabled{opacity:.4;cursor:default} .primary{background:#2563eb;color:#fff;border-color:#2563eb}.primary:hover{background:#1d4ed8} .row{display:flex;gap:8px;align-items:center;margin-top:12px} .row label{font-size:12px} #status{flex:1;font-size:12px} #details{max-height:100px;overflow:auto;margin-top:8px;font-size:12px;color:#52627b} .term{overflow-wrap:anywhere;border-top:1px solid #eef1f6;padding:4px 0} .swatch{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
  </style><section class="panel" role="dialog" aria-label="Buscar vários termos"><header id="dragHandle" title="Arraste para mover a caixa"><strong>Buscar vários termos · 1.7</strong><button id="close" title="Fechar (Esc)" aria-label="Fechar">✕</button></header><label for="terms">Cole um termo por linha (ou separe com Tab / dois espaços)</label><textarea id="terms" placeholder="Bomba de água de reuso\nBomba de efluente" spellcheck="false"></textarea><div class="row"><button class="primary" id="search">Destacar todos</button><button id="clear">Limpar</button></div><div class="row"><label><input type="checkbox" id="case"> Diferenciar maiúsculas</label></div><div class="row"><label><input type="checkbox" id="selectChecks"> Marcar checkboxes / ativar interruptores</label></div><div class="row"><label><input type="checkbox" id="selectItems"> Selecionar itens da lista (✓)</label></div><p id="itemStatus" role="status" aria-live="polite">Para listas de seleção múltipla abertas.</p><p id="selectionStatus" role="status" aria-live="polite">Marca as linhas encontradas ao destacar. Desative para desfazer.</p><div class="row"><span id="status" role="status" aria-live="polite">Pronto para buscar</span><button id="prev" aria-label="Resultado anterior" title="Anterior" disabled>↑</button><button id="next" aria-label="Próximo resultado" title="Próximo" disabled>↓</button></div><div id="details"></div><p>Ctrl+Enter: buscar · Esc: fechar<br>Arraste pelo título para mover · Alt+Shift+F: abrir</p></section>`;
  document.documentElement.append(host);
  // Bootstrap delegates focus enforcement and dropdown dismissal to document.
  // Keep events from this isolated UI out of those handlers; default paste remains intact.
  for (const type of ['focusin','focusout','click','dblclick','mousedown','mouseup','pointerdown','pointerup','keyup','keypress','paste','copy','cut','input','change']) {
    root.addEventListener(type, event => event.stopPropagation());
  }

  const $ = id => root.getElementById(id);
  let drag = null, customPosition = false;
  const handle = $('dragHandle');
  function place(left,top) {
    const bounds=host.getBoundingClientRect();
    const x=Math.max(8,Math.min(left,Math.max(8,innerWidth-bounds.width-8)));
    const y=Math.max(8,Math.min(top,Math.max(8,innerHeight-bounds.height-8)));
    host.style.setProperty('left',`${x}px`,'important');
    host.style.setProperty('top',`${y}px`,'important');
    host.style.setProperty('right','auto','important');
  }
  handle.addEventListener('pointerdown',event=>{
    if(event.button!==0 || event.target.closest('button')) return;
    const rect=host.getBoundingClientRect();
    drag={id:event.pointerId,x:event.clientX-rect.left,y:event.clientY-rect.top};
    customPosition=true;handle.setPointerCapture(event.pointerId);event.preventDefault();
  });
  handle.addEventListener('pointermove',event=>{
    if(drag && event.pointerId===drag.id) place(event.clientX-drag.x,event.clientY-drag.y);
  });
  const endDrag=event=>{if(drag && event.pointerId===drag.id){drag=null;if(handle.hasPointerCapture(event.pointerId))handle.releasePointerCapture(event.pointerId);}};
  handle.addEventListener('pointerup',endDrag);handle.addEventListener('pointercancel',endDrag);
  addEventListener('resize',()=>{if(customPosition){const rect=host.getBoundingClientRect();place(rect.left,rect.top);}});
  const colors = ['#fff176','#a7f3d0','#bfdbfe','#fbcfe8','#fed7aa','#ddd6fe'];
  const prefix = 'johnny-multifind-';
  const style = document.createElement('style');
  style.textContent = colors.map((color,i)=>`::highlight(${prefix}${i}){background-color:${color};color:#111827}`).join('\n') + `\n::highlight(${prefix}active){background-color:#ea580c;color:white;text-decoration:underline}`;
  document.documentElement.append(style);
  let hits = [], current = -1, activeTerms = [], timer, hasEdited = false;
  const names = [...colors.map((_,i)=>prefix+i),prefix+'active'];
  function erase() { names.forEach(n=>CSS.highlights.delete(n)); hits=[];current=-1; }
  function status() {
    $('status').textContent = hits.length ? `${current+1} de ${hits.length} ocorrência(s)` : activeTerms.length ? 'Nenhuma ocorrência encontrada' : 'Pronto para buscar';
    $('prev').disabled = $('next').disabled = !hits.length;
  }
  function navigate(step,scroll=true) {
    if(!hits.length) return;
    current = (current+step+hits.length)%hits.length;
    const range = hits[current];
    const h = new Highlight(range); h.priority=2; CSS.highlights.set(prefix+'active',h);
    if(scroll) {
      range.startContainer.parentElement.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    }
    status();
  }
  let searchScope = document.body;
  function getScope() {
    const modals = [...document.querySelectorAll('.modal,[role="dialog"],dialog[open]')]
      .filter(el=>el!==host && el.checkVisibility({checkVisibilityCSS:true}));
    return modals.at(-1) || document.body || document.documentElement;
  }
  function mountPanel() {
    const scope=getScope();
    const parent=scope===document.body || scope===document.documentElement ? document.documentElement : scope;
    // Also satisfy focus traps implemented on capture listeners: the host is a
    // real descendant of the active modal, while its UI remains in Shadow DOM.
    if(host.parentElement!==parent) parent.append(host);
  }
  // Listas suspensas abertas (bootstrap-select, select2, chosen, Materialize, listbox...).
  const OPEN_MENU = '.bootstrap-select.open .dropdown-menu,.bootstrap-select.show .dropdown-menu,.dropdown-menu.show,.dropdown-menu.open,.dropdown-content.active,ul.select-dropdown,.select2-container--open .select2-results,.select2-drop-active,.chosen-with-drop .chosen-drop,.ms-drop,[role="listbox"]';
  function openMenus() {
    return [...document.querySelectorAll(OPEN_MENU)].filter(m => !host.contains(m) &&
      m.checkVisibility({checkVisibilityCSS:true}) && m.getBoundingClientRect().height > 4);
  }
  function blocks() {
    searchScope = getScope();
    const roots=[searchScope, ...openMenus().filter(m=>!searchScope.contains(m))];
    const groups=[]; let group=null,lastBlock=null;
    for (const rootEl of roots) {
    const displays=new WeakMap();
    const display=el=>{if(!displays.has(el)) displays.set(el,getComputedStyle(el).display);return displays.get(el);};
    const walker=document.createTreeWalker(rootEl,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
      acceptNode(node) {
        if(node.nodeType===1) {
          if(node===host || node===style || node.matches('script,style,noscript,textarea,input,select,option,[hidden]') || node.isContentEditable || display(node)==='none') return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let node;
    while((node=walker.nextNode())) {
      const parent=node.parentElement;
      if(getComputedStyle(parent).visibility!=='visible') continue;
      let block=parent;
      while(block!==rootEl && block.parentElement && ['inline','contents'].includes(display(block))) block=block.parentElement;
      if(block!==lastBlock){group={text:'',nodes:[]};groups.push(group);lastBlock=block;}
      group.nodes.push({node,start:group.text.length,end:group.text.length+node.length});group.text+=node.data;
    }
    lastBlock=null;
    }
    return groups;
  }
  function search(scroll=true) {
    clearTimeout(timer); erase(); $('details').replaceChildren();
    if(!activeTerms.length){status();return;}
    if(!CSS.highlights || typeof Highlight==='undefined'){ $('status').textContent='Atualize o Chrome para usar os destaques.';return; }
    const escape = t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const regex=new RegExp(activeTerms.map(escape).join('|'), $('case').checked?'gu':'giu');
    const normalize = t=>$('case').checked?t:t.toLowerCase();
    const counts=new Map(activeTerms.map(t=>[normalize(t),0]));
    const indexes=new Map(activeTerms.map((t,i)=>[normalize(t),i]));
    const highlights=colors.map(()=>new Highlight()); let limited=false;
    outer: for(const group of blocks()) {
      regex.lastIndex=0; let match;
      while((match=regex.exec(group.text))) {
        if(hits.length>=20000){limited=true;break outer;}
        const start=group.nodes.find(n=>n.end>match.index);
        const end=group.nodes.find(n=>n.end>=match.index+match[0].length);
        const range=document.createRange();range.setStart(start.node,match.index-start.start);range.setEnd(end.node,match.index+match[0].length-end.start);
        const key=normalize(match[0]); const i=indexes.get(key);
        highlights[i%colors.length].add(range);hits.push(range);counts.set(key,counts.get(key)+1);
      }
    }
    highlights.forEach((h,i)=>CSS.highlights.set(prefix+i,h));
    activeTerms.forEach((term,i)=>{const row=document.createElement('div');row.className='term';const dot=document.createElement('span');dot.className='swatch';dot.style.background=colors[i%colors.length];row.append(dot,document.createTextNode(`${counts.get(normalize(term))} · ${term}`));$('details').append(row);});
    if(hits.length) navigate(1,scroll);else status();
    if(limited) $('status').textContent+=' (limite: 20 mil)';
  }
  // Track only selections made here; preserve pre-existing/manual selections.
  const selectedByExtension = new Set();
  // Controles aceitos: checkbox nativo, interruptores (switch/toggle) e caixas personalizadas.
  const CONTROL = 'input[type="checkbox"],[role="switch"],[role="checkbox"]';
  const VISUAL_SWITCH = '.switch,.toggle,.custom-switch,.form-switch,.onoffswitch,.toggle-switch,.slider,.lever,.bootstrap-switch,.mat-slide-toggle,.ui-switch';
  function isDisabled(el) {
    return el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true' ||
      el.classList.contains('disabled') || !!el.closest('fieldset:disabled');
  }
  function eligibleBox(box) {
    return !isDisabled(box) && !box.hidden && box.id !== 'selec_All' &&
      !box.closest('[hidden],thead') && !host.contains(box);
  }
  function controlsIn(el) {
    const real = [...el.querySelectorAll(CONTROL)].filter(eligibleBox);
    if (real.length) return real;
    // Interruptor só visual (sem input): usa o elemento mais externo de cada um.
    const visual = [...el.querySelectorAll(VISUAL_SWITCH)].filter(eligibleBox);
    return visual.filter(v => !visual.some(o => o !== v && o.contains(v)));
  }
  function isOn(ctrl) {
    if (ctrl.matches('input')) return ctrl.checked;
    if (ctrl.hasAttribute('aria-checked')) return ctrl.getAttribute('aria-checked') === 'true';
    const inner = ctrl.querySelector('input[type="checkbox"]');
    if (inner) return inner.checked;
    return /(^|\s)(active|checked|on|is-checked|selected|ativo)(\s|$)/i.test(ctrl.className);
  }
  function visibleBox(el) {
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity !== '0';
  }
  function fullClick(el) {
    const r = el.getBoundingClientRect();
    const opts = {bubbles:true,cancelable:true,composed:true,view:window,clientX:r.left+r.width/2,clientY:r.top+r.height/2,button:0};
    el.dispatchEvent(new PointerEvent('pointerdown',opts)); el.dispatchEvent(new MouseEvent('mousedown',opts));
    el.dispatchEvent(new PointerEvent('pointerup',opts)); el.dispatchEvent(new MouseEvent('mouseup',opts));
    el.click();
  }
  // Liga/desliga tentando primeiro o caminho mais "natural" para o site.
  function toggleControl(ctrl) {
    const before = isOn(ctrl);
    const attempts = [];
    if (ctrl.matches('input')) {
      if (visibleBox(ctrl)) attempts.push(ctrl);
      const visual = ctrl.parentElement?.querySelector('.lever,.slider,.toggle,.switch,.knob,.track,span');
      if (ctrl.labels?.[0]) attempts.push(ctrl.labels[0]);
      if (visual && visual !== ctrl) attempts.push(visual);
      attempts.push(ctrl);
    } else {
      attempts.push(ctrl);
    }
    for (const el of attempts) {
      el === ctrl && ctrl.matches('input') ? ctrl.click() : fullClick(el);
      if (isOn(ctrl) !== before) return true;
    }
    return false;
  }
  // Sobe a partir do texto encontrado até o primeiro bloco que tenha um controle.
  // Funciona com tabelas, <li>, linhas em <div> e listas de interruptores (ex.: contratos de acesso do WTool).
  function checkboxForRange(range) {
    let el = range.commonAncestorContainer;
    if (el.nodeType !== 1) el = el.parentElement;
    // Texto dentro de lista suspensa é tratado por "Selecionar itens da lista".
    if (el?.closest(OPEN_MENU)) return null;
    for (; el && el !== document.documentElement; el = el.parentElement) {
      // Chegou num formulário (campos de texto/listas): não é uma linha de lista, para aqui.
      if (el.querySelector('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]),select,textarea')) return null;
      const boxes = controlsIn(el);
      if (!boxes.length) continue;
      const wtool = boxes.filter(box => box.matches('input.selecionado') && /^selec_\d+$/.test(box.id));
      if (wtool.length === 1) return wtool[0];
      if (boxes.length === 1) return boxes[0];
      return null; // vários controles no mesmo bloco: ambíguo, não adivinha
    }
    return null;
  }
  function restoreSelections(keep = new Set()) {
    for (const box of selectedByExtension) {
      if (keep.has(box)) continue;
      if (box.isConnected && isOn(box) && !isDisabled(box)) toggleControl(box);
      selectedByExtension.delete(box);
    }
  }
  function selectMatchingCheckboxes() {
    const targets = new Set(hits.map(checkboxForRange).filter(Boolean));
    restoreSelections(targets);
    let failed = 0;
    for (const box of targets) {
      if (!box.isConnected || isOn(box) || isDisabled(box)) continue;
      if (toggleControl(box)) selectedByExtension.add(box); else failed++;
    }
    const total = [...targets].filter(box=>box.isConnected && isOn(box)).length;
    $('selectionStatus').textContent = targets.size
      ? `${total} item(ns) marcado(s)/ativado(s) nas linhas encontradas.` + (failed ? ` ${failed} não responderam ao clique.` : '')
      : 'Nenhum checkbox ou interruptor identificado nas linhas encontradas.';
  }
  document.addEventListener('change', event => {
    if (event.isTrusted) selectedByExtension.delete(event.target);
  }, true);
  document.addEventListener('click', event => {
    if (!event.isTrusted) return;
    for (const box of selectedByExtension) if (box === event.target || box.contains(event.target) || box.labels?.[0]?.contains(event.target)) selectedByExtension.delete(box);
  }, true);
  const selectedOptions = new Map();
  let lastList = null;
  function rememberOpenList() {
    const scope=getScope();
    const open=[...scope.querySelectorAll('.bootstrap-select.open')];
    for(const wrapper of open) {
      const id=wrapper.querySelector('button[data-id]')?.getAttribute('data-id');
      const select=wrapper.querySelector('select') || (id && document.getElementById(id));
      if(select?.multiple && !select.disabled) lastList={wrapper,select,scope};
    }
    if(lastList && (!lastList.select.isConnected || lastList.scope!==scope)) lastList=null;
  }

  function optionForRange(range) {
    const item=range.startContainer.parentElement?.closest('.bootstrap-select li[data-original-index]');
    if(!item || !item.contains(range.endContainer) || item.classList.contains('disabled')) return null;
    const wrapper=item.closest('.bootstrap-select');
    const selectId=wrapper.querySelector('button[data-id]')?.getAttribute('data-id');
    const select=wrapper.querySelector('select') || (selectId && document.getElementById(selectId));
    if(!select || !select.multiple || select.disabled) return null;
    const index=Number(item.getAttribute('data-original-index'));
    const option=select.options[index];
    if(!Number.isInteger(index) || !option || option.disabled || option.parentElement?.disabled) return null;
    // Validate index against the displayed label before touching the underlying field.
    const label=item.querySelector('.text')?.textContent.trim();
    if(label !== option.textContent.trim()) return null;
    return {select,option};
  }
  function syncListUI(select) {
    const wrappers=[...document.querySelectorAll('.bootstrap-select')].filter(w=>
      w.querySelector('select')===select || w.querySelector('button[data-id]')?.getAttribute('data-id')===select.id);
    for(const wrapper of wrappers) {
      for(const item of wrapper.querySelectorAll('li[data-original-index]')) {
        const option=select.options[Number(item.getAttribute('data-original-index'))];
        if(!option) continue;
        item.classList.toggle('selected',option.selected);
        item.querySelector('a')?.setAttribute('aria-selected',String(option.selected));
      }
      const button=wrapper.querySelector('button.dropdown-toggle');
      const summary=button?.querySelector('.filter-option');
      const labels=[...select.selectedOptions].map(o=>o.textContent.trim());
      if(summary) summary.textContent=labels.join(', ') || select.getAttribute('title') || 'Selecionar';
      if(button) button.title=labels.join(', ') || 'Selecionar';
    }
  }
  // Itens clicados pela extensão em listas que não são <select> nativo.
  const clickedItems = new Set();
  const ITEM = 'li,[role="option"],.select2-results__option,.active-result,.dropdown-item';
  function itemForRange(range) {
    const el = range.startContainer.parentElement;
    const menu = el?.closest(OPEN_MENU);
    if (!menu || host.contains(menu)) return null;
    const item = el.closest(ITEM);
    if (!item || !menu.contains(item) || !item.contains(range.endContainer)) return null;
    if (item.querySelector('input[type="search"],input[type="text"]') || item.classList.contains('disabled') ||
        item.getAttribute('aria-disabled') === 'true' || item.classList.contains('dropdown-header')) return null;
    return item;
  }
  function itemSelected(item) {
    if (item.getAttribute('aria-selected') === 'true') return true;
    const box = item.querySelector('input[type="checkbox"]');
    if (box) return box.checked;
    return /(^|\s)(selected|active|checked|result-selected|select2-results__option--selected)(\s|$)/.test(item.className) ||
      !!item.querySelector('a.selected,a[aria-selected="true"]');
  }
  function clickItem(item) {
    const before = itemSelected(item);
    for (const el of [item.querySelector('a'), item.querySelector('label'), item.querySelector('span'), item].filter(Boolean)) {
      fullClick(el);
      if (itemSelected(item) !== before) return true;
    }
    return false;
  }
  function applyListSelection(restore=false) {
    const targets=new Map();
    if(!restore) {
      rememberOpenList();
      const items=new Set();
      for(const range of hits){
        const target=optionForRange(range);
        if(target){targets.set(target.option,target.select);continue;}
        const item=itemForRange(range); if(item) items.add(item);
      }
      for(const item of clickedItems){ if(!items.has(item)){ if(item.isConnected && itemSelected(item)) clickItem(item); clickedItems.delete(item);} }
      for(const item of items){ if(!itemSelected(item) && clickItem(item)) clickedItems.add(item); }
      var itemCount=[...items].filter(i=>i.isConnected && itemSelected(i)).length;
      // A dropdown may close before its external button runs. Use only the last
      // explicitly opened multiple field, never every select in a user form.
      if(!targets.size && lastList && activeTerms.length) {
        const norm=t=>$('case').checked?t:t.toLowerCase();
        const needles=activeTerms.map(norm);
        for(const option of lastList.select.options) {
          if(!option.disabled && !option.parentElement?.disabled && needles.some(t=>norm(option.textContent).includes(t))) targets.set(option,lastList.select);
        }
      }
    }
    if(restore){ for(const item of clickedItems){ if(item.isConnected && itemSelected(item)) clickItem(item); } clickedItems.clear(); }
    const changed=new Set();
    for(const [option,select] of selectedOptions) {
      if(targets.has(option)) continue;
      if(option.isConnected && option.selected){option.selected=false;changed.add(select);}
      selectedOptions.delete(option);
    }
    for(const [option,select] of targets) {
      if(!option.selected){option.selected=true;selectedOptions.set(option,select);changed.add(select);}
    }
    // One native change per field, not one click/render per option.
    for(const select of changed) {
      select.dispatchEvent(new Event('input',{bubbles:true}));
      select.dispatchEvent(new Event('change',{bubbles:true}));
      syncListUI(select);

    }
    $('itemStatus').textContent=restore ? 'Seleções da extensão desfeitas; anteriores preservadas.'
      : (targets.size || itemCount) ? `${targets.size || itemCount} item(ns) selecionado(s) na lista.` : 'Nenhuma lista suspensa aberta: marcando as linhas da página.';
    return targets.size || itemCount || 0;
  }
  function pauseObservation(action) {
    observer.disconnect();
    try { action(); } finally { observe(); }
  }
  function run() {
    const seen=new Set();activeTerms=$('terms').value.split(/\r?\n|\t|[ \u00a0]{2,}/).map(t=>t.trim()).filter(t=>{const key=$('case').checked?t:t.toLowerCase();if(!t||seen.has(key))return false;seen.add(key);return true;}).sort((a,b)=>b.length-a.length);
    chrome.storage.local.set({johnnyTerms:$('terms').value,johnnyCase:$('case').checked}).catch(()=>{});
    rememberOpenList();
    search(false);
    pauseObservation(()=>{
      const listCount = $('selectItems').checked ? applyListSelection() : 0;
      // Sem lista suspensa aberta, "Selecionar itens da lista" marca as linhas da página.
      if ($('selectChecks').checked || ($('selectItems').checked && !listCount)) selectMatchingCheckboxes();
    });
  }
  function close() {host.style.setProperty('display','none','important');}
  function open(){mountPanel();host.style.setProperty('display','block','important');rememberOpenList();$('terms').focus();}
  $('selectItems').onchange=()=>{if($('selectItems').checked) run();else pauseObservation(()=>{applyListSelection(true);if(!$('selectChecks').checked)restoreSelections();});};
  $('selectChecks').onchange=()=>{if($('selectChecks').checked) run();else {restoreSelections();$('selectionStatus').textContent='Marcações da extensão desfeitas; seleções anteriores preservadas.';}};
  $('search').onclick=run;
  $('clear').onclick=()=>{pauseObservation(()=>{applyListSelection(true);restoreSelections();});$('selectItems').checked=false;$('selectChecks').checked=false;$('selectionStatus').textContent='Marca as linhas encontradas ao destacar. Desative para desfazer.';clearTimeout(timer);activeTerms=[];erase();$('terms').value='';$('details').replaceChildren();status();chrome.storage.local.remove('johnnyTerms').catch(()=>{});$('terms').focus();hasEdited=true;};
  $('close').onclick=close;$('next').onclick=()=>navigate(1);$('prev').onclick=()=>navigate(-1);
  $('terms').oninput=()=>{hasEdited=true;};$('case').onchange=()=>{hasEdited=true;run();};
  root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run();}});
  const observer=new MutationObserver(records=>{
    mountPanel();
    rememberOpenList();
    if(!activeTerms.length) return;
    const scope=getScope();
    const relevant=scope!==searchScope || records.some(r=>{
      if(r.target===host || r.target===style || host.contains(r.target)) return false;
      if(r.type==='attributes') return r.target.matches?.('.modal,[role="dialog"],dialog,.bootstrap-select');
      return scope.contains(r.target);
    });
    if(relevant){clearTimeout(timer);timer=setTimeout(()=>search(false),180);}
  });
  function observe(){observer.observe(document.body || document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden','open']});}
  observe();
  globalThis[KEY]={open};
  chrome.storage.local.get(['johnnyTerms','johnnyCase']).then(data=>{if(!hasEdited){$('terms').value=data.johnnyTerms||'';$('case').checked=!!data.johnnyCase;}}).catch(()=>{});
  open();
})();
