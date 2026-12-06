// Chat Buddy control panel: console, safety, commands and memory, system, pop-up styling, sharing.
// Runs after control.html's own script and shares its globals ($, post, toast, S, CFG, R, subnav, esc, show).
const ago=t=>{if(!t)return '';const s=Math.max(0,Math.round((Date.now()-t)/1000));return s<8?'just now':s<90?s+' seconds ago':s<5400?Math.round(s/60)+' minutes ago':Math.round(s/3600)+' hours ago'};
const saveCfg=async(part,msg)=>{CFG=await post('/api/config',part);if(msg)toast(msg);return CFG};
const chk=(id,on,text)=>`<label class="chk" style="margin:0"><input type="checkbox" id="${id}"${on?' checked':''}> <span>${text||'On'}</span></label>`;
const lightHtml=h=>`<div class="light"><span class="led ${h.level}"></span><b>${esc(h.name)}</b><div class="t">${esc(h.text)}</div>${h.fix&&h.level!=='ok'&&h.level!=='off'&&h.level!=='idle'?`<div class="fix">${esc(h.fix)}</div>`:''}${h.at?`<div class="when">Last activity ${ago(h.at)}</div>`:''}</div>`;

// ---------- hooks from the main script ----------
function onState(s){
  if(!CFG)return;
  themeInit();
  const h=s.health||[];
  const bad=h.some(x=>x.level==='bad'&&!/^tok-/.test(x.id)||x.level==='bad');
  document.querySelector('#tabs button[data-t="console"]').classList.toggle('flag',bad);
  if(curTab==='console')paintConsole(s);
  const rl=$('reLight');if(rl){const r=h.find(x=>x.id==='redeem');rl.innerHTML=r?`<div class="lights" style="grid-template-columns:1fr">${lightHtml(r)}</div>`:''}
  const hn=$('hotkeyNote');if(hn)hn.textContent=s.hotkeyOk===false?`The hotkey ${hotkeyLabel((CFG.panic||{}).hotkey)} could not be registered. Another app may use it. Pick a different one under Safety and limits.`:s.hotkeyOk?`Hotkey: ${hotkeyLabel((CFG.panic||{}).hotkey)}`:'';
  if(curTab==='library'&&window.paintStream)paintStream(s);
}
function pageOpen(id){
  if(id==='console'){paintConsole(S);pollQueue();drawButtons()}
  if(id==='safety')renderSafety();
  if(id==='wheel')renderWheel();
  if(id==='history')renderHistory();
  if(id==='library')renderLibrary();
  if(id==='system')renderSystem();
  if(id==='about')renderAbout();
  if(id==='personalities')exprUI();
}
const hotkeyLabel=k=>String(k||'').replace('CommandOrControl','Ctrl');

// ---------- Console ----------
function paintConsole(s){
  if(!s)return;
  $('lights').innerHTML=(s.health||[]).map(lightHtml).join('');
  const u=s.usage||{};
  $('stReplies').textContent=u.replies??0;
  const l=(CFG&&CFG.limits)||{};
  $('stCost').textContent=(+l.aiCostPer1MTokens||+l.voiceCostPer1MChars)?(u.cost||0).toFixed(2):'not set';
  const st=s.stream||{};
  $('stLive').textContent=st.live===null||st.live===undefined?'unknown':st.live?`Live${st.game?' - '+st.game:''}`:'Offline';
  $('url').value=`http://localhost:${s.port}/overlay.html`;
}
let lastQ=null;
async function pollQueue(){
  if(curTab!=='console'){return}
  try{
    const q=await fetch('/api/queue').then(r=>r.json());lastQ=q;
    const sp=q.speaking[0],box=$('nowLine');
    box.classList.toggle('live',!!sp);
    $('nowText').textContent=sp?`Saying: ${sp.text}`:(q.busy||q.thinking.length)?'Thinking of a reply...':'Idle. Nothing is being said.';
    const rows=[...q.waiting.map(w=>({id:w.id,t:w.label+': '+w.text,drop:true})),...q.thinking.map(t=>({t:'Thinking: '+t.label}))];
    $('queueBox').innerHTML=rows.length?rows.map(r=>`<div class="qitem"><span class="tx" title="${esc(r.t)}">${esc(r.t)}</span>${r.drop?`<button class="btn del sm" data-drop="${r.id}" type="button">Remove</button>`:''}</div>`).join(''):'<p class="hint">Nothing waiting.</p>';
    $('queueBox').querySelectorAll('[data-drop]').forEach(b=>b.onclick=async()=>{await post('/api/queue/drop',{id:+b.dataset.drop});pollQueue()});
  }catch{}
  setTimeout(pollQueue,1000);
}
$('panicBtn').onclick=async()=>{await post('/api/panic');toast('Stopped. Quiet mode is on.');S=await fetch('/api/state').then(r=>r.json());updateQuiet()};
$('cQ1').onclick=async()=>{const j=await post('/api/quiet',{minutes:Math.max(1,+((CFG.quiet||{}).manualMinutes)||10)});S.quietUntil=j.quietUntil;updateQuiet()};
$('cQ0').onclick=async()=>{const j=await post('/api/quiet',{minutes:0});S.quietUntil=j.quietUntil;updateQuiet()};
$('qSkip').onclick=()=>post('/api/queue/skip');
$('qClear').onclick=()=>post('/api/queue/clear').then(()=>toast('Queue cleared'));
$('qReplay').onclick=async()=>{const j=await post('/api/queue/replay',{});if(j.error)toast(j.error)};
// ---------- Overlay layout: pop-up styling ----------
let popT=null;
function renderPopupCfg(){
  const P=CFG.popup||{},p=S.personalities[LY.id]||{};
  const snd=P.sound?sndName(P.sound):'built-in chime';
  $('popupCfg').innerHTML=`<h2>Channel point pop-up</h2>
    <p class="lead">When someone redeems a linked reward, this appears on your stream with a sound, then the co-host answers. It still shows while quiet mode is on. Drag it above to place it.</p>
    ${R('Show the pop-up',chk('pp_on',P.enabled!==false))}
    ${R('<label for="pp_text">Text</label>',`<input id="pp_text" value="${esc(P.text||'')}">`,'Use {user}, {reward} and {input}.')}
    ${R('Viewer message',chk('pp_inp',P.showInput!==false,'Show what the viewer typed under the text'))}
    ${R('<label for="pp_dur">How long it stays</label>',`<input id="pp_dur" type="number" min="1" max="15" step="0.5" value="${P.durationSeconds||3}"> <span class="hint">seconds. The co-host starts speaking after this.</span>`)}
    ${R('<label for="pp_anim">Animation</label>',`<select id="pp_anim">${[['pop','Pop in'],['slide','Slide in'],['bounce','Drop and bounce'],['fade','Fade in']].map(([v,t])=>`<option value="${v}"${v===(P.animation||'pop')?' selected':''}>${t}</option>`).join('')}</select>`)}
    ${R('Colours',`<div class="row" style="margin:0"><label style="margin:0">Background <input id="pp_bg" type="color" value="${P.bg||'#ffffff'}"></label><label style="margin:0">Text <input id="pp_tx" type="color" value="${P.textColor||'#1b1b24'}"></label><label style="margin:0">Accent <input id="pp_ac" type="color" value="${P.accent||p.color||'#ff5c8a'}"></label></div>${chk('pp_match',!P.accent,'Match the personality colour')}`)}
    ${R('<label for="pp_icon">Icon</label>',`<input id="pp_icon" maxlength="4" value="${esc(P.icon||'')}" style="max-width:120px"> <span class="hint">An emoji or a letter. Leave empty for none.</span>`)}
    ${R('Default sound',`<div class="row" style="margin:0"><span class="hint" id="pp_sn" style="margin:0">${esc(snd)}</span><input type="file" id="pp_file" accept="audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg" hidden><button class="btn alt sm" id="pp_up" type="button">Choose sound</button><button class="btn alt sm" id="pp_def" type="button"${P.sound?'':' disabled'}>Use the chime</button></div><div class="row" style="margin:0"><label style="margin:0">Volume</label><input id="pp_vol" type="range" min="0" max="100" value="${P.volume??80}" style="width:180px"></div>`,'MP3, WAV or OGG up to 8 MB. Each reward can have its own sound on the Rewards and events page.')}
    <div class="row"><button class="btn" id="pp_test" type="button">Test pop-up</button></div>`;
  const read=()=>({enabled:$('pp_on').checked,text:$('pp_text').value,showInput:$('pp_inp').checked,durationSeconds:Math.max(1,Math.min(15,+$('pp_dur').value||3)),animation:$('pp_anim').value,bg:$('pp_bg').value,textColor:$('pp_tx').value,accent:$('pp_match').checked?'':$('pp_ac').value,icon:$('pp_icon').value.trim(),volume:+$('pp_vol').value});
  const save=()=>{clearTimeout(popT);popT=setTimeout(async()=>{await saveCfg({popup:read()});if(LY.l)lyRender()},350)};
  $('popupCfg').querySelectorAll('input:not([type=file]),select').forEach(e=>{e.oninput=save;e.onchange=save});
  $('pp_up').onclick=()=>$('pp_file').click();
  $('pp_file').onchange=async e=>{const f=e.target.files[0];if(!f)return;const j=await uploadSound(f);if(j.error){toast(j.error);return}await saveCfg({popup:{...read(),sound:j.url}},'Sound added');renderPopupCfg()};
  $('pp_def').onclick=async()=>{await saveCfg({popup:{...read(),sound:''}});renderPopupCfg()};
  $('pp_test').onclick=async()=>{await saveCfg({popup:read()});post('/api/popup/test',{})};
}

