(() => {
  'use strict';
  const panelSelector = '#dashboard_func_conteudo_ponto_dia';
  const destinationSelector = '#dashboard_func_conteudo_comunicacao';
  const months = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  let target = 528, host, root, saveWarning = '';
  const visible = el => !!el && el.getClientRects().length > 0;
  const text = (id,value) => { const el=root.getElementById(id); if(el.textContent!==value) el.textContent=value; };
  function today() {
    const parts = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date());
    const p=Object.fromEntries(parts.map(v=>[v.type,v.value]));
    return {year:+p.year, month:+p.month, day:+p.day, now:+p.hour*60 + +p.minute};
  }
  function mount(panel) {
    if(host?.isConnected) {
      if(host.parentElement !== panel) panel.prepend(host);
      return;
    }
    host=document.createElement('div');
    host.id='jornada100-extension';
    root=host.attachShadow({mode:'open'});
    root.innerHTML=`<style>
      :host{display:block;clear:both;margin:8px;min-width:0;max-width:100%;box-sizing:border-box;color:#eaf2ff;font:14px/1.5 system-ui,sans-serif}
      *{box-sizing:border-box}section{padding:14px;overflow-wrap:anywhere;border-radius:18px;background:linear-gradient(125deg,#12243e,#183c51);border:1px solid #35556a;box-shadow:0 6px 20px #0002}
      header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px}b{font-size:15px}small{color:#bad2e1}.badge{background:#204e58;border-radius:20px;padding:4px 10px;color:#b0f5d2;font-size:11px}
      #finish{font-size:36px;line-height:1.2;font-weight:750;margin:6px 0 12px;letter-spacing:-1px}#label{margin-top:14px;color:#bad2e1}#detail{margin:10px 0;color:#eaf2ff}
      progress{width:100%;height:8px;accent-color:#6ce9bc}#source,#note{font-size:12px;color:#bad2e1;margin-top:8px;overflow-wrap:anywhere}
      details{margin-top:14px;border-top:1px solid #ffffff24;padding-top:10px}summary{cursor:pointer;color:#b0f5d2}form{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
      input,button{font:inherit;border-radius:8px;padding:7px;border:1px solid #7392a7}input{width:96px;background:#fff;color:#152840}button{background:#b0f5d2;color:#102d34;cursor:pointer}#feedback{font-size:12px}
    </style><section aria-label="Previsão da jornada">
      <header><b>Jornada 100%</b><span class="badge">PREVISÃO LOCAL</span></header>
      <div id="label">Horário para completar</div><div id="finish">—</div>
      <progress id="progress" max="100" value="0" aria-label="Carga diária cumprida"></progress>
      <div id="detail"></div><div id="source"></div><div id="note"></div>
      <details><summary>Ajustar carga diária</summary><form><label for="target">Carga (HH:MM)</label><input id="target" value="08:48" inputmode="numeric" pattern="[0-9]{2}:[0-5][0-9]" required aria-label="Carga diária em horas e minutos"><button type="submit">Salvar</button></form><div id="feedback" role="status"></div></details>
    </section>`;
    panel.prepend(host);
    root.getElementById('target').value=Jornada100.clock(target);
    root.querySelector('form').addEventListener('submit',async e=>{
      e.preventDefault();
      const next=Jornada100.minutes(root.getElementById('target').value);
      if(!next){text('feedback','Informe uma carga entre 00:01 e 23:59.');return;}
      target=next;
      try{await chrome.storage.local.set({dailyMinutes:target});saveWarning='';text('feedback','Carga salva neste navegador.');}
      catch{saveWarning='Não foi possível salvar a configuração. Recarregue a página.';text('feedback',saveWarning);}
      update();
    });
  }
  function update() {
    const panel=document.querySelector(panelSelector);
    const destination=document.querySelector(destinationSelector);
    if(!visible(panel) || !visible(destination)){if(host) host.style.display='none';return;}
    mount(destination);host.style.display='block';
    const dateText=panel.querySelector('.data-ponto-dia')?.textContent.trim() || '';
    const date=/\b(\d{1,2}) de ([a-zç]+) de (\d{4})\b/i.exec(dateText);
    const current=today();
    const punches=[...panel.querySelectorAll('.jornada-do-dia-funcionario .marcacoes:not(.marcacoes-prevista)')].filter(visible).map(el=>Jornada100.punchTime(el.textContent));
    const validDate=date && +date[1]===current.day && months.indexOf(date[2].toLowerCase())+1===current.month && +date[3]===current.year;
    const result=validDate ? Jornada100.calculate(punches,target,current.now) : {error:'Selecione o dia de hoje em “Ponto do dia”.'};
    text('source',`Carga configurada: ${Jornada100.clock(target)} • Batidas reais: ${punches.join(' · ') || 'nenhuma'}`);
    root.getElementById('progress').value=result.error ? 0 : Math.min(100,result.worked/target*100);
    if(result.error){text('label','Aguardando dados');text('finish','—');text('detail',result.error);text('note',saveWarning || 'Abra o dashboard com o Ponto do dia visível.');return;}
    text('label',result.reached!==null ? '100% completados às' : result.active ? 'Você completa 100% às' : 'Jornada pausada ou encerrada');
    text('finish',result.finish===null ? '—' : Jornada100.clock(result.finish));
    const duration=n=>`${Math.floor(n/60)}h${String(n%60).padStart(2,'0')}`;
    text('detail',result.remaining ? `Faltam ${duration(result.remaining)} • Cumprido: ${duration(result.worked)}` : `Carga cumprida • Total: ${duration(result.worked)}`);
    text('note',saveWarning || (result.reached!==null ? 'Estimativa pelas batidas, com precisão de minutos. Confira o espelho oficial.' : result.active ? 'Previsão se continuar trabalhando sem novas pausas. Horários previstos do site não contam como batidas. Atualização a cada 15 segundos.' : 'Aguardando nova entrada para estimar a conclusão. O tempo fora não conta como trabalho.'));
  }
  chrome.storage.local.get('dailyMinutes').then(data=>{
    if(Number.isInteger(data.dailyMinutes)&&data.dailyMinutes>0&&data.dailyMinutes<1440) target=data.dailyMinutes;
  }).catch(()=>{saveWarning='Configuração indisponível; usando carga de 08:48.';}).finally(()=>{
    update();setInterval(update,15000);
    let timer;
    new MutationObserver(records=>{
      if(records.every(r=>r.target===host))return;
      clearTimeout(timer);timer=setTimeout(update,300);
    }).observe(document.body,{childList:true,subtree:true,characterData:true});
  });
})();
