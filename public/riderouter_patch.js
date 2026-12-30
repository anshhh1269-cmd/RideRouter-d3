(function(){
  'use strict';
  const reportButton=document.getElementById('reportBtn');
  const reportPopup=document.getElementById('reportPop');
  const weatherButton=document.getElementById('weatherBtn');
  const weatherPopup=document.getElementById('weatherPop');
  if(!reportButton||!reportPopup)return;
  weatherButton?.remove();
  weatherPopup?.remove();
  const icon=reportButton.querySelector('span');
  if(icon)icon.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8v4m0 4h.01"/><path d="M10.3 3.9 2.5 17.4A2 2 0 0 0 4.2 20.5h15.6a2 2 0 0 0 1.7-3.1L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>';

  const style=document.createElement('style');
  style.textContent=`
    #safetyDock{right:12px!important;bottom:calc(env(safe-area-inset-bottom,0px) + 174px)!important;z-index:84!important;pointer-events:none}
    #safetyDock>.quick-dock,#safetyDock>#reportPop{pointer-events:auto}
    #safetyDock .quick-dock{display:flex;flex-direction:column;align-items:flex-end}
    #weatherBtn{display:none!important}
    #reportBtn{width:52px;height:52px;min-height:52px;padding:0!important;border-radius:50%!important;justify-content:center;background:#06150d!important;border:1px solid rgba(61,255,143,.55)!important;color:#3dff8f!important;box-shadow:0 8px 24px #0009}
    #reportBtn span:last-child{display:none}
    #reportBtn span:first-child{display:grid;place-items:center}
    #reportPop{position:fixed;left:50%;right:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);transform:translateX(-50%);z-index:100;width:min(460px,calc(100vw - 20px));max-height:min(78vh,680px);overflow:auto;padding:20px 16px 16px;border:1px solid rgba(61,255,143,.28);border-radius:24px;background:#07110d;box-shadow:0 28px 90px #000b}
    #reportPop h2{font-size:21px!important;padding:2px 44px 12px 2px;color:#e9fff1}
    #reportPop .report-types{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin-top:12px}
    #reportPop .report-choice{width:auto;height:70px;min-height:70px;display:flex;align-items:center;justify-content:flex-start;gap:12px;padding:0 12px;border-radius:16px;border:1px solid #213b2b;background:#0b1b11;color:#dfffea;text-align:left}
    #reportPop .report-choice svg{width:28px;height:28px;flex:none;color:#3dff8f}
    #reportPop .report-choice::after{content:attr(aria-label);font:600 13px Figtree,sans-serif}
    #reportPop .report-choice:hover,#reportPop .report-choice:focus-visible{border-color:#3dff8f;background:#102819;outline:none}
    #reportPop .report-note{min-height:44px;border-color:#264331;background:#0a1710;color:#edfff2}
    #reportPop .report-status{min-height:18px}
    #reportPop .pop-close{position:absolute;right:14px;top:14px;width:40px;height:40px;border:1px solid #294632;border-radius:50%;background:#102117;color:#eaffef;font-size:25px;cursor:pointer}
    #reportCountdown{display:flex;align-items:center;gap:8px;color:#9bb7a2;font-size:11px}
    #reportCountdown i{height:3px;flex:1;overflow:hidden;border-radius:9px;background:#183523}
    #reportCountdown b{display:block;height:100%;width:100%;transform-origin:left;background:#3dff8f}
    #hudVoice{display:grid!important;position:fixed!important;right:12px!important;top:calc(env(safe-area-inset-top,0px) + 70px)!important;z-index:85!important;width:48px!important;height:48px!important;border-radius:50%!important;background:#07110d!important;border-color:#3dff8f!important}
    body.mobile-ui.riding #safetyDock,body.phone.riding #safetyDock{display:flex!important;right:10px!important;bottom:calc(env(safe-area-inset-bottom,0px) + 164px)!important}
    body.mobile-ui.riding #hudVoice,body.phone.riding #hudVoice{display:grid!important}
    #roadHoverTip{position:fixed;z-index:120;pointer-events:none;padding:7px 10px;border:1px solid rgba(61,255,143,.4);border-radius:10px;background:#06150df2;color:#eaffef;font:600 12px Figtree,sans-serif;box-shadow:0 10px 25px #0008;display:none}
    @media(min-width:1024px){#reportPop{bottom:24px}#safetyDock{bottom:180px!important}}
    @media(max-width:420px){#reportPop .report-types{grid-template-columns:repeat(2,minmax(0,1fr))}#reportPop .report-choice{height:62px;min-height:62px;padding:0 9px}#reportPop .report-choice::after{font-size:12px}}
  `;
  document.head.append(style);

  const close=document.createElement('button');
  close.type='button';close.className='pop-close';close.setAttribute('aria-label','Close report');close.textContent='×';
  reportPopup.prepend(close);
  const countdown=document.createElement('div');
  countdown.id='reportCountdown';countdown.innerHTML='<span>Closes in <strong>15</strong>s</span><i><b></b></i>';
  reportPopup.insertBefore(countdown,reportPopup.querySelector('.report-types'));
  const seconds=countdown.querySelector('strong'),bar=countdown.querySelector('b');
  let timer=null,openedAt=0;
  const closeReport=()=>{clearInterval(timer);timer=null;reportPopup.hidden=true;reportButton.setAttribute('aria-expanded','false')};
  const startCountdown=()=>{
    clearInterval(timer);openedAt=Date.now();
    timer=setInterval(()=>{const left=Math.max(0,15-Math.floor((Date.now()-openedAt)/1000));seconds.textContent=String(left);bar.style.transform=`scaleX(${left/15})`;if(!left)closeReport()},250);
  };
  const observer=new MutationObserver(()=>{
    if(reportPopup.hidden){clearInterval(timer);timer=null}
    else if(!timer)startCountdown();
  });
  observer.observe(reportPopup,{attributes:true,attributeFilter:['hidden']});
  close.addEventListener('click',closeReport);
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!reportPopup.hidden)closeReport()});

  const map=document.getElementById('map');
  const tip=document.createElement('div');tip.id='roadHoverTip';document.body.append(tip);
  let hoverTimer=null,hoverToken=0;
  map?.addEventListener('pointermove',event=>{
    if(event.pointerType==='touch'||document.body.classList.contains('riding')){tip.style.display='none';return}
    clearTimeout(hoverTimer);const token=++hoverToken,x=event.clientX,y=event.clientY;
    hoverTimer=setTimeout(async()=>{
      const gl=window.GL;if(!gl?.roadAtWorld)return;
      const rect=gl.viewRect(),wx=(x-rect.left-gl.cam.tx)/gl.cam.k,wy=(y-rect.top-gl.cam.ty)/gl.cam.k;
      if(wx<0||wy<0||wx>gl.WW||wy>gl.HH)return;
      const road=await gl.roadAtWorld(wx,wy);
      if(token!==hoverToken||!road)return;
      tip.textContent=`${road.name} · click to blacklist or pin`;
      tip.style.left=`${Math.min(x+12,innerWidth-tip.offsetWidth-10)}px`;
      tip.style.top=`${Math.min(y+12,innerHeight-tip.offsetHeight-10)}px`;
      tip.style.display='block';
    },320);
  });
  map?.addEventListener('pointerleave',()=>{clearTimeout(hoverTimer);hoverToken++;tip.style.display='none'});
})();