// ---------- Safety and limits ----------
function renderSafety(){
  if($('safeForm').dataset.done&&document.activeElement&&$('safeForm').contains(document.activeElement))return;
  const sf=CFG.safety||{},l=CFG.limits||{},u=(S&&S.usage)||{};
  $('safeForm').innerHTML=`
  <div class="subpane" data-sub="words">
    <div class="sheet"><h2>Blocked words</h2><p class="lead">Viewers can try to steer an AI into saying things that get a channel in trouble. These settings keep both what it hears and what it says clean.</p>
      ${R('<label for="sf_words">Words it must never say or read</label>',`<textarea id="sf_words" rows="6" placeholder="One word or phrase per line">${esc((sf.blockedWords||[]).join('\n'))}</textarea>`,'Whole words only, and capitals do not matter. End a word with * to catch longer forms, for example spam*.')}
      ${R('Messages from chat',chk('sf_in',sf.filterIncoming!==false,'Ignore chat messages that contain a blocked word'))}
      ${R('<label for="sf_mode">If the AI uses one in a reply</label>',`<select id="sf_mode"><option value="skip"${sf.onBlockedReply!=='mask'?' selected':''}>Hold the reply back (recommended)</option><option value="mask"${sf.onBlockedReply==='mask'?' selected':''}>Replace the word with ***</option></select>`,'A held back reply refunds a channel point redemption.')}
      ${R('Twitch rules',chk('sf_guard',sf.guard!==false,'Tell the AI to follow Twitch community guidelines'),'Adds a standing instruction to every reply. It declines hate, sexual content and self-harm requests in character.')}
      ${R('<label for="sf_len">Longest chat message it reads</label>',`<input id="sf_len" type="number" min="40" max="500" value="${sf.maxChatLength||300}"> <span class="hint">characters</span>`)}
    </div>
  </div>
  <div class="subpane" data-sub="panic">
    <div class="sheet"><h2>Panic button</h2><p class="lead">One press stops the voice, clears everything waiting and starts quiet mode. The big red button on the Console does the same, and so does the tray icon menu.</p>
      ${R('<label for="sf_key">Hotkey</label>',`<input id="sf_key" readonly value="${esc(hotkeyLabel((CFG.panic||{}).hotkey))}" placeholder="Click here, then press the keys"><div class="row"><button class="btn alt sm" id="sf_keyclear" type="button">Turn the hotkey off</button><button class="btn alt sm" id="sf_keydef" type="button">Use the default</button></div><p class="hint" id="sf_keyst"></p>`,'Works even while a game is in front. Include Ctrl, Alt or Shift so it is not pressed by accident.')}
      ${R('<label for="sf_qmin">Quiet mode lasts</label>',`<input id="sf_qmin" type="number" min="1" value="${(CFG.quiet||{}).manualMinutes||10}"> <span class="hint">minutes</span>`)}
    </div>
  </div>
  <div class="subpane" data-sub="limits">
    <div class="sheet"><h2>Daily limits</h2><p class="lead">So a busy chat or a stuck loop cannot run up a bill. When a limit is reached it stops replying until tomorrow.</p>
      ${R('Today so far',`<div class="stat" style="border:0;padding:0"><span>Replies</span><b>${u.replies||0}</b></div><div class="stat"><span>AI tokens used</span><b>${(u.tokens||0).toLocaleString()}</b></div><div class="stat"><span>Voice characters</span><b>${(u.chars||0).toLocaleString()}</b></div>`)}
      ${R('<label for="lm_rep">Most replies per day</label>',`<input id="lm_rep" type="number" min="0" value="${l.dailyReplies||0}"> <span class="hint">0 = no limit</span>`)}
      ${R('<label for="lm_bud">Daily budget</label>',`<input id="lm_bud" type="number" min="0" step="0.5" value="${l.dailyBudget||0}"> <span class="hint">in your own currency. 0 = no limit</span>`,'Chat Buddy estimates the cost from the prices below. Check them against your provider.')}
      ${R('<label for="lm_ai">AI price per million tokens</label>',`<input id="lm_ai" type="number" min="0" step="0.01" value="${l.aiCostPer1MTokens||0}">`,'Leave at 0 for free providers.')}
      ${R('<label for="lm_vo">Voice price per million characters</label>',`<input id="lm_vo" type="number" min="0" step="0.01" value="${l.voiceCostPer1MChars||0}">`)}
    </div>
  </div>
  <div class="row savebar"><button class="btn" id="saveSafe" type="button">Save</button></div>`;
  $('safeForm').dataset.done='1';
  subnav($('safeForm'),[['words','Blocked words'],['panic','Panic button'],['limits','Daily limits']],'safety');
  let hk=(CFG.panic||{}).hotkey||'';
  const keyst=()=>{$('sf_keyst').textContent=!hk?'The hotkey is off.':S.hotkeyOk===false?'That combination is taken by another app. Try a different one.':S.hotkeyOk?'Working.':''};keyst();
  $('sf_key').onkeydown=e=>{
    e.preventDefault();if(['Control','Shift','Alt','Meta'].includes(e.key))return;
    const m=[];if(e.ctrlKey||e.metaKey)m.push('CommandOrControl');if(e.altKey)m.push('Alt');if(e.shiftKey)m.push('Shift');
    let k=e.key.length===1?e.key.toUpperCase():({' ':'Space',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right'}[e.key]||e.key);
    if(!m.length){toast('Hold Ctrl, Alt or Shift as well');return}
    hk=[...m,k].join('+');$('sf_key').value=hotkeyLabel(hk);
  };
  $('sf_keyclear').onclick=()=>{hk='';$('sf_key').value='';keyst()};
  $('sf_keydef').onclick=()=>{hk='CommandOrControl+Shift+F9';$('sf_key').value=hotkeyLabel(hk)};
  $('saveSafe').onclick=async()=>{
    await saveCfg({safety:{blockedWords:$('sf_words').value.split('\n').map(x=>x.trim()).filter(Boolean),filterIncoming:$('sf_in').checked,onBlockedReply:$('sf_mode').value,guard:$('sf_guard').checked,maxChatLength:Math.max(40,+$('sf_len').value||300)},
      panic:{hotkey:hk},quiet:{manualMinutes:Math.max(1,+$('sf_qmin').value||10)},
      limits:{dailyReplies:Math.max(0,+$('lm_rep').value||0),dailyBudget:Math.max(0,+$('lm_bud').value||0),aiCostPer1MTokens:Math.max(0,+$('lm_ai').value||0),voiceCostPer1MChars:Math.max(0,+$('lm_vo').value||0)}},'Saved');
    setTimeout(keyst,600);
  };
}

// ---------- Commands, memory, stream ----------
let CMDS=[];
const ACC=[['everyone','Everyone'],['subs','Subscribers and up'],['vips','VIPs and up'],['mods','Moderators and up'],['broadcaster','Only me']];
function renderLibrary(){
  if($('libForm').dataset.done&&$('libForm').contains(document.activeElement)&&document.activeElement.tagName!=='BODY')return;
  const m=CFG.memory||{},st=CFG.stream||{};
  CMDS=JSON.parse(JSON.stringify(CFG.commands||[]));
  $('libForm').innerHTML=`
  <div class="subpane" data-sub="cmds"><div class="sheet"><h2>Custom commands</h2>
    <p class="lead">A viewer types the command in chat. A fixed command says your text word for word. An AI command gives the AI your text as an instruction, so it answers in the active personality's voice.</p>
    <div id="cmdList"></div><div class="row"><button class="btn alt" id="cmdAdd" type="button">+ Add a command</button></div>
    <p class="hint">In the text you can use {user} for the viewer's name and {args} for whatever they typed after the command.</p></div></div>
  <div class="subpane" data-sub="mem"><div class="sheet"><h2>Viewer memory</h2>
    <p class="lead">It remembers regulars between streams: how often they have talked to it, and short facts you or the AI note down.</p>
    ${R('Remember viewers',chk('mm_on',m.enabled),'Stored on this PC only.')}
    ${R('Learn facts by itself',chk('mm_learn',m.learn,'Let the AI note one short fact after a chat'),'Costs one extra small AI request per reply. Off by default.')}
    <div class="row"><button class="btn" id="mmSave" type="button">Save</button></div>
    <h3>Who it knows</h3><div id="mmList"><p class="hint">Loading...</p></div>
    <div class="row"><button class="btn del sm" id="mmClear" type="button">Forget everyone</button></div></div></div>
  <div class="subpane" data-sub="stream"><div class="sheet"><h2>Your stream</h2>
    <p class="lead">So replies fit what you are doing right now.</p>
    ${R('<label for="stNow">What I am doing right now</label>',`<input id="stNow" value="${esc(st.now||'')}" placeholder="for example: first run of the new boss, no deaths allowed">`,'Added to every reply. Change it whenever the plan changes.')}
    ${R('Game and title',chk('stAuto',st.autoGame!==false,'Read my current game and stream title from Twitch'),'Needs a permission token on the Channel points tab of Rewards and events.')}
    ${R('Right now',`<div id="stInfo" class="hint" style="margin:0"></div>`)}
    <div class="row"><button class="btn" id="stSave" type="button">Save</button></div></div></div>`;
  $('libForm').dataset.done='1';
  subnav($('libForm'),[['cmds','Commands'],['mem','Viewer memory'],['stream','Your stream']],'library');
  drawCmds();
  $('cmdAdd').onclick=()=>{CMDS.push({trigger:'!',mode:'ai',response:'',cooldown:30,access:'everyone',postInChat:false});drawCmds()};
  $('mmSave').onclick=()=>saveCfg({memory:{enabled:$('mm_on').checked,learn:$('mm_learn').checked}},'Saved');
  $('stSave').onclick=()=>saveCfg({stream:{now:$('stNow').value.trim(),autoGame:$('stAuto').checked}},'Saved');
  $('mmClear').onclick=async()=>{if(confirm('Forget every viewer?')){await post('/api/memory/clear');loadMemory()}};
  loadMemory();paintStream(S);
}
function paintStream(s){const el=$('stInfo');if(!el)return;const t=s.stream||{};el.textContent=t.at?`${t.live?'Live':'Offline'}${t.game?', category: '+t.game:''}${t.title?', title: '+t.title:''}`:'Not read yet. It checks once a minute when a token is set.'}
function drawCmds(){
  const box=$('cmdList');
  box.innerHTML=CMDS.length?CMDS.map((c,i)=>`<div class="evc" data-i="${i}"><div class="cols">
    <div><label>Command</label><input class="cTrig" value="${esc(c.trigger)}" placeholder="!joke"></div>
    <div><label>It will</label><select class="cMode"><option value="ai"${c.mode!=='fixed'?' selected':''}>Ask the AI</option><option value="fixed"${c.mode==='fixed'?' selected':''}>Say my exact text</option></select></div>
    <div><label>Who can use it</label><select class="cAcc">${ACC.map(([v,t])=>`<option value="${v}"${v===(c.access||'everyone')?' selected':''}>${t}</option>`).join('')}</select></div>
    <div><label>Cooldown (seconds)</label><input class="cCool" type="number" min="0" value="${c.cooldown??30}"></div></div>
    <label>${c.mode==='fixed'?'What it says':'Instruction for the AI'}</label><textarea class="cResp" rows="2" placeholder="${c.mode==='fixed'?'Welcome to the stream, {user}!':'Tell {user} a short, silly joke.'}">${esc(c.response)}</textarea>
    <div class="row" style="margin-top:8px">${chk('cPost'+i,c.postInChat,'Also post the answer in chat')}${chk('cBq'+i,c.bypassQuiet,'Works in quiet mode')}<button class="btn del sm cDel" type="button" style="margin-left:auto">Remove</button></div></div>`).join('')
    :'<p class="hint">No commands yet.</p>';
  box.querySelectorAll('.evc').forEach(el=>{
    const i=+el.dataset.i,c=CMDS[i];
    el.querySelector('.cTrig').oninput=e=>c.trigger=e.target.value.trim();
    el.querySelector('.cMode').onchange=e=>{c.mode=e.target.value;readCmds();drawCmds();saveCmds(true)};
    el.querySelector('.cAcc').onchange=e=>c.access=e.target.value;
    el.querySelector('.cCool').oninput=e=>c.cooldown=Math.max(0,+e.target.value||0);
    el.querySelector('.cResp').oninput=e=>c.response=e.target.value;
    el.querySelector('#cPost'+i).onchange=e=>c.postInChat=e.target.checked;
    el.querySelector('#cBq'+i).onchange=e=>c.bypassQuiet=e.target.checked;
    el.querySelector('.cDel').onclick=()=>{CMDS.splice(i,1);drawCmds();saveCmds(true)};
  });
  if(CMDS.length&&!$('cmdSave')){const r=document.createElement('div');r.className='row';r.innerHTML='<button class="btn" id="cmdSave" type="button">Save commands</button>';box.after(r);r.querySelector('button').onclick=()=>saveCmds(false)}
  if(!CMDS.length){const b=$('cmdSave');if(b)b.parentElement.remove()}
}
const readCmds=()=>{};
async function saveCmds(silent){
  const clean=CMDS.filter(c=>c.trigger&&c.trigger.length>1&&c.response);
  CFG=await post('/api/config',{commands:clean});if(!silent)toast(`Saved ${clean.length} command${clean.length===1?'':'s'}`);
}
async function loadMemory(){
  const j=await fetch('/api/memory').then(r=>r.json()),box=$('mmList');if(!box)return;
  box.innerHTML=j.viewers.length?j.viewers.slice(0,60).map(v=>`<div class="evc" data-k="${esc(v.key)}"><div class="row" style="margin:0"><b>${esc(v.name)}</b><button class="tag mChats" type="button" title="See their chats" style="border:0;cursor:pointer;color:var(--c)">${v.count} chat${v.count===1?'':'s'} - see them</button><span class="hint" style="margin:0">last seen ${ago(v.last)}</span><button class="btn del sm mDel" type="button" style="margin-left:auto">Forget</button></div>
    <label>Notes, one per line</label><textarea class="mNotes" rows="2">${esc((v.notes||[]).join('\n'))}</textarea><div class="row" style="margin-top:6px"><button class="btn alt sm mSave" type="button">Save notes</button></div></div>`).join(''):'<p class="hint">Nobody yet. Turn memory on and chat with it.</p>';
  box.querySelectorAll('.evc').forEach(el=>{
    const key=el.dataset.k;
    el.querySelector('.mChats').onclick=()=>{HF.user=el.querySelector('b').textContent;show('history')};
    el.querySelector('.mSave').onclick=async()=>{await post('/api/memory/save',{key,notes:el.querySelector('.mNotes').value.split('\n')});toast('Saved')};
    el.querySelector('.mDel').onclick=async()=>{await post('/api/memory/delete',{key});loadMemory()};
  });
}

// ---------- System ----------
const RESETS=[
 ['wheels','Wheels','Back to the fun starter wheel. Your own wheels are removed.'],
 ['buttons','Quick buttons','Back to the five starter buttons.'],
 ['commands','Custom commands','Removes all of your commands.'],
 ['rewards','Linked channel point rewards','Unlinks them in Chat Buddy only. The rewards stay on Twitch.'],
 ['popup','Redemption pop-up style','Back to the default look and sound.'],
 ['events','Event reactions','Bits, subs, raids and the rest go back to their defaults.'],
 ['safety','Safety and limits','Blocked words, daily limits and the panic hotkey go back to defaults.'],
 ['layout','Overlay layout','Avatar, bubble, pop-up and wheel return to their default places.'],
 ['personalities','Personalities','Back to the five built-in characters. Your own personalities are removed.'],
 ['memory','Viewer memory','Forgets every viewer and every note.'],
 ['history','Chat log','Clears the list of chats. Saved audio files stay on your PC.'],
 ['audiofiles','Saved audio files','Deletes the sound files that Chat Buddy saved from the chat log.'],
 ['usage','Today\'s usage counters','Sets replies, tokens and voice characters for today back to zero.'],
 ['keys','Keys and tokens','Removes every saved API key, token and password. Useful before sharing this PC.'],
 ['all','Everything (factory reset)','Settings, personalities, memory and log all go back to the start, and the setup guide opens again.']];
async function renderSystem(){
  if($('sysForm').dataset.done&&$('sysForm').contains(document.activeElement)&&document.activeElement.tagName!=='BODY')return;
  const a=CFG.app||{},o=CFG.obs||{};
  $('sysForm').innerHTML=`
  <div class="sheet"><h2>App</h2>
    ${R('Keep running',chk('ap_tray',a.closeToTray,'Closing the window hides Chat Buddy in the tray instead of quitting'),'Use the tray icon to open it again or quit.')}
    ${R('Windows start',chk('ap_login',a.startWithWindows,'Start Chat Buddy when I sign in to Windows'))}
    ${R('Quiet start',chk('ap_min',a.startMinimized,'Start hidden in the tray'),'Only applies when it starts with Windows.')}
    <div class="row"><button class="btn" id="apSave" type="button">Save</button></div></div>
  <div class="sheet"><h2>Reset</h2><p class="lead">Put parts of Chat Buddy back to how they started. Nothing is removed from Twitch. Before anything is reset, a backup file is saved in your Chat Buddy data folder, and you can load it again under Backup and restore.</p>
    <div id="rsList">${RESETS.map(([id,t,d])=>`<div class="rsrow"><div><b>${t}</b><div class="hint" style="margin:0">${d}</div></div><button class="btn del sm" data-r="${id}" type="button">Reset</button></div>`).join('')}</div></div>
  <div class="sheet"><h2>OBS link</h2><p class="lead">Chat Buddy can follow your OBS scenes: switch personality or hide the co-host on a scene. In OBS, open Tools, then WebSocket Server Settings, and turn the server on.</p>
    ${R('Follow OBS scenes',chk('ob_on',o.enabled))}
    ${R('<label for="ob_host">Address and port</label>',`<div class="row" style="margin:0"><input id="ob_host" value="${esc(o.host||'127.0.0.1')}" style="max-width:220px"><input id="ob_port" type="number" value="${o.port||4455}" style="max-width:120px"></div>`)}
    ${R('<label for="ob_pw">Password</label>',`<input id="ob_pw" type="password" autocomplete="off" value="${esc(o.password||'')}">`,'Leave empty if the OBS server has no password.')}
    ${R('Status',`<div id="obStat" class="hint" style="margin:0">Checking...</div><div class="row"><button class="btn alt sm" id="obSave" type="button">Save and connect</button></div>`)}
    <div id="obScenes"></div></div>
  <div class="sheet"><h2>Backup and restore</h2>
    ${R('Back up everything',`<a class="btn alt sm" href="/api/backup" download="chat-buddy-backup.json">Download a backup</a>`,'Settings, personalities with their pictures, sounds, commands and viewer memory in one file. It includes your keys and tokens, so keep it private.')}
    ${R('Restore from a backup',`<input type="file" id="rsFile" accept=".json,application/json"><p class="hint" id="rsSt"></p>`,'This replaces your current settings and personalities.')}</div>
  <div class="sheet"><h2>Updates</h2>
    ${R('This version',`<b id="verNow">${esc((S&&S.version)||'')}</b>`)}
    ${R('<label for="up_url">Update address</label>',`<input id="up_url" value="${esc(a.updateUrl||'')}" placeholder="https://github.com/TheCookiemonsta1986/chat-buddy"><div class="row"><button class="btn alt sm" id="upCheck" type="button">Check for updates</button></div><p class="hint" id="upSt"></p>`,'Leave empty to check the official Chat Buddy page on GitHub (github.com/TheCookiemonsta1986/chat-buddy). You can also paste any GitHub repository address, or a web address that returns {"version":"1.2.0","url":"download link","notes":"what changed"}.')}</div>`;
  $('sysForm').dataset.done='1';
  $('apSave').onclick=()=>saveCfg({app:{closeToTray:$('ap_tray').checked,startWithWindows:$('ap_login').checked,startMinimized:$('ap_min').checked,updateUrl:$('up_url').value.trim()}},'Saved');
  $('obSave').onclick=async()=>{await saveCfg({obs:{enabled:$('ob_on').checked,host:$('ob_host').value.trim()||'127.0.0.1',port:+$('ob_port').value||4455,password:$('ob_pw').value}},'Saved');setTimeout(obsPaint,1200)};
  $('rsFile').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;let b;try{b=JSON.parse(await f.text())}catch{$('rsSt').textContent='That file is not a backup.';return}
    if(!confirm('Replace your current settings and personalities with this backup?'))return;
    const j=await post('/api/restore',b);if(j.error){$('rsSt').textContent=j.error;return}
    toast('Restored. Reloading...');setTimeout(()=>location.reload(),900);
  };
  $('upCheck').onclick=async()=>{
    await saveCfg({app:{updateUrl:$('up_url').value.trim()}});const j=await post('/api/update/check');
    $('upSt').innerHTML=j.error?esc(j.error):j.newer?`Version ${esc(j.latest)} is available.${j.url?` <a href="${esc(j.url)}" target="_blank">Download it</a>`:''}${j.page?` &middot; <a href="${esc(j.page)}" target="_blank">See what changed</a>`:''}${j.notes?'<br>'+esc(j.notes):''}`:`You are up to date (${esc(j.current)}).`;
  };
  obsPaint();
}
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-r]');if(!b||!b.closest('#rsList'))return;
  const id=b.dataset.r,row=RESETS.find(x=>x[0]===id);
  if(!await askConfirm('Reset '+row[1].toLowerCase()+'?',row[2]+' This cannot be undone, but a backup is saved first.','Yes, reset it'))return;
  const r=await post('/api/reset',{what:[id]});
  if(r.error){toast(r.error);return}
  CFG=await fetch('/api/config').then(x=>x.json());S=await fetch('/api/state').then(x=>x.json());
  WH=null;QB=null;drawButtons();if(typeof fillPers==='function')fillPers();
  toast('Reset done'+(r.backup?'. Backup saved.':''));
  if(id==='all')location.reload();
});
async function obsPaint(){
  const el=$('obStat');if(!el)return;
  const j=await fetch('/api/obs').then(r=>r.json()),o=CFG.obs||{};
  el.textContent=!o.enabled?'Off':j.state.ok?`Connected${j.state.scene?'. Current scene: '+j.state.scene:''}`:j.state.msg;
  const box=$('obScenes');
  if(!j.state.ok||!j.scenes.length){box.innerHTML='';return}
  const rules=o.scenes||{};
  box.innerHTML=`<h3>What to do on each scene</h3>`+j.scenes.map((n,i)=>{const r=rules[n]||{};return `<div class="rw" data-n="${esc(n)}"><div class="rwh"><b>${esc(n)}</b></div>
    <select class="obP"><option value="">Leave the personality as it is</option>${persOpts()}</select>${chk('obH'+i,r.hide,'Hide the co-host')}</div>`}).join('')+`<div class="row"><button class="btn" id="obRules" type="button">Save scene rules</button></div>`;
  box.querySelectorAll('.rw').forEach(el2=>{const r=rules[el2.dataset.n]||{};el2.querySelector('.obP').value=r.personality||''});
  $('obRules').onclick=async()=>{
    const scenes={};box.querySelectorAll('.rw').forEach(el2=>{const p=el2.querySelector('.obP').value,h=el2.querySelector('input[type=checkbox]').checked;if(p||h)scenes[el2.dataset.n]={personality:p,hide:h}});
    await saveCfg({obs:{scenes}},'Scene rules saved');
  };
}

