(()=>{
  const main=document.querySelector('main'),settings=document.querySelector('#rrSettings'),nav=document.querySelector('#nav'),settingsButton=document.querySelector('#rrSettingsButton');
  if(main&&settings&&nav&&settingsButton){
    main.append(settings);
    settings.querySelector('#rrAppLanguage')?.closest('label')?.remove();
    localStorage.setItem('rr_app_language','en');
    document.querySelector('.langbtn[data-lang="en"]')?.click();
    settings.querySelectorAll('[data-en]').forEach(node=>node.textContent=node.dataset.en);
    settings.querySelector('.rr-settings-back')?.remove();
    document.querySelectorAll('style').forEach(style=>{if(style.textContent.includes('#rrSettings{position:fixed'))style.remove()});
    settings.className='screen scroll-thin absolute inset-0 overflow-y-auto';
    settings.querySelector('.rr-settings-kicker')?.classList.add('eyebrow');
    settings.querySelector('h1')?.classList.add('font-display');
    settings.querySelectorAll('h2').forEach(heading=>heading.className='eyebrow mt-5 mb-2');
    settings.querySelectorAll('label').forEach(label=>label.className='gl-card static mt-2 flex items-center justify-between gap-4 rounded-xl p-4 text-[13px] font-semibold text-slate-100');
    settings.querySelectorAll('select').forEach(select=>select.className='gl-sel max-w-[55%]');
    settings.querySelectorAll('input').forEach(input=>input.className='h-5 w-5 accent-emerald-400');
    settingsButton.dataset.tab='settings';
    settingsButton.addEventListener('click',()=>{
      settings.hidden=false;
      settings.classList.remove('rr-settings-enter');
      requestAnimationFrame(()=>settings.classList.add('rr-settings-enter'));
    });
    nav.querySelectorAll('.navbtn[data-tab]:not(#rrSettingsButton)').forEach(button=>button.addEventListener('click',()=>{settings.hidden=true}));
  }
  const style=document.createElement('style');
  style.textContent=`
    @keyframes rrSettingsEnter{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
    #rrSettings{padding:8px 0 16px!important;background:transparent!important;color:inherit!important;font:inherit!important}
    #rrSettings.rr-settings-enter{animation:rrSettingsEnter .32s cubic-bezier(.2,.8,.2,1) both}
    #rrSettings h1{margin:4px 0 8px;font-size:34px;line-height:1.05;letter-spacing:.01em}
    #rrSettings h2{color:#94a3b8}
    #rrSettings .rr-settings-intro,#rrSettings .rr-settings-note{color:#94a3b8;font-size:12px;line-height:1.5}
    #rrSettings .rr-settings-kicker{color:#6ee7b7}
    #rrSettings select{background-color:#0b1220;color:#e2e8f0}
    .cmp{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px!important;padding:0 2px 8px!important}
    .cmp{display:flex!important;gap:6px!important;padding:0 2px 8px!important}
    .cmp-it{align-items:center;justify-content:center;min-height:42px;padding:8px 5px!important;border:1px solid #263449!important;border-radius:12px!important;background:rgba(15,23,42,.9)!important;text-align:center!important;box-shadow:none!important;cursor:pointer}
    .cmp-it.on{border-color:var(--c)!important;background:color-mix(in srgb,var(--c) 14%,#0b1220)!important;box-shadow:0 0 0 1px var(--c)!important}
    .cmp-it .cmp-n{font-size:12px;color:#e2e8f0;letter-spacing:0}
    .cmp-it .cmp-m,.cmp-it .cmp-s,.cmp-it>i{display:none!important}
    .route-card:not(.is-active){display:none!important}
    #reportBtn span:last-child,body.riding #safetyDock #reportBtn span:last-child{display:none!important}
    body.riding #safetyDock{top:calc(env(safe-area-inset-top,0px) + 186px)!important;bottom:auto!important;right:12px!important}
    body.riding #safetyDock .quick-dock{align-items:center!important}
    @media(max-width:640px){.cmp-it{min-height:38px;padding:6px 3px!important}.cmp-it .cmp-n{font-size:11px}}
  `;
  document.head.append(style);
  const modeLabels={fastest:'Fastest',balanced:'Balanced',safest:'Safest',scenic:'Scenic'};
  const modeObserver=new MutationObserver(()=>document.querySelectorAll('#cmp .cmp-it').forEach(button=>{
    const label=button.querySelector('.cmp-n');
    if(label&&modeLabels[button.dataset.id])label.textContent=modeLabels[button.dataset.id];
    button.setAttribute('aria-label',`${modeLabels[button.dataset.id]||'Route'} route`);
  }));
  const modeStrip=document.querySelector('#cmp');
  if(modeStrip){modeObserver.observe(modeStrip,{childList:true,subtree:true});modeStrip.querySelectorAll('.cmp-it').forEach(button=>{const label=button.querySelector('.cmp-n');if(label&&modeLabels[button.dataset.id])label.textContent=modeLabels[button.dataset.id]})}
  const recenter=document.createElement('button');
  recenter.id='rrRecenter';recenter.type='button';recenter.setAttribute('aria-label','Recenter on your ride');
  recenter.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>';
  document.body.append(recenter);
  recenter.addEventListener('click',()=>{if(document.body.classList.contains('riding')&&window.GL?.state)window.GL.state.follow=true});
  const mapStyle=document.createElement('style');
  mapStyle.textContent='#rrRecenter{position:fixed;right:12px;top:calc(env(safe-area-inset-top,0px) + 128px);z-index:90;width:48px;height:48px;border:1px solid rgba(61,255,143,.45);border-radius:50%;background:#07110df2;color:#3dff8f;box-shadow:0 8px 24px #0008;display:none;place-items:center}body.riding #rrRecenter{display:grid}#rrRecenter svg{width:23px;height:23px}';document.head.append(mapStyle);
})();
;(()=>{
 const toggle=document.querySelector('#sheetToggle'),cards=document.querySelector('#cards-wrap');
 if(toggle&&cards){const render=()=>toggle.setAttribute('aria-expanded',String(!cards.classList.contains('compact')));render();toggle.addEventListener('click',render)}
})();
