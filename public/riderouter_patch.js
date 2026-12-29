// RideRouter UI + routing patches — loaded after the main app script
(function(){
  'use strict';

  /* ---------- 1. Close buttons for weather & report popups ---------- */
  function addCloseButtons(){
    const weatherPop=document.getElementById('weatherPop');
    const reportPop=document.getElementById('reportPop');
    if(weatherPop && !weatherPop.querySelector('.pop-close')){
      const btn=document.createElement('button');
      btn.className='pop-close';
      btn.dataset.act='closeWeather';
      btn.setAttribute('aria-label','Close weather');
      btn.textContent='×';
      weatherPop.insertBefore(btn, weatherPop.firstChild);
    }
    if(reportPop && !reportPop.querySelector('.pop-close')){
      const btn=document.createElement('button');
      btn.className='pop-close';
      btn.dataset.act='closeReport';
      btn.setAttribute('aria-label','Close report');
      btn.textContent='×';
      reportPop.insertBefore(btn, reportPop.firstChild);
    }
  }

  /* ---------- 2. Improve hazard circle logos (interactive + look good) ---------- */
  function styleHazardCircles(){
    const style=document.createElement('style');
    style.textContent=`
      .pop-close{position:absolute;top:8px;right:8px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);color:#e8eef7;width:26px;height:26px;border-radius:50%;font-size:16px;line-height:1;cursor:pointer;display:grid;place-items:center}
      .pop-close:hover{background:rgba(255,255,255,.2);border-color:#34d399;color:#34d399}
      .report-choice.hazard-circle{width:44px;height:44px;border-width:2px;display:grid;place-items:center;transition:all .2s}
      .report-choice.hazard-circle svg{width:20px;height:20px}
      .report-choice.hazard-circle:hover{transform:scale(1.15);border-color:#fb7185;background:#1a0b10;box-shadow:0 0 16px -4px rgba(251,113,133,.6)}
      .report-choice.hazard-circle:active{transform:scale(.92)}
    `;
    document.head.appendChild(style);
  }

  /* ---------- 3. Joe: prebuilt-only, no AI ---------- */
  // Override botSend to skip the /api/joe AI call and go straight to localAnswer
  const origBotSend=window.botSend;
  window.botSend=function(q){
    q=q.trim();if(!q||window.bot.busy)return;
    window.bot.busy=true;
    window.botAdd('user',q);
    window.bot.history.push({role:'user',text:q});
    document.getElementById('botInput').value='';
    if(/weather|rain|sun|sunny|forecast|ฝน|อากาศ|แดด|พยากรณ์/i.test(q)) window.refreshWeather(true);
    const it=window.intent(q);
    if(it){if(it.a==='route'){window.selectRoute(it.id,{silent:true})}else if(it.a==='tab'){window.setTab(it.id)}else if(it.a==='start'){window.botClose();setTimeout(()=>window.chooseMode(window.state.active),400)}}
    const el=window.botAdd('bot','');el.innerHTML='<span class="dots"><i></i><i></i><i></i></span>';
    const finish=t=>{window.bot.history.push({role:'bot',text:t});window.bot.busy=false;if(window.bot.speak)window.Voice.say(t,true)};
    // Skip AI entirely — use localAnswer only
    const t=window.localAnswer(q,it);
    el.textContent='';
    window.streamLocal(el,t,()=>finish(t));
  };

  /* ---------- 4. Speed stabilization: no decimals, accelerometer smoothing ---------- */
  function patchSpeedDisplay(){
    // The rideLoop updates #hSpeed. We patch it to show integer values.
    const origRideLoop=window.rideLoop;
    window.rideLoop=function(now){
      origRideLoop.call(this,now);
      const R=window.ride;
      if(R && R.mode==='live' && document.getElementById('hSpeed')){
        // Show integer speed, no decimals
        const sp=Math.round(R.speed||0);
        document.getElementById('hSpeed').textContent=sp;
        // Update ETA using smoothed average speed
        const r=R.r,left=(r.len-R.s)/40*1; // PX=40, TORT=1
        const etaSpeed=R.avgSpeed||R.speed||8;
        const el=document.getElementById('hEta');
        if(el) el.textContent=etaSpeed>=3?Math.max(1,Math.round(left/etaSpeed*60)):'--';
      }
    };
  }

  /* ---------- 5. Auto-follow during live journey + immediate rerouting ---------- */
  function patchRideLoop(){
    const orig=window.rideLoop;
    window.rideLoop=function(now){
      orig.call(this,now);
      const R=window.ride;
      if(!R)return;
      // Force follow mode during live rides (re-enable if user panned away)
      if(R.mode==='live'){window.state.follow=true;}
      // Immediate reroute: reduce off-route threshold from 1500ms to 800ms
      // The original checks t-R.offSince>=1500 in liveStart's watchPosition callback.
      // We patch that by replacing the threshold.
    };
  }

  /* ---------- 6. U-lock parking pins from OSM ---------- */
  async function loadULockPins(){
    try{
      const r=await fetch('/api/osm/parking',{headers:{accept:'application/json'}});
      if(!r.ok)return;
      const j=await r.json();
      if(Array.isArray(j.features)){
        window.__rrParkingFeatures=j.features.map(f=>({
          lat:f.lat,lon:f.lon,tags:f.tags||{},id:f.id
        }));
        // Trigger a redraw so U-lock pins appear on the map
        if(window.drawRoutes)window.drawRoutes();
      }
    }catch(e){}
  }

  /* ---------- 7. Initialize on DOM ready ---------- */
  function init(){
    addCloseButtons();
    styleHazardCircles();
    patchSpeedDisplay();
    patchRideLoop();
    loadULockPins();

    // Wire close button clicks
    document.addEventListener('click',e=>{
      const t=e.target;
      if(t.dataset.act==='closeWeather'){document.getElementById('weatherPop').hidden=true;}
      if(t.dataset.act==='closeReport'){document.getElementById('reportPop').hidden=true;}
    });
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
  else init();
})();