// ---------- Personalities: share, expressions ----------
$('expP').onclick=()=>{if(!editId){toast('Save the personality first');return}location.href='/api/personalities/export?ids='+encodeURIComponent(editId)};
(()=>{const b=document.createElement('button');b.className='btn alt sm';b.type='button';b.textContent='Export all';b.onclick=()=>{location.href='/api/personalities/export'};$('expP').after(b)})();
$('impPBtn').onclick=()=>$('impP').click();
$('impP').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  let b;try{b=JSON.parse(await f.text())}catch{toast('That file is not a personality file');return}
  const j=await post('/api/personalities/import',b);
  if(j.error){toast(j.error);return}
  S=await fetch('/api/state').then(r=>r.json());renderList();toast(`Added ${j.added} personalit${j.added===1?'y':'ies'}`);
};
const EXPR=[['blink','Blink (eyes closed)'],['happy','Happy'],['surprised','Surprised'],['sad','Sad'],['angry','Angry']];
let exprOpen=false;
function exprUI(){
  const box=$('exprBox');if(!box||!draft)return;
  const a=draft.avatar,custom=a.idle&&avatarKind(a)==='custom';
  if(!a.idle){box.innerHTML='<p class="hint">The built-in round face blinks and changes its expression by itself.</p>';return}
  if(!custom){box.innerHTML='<p class="hint">Built-in characters have a gentle idle motion. Pick "My own image" to add blink and expression pictures.</p>';return}
  const ex=a.expressions||{};
  box.innerHTML=`<details${exprOpen?' open':''}><summary>Blinking and expressions (optional)</summary>
    <p class="hint">Add a copy of your idle picture with the eyes closed, or with a different face. They swap in on their own: a blink every few seconds, and an expression that fits what it is saying. Use pictures the same size as your idle one so the mouth lines up.</p>
    ${EXPR.map(([k,name])=>`<div class="srow" style="padding:10px 0"><div class="lab">${name}</div><div class="ctl"><div class="av"><img src="${esc(ex[k]||'')}" alt="" style="visibility:${ex[k]?'visible':'hidden'}"><div><input type="file" accept="image/*" data-ex="${k}">${ex[k]?`<button class="btn del sm" data-exdel="${k}" type="button" style="margin-top:6px">Remove</button>`:''}</div></div></div></div>`).join('')}</details>`;
  box.querySelector('details').ontoggle=e=>exprOpen=e.target.open;
  box.querySelectorAll('[data-ex]').forEach(inp=>inp.onchange=()=>{const f=inp.files[0];inp.value='';if(!f)return;const k=inp.dataset.ex;openImageEditor({file:f,name:($('pName').value||'avatar')+'-'+k,onDone:url=>{draft.avatar.expressions=Object.assign({},draft.avatar.expressions,{[k]:url});exprUI()}})});
  box.querySelectorAll('[data-exdel]').forEach(b=>b.onclick=()=>{delete draft.avatar.expressions[b.dataset.exdel];exprUI()});
}


