// CCAT 3 — офлайн учебно приложение за категория C. Не е официален изпитен софтуер.
// Сглобено от CCAT v2 (мнемоники, точки 57/66) и преработката на Copilot (дизайн, казуси, припомняне).
'use strict';
const LS='ccat_v3', LS_OLD='ccat_v2'; // собствен ключ; при първо пускане се пренася прогресът от v2
let S={ans:{},exams:[],cases:{}};
(function loadState(){
  let raw=null;
  try{raw=localStorage.getItem(LS)||localStorage.getItem(LS_OLD);}catch(_){}
  try{
    const st=JSON.parse(raw||'null');
    if(st&&typeof st==='object')S={...S,...st,
      ans:st.ans&&typeof st.ans==='object'?st.ans:{},
      exams:Array.isArray(st.exams)?st.exams:[],
      cases:st.cases&&typeof st.cases==='object'?st.cases:{}};
  }catch(_){/* повредени данни — започваме на чисто */}
})();
function save(){try{localStorage.setItem(LS,JSON.stringify(S));}catch(_){}}

const TYPES={SIGNS:'Знаци и табели',SPEED:'Скорости',TIME:'Време на управление',TACHO:'Тахограф',DOCS:'Документи',CARGO:'Товари'};
const SHORT={SIGNS:'Знаци',SPEED:'Скорости',TIME:'Почивки',TACHO:'Тахограф',DOCS:'Документи',CARGO:'Товар'};
const DAY=864e5, INTERVALS=[0,DAY,3*DAY,7*DAY,14*DAY], MASTER=5; // 5 поредни верни = усвоен
const EXAM_N=30, EXAM_MIN=30, EXAM_MAX=66, EXAM_PASS=57;

const byId=id=>QB.find(q=>q.id===id);
const el=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const asArr=v=>v===undefined||v===null?[]:Array.isArray(v)?v:[v];
const ansSet=q=>asArr(q.c);
const isMulti=q=>ansSet(q).length>1;
const qPts=q=>[1,2,3].includes(q.p)?q.p:2;
const letters=a=>a.map(i=>String.fromCharCode(65+i)).join(', ');
function isRight(q,pick){
  const p=asArr(pick).slice().sort((a,b)=>a-b),c=ansSet(q).slice().sort((a,b)=>a-b);
  return p.length>0&&p.length===c.length&&p.every((v,i)=>v===c[i]);
}
function rec(id){return S.ans[id]||(S.ans[id]={ok:0,bad:0,box:0,due:0});}
function registerAnswer(id,correct,source){
  const r=rec(id);r.ok=Number(r.ok)||0;r.bad=Number(r.bad)||0;
  if(correct){r.ok++;r.box=Math.min(MASTER,(Number(r.box)||0)+1);r.due=r.box>=MASTER?0:Date.now()+INTERVALS[r.box];}
  else{r.bad++;r.box=0;r.due=Date.now()+(source==='mist'?DAY:0);}
  save();
}

let mode='handbook',filter='all',trOrder=[],trIdx=0,training={},drafts={},
    mist=[],mistIdx=0,mistAnswer=null,exam=null,examTimer=null,resultPending=false;

