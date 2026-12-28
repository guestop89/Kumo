'use strict';
const KumoCalls = (() => {
  let list=[], heard=new Map(), callState, audio, stale;
  const roster=room=>list.filter(p=>p.room===room);
  // Libellés traduits à l'affichage ; le nom du membre reste échappé à part.
  const tr=text=>KumoI18n.t(text);
  function update(next) {
    clearTimeout(stale);
    if(next.length) stale=setTimeout(()=>update([]),22000);
    if(JSON.stringify(next)===JSON.stringify(list))return;
    list=next;
    window.dispatchEvent(new Event('kumo-roster'));
    if(callState?.out && roster(callState.room).some(p=>p.user!==who)){finish();if(Voice.room)KumoRoom.open(Voice.room);}
  }
  function sound(kind){
    if(!data?.settings.callSounds || Voice.deaf || me()?.status==='busy' ||
      (document.hidden && window.KumoAndroid?.enabled && kind==='ring'))return;
    try{
      audio ||= new AudioContext();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const ring=kind==='ring', t=audio.currentTime, duration=ring?.52:.22;
      const osc=audio.createOscillator(), gain=audio.createGain();
      osc.frequency.setValueAtTime(ring?495:kind==='leave'?640:350,t);
      osc.frequency.exponentialRampToValueAtTime(ring?620:kind==='leave'?280:740,t+duration*.48);
      gain.gain.setValueAtTime(.0001,t);
      gain.gain.exponentialRampToValueAtTime(ring?.09:.054,t+.026);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
      osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+duration);
    }catch{}
  }
  const send=(kind,c)=>KumoStore.account('signal',{type:'call',kind,room:c.room,callId:c.callId});
  function finish(reason){
    const c=callState;
    if(!c)return;
    callState=null;
    clearTimeout(c.timeout);clearInterval(c.ring);
    c.node.close();c.node.remove();
    if(reason)send(reason,c).catch(()=>{});
    if(reason&&c.out&&Voice.room===c.room&&!Voice.peers.size)Voice.stop();
  }
  function promptCall(c,p){
    const node=c.node=document.createElement('dialog');
    callState=c;
    node.className='kc-call';
    node.setAttribute('aria-label',tr(c.out?'Appel en cours':'Appel entrant'));
    node.innerHTML='<div class="kc-avatar">'+face(p,72)+'</div><strong>'+esc(p.name)+'</strong><p>'+
      esc(tr(c.out?'Appel en cours…':Voice.room?'Répondre quittera le vocal actuel.':'Appel vocal entrant'))+
      '</p><div><button class="secondary" data-end>'+icon('PhoneOff',18)+esc(tr(c.out?'Annuler':'Refuser'))+
      '</button>'+(!c.out?'<button class="primary" data-answer>'+icon('Phone',18)+esc(tr('Décrocher'))+'</button>':'')+'</div>';
    document.body.append(node);node.showModal();
    const dismiss=()=>finish(c.out?'cancel':'decline');
    node.querySelector('[data-end]').onclick=dismiss;
    node.oncancel=e=>{e.preventDefault();dismiss()};
    node.onclose=()=>{if(callState===c)dismiss()};
    if(!c.out){
      sound('ring');
      c.ring=setInterval(()=>sound('ring'),2350);
      node.querySelector('[data-answer]').onclick=async()=>{
        finish();
        await Voice.join(c.room,who);
        if(Voice.room!==c.room){send('decline',c).catch(()=>{});return;}
        send('answer',c).catch(()=>{});
        KumoRoom.open(c.room);
      };
    }
    c.timeout=setTimeout(()=>{if(c===callState){dismiss();notify(tr('Appel sans réponse.'))}},27000);
  }
  async function call(room){
    const p=allDms().find(u=>dm(who,u.id)===room);
    if(!p||callState||Voice.joining)return;
    if(Voice.room===room)return KumoRoom.open(room);
    if(Voice.room && !confirm(tr('Quitter le vocal actuel pour appeler {name} ?').replace('{name}',()=>p.name)))return;
    await Voice.join(room,who);
    if(Voice.room!==room)return;
    if(roster(room).some(x=>x.user===p.id)||Voice.peers.size)return KumoRoom.open(room);
    const c={room,callId:KumoStore.uuid(),out:true};
    promptCall(c,p);
    try{await send('ring',c);}
    catch(e){if(callState===c){finish('cancel');notify(e.message)}}
  }
  window.addEventListener('kumo-voice',()=>{
    if(callState?.out && Voice.room!==callState.room)finish('cancel');
  });
  KumoStore.on(m=>{
    if(!data)return;
    if(m.type==='voice' && m.kind==='leave' && m.room===Voice.room && m.room.startsWith('dm-') && !Voice.peers.size && m.user!==who){
      Voice.stop();
      notify(tr('Appel terminé.'));
    }
    if(m.type==='voice-presence'){
      const next=list.filter(p=>p.user!==m.user);
      if(m.kind!=='leave')next.push(m);
      heard.set(m.user,Date.now());
      update(next);
    }
    if(m.type!=='call')return;
    if(m.kind!=='ring'){
      if(callState?.callId!==m.callId || callState.room!==m.room)return;
      const out=callState.out;
      finish();
      if(out && m.kind==='decline'){if(Voice.room===m.room)Voice.stop();notify(tr('Appel refusé.'));}
      if(out && m.kind==='answer' && Voice.room===m.room)KumoRoom.open(m.room);
      return;
    }
    const p=allDms().find(u=>u.id===m.user && dm(who,u.id)===m.room);
    if(!p||me().status==='busy'||muted[profileKey(m.room)]||Voice.room===m.room||callState||Voice.joining)return;
    promptCall({...m,out:false},p);
  });
  // Sans nouvelles depuis 22 s, une personne n'est plus en vocal, même si les autres y restent.
  setInterval(()=>{
    const fresh=list.filter(p=>Date.now()-(heard.get(p.user)||0)<22000);
    if(fresh.length<list.length)update(fresh);
  },5000);
  const where=id=>list.find(p=>p.user===id)?.room;
  return {call,roster,update,sound,where};
})();

window.addEventListener('kumo-alerts-change',()=>{
  const text=document.querySelector('[data-pref="android-alerts"] small');
  if(text)text.textContent=KumoI18n.t(window.KumoAndroid.enabled?'Activées · Appuie pour arrêter':'Désactivées · Appuie pour activer');
});