// ---------- Quick buttons ----------
const QV=[['game','Game / category'],['title','Stream title'],['viewers','Viewers now'],['uptime','Time live'],['followers','Followers'],['channel','Your channel'],['random_viewer','Random viewer (giveaway)'],['chatters','Active chatters'],['top_chatter','Most active chatter'],['last_chatter','Latest chatter'],['entries','Giveaway entries'],['time','Time'],['day','Day'],['date','Date']];
const QPRE=[
 ['Greet chat, say we are live playing the game',{icon:'👋',label:'Greet chat',mode:'ai',text:'Greet chat warmly and tell them we are live playing {game}. The stream title is: {title}.',postInChat:true}],
 ['Say the stream title and game',{icon:'📺',label:'Stream title',mode:'say',text:"Today's stream: {title}. We are playing {game}.",postInChat:true}],
 ['Pick a giveaway winner (random chatter)',{icon:'🎁',label:'Pick a winner',mode:'ai',text:'Announce that {random_viewer} has won the giveaway. Congratulate them and ask them to message the streamer.',postInChat:true,pool:'recent'}],
 ['Giveaway winner from people who typed a keyword',{icon:'🎟️',label:'Draw winner',mode:'say',text:'The winner is {random_viewer}! Well done and thank you to all {entries} entries.',postInChat:true,pool:'entries'}],
 ['Shout out the most active chatter',{icon:'🏆',label:'Top chatter',mode:'ai',text:'Give a big shout out to {top_chatter} for being the most active chatter today.',postInChat:true}],
 ['Hype up chat',{icon:'🔥',label:'Hype chat',mode:'ai',text:'Hype up the {chatters} people chatting right now while we play {game}.',postInChat:false}],
 ['Stream stats',{icon:'📊',label:'Stream stats',mode:'say',text:'We have been live for {uptime} with {viewers} watching.',postInChat:false}],
 ['Follow reminder',{icon:'💜',label:'Follow reminder',mode:'ai',text:'Remind chat in a fun way to follow the channel. We are at {followers} followers.',postInChat:true}],
 ['Ask chat a question',{icon:'💬',label:'Ask chat',mode:'ai',text:'Ask chat a fun question related to {game} to get the conversation going.',postInChat:true}]];