function switchMode(m){
  mode=m;
  document.querySelectorAll('.mode-btn').forEach(b=>{const a=b.dataset.mode===m;b.classList.toggle('active',a);if(a)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  document.querySelectorAll('.content-section').forEach(s=>s.classList.toggle('active',s.id===m+'-section'));
  if(m==='train'){buildOrder();renderTrain();}
  else if(m==='cases')renderCases();
  else if(m==='exam'){if(exam)renderExamQ();else if(resultPending)resultPending=false;else renderExamHome();}
  else if(m==='mist')renderMistHome();
  else if(m==='stats')renderStats();
}

// ---------- КАРТА НА ВЪПРОС ----------
const dKey=(ctx,id)=>ctx+':'+id;
function qCard(q,ctx,answer=null,showChoices=true){
  const locked=answer!==null,multi=isMulti(q),correct=ansSet(q),picked=asArr(answer),draft=drafts[dKey(ctx,q.id)]||[];
  const tags=(q.u?'<span class="question-tag warn" title="Числото не е потвърдено в официален източник">⚠ непроверено</span>':'')+
             (multi?`<span class="question-tag multi">${correct.length} верни · ${qPts(q)} т.</span>`:'');
  let options='';
  if(showChoices){
    options=`<div class="answers" role="group" aria-label="Възможни отговори">${q.a.map((text,i)=>{
      let st='';
      if(locked)st=correct.includes(i)?' correct':picked.includes(i)?' wrong':' disabled';
      else if(multi&&draft.includes(i))st=' selected';
      return `<button type="button" class="answer-btn${st}" ${locked?'disabled':''} ${multi&&!locked?`aria-pressed="${draft.includes(i)}"`:''} onclick="pick('${ctx}',${q.id},${i})"><span class="answer-letter">${String.fromCharCode(65+i)}</span><span>${esc(text)}</span></button>`;
    }).join('')}</div>`;
    if(multi&&!locked)options+=`<div class="inline-actions"><button type="button" class="restart-btn" ${draft.length?'':'disabled'} onclick="submitDraft('${ctx}',${q.id})">Провери (${draft.length}/${correct.length}) →</button><span class="muted">Отбележи всички верни — броят им е посочен, както на изпита.</span></div>`;
  }
  const ok=locked&&isRight(q,answer);
  const explanation=locked?`<div class="explanation" role="status"><p class="answer-status ${ok?'good':'bad'}">${ok?'✓ Правилно':picked.length?'✕ Не съвсем':'○ Без отговор'} · Верен отговор: ${letters(correct)}</p><strong>Защо?</strong> ${esc(q.e)}</div>`:'';
  const img=q.img?`<div class="question-image">${q.img}</div><p class="diagram-note">Схематично изображение за упражнение, не официален образец.</p>`:'';
  return `<article class="question-card"><div class="question-head"><span class="question-number">Тема / ${esc(TYPES[q.t])}</span><span class="tag-row">${tags}</span></div>${img}<div class="question-text">${esc(q.q)}</div>${options}${explanation}</article>`;
}
function pick(ctx,id,i){
  const q=byId(id);if(!q||!Number.isInteger(i)||i<0||i>=q.a.length)return;
  if(ctx==='exam'){examPick(id,i);return;}
  if(ctx==='train'&&(trOrder[trIdx]!==id||training[id]?.pick!==undefined))return;
  if(ctx==='mist'&&(mist[mistIdx]!==id||mistAnswer!==null))return;
  if(ctx!=='train'&&ctx!=='mist')return;
  if(isMulti(q)){
    const k=dKey(ctx,id),d=new Set(drafts[k]||[]);d.has(i)?d.delete(i):d.add(i);drafts[k]=[...d].sort((a,b)=>a-b);
    if(ctx==='train')renderTrain();else renderMistQ(true);
    return;
  }
  submit(ctx,id,i);
}
function submitDraft(ctx,id){const k=dKey(ctx,id),d=drafts[k]||[];if(!d.length)return;delete drafts[k];submit(ctx,id,d);}
function submit(ctx,id,value){
  const q=byId(id);
  if(ctx==='train'){if(training[id]?.pick!==undefined)return;training[id]={revealed:true,pick:value};registerAnswer(id,isRight(q,value),'train');renderTrain();}
  else if(ctx==='mist'){if(mistAnswer!==null)return;mistAnswer=value;registerAnswer(id,isRight(q,value),'mist');renderMistAnswered(q);}
}

// ---------- ТРЕНИРОВКА ----------
function buildOrder(){trOrder=QB.filter(q=>filter==='all'||q.t===filter).map(q=>q.id);if(trIdx>=trOrder.length)trIdx=0;}
function setFilter(f,btn){filter=f;trIdx=0;document.querySelectorAll('.filter-btn').forEach(b=>b.classList.toggle('active',b===btn));buildOrder();renderTrain();}
function renderTrain(){
  const q=byId(trOrder[trIdx]);
  if(!q){el('train-box').innerHTML='<div class="section">Няма въпроси.</div>';el('train-prog').textContent='—';el('train-remaining').textContent='';return;}
  const st=training[q.id]||{},answered=st.pick!==undefined;
  const recall=el('recall-toggle').checked&&!st.revealed&&!answered;
  el('train-box').innerHTML=recall
    ?qCard(q,'train',null,false).replace(/<\/article>$/,`<div class="recall-prompt"><p>Кажи отговора на глас или го формулирай наум. Когато си готов, отвори вариантите.</p><button type="button" class="restart-btn" onclick="revealTrain(${q.id})">Покажи отговорите →</button></div></article>`)
    :qCard(q,'train',answered?st.pick:null);
  const done=trOrder.filter(id=>{const r=S.ans[id];return r&&(r.ok||r.bad);}).length;
  el('train-prog').textContent=`Въпрос ${trIdx+1} от ${trOrder.length}`;
  el('train-remaining').textContent=`Упражнени някога: ${done} / ${trOrder.length}`;
  el('train-bar').style.width=((trIdx+1)/trOrder.length*100)+'%';
  el('train-prev').disabled=trIdx===0;el('train-next').disabled=trIdx===trOrder.length-1;
}
function revealTrain(id){if(trOrder[trIdx]!==id)return;training[id]={...training[id],revealed:true};renderTrain();}
function trNav(step){trIdx=Math.max(0,Math.min(trOrder.length-1,trIdx+step));renderTrain();}

// ---------- ТРЕНИРОВЪЧЕН ИЗПИТ ----------
function makeExamPool(){
  const pool=QB.filter(q=>!q.u); // непроверените не влизат в изпита
  const groups=Object.keys(TYPES).map(t=>shuffle(pool.filter(q=>q.t===t).map(q=>q.id)));
  const ids=[];for(let k=0;k<5;k++)for(const g of groups)if(g[k]!==undefined)ids.push(g[k]);
  if(ids.length<EXAM_N)ids.push(...shuffle(pool.map(q=>q.id).filter(id=>!ids.includes(id))).slice(0,EXAM_N-ids.length));
  return shuffle(ids.slice(0,EXAM_N));
}
function persistExam(){if(exam)S.cur={qs:exam.qs,picks:exam.picks,i:exam.i,end:exam.end};else delete S.cur;save();}
function stopExamTimer(){if(examTimer){clearInterval(examTimer);examTimer=null;}}
function startTimer(){stopExamTimer();examTimer=setInterval(examTick,1000);}
function renderExamHome(){
  const recent=S.exams.slice(-5).reverse().map(e=>{
    const res=e.pts!==undefined?`${Number(e.pts)} / ${EXAM_MAX} т. ${Number(e.pts)>=EXAM_PASS?'✅':'❌'}`:`${Number(e.pct)||0}%`;
    return `<tr><td>${new Date(e.d).toLocaleDateString('bg-BG')}</td><td>${Number(e.ok)||0} / ${Number(e.n)||30}</td><td>${res}</td></tr>`;}).join('');
  el('exam-box').innerHTML=`<div class="section"><span class="kicker">ПРАКТИКА / 02</span><h2>Тренировъчен изпит</h2><p><strong>30 въпроса · праг 57 от 66 точки</strong> — като на изпита в ИААА. Въпросите са разпределени по теми, без обяснения до края. Тренираш с 30 минути.</p><div class="mnemonic-box">Точките тук са <strong>приблизителни</strong>: банката е учебна, не официалната. Въпрос с няколко верни се зачита само ако отбележиш всички верни и нито един грешен. Въпросите с ⚠ непроверено не влизат в теста.</div><button class="restart-btn" onclick="startExam()">Започни 30-минутен тест →</button>${recent?`<h3>Последни опити</h3><div class="table-wrap"><table class="table"><thead><tr><th>Дата</th><th>Верни</th><th>Резултат</th></tr></thead><tbody>${recent}</tbody></table></div>`:''}</div>`;
}
function startExam(){
  if(exam&&!confirm('Имаш започнат тест. Да го заменя ли с нов?'))return;
  resultPending=false;exam={qs:makeExamPool(),picks:{},i:0,end:Date.now()+EXAM_MIN*60000};
  persistExam();startTimer();renderExamQ();
}
function examTick(){
  if(!exam)return;
  const diff=exam.end-Date.now();if(diff<=0){finishExam(true);return;}
  const t=el('exam-time');if(t){const s=Math.ceil(diff/1000);t.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
}
function renderExamQ(){
  if(!exam)return;
  const q=byId(exam.qs[exam.i]),sel=asArr(exam.picks[q.id]),multi=isMulti(q),last=exam.i===exam.qs.length-1;
  const answers=q.a.map((a,i)=>`<button type="button" class="answer-btn ${sel.includes(i)?'selected':''}" aria-pressed="${sel.includes(i)}" onclick="examPick(${q.id},${i})"><span class="answer-letter">${String.fromCharCode(65+i)}</span>${esc(a)}</button>`).join('');
  const answered=Object.keys(exam.picks).filter(k=>asArr(exam.picks[k]).length).length;
  el('exam-box').innerHTML=`<div class="score-display"><span>Въпрос ${exam.i+1} / ${exam.qs.length} · Отговорени ${answered}</span><span>Остава: <strong id="exam-time" aria-live="off">--:--</strong></span></div><div class="progress-track"><span style="width:${answered/exam.qs.length*100}%"></span></div><div class="question-card"><div class="question-head"><span class="question-number">${esc(TYPES[q.t])}</span><span class="tag-row"><span class="question-tag multi">${ansSet(q).length} ${ansSet(q).length>1?'верни':'верен'} · ${qPts(q)} т.</span></span></div>${q.img?`<div class="question-image">${q.img}</div><p class="diagram-note">Илюстративна схема — не официален образец.</p>`:''}<div class="question-text">${esc(q.q)}</div>${multi?'<p class="muted">Отбележи всички верни. Натисни пак, за да махнеш отметка.</p>':''}<div class="answers">${answers}</div></div><div class="nav-buttons"><button class="nav-btn btn-prev" onclick="examNav(-1)" ${exam.i===0?'disabled':''}>← Предишен</button><button class="nav-btn btn-next" onclick="${last?'requestFinishExam()':'examNav(1)'}">${last?'Предай теста ✓':'Следващ →'}</button></div><div class="inline-actions"><button class="nav-btn btn-quiet" onclick="requestFinishExam()">Предай сега</button><span class="muted">Тестът се пази, ако затвориш приложението — продължаваш оттам.</span></div>`;
  examTick();
}
function examPick(id,i){
  if(!exam||exam.qs[exam.i]!==id)return;const q=byId(id);if(!q||i<0||i>=q.a.length)return;
  if(isMulti(q)){const s=new Set(asArr(exam.picks[id]));s.has(i)?s.delete(i):s.add(i);if(s.size)exam.picks[id]=[...s].sort((a,b)=>a-b);else delete exam.picks[id];}
  else exam.picks[id]=i;
  persistExam();renderExamQ();
}
function examNav(n){if(!exam)return;exam.i=Math.max(0,Math.min(exam.qs.length-1,exam.i+n));persistExam();renderExamQ();}
function requestFinishExam(){
  if(!exam)return;
  const empty=exam.qs.filter(id=>!asArr(exam.picks[id]).length).length;
  if(empty&&!confirm(`Имаш ${empty} въпроса без отговор. Да предам ли теста?`))return;
  finishExam(false);
}
function finishExam(timedOut=false){
  if(!exam)return;
  stopExamTimer();const cur=exam;exam=null;delete S.cur;
  const wrong=[];let ok=0,got=0,total=0;
  cur.qs.forEach(id=>{const q=byId(id);if(!q)return;const p=cur.picks[id];total+=qPts(q);
    if(isRight(q,p)){ok++;got+=qPts(q);registerAnswer(id,true,'exam');}else{wrong.push({q,p});registerAnswer(id,false,'exam');}});
  const n=cur.qs.length,pct=Math.round(ok/n*100),pts=total?Math.round(got/total*EXAM_MAX):0,passed=pts>=EXAM_PASS;
  S.exams.push({d:Date.now(),ok,n,pct,pts,version:3});save();
  el('exam-box').innerHTML=`<div class="section final-score"><span class="kicker">${timedOut?'ВРЕМЕТО ИЗТЕЧЕ':'ТЕСТЪТ Е ПРЕДАДЕН'}</span><h2>${passed?'Над прага ✓':'Под прага'}</h2><div class="percentage">${pts} / ${EXAM_MAX} т.</div><p>${ok} верни от ${n} (${pct}%) · праг ${EXAM_PASS} т. Точките са приблизителни — учебна банка, не официалната.</p><button class="restart-btn" onclick="startExam()">Нов тест ↗</button> <button class="nav-btn btn-quiet" onclick="renderExamHome()">Към началото</button></div>${wrong.length?`<div class="section-heading"><div><h2>За преговор: ${wrong.length}</h2><p>Грешните и пропуснатите въпроси са добавени в „Преговор“.</p></div></div>${wrong.map(({q,p})=>qCard(q,'review',p===undefined?[]:p)).join('')}`:`<div class="section">Всички отговори са правилни.</div>`}`;
  resultPending=mode!=='exam';
}
function resumeExam(){
  const c=S.cur;
  if(!c||!Array.isArray(c.qs)||!c.qs.length||!c.qs.every(id=>byId(id))){if(c){delete S.cur;save();}return;}
  exam={qs:c.qs,picks:c.picks&&typeof c.picks==='object'?c.picks:{},i:Math.min(Math.max(0,Number(c.i)||0),c.qs.length-1),end:Number(c.end)||0};
  if(exam.end<=Date.now())finishExam(true);else startTimer();
}

// ---------- ПРЕГОВОР (интервали 1 → 3 → 7 → 14 дни) ----------
const isDue=(r,now)=>r&&(Number(r.bad)||0)>0&&(Number(r.box)||0)<MASTER&&(Number(r.due)||0)<=now;
function dueList(){const now=Date.now();return QB.filter(q=>isDue(S.ans[q.id],now)).map(q=>q.id);}
function renderMistHome(){
  mist=dueList();mistIdx=0;mistAnswer=null;const now=Date.now();
  const later=QB.filter(q=>{const r=S.ans[q.id];return r&&(Number(r.bad)||0)>0&&(Number(r.box)||0)<MASTER&&(Number(r.due)||0)>now;}).length;
  const mastered=QB.filter(q=>(Number(S.ans[q.id]?.box)||0)>=MASTER).length;
  el('mist-box').innerHTML=`<div class="section"><span class="kicker">ПОВТОРЕНИЕ / 03</span><h2>Преговор с интервали</h2><p>Грешките се връщат: 1 → 3 → 7 → 14 дни. След пети пореден верен отговор въпросът е усвоен. При грешка започваш отначало.</p><div class="metric-grid"><div class="metric-card"><strong>${mist.length}</strong><span>За преговор сега</span></div><div class="metric-card"><strong>${later}</strong><span>Планирани по-късно</span></div><div class="metric-card"><strong>${mastered}</strong><span>Усвоени</span></div></div>${mist.length?'<button class="restart-btn" onclick="renderMistQ()">Започни преговор →</button>':'<p class="empty-state"><span class="empty-icon">✓</span>Няма въпроси за преговор в момента.</p>'}</div>`;
}
function renderMistQ(keep){
  if(mistIdx>=mist.length){renderMistHome();return;}
  const q=byId(mist[mistIdx]);if(!keep){mistAnswer=null;delete drafts[dKey('mist',q.id)];}
  el('mist-box').innerHTML=`<div class="score-display">Преговор ${mistIdx+1} / ${mist.length}</div>`+qCard(q,'mist');
}
function renderMistAnswered(q){
  el('mist-box').innerHTML=`<div class="score-display">Преговор ${mistIdx+1} / ${mist.length}</div>`+qCard(q,'review',mistAnswer)+`<div class="nav-buttons"><button class="nav-btn btn-next" onclick="mistIdx++;renderMistQ()">${mistIdx===mist.length-1?'Край на преговора ✓':'Следващ →'}</button></div>`;
}
function mistPick(id,i){pick('mist',id,i);}

// ---------- КАЗУСИ ----------
const CASES=[
 {title:'Маршрут с 56 часа',tag:'Време на управление',scene:'Водач вече е управлявал 56 часа през първата седмица. Колко часа най-много могат да останат за следващата, ако гледаме само двуседмичния максимум?',opts:['34 часа','45 часа','56 часа'],c:0,ex:'90 часа за две последователни седмици минус 56 часа = 34 часа. В реална ситуация важат и останалите ограничения.',art:'week'},
 {title:'Две части на почивката',tag:'Прекъсвания',scene:'След първо управление водачът прави 15-минутно прекъсване. Колко минути трябва да е втората част на разделеното прекъсване?',opts:['15 минути','30 минути','20 минути'],c:1,ex:'Прекъсването от 45 минути може да се раздели на първа част най-малко 15 минути и втора поне 30 минути — в този ред.',art:'break'},
 {title:'Камион на автомагистрала',tag:'Скорости',scene:'За категория C на магистрала общият лимит е 90 km/h. Пътен знак ограничава скоростта до 60 km/h. Кой лимит трябва да спазиш?',opts:['90 km/h','80 km/h','60 km/h'],c:2,ex:'По-ниското ограничение, въведено с пътен знак, има предимство пред общия лимит.',art:'speed'},
 {title:'Работният ден се удължава',tag:'Време на управление',scene:'Тази седмица водачът вече е използвал два дни с 10 часа управление. Може ли да направи трети ден с 10 часа като обикновено удължение?',opts:['Да','Не'],c:1,ex:'Дневното управление може да се удължи до 10 часа не повече от два пъти в една седмица.',art:'week'},
 {title:'Проверка на тахографа',tag:'Тахограф',scene:'При пътна проверка се изискват данни за текущия ден и предишен период. Колко дни назад е основното правило за представяне на записи?',opts:['28 дни','56 дни','7 дни'],c:1,ex:'От 31.12.2024 г. по правилата на ЕС периодът е текущият ден и предходните 56 дни.',art:'record'},
 {title:'Почивка в кабината',tag:'Седмична почивка',scene:'Водачът планира редовна седмична почивка от 45 часа. Може ли да я прекара в кабината като обичайно решение?',opts:['Да, ако има легло','Не, редовната седмична почивка не се ползва в превозното средство'],c:1,ex:'По Регламент (ЕО) 561/2006 редовната седмична почивка не може да се ползва в превозното средство. Дневната и намалената седмична — може, ако стои и има подходящо легло.',art:'break'}
];
function caseDiagram(kind){
  if(kind==='week')return `<div class="timeline"><div>СЕДМИЦА 1<b>56 ч</b></div><div>СЕДМИЦА 2<b>?</b></div><div>ОБЩ ЛИМИТ<b>90 ч</b></div></div>`;
  if(kind==='break')return `<div class="timeline"><div>ЧАСТ 1<b>15 мин</b></div><div>ЧАСТ 2<b>?</b></div><div>ОБЩО<b>45 мин</b></div></div>`;
  if(kind==='speed')return `<div class="speed-lanes"><div><strong>90</strong><small>общо ограничение</small></div><div><strong>60</strong><small>пътен знак</small></div></div>`;
  if(kind==='record')return `<div class="timeline"><div>ПРЕДХОДНИ<b>56 дни</b></div><div>СЕГА<b>Днес</b></div></div>`;
  return '';
}
function chooseCase(id,p){if(!CASES[id]||S.cases[id]!==undefined)return;S.cases[id]=p;save();renderCases();}
function resetCases(){S.cases={};save();renderCases();}
function renderCases(){
  const completed=CASES.filter((_,i)=>S.cases[i]!==undefined).length;
  el('cases-box').innerHTML=`<div class="section-heading"><div><span class="kicker">СИТУАЦИИ / 04</span><h2>Решавай като водач</h2><p>Кратки ситуации с ясна логика. Не заместват оценка на всички условия при реален курс.</p></div><span class="pill">${completed} / ${CASES.length} решени</span></div>`+CASES.map((c,id)=>{
    const p=S.cases[id],done=p!==undefined;
    return `<article class="section"><span class="question-number">КАЗУС ${String(id+1).padStart(2,'0')} · ${esc(c.tag)}</span><h2>${esc(c.title)}</h2><div class="case-scenario"><strong>СИТУАЦИЯ</strong><p>${esc(c.scene)}</p></div>${caseDiagram(c.art)}<div class="answers">${c.opts.map((o,i)=>`<button class="answer-btn ${done?(i===c.c?'correct':i===p?'wrong':''):''}" ${done?'disabled':''} onclick="chooseCase(${id},${i})"><span class="answer-letter">${String.fromCharCode(65+i)}</span>${esc(o)}</button>`).join('')}</div>${done?`<div class="explanation"><p class="answer-status ${p===c.c?'good':'bad'}">${p===c.c?'✓ Точно така':'✕ Провери логиката'}</p>${esc(c.ex)}</div>`:''}</article>`;
  }).join('')+`<div class="nav-buttons"><button class="nav-btn btn-quiet" onclick="resetCases()">↺ Повтори казусите</button></div>`;
}

// ---------- ПРОГРЕС ----------
function renderStats(){
  const answered=QB.filter(q=>{const r=S.ans[q.id];return r&&(r.ok||r.bad);}).length;
  const mastered=QB.filter(q=>(Number(S.ans[q.id]?.box)||0)>=MASTER).length;
  const tOk=QB.reduce((s,q)=>s+(Number(S.ans[q.id]?.ok)||0),0),tBad=QB.reduce((s,q)=>s+(Number(S.ans[q.id]?.bad)||0),0);
  const acc=tOk+tBad?Math.round(tOk/(tOk+tBad)*100):0,unv=QB.filter(q=>q.u).length;
  const last=S.exams.filter(e=>e.pts!==undefined).slice(-3).map(e=>Number(e.pts));
  const rows=Object.keys(TYPES).map(t=>{
    const g=QB.filter(q=>q.t===t),seen=g.filter(q=>{const r=S.ans[q.id];return r&&(r.ok||r.bad);}).length,share=Math.round(seen/g.length*100);
    return `<div class="stat-row"><span>${esc(SHORT[t])}</span><div class="stat-track" role="progressbar" aria-label="${esc(TYPES[t])}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${share}"><span style="width:${share}%"></span></div><span>${seen}/${g.length}</span></div>`;
  }).join('');
  el('stats-box').innerHTML=`<div class="section-heading"><div><span class="kicker">ТВОЯТА СТАТИСТИКА</span><h2>Виж как напредваш</h2><p>Покритието показва срещнатите въпроси. Точността отчита всички опити, не само последния.</p></div></div><div class="metric-grid"><div class="metric-card"><strong>${answered}/${QB.length}</strong><span>Упражнявани въпроси</span></div><div class="metric-card"><strong>${acc}%</strong><span>Верни от всички опити</span></div><div class="metric-card"><strong>${mastered}</strong><span>Усвоени (5 поредни верни)</span></div><div class="metric-card"><strong>${last.length?last.join(' · '):'—'}</strong><span>Последни тестове (т. от 66)</span></div></div><div class="section"><h2>Покритие по теми</h2>${rows}<p class="muted">${unv} въпроса са с ⚠ непотвърдени числа и не влизат в теста. Прогресът се пази в този браузър — ако изчистиш данните му, се губи.</p><button class="nav-btn btn-quiet" onclick="resetProgress()">Изтрий целия прогрес</button></div>`;
}
function resetProgress(){
  if(!confirm('Да изтрия ли всички резултати, преговори, казуси и история на изпити от този браузър?'))return;
  stopExamTimer();exam=null;resultPending=false;S={ans:{},exams:[],cases:{}};training={};drafts={};save();renderStats();
}

// ---------- НАЧАЛО ----------
function enhanceHandbook(){
  el('handbook').innerHTML=HANDBOOK;
  el('handbook').querySelectorAll('table').forEach(t=>{const w=document.createElement('div');w.className='table-wrap';t.parentNode.insertBefore(w,t);w.appendChild(t);});
  el('handbook').insertAdjacentHTML('afterbegin',`<div class="section"><span class="kicker">ВИЗУАЛНА ПАМЕТ</span><h2>Числата в движение</h2><p>Схеми, които свързват числото с решението. Часове, минути, дни и km/h не са взаимозаменяеми.</p><h3>Управление и прекъсвания</h3><div class="timeline"><div>УПРАВЛЕНИЕ<b>4,5 ч</b></div><div>ПРЕКЪСВАНЕ<b>45 мин</b></div><div>РАЗДЕЛЕНО<b>15 + 30</b></div></div><h3>Скорост за C / CE — от 07.09.2025</h3><div class="speed-lanes"><div><strong>50</strong><small>населено място</small></div><div><strong>80</strong><small>извън населено място</small></div><div><strong>90</strong><small>автомагистрала</small></div><div><strong>90</strong><small>скоростен път</small></div></div><p class="diagram-note">Пътните знаци и специалните ограничения имат предимство.</p></div>`);
}
window.addEventListener('load',()=>{
  enhanceHandbook();el('qcount').textContent=QB.length;
  el('train-filters').innerHTML=`<button class="filter-btn active" onclick="setFilter('all',this)">Всички (${QB.length})</button>`+Object.keys(TYPES).map(t=>`<button class="filter-btn" onclick="setFilter('${t}',this)">${esc(SHORT[t])} (${QB.filter(q=>q.t===t).length})</button>`).join('');
  document.querySelectorAll('.mode-btn').forEach(b=>b.addEventListener('click',()=>switchMode(b.dataset.mode)));
  el('train-prev').addEventListener('click',()=>trNav(-1));el('train-next').addEventListener('click',()=>trNav(1));
  el('recall-toggle').addEventListener('change',renderTrain);
  buildOrder();resumeExam();
  if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
});
