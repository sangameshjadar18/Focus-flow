"use strict";
document.addEventListener("DOMContentLoaded",()=>{
 const $=id=>document.getElementById(id), read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}, write=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 // Every student's tasks, topics, timer and statistics are stored under their own mobile-number key.
 const activeSession=(()=>{try{return JSON.parse(localStorage.getItem('focusflow-local-session')||'null')}catch{return null}})();
 const studentKey=activeSession?.mobile || 'guest';
 const scopedKey=k=>`${k}::${studentKey}`;
 let tasks=read(scopedKey('ff-tasks'),[]),topics=read(scopedKey('ff-topics'),[]),sessions=Number(localStorage.getItem(scopedKey('ff-sessions'))||0),minutes=Number(localStorage.getItem(scopedKey('ff-minutes'))||0),filter='all',timer=null;
 const save=()=>{write(scopedKey('ff-tasks'),tasks);write(scopedKey('ff-topics'),topics);localStorage.setItem(scopedKey('ff-sessions'),sessions);localStorage.setItem(scopedKey('ff-minutes'),minutes)};
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const SOUND_EFFECTS_KEY=scopedKey('ff-sound-effects'), TIMER_SOUND_KEY=scopedKey('ff-timer-sound');
 let sharedAudioContext=null;
 function getAudioContext(){
   const AudioCtx=window.AudioContext||window.webkitAudioContext;
   if(!AudioCtx)return null;
   if(!sharedAudioContext)sharedAudioContext=new AudioCtx();
   return sharedAudioContext;
 }
 function unlockAudio(){
   try{
     const ctx=getAudioContext();
     if(ctx&&ctx.state==='suspended')return ctx.resume();
   }catch(e){}
   return Promise.resolve();
 }
 // Browsers require a user gesture before Web Audio can play.
 document.addEventListener('pointerdown',()=>{unlockAudio()},{once:true});
 document.addEventListener('keydown',()=>{unlockAudio()},{once:true});
 function playTone(kind='click'){
   try{
     const enabled=kind==='alarm'?localStorage.getItem(TIMER_SOUND_KEY)!=='off':localStorage.getItem(SOUND_EFFECTS_KEY)==='on';
     if(!enabled)return;
     const ctx=getAudioContext();if(!ctx)return;
     const play=()=>{
       const notes=kind==='alarm'?[660,880,660,880,990]:[520];
       notes.forEach((hz,i)=>{
         const osc=ctx.createOscillator(),gain=ctx.createGain(),startAt=ctx.currentTime+i*(kind==='alarm'?.24:.16);
         osc.type='sine';osc.frequency.value=hz;
         gain.gain.setValueAtTime(0.0001,startAt);
         gain.gain.exponentialRampToValueAtTime(kind==='alarm'?.18:.05,startAt+.025);
         gain.gain.exponentialRampToValueAtTime(.0001,startAt+(kind==='alarm'?.19:.13));
         osc.connect(gain);gain.connect(ctx.destination);osc.start(startAt);osc.stop(startAt+(kind==='alarm'?.20:.14));
       });
     };
     if(ctx.state==='suspended')ctx.resume().then(play).catch(()=>{});
     else play();
   }catch(e){/* Audio is optional; the app continues silently if blocked. */}
 }
 function toast(msg){playTone('click');let n=$('toast');if(!n){n=document.createElement('div');n.id='toast';n.style.cssText='position:fixed;right:20px;bottom:20px;background:#635bff;color:#fff;padding:14px 20px;border-radius:10px;z-index:99';document.body.append(n)}n.textContent=msg;n.hidden=false;clearTimeout(n.hide);n.hide=setTimeout(()=>n.hidden=true,2500)}
 // Confirmation helper: data is deleted only after the user confirms.
 function confirmBeforeDelete(message){return window.confirm(message)}
 const completed=()=>tasks.filter(t=>t.completed).length, percent=()=>tasks.length?Math.round(completed()/tasks.length*100):0;
 function renderTaskList(){const el=$('task-list');if(!el)return;const arr=tasks.filter(t=>filter==='all'||(filter==='completed'?t.completed:!t.completed));el.innerHTML=arr.length?arr.map(t=>`<div class="task-item ${t.completed?'completed':''}"><input type="checkbox" data-action="toggle-task" data-id="${t.id}" ${t.completed?'checked':''}><div class="task-info"><strong>${esc(t.name)}</strong><small>${t.date?'Deadline: '+esc(t.date):'No deadline'}</small></div><span class="priority ${t.priority}">${t.priority}</span><div class="task-actions"><button data-action="edit-task" data-id="${t.id}">✏️</button><button data-action="delete-task" data-id="${t.id}">🗑️</button></div></div>`).join(''):'<p class="empty-message">No tasks here yet. Add a task above.</p>'}
 function renderTopics(){const el=$('syllabus-list');if(!el)return;if(!topics.length){el.innerHTML='<p class="empty-message">Add your first subject and topic.</p>';return}el.innerHTML=[...new Set(topics.map(t=>t.subject))].map(s=>{const a=topics.filter(t=>t.subject===s),done=a.filter(t=>t.completed).length,p=Math.round(done/a.length*100);return `<div class="content-card"><h3>${esc(s)}</h3><p class="muted">${done} of ${a.length} topics completed (${p}%)</p><div class="topic-progress"><div style="width:${p}%"></div></div>${a.map(t=>`<div class="topic-item"><label><input type="checkbox" data-action="toggle-topic" data-id="${t.id}" ${t.completed?'checked':''}> ${esc(t.topic)}</label><button class="secondary-btn" data-action="delete-topic" data-id="${t.id}">Delete</button></div>`).join('')}</div>`}).join('')}
 function update(){document.querySelectorAll('[data-stat="tasks"]').forEach(e=>e.textContent=completed());document.querySelectorAll('[data-stat="pending"]').forEach(e=>e.textContent=tasks.filter(t=>!t.completed).length);document.querySelectorAll('[data-stat="sessions"]').forEach(e=>e.textContent=sessions);document.querySelectorAll('[data-stat="minutes"]').forEach(e=>e.textContent=minutes);document.querySelectorAll('[data-stat="productivity"]').forEach(e=>e.textContent=percent()+'%');document.querySelectorAll('[data-stat="topics"]').forEach(e=>e.textContent=topics.filter(t=>t.completed).length);const p=$('dashboard-progress');if(p){p.style.background=`conic-gradient(#635bff ${percent()*3.6}deg,#ededf5 0deg)`;$('progress-percentage').textContent=percent()+'%'}const dash=$('dashboard-tasks');if(dash){const a=tasks.filter(t=>!t.completed).slice(0,5);dash.innerHTML=a.length?a.map(t=>`<div class="task-item"><div class="task-info"><strong>${esc(t.name)}</strong><small>${t.priority} Priority</small></div><span class="priority ${t.priority}">${t.priority}</span></div>`).join(''):'<p class="empty-message">No pending tasks. Great job!</p>'}const fallback=$('chart-fallback');if(fallback)fallback.textContent=`You have completed ${sessions} focus sessions and studied ${minutes} minutes in total.`}
 const taskForm=$('task-form');if(taskForm)taskForm.addEventListener('submit',e=>{e.preventDefault();const name=$('task-input').value.trim();if(!name)return;tasks.push({id:Date.now().toString(),name,priority:$('task-priority').value,date:$('task-date').value,completed:false});save();taskForm.reset();renderTaskList();update();toast('Task added!')});
 const taskList=$('task-list');if(taskList)taskList.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const t=tasks.find(x=>x.id===b.dataset.id);if(!t)return;if(b.dataset.action==='toggle-task')t.completed=b.checked;if(b.dataset.action==='delete-task'){if(!confirmBeforeDelete('Are you sure you want to delete this task?'))return;tasks=tasks.filter(x=>x.id!==t.id)}if(b.dataset.action==='edit-task'){const v=prompt('Update task:',t.name);if(v&&v.trim())t.name=v.trim()}save();renderTaskList();update()});
 document.querySelectorAll('.filter-btn').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.filter-btn').forEach(x=>x.classList.remove('active'));b.classList.add('active');filter=b.dataset.filter;renderTaskList()}));
 const sf=$('subject-form');if(sf)sf.addEventListener('submit',e=>{e.preventDefault();const subject=$('subject-input').value.trim(),topic=$('topic-input').value.trim();if(!subject||!topic)return;topics.push({id:Date.now().toString(),subject,topic,completed:false});save();sf.reset();renderTopics();update();toast('Topic added!')});
 const sl=$('syllabus-list');if(sl)sl.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b)return;const t=topics.find(x=>x.id===b.dataset.id);if(!t)return;if(b.dataset.action==='toggle-topic')t.completed=b.checked;if(b.dataset.action==='delete-topic'){if(!confirmBeforeDelete('Are you sure you want to delete this topic?'))return;topics=topics.filter(x=>x.id!==t.id)}save();renderTopics();update()});
 // Pomodoro timer - focus, short break and long break persist across pages.
 const defaults={focus:25,short:5,long:15};
 const inputs={focus:$('focus-duration'),short:$('short-duration'),long:$('long-duration')};
 function dur(k){const value=Number(inputs[k]?.value);return value>0?value:defaults[k]}
 const TIMER_KEY=scopedKey('ff-timer-state');
 const initialTimer=read(TIMER_KEY,{mode:'focus',remaining:1500,running:false,endsAt:null});
 let mode=['focus','short','long'].includes(initialTimer.mode)?initialTimer.mode:'focus';
 let timerState={
   mode,
   remaining:Number(initialTimer.remaining)>0?Number(initialTimer.remaining):dur(mode)*60,
   running:!!initialTimer.running,
   endsAt:Number(initialTimer.endsAt)||null,
   startedAt:Number(initialTimer.startedAt)||null,
   durationSeconds:Number(initialTimer.durationSeconds)||Number(initialTimer.remaining)||dur(mode)*60,
   focusDuration:Number(initialTimer.focusDuration)||dur('focus')
 };
 let remaining=timerState.remaining;
 function persistTimer(){write(TIMER_KEY,timerState)}
 function stopHeartbeat(){if(timer){clearInterval(timer);timer=null}}
 function show(){
   if(timerState.running&&timerState.endsAt){
     remaining=Math.max(0,Math.ceil((timerState.endsAt-Date.now())/1000));
   }
   timerState.remaining=remaining;
   const display=$('timer-display');
   if(display)display.textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');
   document.querySelectorAll('[data-live-timer]').forEach(el=>{
     el.textContent=timerState.running
       ? `${mode==='focus'?'Focus':mode==='short'?'Short break':'Long break'} · ${String(Math.floor(remaining/60)).padStart(2,'0')}:${String(remaining%60).padStart(2,'0')} remaining`
       : `${mode==='focus'?'Focus':mode==='short'?'Short break':'Long break'} · Paused`;
   });
 }
 function getLiveFocusSeconds(){
   if(!timerState.running||mode!=='focus'||!timerState.startedAt)return 0;
   return Math.max(0,Math.min(timerState.durationSeconds,Math.floor((Date.now()-timerState.startedAt)/1000)));
 }
 function formatStudyTime(totalSeconds){
   const h=Math.floor(totalSeconds/3600),m=Math.floor((totalSeconds%3600)/60),s=totalSeconds%60;
   return h>0?`${h}h ${m}m ${s}s`:`${m}m ${s}s`;
 }
 function updateLiveStudyTime(){
   const total=(minutes*60)+getLiveFocusSeconds();
   document.querySelectorAll('[data-live-study-time]').forEach(el=>el.textContent=formatStudyTime(total));
   document.querySelectorAll('[data-live-study-minutes]').forEach(el=>el.textContent=Math.floor(total/60));
   const live=$('live-session-time');
   if(live)live.textContent=mode==='focus'&&timerState.running?formatStudyTime(getLiveFocusSeconds()):'No active focus session';
 }
 function completeTimer(){
   if(!timerState.running||!timerState.endsAt||Date.now()<timerState.endsAt)return;
   const finishedMode=mode;
   const finishedDuration=timerState.durationSeconds||dur(finishedMode)*60;
   timerState.running=false;timerState.endsAt=null;timerState.startedAt=null;remaining=0;
   timerState.remaining=0;persistTimer();stopHeartbeat();show();updateLiveStudyTime();
   playTone('alarm');
   if(finishedMode==='focus'){
     sessions++;
     minutes+=Math.round(finishedDuration/60);
     save();update();
     toast('Focus session completed! 🎉');
   }else toast('Break completed!');
   const status=$('timer-status');
   if(status)status.textContent=finishedMode==='focus'?'Focus session completed!':'Break completed!';
 }
 function refreshTimer(){
   if(timerState.running&&timerState.endsAt){
     remaining=Math.max(0,Math.ceil((timerState.endsAt-Date.now())/1000));
     timerState.remaining=remaining;
     if(remaining<=0){completeTimer();return;}
   }
   show();updateLiveStudyTime();
   const status=$('timer-status');
   if(status&&timerState.running)status.textContent=mode==='focus'?'Stay focused!':mode==='short'?'Enjoy your short break!':'Enjoy your long break!';
 }
 function setMode(nextMode){
   if(!['focus','short','long'].includes(nextMode))return;
   stopHeartbeat();
   mode=nextMode;remaining=dur(mode)*60;
   timerState={mode,remaining,running:false,endsAt:null,startedAt:null,durationSeconds:remaining,focusDuration:dur('focus')};
   persistTimer();
   document.querySelectorAll('.mode-btn').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
   const status=$('timer-status');
   if(status)status.textContent=mode==='focus'?'Time to focus!':mode==='short'?'Take a short break!':'Enjoy your long break!';
   show();updateLiveStudyTime();
 }
 // Restore running timer after navigation or refresh.
 if(timerState.running&&timerState.endsAt){
   remaining=Math.max(0,Math.ceil((timerState.endsAt-Date.now())/1000));
   if(remaining<=0)completeTimer();
 }else{
   timerState.running=false;
   remaining=Number(timerState.remaining)||dur(mode)*60;
   timerState.remaining=remaining;
 }
 document.querySelectorAll('.mode-btn').forEach(b=>{
   b.classList.toggle('active',b.dataset.mode===mode);
   b.addEventListener('click',()=>setMode(b.dataset.mode));
 });
 const statusOnLoad=$('timer-status');
 if(statusOnLoad)statusOnLoad.textContent=timerState.running?'Timer is running in the background.':mode==='focus'?'Time to focus!':mode==='short'?'Take a short break!':'Enjoy your long break!';
 const start=$('start-btn');
 if(start)start.addEventListener('click',()=>{
   unlockAudio();
   if(timerState.running)return;
   if(remaining<=0)remaining=dur(mode)*60;
   timerState={mode,remaining,running:true,startedAt:Date.now(),endsAt:Date.now()+remaining*1000,durationSeconds:remaining,focusDuration:dur('focus')};
   persistTimer();refreshTimer();stopHeartbeat();timer=setInterval(refreshTimer,250);
 });
 const pause=$('pause-btn');
 if(pause)pause.addEventListener('click',()=>{
   if(timerState.running&&timerState.endsAt)remaining=Math.max(0,Math.ceil((timerState.endsAt-Date.now())/1000));
   stopHeartbeat();
   timerState={...timerState,mode,remaining,running:false,endsAt:null,startedAt:null};
   persistTimer();show();updateLiveStudyTime();
   const status=$('timer-status');if(status)status.textContent='Timer paused.';
 });
 const reset=$('reset-btn');
 if(reset)reset.addEventListener('click',()=>{
   stopHeartbeat();remaining=dur(mode)*60;
   timerState={mode,remaining,running:false,endsAt:null,startedAt:null,durationSeconds:remaining,focusDuration:dur('focus')};
   persistTimer();show();updateLiveStudyTime();
   const status=$('timer-status');if(status)status.textContent='Timer reset.';
 });
 Object.entries(inputs).forEach(([key,input])=>{
   if(!input)return;
   input.addEventListener('change',()=>{
     const max=key==='focus'?180:60;
     if(+input.value<1||+input.value>max){alert(`Enter 1 to ${max} minutes`);input.value=defaults[key];}
     if(mode===key&&!timerState.running){
       remaining=dur(key)*60;
       timerState={mode,remaining,running:false,endsAt:null,startedAt:null,durationSeconds:remaining,focusDuration:dur('focus')};
       persistTimer();show();
     }
     if(key==='focus'&&!timerState.running){timerState.focusDuration=dur('focus');persistTimer();}
   });
 });
 // Keep the live timer and study-time totals updated on every page.
 refreshTimer();
 if(timerState.running)timer=setInterval(refreshTimer,250);
 // Add a compact live timer strip to every page so its status is always visible.
 const main=$('.main-content');
 if(main&&!main.querySelector('[data-live-timer]')){
   const strip=document.createElement('div');
   strip.className='live-timer-strip';
   strip.innerHTML='<strong>⏱ Live timer</strong><span data-live-timer></span><span class="live-study-total">Study time: <b data-live-study-time>0m 0s</b></span>';
   const topbar=main.querySelector('.topbar');
   if(topbar)topbar.insertAdjacentElement('afterend',strip);
   else main.prepend(strip);
 }
 updateLiveStudyTime();
 // Settings and theme
 const theme=$('dark-mode');function applyTheme(on){document.body.classList.toggle('dark-mode',on);document.querySelectorAll('#dark-mode').forEach(x=>x.checked=on);localStorage.setItem('focusflow-theme',on?'dark':'light')}applyTheme(localStorage.getItem('focusflow-theme')==='dark');if(theme)theme.addEventListener('change',()=>applyTheme(theme.checked));
 const soundEffects=$('sound-effects-toggle'),timerSound=$('timer-sound-toggle');
 if(soundEffects){soundEffects.checked=localStorage.getItem(SOUND_EFFECTS_KEY)==='on';soundEffects.addEventListener('change',()=>{localStorage.setItem(SOUND_EFFECTS_KEY,soundEffects.checked?'on':'off');if(soundEffects.checked)playTone('click')})}
 if(timerSound){timerSound.checked=localStorage.getItem(TIMER_SOUND_KEY)!=='off';timerSound.addEventListener('change',()=>{localStorage.setItem(TIMER_SOUND_KEY,timerSound.checked?'on':'off');if(timerSound.checked){unlockAudio().then(()=>playTone('alarm'))}})}
 const testAlarm=$('test-alarm-btn');
 if(testAlarm)testAlarm.addEventListener('click',()=>{unlockAudio().then(()=>playTone('alarm'))});
 const clear=$('clear-data-btn');if(clear)clear.addEventListener('click',()=>{if(!confirmBeforeDelete('Are you sure you want to delete ALL FocusFlow data saved in this browser? This action cannot be undone.'))return;tasks=[];topics=[];sessions=0;minutes=0;save();renderTaskList();renderTopics();update();toast('All saved data cleared.')});
 const date=$('current-date');if(date)date.textContent=new Date().toLocaleDateString('en-IN',{weekday:'long',year:'numeric',month:'long',day:'numeric'});renderTaskList();renderTopics();update();show();
});