let QB=null,qbBusy=false;
const qbList=()=>{if(!QB)QB=JSON.parse(JSON.stringify((CFG&&CFG.buttons)||[]));while(QB.length<5)QB.push({label:'',icon:'',mode:'ai',text:'',postInChat:false,pool:'recent',minutes:30,keyword:'!enter'});return QB.slice(0,5)};
function drawButtons(){
  const row=$('qbRow');if(!row||!CFG)return;
  const b=(CFG.buttons||[]).slice(0,5);while(b.length<5)b.push({});
  row.innerHTML=b.map((x,i)=>(x.text||x.wheel)?`<button class="qbtn" data-i="${i}" type="button" title="${esc(x.text)}"><span class="ic">${esc(x.icon||'⚡')}</span>${esc(x.label||'Button '+(i+1))}</button>`:`<button class="qbtn empty" data-i="${i}" type="button">Empty slot ${i+1}</button>`).join('')+'<button class="btn alt qedit" id="qEditBtn" type="button">Edit buttons</button>';
  row.querySelectorAll('.qbtn').forEach(el=>el.onclick=async()=>{
    const i=+el.dataset.i;if(!(CFG.buttons||[])[i]||!(CFG.buttons[i].text||CFG.buttons[i].wheel)){openQb();return}
    el.classList.add('busy');
    try{const r=await post('/api/button/run',{index:i});
      if(r.error)toast(r.error);else toast(r.warning?r.warning:r.result?`The wheel landed on: ${r.result}`:r.winner?`Picked ${r.winner}`:'Sent to your co-host')}
    catch(e){toast('Could not run the button: '+e.message)}
    el.classList.remove('busy');
  });
  $('qEditBtn').onclick=()=>{const e=$('qbEdit');if(e.style.display==='none')openQb();else e.style.display='none'};
}
function openQb(){QB=null;const e=$('qbEdit');e.style.display='block';drawQb();e.scrollIntoView({block:'nearest',behavior:'smooth'})}
function drawQb(){
  const e=$('qbEdit'),L=qbList();
  e.innerHTML=`<h2>Your quick buttons</h2><p class="lead">Each button tells your co-host what to say. Pick a ready-made idea or write your own. Click a tag to put live data into your text, such as the game you are playing.</p>
  <div id="qbRows">${L.map((b,i)=>`<div class="qrow" data-i="${i}">
    <div class="qhead"><div><label>Icon</label><input data-f="icon" value="${esc(b.icon||'')}" maxlength="4" placeholder="⚡"></div>
      <div><label>Name on button</label><input data-f="label" value="${esc(b.label||'')}" maxlength="22" placeholder="Button ${i+1}"></div>
      <div><label>Start from an idea</label><select data-f="preset"><option value="">Choose...</option>${QPRE.map((p,k)=>`<option value="${k}">${esc(p[0])}</option>`).join('')}</select></div>
      <div><label>The co-host will</label><select data-f="mode"><option value="ai"${b.mode!=='say'?' selected':''}>Say it in its own words (AI)</option><option value="say"${b.mode==='say'?' selected':''}>Say my exact text</option></select></div></div>
    <div class="row" style="margin:8px 0 0"><label style="margin:0">Or spin a wheel instead:</label><select data-f="wheel" style="width:auto;min-width:200px"><option value="">No, send the text below</option>${((CFG&&CFG.wheels)||[]).map(w=>`<option value="${esc(w.id)}"${b.wheel===w.id?' selected':''}>${esc(w.name)}</option>`).join('')}</select></div>
    <label>${b.mode==='say'?'What it says':'Instruction for the AI'}</label>
    <textarea data-f="text" rows="2" placeholder="Greet chat and say we are live playing {game}.">${esc(b.text||'')}</textarea>
    <div class="qvars">${QV.map(([k,t])=>`<button type="button" data-var="${k}">{${k}}<small>${esc(t)}</small></button>`).join('')}</div>
    <div class="row" style="margin-top:6px">${chk('qpost'+i,b.postInChat,'Also write it in Twitch chat')}
      <span class="hint" style="margin:0 0 0 auto">Giveaway pool:</span>
      <select data-f="pool" style="width:auto"><option value="recent"${b.pool!=='entries'?' selected':''}>Anyone who chatted recently</option><option value="entries"${b.pool==='entries'?' selected':''}>Only people who typed a keyword</option></select>
      ${b.pool==='entries'?`<input data-f="keyword" value="${esc(b.keyword||'!enter')}" style="width:110px" title="Keyword viewers type to enter">`:`<input data-f="minutes" type="number" min="1" value="${b.minutes||30}" style="width:84px" title="Minutes">`}
      <span class="hint" style="margin:0">${b.pool==='entries'?'':'minutes'}</span>
      <button class="btn alt sm" data-a="live" type="button">Show live data</button><button class="btn alt sm" data-a="reset" type="button">Reset giveaway</button></div>
    <div class="qlive" data-live></div></div>`).join('')}</div>
  <div class="row" style="margin-top:14px"><button class="btn" id="qbSave" type="button">Save buttons</button><button class="btn alt" id="qbClose" type="button">Close</button></div>`;
  let focus=null;
  e.querySelectorAll('.qrow').forEach(r=>{
    const i=+r.dataset.i,b=L[i];
    r.querySelectorAll('[data-f]').forEach(f=>{
      f.onfocus=()=>{if(f.dataset.f==='text')focus=f};
      f.onchange=f.oninput=()=>{
        const k=f.dataset.f;
        if(k==='preset'){if(f.value==='')return;Object.assign(b,{pool:'recent',minutes:30,keyword:'!enter'},QPRE[+f.value][1]);drawQb();return}
        b[k]=k==='minutes'?Math.max(1,+f.value||30):f.value;
        if(k==='mode'||k==='pool')drawQb();
      };
    });
    r.querySelector('#qpost'+i).onchange=ev=>b.postInChat=ev.target.checked;
    r.querySelectorAll('.qvars button').forEach(v=>v.onclick=()=>{const t=r.querySelector('[data-f=text]'),s=t.selectionStart??t.value.length,en=t.selectionEnd??s,tag='{'+v.dataset.var+'}';t.value=t.value.slice(0,s)+tag+t.value.slice(en);b.text=t.value;t.focus();t.selectionStart=t.selectionEnd=s+tag.length});
    r.querySelector('[data-a=live]').onclick=async()=>{
      const o=r.querySelector('[data-live]');o.textContent='Reading...';
      const j=await post('/api/button/data',{index:i}).catch(x=>({error:x.message}));
      const d=j.data||{};o.textContent=j.error&&!d.game&&!d.title?'Could not read your stream: '+j.error:`Game: ${d.game||'-'}  |  Title: ${d.title||'-'}  |  Viewers: ${d.viewers}  |  Live for: ${d.uptime}  |  Followers: ${d.followers||'needs permission'}  |  Chatters now: ${d.chatters}  |  Giveaway pool: ${d.pool}  |  Entries: ${d.entries}`};
    r.querySelector('[data-a=reset]').onclick=async()=>{await post('/api/button/clear',{index:i});toast('Entries and past winners cleared for this button')};
  });
  $('qbClose').onclick=()=>e.style.display='none';
  $('qbSave').onclick=async()=>{const clean=qbList().map(b=>(b.text&&b.text.trim())||b.wheel?b:{label:'',icon:'',mode:'ai',text:'',postInChat:false,pool:'recent',minutes:30,keyword:'!enter',wheel:''});CFG=await post('/api/config',{buttons:clean});QB=null;drawButtons();e.style.display='none';toast('Buttons saved')};
}


