(()=>{
  const main=document.querySelector('main'),settings=document.querySelector('#rrSettings'),nav=document.querySelector('#nav'),settingsButton=document.querySelector('#rrSettingsButton');
  if(main&&settings&&nav&&settingsButton){
    main.append(settings);
    settings.querySelector('#rrAppLanguage')?.closest('label')?.remove();
    localStorage.setItem('rr_app_language','en');
    settings.querySelectorAll('[data-en]').forEach(node=>node.textContent=node.dataset.en);
    settings.querySelector('.rr-settings-back')?.remove();
    const existing=[...document.querySelectorAll('style')].find(style=>style.textContent.includes('#rrSettings{position:fixed'));
    if(existing)existing.textContent=existing.textContent.replace('#rrSettings{position:fixed;inset:0;z-index:200;background:#07110d;color:#eaffef;padding:calc(env(safe-area-inset-top,0px) + 28px) max(22px,calc((100vw - 560px)/2)) 32px;overflow:auto;font:15px Figtree,sans-serif}', '#rrSettings{position:absolute;inset:0;z-index:30;background:#07110d;color:#eaffef;padding:24px max(18px,calc((100vw - 560px)/2)) 32px;overflow:auto;font:inherit}');
    settings.querySelector('h1')?.classList.add('font-display');
    settingsButton.dataset.tab='settings';
    settingsButton.addEventListener('click',()=>{
      document.body.classList.remove('map-screen');
      document.querySelectorAll('main>.screen').forEach(screen=>screen.hidden=true);
      settings.hidden=false;
      nav.querySelectorAll('.navbtn').forEach(button=>button.classList.toggle('on',button===settingsButton));
    });
    nav.querySelectorAll('.navbtn[data-tab]:not(#rrSettingsButton)').forEach(button=>button.addEventListener('click',()=>{settings.hidden=true}));
  }
  const style=document.createElement('style');
  style.textContent='#rrRecenter{position:fixed;right:14px;top:calc(env(safe-area-inset-top,0px) + 128px);z-index:90;width:48px;height:48px;border:1px solid rgba(61,255,143,.45);border-radius:50%;background:#07110df2;color:#3dff8f;box-shadow:0 8px 24px #0008;display:none;place-items:center}body.riding #rrRecenter{display:grid}#rrRecenter svg{width:23px;height:23px}';document.head.append(style);
  const recenter=document.createElement('button');recenter.id='rrRecenter';recenter.type='button';recenter.setAttribute('aria-label','Recenter on your ride');recenter.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>';document.body.append(recenter);
  recenter.addEventListener('click',()=>{if(!document.body.classList.contains('riding'))return;window.GL?.state&&(window.GL.state.follow=true)});
})();
;(()=>{
 const toggle=document.querySelector('#sheetToggle'),cards=document.querySelector('#cards-wrap');
 if(toggle&&cards){const render=()=>toggle.setAttribute('aria-expanded',String(!cards.classList.contains('compact')));render();toggle.addEventListener('click',render)}
})();