// ---------- Theme ----------
const THEMES=[['dark','Dark'],['light','Light'],['system','Auto']];
function applyTheme(t){
  const dark=t==='system'?!matchMedia('(prefers-color-scheme: light)').matches:t!=='light';
  document.documentElement.dataset.theme=dark?'dark':'light';
  try{localStorage.setItem('cbTheme',t)}catch{}
  const b=$('themeBtn');if(b){const n=THEMES.find(x=>x[0]===t)||THEMES[0];b.textContent=t==='light'?'☀️':t==='system'?'🌓':'🌙';b.title='Theme: '+n[1]+'. Click to change.'}
}
let themeSeen=false;
function themeInit(){
  const t=((CFG&&CFG.app)||{}).theme||'dark';
  if(!themeSeen){themeSeen=true;applyTheme(t);$('themeBtn').onclick=async()=>{const cur=((CFG&&CFG.app)||{}).theme||'dark',nx=THEMES[(THEMES.findIndex(x=>x[0]===cur)+1)%3][0];applyTheme(nx);CFG=await post('/api/config',{app:{theme:nx}});toast('Theme: '+THEMES.find(x=>x[0]===nx)[1])};
    matchMedia('(prefers-color-scheme: light)').addEventListener&&matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{if(((CFG||{}).app||{}).theme==='system')applyTheme('system')})}
}

// ---------- Wheel ----------
const WPAL=['#e5484d','#f5a524','#3ddc97','#4da3ff','#8b5cf6','#ef6c9a','#22c3c3','#d4d94a'];
let WH=null;
const wheelAccess=[['everyone','Everyone'],['subs','Subscribers and above'],['vips','VIPs and above'],['mods','Moderators and above'],['broadcaster','Only me']];
function wheelPct(w){const t=w.segments.reduce((a,s)=>a+(+s.weight>0?+s.weight:0),0)||1;return s=>+s.weight>0?Math.round(+s.weight/t*1000)/10:0}
async function renderWheel(){
  if(!CFG)return;
  if(!WH)WH=JSON.parse(JSON.stringify(CFG.wheels||[]));
  const pers=Object.entries((S&&S.personalities)||{});
  $('wheelForm').innerHTML=`<div class="sheet"><h2>Wheels</h2><p class="lead">Make a wheel of results and set how likely each one is. When it lands, your co-host reacts. You can spin it from the Spin button here, from a quick button on the Console, or let a viewer type its chat command. Turn off "Show the wheel" to skip the picture and only announce the result.</p>
  <div class="row"><button class="btn" id="whAdd" type="button">Add a wheel</button><button class="btn alt" id="whSave" type="button">Save wheels</button><span class="hint" id="whState" style="margin:0">Changes save automatically</span></div></div>`+
  (WH.length?WH.map((w,i)=>{const pc=wheelPct(w);return `<div class="wcard" data-i="${i}">
   <h2><span>${esc(w.icon||'🎡')}</span><span>${esc(w.name||'Wheel')}</span><button class="btn sm" data-a="spin" type="button" style="margin-left:auto">Spin now</button><button class="btn del sm" data-a="del" type="button">Remove</button></h2>
   <div class="cols"><div><label>Name</label><input data-f="name" value="${esc(w.name)}"></div><div><label>Icon</label><input data-f="icon" value="${esc(w.icon||'')}" maxlength="4"></div>
    <div><label>Personality that reacts</label><select data-f="personality"><option value="">Whichever is active</option>${pers.map(([id,p])=>`<option value="${esc(id)}"${w.personality===id?' selected':''}>${esc(p.name)}</option>`).join('')}</select></div>
    <div><label>The co-host will</label><select data-f="mode"><option value="ai"${w.mode!=='say'?' selected':''}>React in its own words (AI)</option><option value="say"${w.mode==='say'?' selected':''}>Say my exact text</option></select></div></div>
   <label>${w.mode==='say'?'What it says':'Instruction for the AI'} <span class="hint" style="display:inline">Chat Buddy already tells the AI which result it landed on and says the result out loud first. Use {result}, {user}, {wheel} and {chance} if you need them. A result can have its own text below.</span></label>
   <textarea data-f="text" rows="2" placeholder="Chat made the streamer do this: {result}. React to it.">${esc(w.text||'')}</textarea>
   <h3 style="margin:16px 0 0;font-size:16px">Results and chances</h3>
   <div class="wbar">${w.segments.map((s,k)=>+s.weight>0?`<i style="width:${pc(s)}%;background:${esc(s.color||WPAL[k%WPAL.length])}"></i>`:'').join('')}</div>
   <p class="hint" style="margin:0 0 6px">Higher number = more likely. The percentage is worked out for you, so the numbers do not have to add up to 100. Set 0 to switch a result off.</p>
   ${w.segments.map((s,k)=>`<div class="wseg" data-k="${k}"><input type="color" data-s="color" value="${/^#[0-9a-f]{6}$/i.test(s.color||'')?s.color:WPAL[k%WPAL.length]}" title="Colour"><input data-s="label" value="${esc(s.label)}" placeholder="Result, for example Eat ghost pepper sauce"><input data-s="weight" type="number" min="0" step="any" value="${s.weight}" title="Chance"><span class="pct">${pc(s)}%</span><input class="wt" data-s="text" value="${esc(s.text||'')}" placeholder="Own instruction for this result (optional)"><button class="btn del sm" data-a="rseg" type="button" title="Remove this result">✕</button></div>`).join('')}
   <div class="row"><button class="btn alt sm" data-a="aseg" type="button">Add a result</button><button class="btn alt sm" data-a="even" type="button">Make all chances equal</button></div>
   <h3 style="margin:16px 0 0;font-size:16px">Show on stream</h3>
   <p class="hint" style="margin:0">Place and resize the wheel on the Overlay layout page.</p>
   <div class="row" style="margin-top:4px">${chk('whShow'+i,w.showWheel!==false,'Show the wheel in OBS')}${chk('whAnn'+i,w.announce!==false,'Announce the result in Twitch chat in bold capitals')}${chk('whPost'+i,w.postInChat,'Also write the reply in Twitch chat')}</div>
   <div class="cols"><div><label>Spin time (seconds)</label><input data-f="spinSeconds" type="number" min="2" max="20" value="${w.spinSeconds||6}"></div><div><label>Show the result for (seconds)</label><input data-f="holdSeconds" type="number" min="1" max="20" value="${w.holdSeconds||4}"></div>
    </div>
   <h3 style="margin:16px 0 0;font-size:16px">Chat command</h3>
   <div class="cols"><div><label>Command (leave empty for none)</label><input data-f="command" value="${esc(w.command||'')}" placeholder="!spin"></div><div><label>Who can use it</label><select data-f="access">${wheelAccess.map(([v,t])=>`<option value="${v}"${v===(w.access||'mods')?' selected':''}>${t}</option>`).join('')}</select></div><div><label>Cooldown (seconds)</label><input data-f="cooldown" type="number" min="0" value="${w.cooldown??60}"></div></div>
  </div>`}).join(''):'<p class="hint" style="margin-top:18px">No wheels yet. Click Add a wheel.</p>');
  $('whAdd').onclick=()=>{WH.push({id:'w'+Date.now().toString(36),name:'New wheel',icon:'🎡',showWheel:true,personality:'',mode:'ai',postInChat:false,text:'React to it in character in one or two short sentences.',announce:true,command:'',access:'mods',cooldown:60,spinSeconds:6,holdSeconds:4,x:30,y:10,size:40,segments:[{label:'Result one',weight:50,color:WPAL[0],text:''},{label:'Result two',weight:50,color:WPAL[1],text:''}]});whDirty();renderWheel()};
  $('whSave').onclick=saveWheels;
  document.querySelectorAll('#wheelForm .wcard').forEach(card=>{
    const i=+card.dataset.i,w=WH[i];
    card.querySelectorAll('[data-f]').forEach(f=>f.onchange=f.oninput=()=>{const k=f.dataset.f,num=['spinSeconds','holdSeconds','x','y','size','cooldown'];w[k]=num.includes(k)?(+f.value||0):f.value;whDirty();if(k==='mode')renderWheel()});
    card.querySelector('#whShow'+i).onchange=e=>{w.showWheel=e.target.checked;whDirty()};
    card.querySelector('#whAnn'+i).onchange=e=>{w.announce=e.target.checked;whDirty()};
    card.querySelector('#whPost'+i).onchange=e=>{w.postInChat=e.target.checked;whDirty()};
    card.querySelectorAll('.wseg').forEach(r=>{const k=+r.dataset.k,s=w.segments[k];
      r.querySelectorAll('[data-s]').forEach(f=>{f.oninput=()=>{s[f.dataset.s]=f.dataset.s==='weight'?(+f.value>=0?+f.value:0):f.value;if(f.dataset.s==='weight')refreshPct(card,w);whDirty()};f.onchange=()=>{if(f.dataset.s==='color')renderWheel()}});
      r.querySelector('[data-a=rseg]').onclick=()=>{w.segments.splice(k,1);whDirty();renderWheel()}});
    card.querySelector('[data-a=aseg]').onclick=()=>{w.segments.push({label:'',weight:10,color:WPAL[w.segments.length%WPAL.length],text:''});whDirty();renderWheel()};
    card.querySelector('[data-a=even]').onclick=()=>{w.segments.forEach(s=>s.weight=10);whDirty();renderWheel()};
    card.querySelector('[data-a=del]').onclick=()=>{if(confirm('Remove this wheel?')){WH.splice(i,1);whDirty();renderWheel()}};
    card.querySelector('[data-a=spin]').onclick=async()=>{await saveWheels(true);const r=await post('/api/wheel/spin',{id:w.id});toast(r.error||r.warning||`Spinning... it will land on: ${r.result}`)};
  });
}
function refreshPct(card,w){const pc=wheelPct(w);card.querySelectorAll('.wseg').forEach((r,k)=>r.querySelector('.pct').textContent=pc(w.segments[k])+'%');card.querySelector('.wbar').innerHTML=w.segments.map((s,k)=>+s.weight>0?`<i style="width:${pc(s)}%;background:${esc(s.color||WPAL[k%WPAL.length])}"></i>`:'').join('')}
let whTimer=null;const whDirty=()=>{clearTimeout(whTimer);const s=$('whState');if(s)s.textContent='Saving...';whTimer=setTimeout(()=>saveWheels(true),600)};
async function saveWheels(silent){clearTimeout(whTimer);
  const clean=WH.map(w=>({...w,name:(w.name||'Wheel').trim(),command:String(w.command||'').trim(),segments:w.segments.filter(s=>String(s.label||'').trim())}));
  try{CFG=await post('/api/config',{wheels:clean})}catch(err){const s=$('whState');if(s)s.textContent='Could not save: '+err.message;return}
  const s=$('whState');if(s)s.textContent='All changes saved';if(!silent)toast('Wheels saved');
  if(window.drawButtons)drawButtons();
}


// ---------- History ----------
const HF={user:'',q:'',kind:'',off:0};
const KINDS=[['','Everything'],['chat','Chat messages'],['random','Random replies'],['command','Commands'],['reward','Channel points'],['event','Events'],['wheel','Wheel'],['button','Buttons'],['mic','Microphone'],['discord','Discord']];
const kindName=k=>(KINDS.find(x=>x[0]===k)||[0,k])[1];
async function renderHistory(append){
  const box=$('histForm');if(!box||!CFG)return;
  const A=(CFG.audio||{}),sv=A.save||{};
  const qs=`user=${encodeURIComponent(HF.user)}&q=${encodeURIComponent(HF.q)}&kind=${HF.kind}&limit=40&offset=${HF.off}`;
  const j=await fetch('/api/history?'+qs).then(r=>r.json());
  if(!append){
    box.innerHTML=`<div class="sheet"><h2>Save the audio to my PC</h2>
      <p class="lead">Every spoken reply can be saved as a sound file in a folder you choose. The History list below links to each file so you can play it, replay it on stream, or find it in Explorer. The Windows voice is spoken live by the app, so it cannot be saved. Pick another voice if you want files.</p>
      ${R('Save audio',chk('hs_on',sv.enabled,'Save every spoken reply to my PC'))}
      ${R('<label for="hs_dir">Folder</label>',`<div class="row" style="margin:0"><input id="hs_dir" value="${esc(sv.dir||'')}" placeholder="${esc(j.dir)}" style="flex:1;min-width:220px"><button class="btn alt sm" id="hs_pick" type="button">Choose folder</button><button class="btn alt sm" id="hs_open" type="button">Open folder</button></div>`,'Leave empty to use the default folder shown above.')}
      ${R('Chat log',chk('hs_log',(CFG.history||{}).enabled!==false,'Keep a log of what the co-host says'))}</div>
    <div class="sheet"><h2>Chat log</h2>
      <div class="row" style="margin:6px 0"><input id="hf_q" placeholder="Search words" value="${esc(HF.q)}" style="flex:1;min-width:160px"><input id="hf_u" placeholder="Viewer name" value="${esc(HF.user)}" style="width:170px"><select id="hf_k" style="width:auto">${KINDS.map(([v,t])=>`<option value="${v}"${v===HF.kind?' selected':''}>${t}</option>`).join('')}</select><button class="btn alt sm" id="hf_clear" type="button">Clear filters</button></div>
      <p class="hint" id="hf_n"></p><div id="hf_list"></div><div class="row"><button class="btn alt" id="hf_more" type="button" style="display:none">Show more</button><button class="btn del sm" id="hf_del" type="button" style="margin-left:auto">Delete the whole log</button></div></div>`;
    const saveA=async()=>{CFG=await post('/api/config',{audio:{save:{enabled:$('hs_on').checked,dir:$('hs_dir').value.trim()}},history:{enabled:$('hs_log').checked}});toast('Saved')};
    $('hs_on').onchange=$('hs_log').onchange=saveA;$('hs_dir').onchange=saveA;
    $('hs_pick').onclick=async()=>{const r=await post('/api/folder/pick');if(r.error){toast(r.error);return}if(r.path){$('hs_dir').value=r.path;saveA()}};
    $('hs_open').onclick=async()=>{const r=await post('/api/folder/open');toast(j.electron?'Opened the folder':'Folder: '+r.path)};
    let tm=null;const go=()=>{clearTimeout(tm);tm=setTimeout(()=>{HF.q=$('hf_q').value;HF.user=$('hf_u').value.trim();HF.kind=$('hf_k').value;HF.off=0;renderHistory()},300)};
    $('hf_q').oninput=$('hf_u').oninput=go;$('hf_k').onchange=go;
    $('hf_clear').onclick=()=>{HF.q=HF.user=HF.kind='';HF.off=0;renderHistory()};
    $('hf_more').onclick=()=>{HF.off+=40;renderHistory(true)};
    $('hf_del').onclick=async()=>{if(await askConfirm('Delete the whole chat log?','This removes the list of chats. Saved audio files stay on your PC.','Delete the log')){await post('/api/history/delete',{all:true});HF.off=0;renderHistory()}};
  }
  $('hf_n').textContent=j.total?`${j.total} chat${j.total===1?'':'s'}${HF.user?' from '+HF.user:''}`:'Nothing here yet. Replies appear as soon as your co-host speaks.';
  const html=j.items.map(r=>`<div class="evc hrow" data-id="${r.id}" data-ts="${r.ts}">
    <div class="row" style="margin:0;gap:8px"><b>${esc(r.who)}</b><span class="tag">${esc(kindName(r.kind))}</span><span class="hint" style="margin:0">${new Date(r.ts).toLocaleString()} - ${esc(r.personality||'')}</span></div>
    ${r.asked&&['chat','random','command','reward','mic','discord'].includes(r.kind)?`<div class="hint" style="margin:4px 0 0">They said: ${esc(r.asked)}</div>`:r.label?`<div class="hint" style="margin:4px 0 0">${esc(r.label)}</div>`:''}
    <div style="margin:4px 0 8px">${esc(r.reply)}</div>
    <div class="row" style="margin:0;gap:6px">${r.hasFile?'<button class="btn alt sm hPlay" type="button">Play here</button>':''}<button class="btn alt sm hRe" type="button">Replay on stream</button>${r.hasFile?'<button class="btn alt sm hShow" type="button">Show file</button>':''}<button class="btn alt sm hCopy" type="button">Copy text</button><button class="btn del sm hDel" type="button" style="margin-left:auto">Delete</button></div>
    <div class="hint" style="margin:4px 0 0;word-break:break-all">${r.hasFile?'Audio: '+esc(r.file):r.file?'Audio file was moved or deleted: '+esc(r.file):(j.saveOn?'No audio was saved for this one.':'No audio saved. Turn on Save audio above.')}</div></div>`).join('');
  const lst=$('hf_list');lst.insertAdjacentHTML('beforeend',html);
  if(!append&&!j.items.length)lst.innerHTML='';
  $('hf_more').style.display=HF.off+40<j.total?'':'none';
  lst.querySelectorAll('.hrow:not([data-b])').forEach(row=>{
    row.dataset.b='1';const id=+row.dataset.id,ts=+row.dataset.ts,it=j.items.find(x=>x.id===id&&x.ts===ts);
    const pl=row.querySelector('.hPlay');if(pl)pl.onclick=()=>{try{window._ha&&window._ha.pause()}catch{}const a=window._ha=new Audio(`/api/history/audio?id=${id}&ts=${ts}`);a.volume=appVol();a.play().catch(()=>toast('Could not play the file'))};
    row.querySelector('.hRe').onclick=async()=>{const r=await post('/api/history/replay',{id,ts});toast(r.error||(r.fromFile?'Replaying the saved audio':'Replaying with a fresh voice (no file was saved)'))};
    const sh=row.querySelector('.hShow');if(sh)sh.onclick=async()=>{const r=await post('/api/history/show',{id,ts});toast(r.error||(r.shown?'Opened in Explorer':'File: '+r.path))};
    row.querySelector('.hCopy').onclick=()=>{navigator.clipboard.writeText(it.reply).then(()=>toast('Copied'),()=>toast('Could not copy'))};
    row.querySelector('.hDel').onclick=async()=>{await post('/api/history/delete',{id,ts});row.remove()};
  });
}

// ---------- Confirm dialog ----------
function askConfirm(title,text,yes){
  return new Promise(res=>{
    const d=document.createElement('div');d.className='cfm';d.innerHTML=`<div class="cfmbox" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn alt" data-n type="button">Cancel</button><button class="btn del" data-y type="button">${esc(yes||'Yes')}</button></div></div>`;
    document.body.appendChild(d);const done=v=>{d.remove();res(v)};
    d.querySelector('[data-n]').onclick=()=>done(false);d.querySelector('[data-y]').onclick=()=>done(true);d.onclick=e=>{if(e.target===d)done(false)};
    d.querySelector('[data-n]').focus();
  });
}

// ---- About page ----
const ABOUT={github:'https://github.com/TheCookiemonsta1986/chat-buddy',twitch:'https://www.twitch.tv/thecookiemonsta',tip:'https://streamelements.com/thecookiemonsta/tip'};
function renderAbout(){
  $('aboutForm').innerHTML=`
  <div class="sheet aboutbox"><h2>Chat Buddy</h2>
    <p class="aboutver">Version <b>${esc((S&&S.version)||'')}</b></p>
    <p class="aboutfree"><b>This software is free.</b> I made Chat Buddy for streamers to use, and it will stay free. If you enjoy it and want to say thanks, a tip is always appreciated, but never expected.</p>
    <div class="row aboutlinks">
      <a class="btn" href="${ABOUT.tip}" target="_blank" rel="noopener">Leave a tip</a>
      <a class="btn alt" href="${ABOUT.twitch}" target="_blank" rel="noopener">Watch on Twitch</a>
      <a class="btn alt" href="${ABOUT.github}" target="_blank" rel="noopener">View on GitHub</a>
    </div>
    <p class="hint">Made by <b>thecookiemonsta</b> &middot; <a href="${ABOUT.twitch}" target="_blank" rel="noopener">twitch.tv/thecookiemonsta</a></p>
    <div class="row"><button class="btn alt sm" id="abCheck" type="button">Check for updates</button></div><p class="hint" id="abSt"></p>
  </div>`;
  $('abCheck').onclick=async()=>{
    $('abSt').textContent='Checking...';const j=await post('/api/update/check');
    $('abSt').innerHTML=j.error?esc(j.error):j.newer?`Version ${esc(j.latest)} is available.${j.url?` <a href="${esc(j.url)}" target="_blank" rel="noopener">Download it</a>`:''}${j.page?` &middot; <a href="${esc(j.page)}" target="_blank" rel="noopener">See what changed</a>`:''}`:`You are up to date (${esc(j.current)}).`;
  };
}
