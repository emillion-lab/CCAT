// Пуска се с `node tests/smoke.js` — без външни зависимости.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
let now=Date.UTC(2026,11,18,8,0,0);
class FakeDate extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
const DAY=864e5;

function boot(storage){
  const elements=new Map();
  const element=id=>{if(!elements.has(id))elements.set(id,{id,innerHTML:'',textContent:'',checked:true,style:{},disabled:false,dataset:{},classList:{toggle(){},add(){},remove(){}},addEventListener(){},querySelectorAll(){return[];},insertAdjacentHTML(w,h){this.innerHTML=h+this.innerHTML;}});return elements.get(id);};
  let onload;
  const ctx={console,Date:FakeDate,Math,Number,Object,String,Array,JSON,Set,
    localStorage:{getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,v)},
    document:{getElementById:element,querySelectorAll:()=>[],createElement:()=>({className:''})},
    window:{addEventListener:(e,cb)=>{if(e==='load')onload=cb;}},navigator:{},location:{protocol:'file:'},
    confirm:()=>true,setInterval:()=>1,clearInterval:()=>{}};
  vm.createContext(ctx);
  for(const f of ['data1.js','data2.js','data3-1.js','data3-2.js','data3-3.js','data3-4.js','data3-5.js','handbook.js','app.js'])vm.runInContext(src(f),ctx,{filename:f});
  onload();
  return {run:s=>vm.runInContext(s,ctx),element};
}

// 1. Пренос от v2 и собствен ключ
const storage=new Map([['ccat_v2',JSON.stringify({ans:{40:{ok:1,bad:2,box:1,due:0}},exams:[{d:1,ok:20,n:30,pct:67,pts:44}]})]]);
let {run,element}=boot(storage);
assert.equal(run('S.ans[40].bad'),2,'v2 progress imported');
run('save()');assert.ok(storage.get('ccat_v3'),'writes ccat_v3');
assert.equal(JSON.parse(storage.get('ccat_v2')).ans[40].bad,2,'v2 data untouched');

// 2. Банка въпроси
const n=run('QB.length');assert.equal(n,68);
const no=run('QO.length');assert.equal(no,635,'official bank');
assert.equal(run('BYID.size'),n+no,'unique ids across own + official');
assert.ok(run('ALL.every(q=>ansSet(q).length>0&&ansSet(q).every(i=>Number.isInteger(i)&&i>=0&&i<q.a.length))'),'answer indexes valid');
assert.equal(run('JSON.stringify(QB.filter(q=>isMulti(q)).map(q=>q.id))'),'[60,100]');
assert.equal(run('JSON.stringify(QB.filter(q=>q.u).map(q=>q.id))'),'[]','all own facts verified');
assert.ok(run('QO.every(q=>q.t in DIST&&[1,2,3].includes(q.p))'),'official sections and points');
const imgKeys=JSON.parse(run('JSON.stringify([...new Set(QO.flatMap(q=>[q.img,...(q.ai||[])]).filter(Boolean))])'));
assert.equal(imgKeys.length,47,'47 official images');
for(const k of imgKeys)assert.ok(fs.existsSync(path.join(__dirname,'..','assets',k+'.png')),'missing assets/'+k+'.png');
assert.ok(run('QO.every(q=>!q.ai||q.ai.length===q.a.length)'),'picture answers complete');
const ownImg=JSON.parse(run('JSON.stringify(QB.filter(q=>q.img&&!String(q.img).startsWith("<svg")).map(q=>q.img))'));
assert.ok(ownImg.length>=7,'own sign questions use official images');
for(const k of ownImg)assert.ok(fs.existsSync(path.join(__dirname,'..','assets',k+'.png')),'own image missing '+k);
run("switchMode('train')");assert.match(element('train-box').innerHTML,/Кажи отговора на глас/,'hint on first question');
run('trNav(1)');assert.doesNotMatch(element('train-box').innerHTML,/Кажи отговора на глас/,'no hint after first');assert.match(element('train-box').innerHTML,/Покажи отговорите/);
run("setSrc('off')");
assert.ok(src('sw.js').includes("'./assets/"+imgKeys[0]+".png'"),'images precached for offline');
assert.equal(run('JSON.stringify(QO.filter(q=>q.n).map(q=>q.id))'),'[6786,6877]','28-day notes');
assert.equal(run('ansSet(byId(11663)).map(i=>byId(11663).a[i]).join()'),'безсрочно','official: psych fitness');
// табелите не издават отговора в картинката
for(const id of [6,7,8,9,10]){
  const q=run(`byId(${id})`),texts=[...q.img.matchAll(/>([^<>]+)<\/text>/g)].map(m=>m[1].trim().toLowerCase());
  const right=q.a[q.c].toLowerCase();
  for(const t of texts)assert.ok(t.length<3||!right.includes(t),`q${id}: image text "${t}" gives away the answer`);
}
assert.ok(run('isRight(byId(60),[1,0])')&&!run('isRight(byId(60),[0])')&&!run('isRight(byId(60),[0,1,2])')&&!run('isRight(byId(60),undefined)'));
assert.match(element('handbook').innerHTML,/Как изглежда изпитът/);
assert.match(element('handbook').innerHTML,/Числата в движение/);

// 3. Тренировка: припомняне, без двойно броене, многоотговорен въпрос
run("switchMode('train')");
assert.ok(run('trOrder.every(id=>isOff(byId(id)))'),'training defaults to official bank');
assert.match(element('train-box').innerHTML,/Покажи отговорите/);
assert.match(element('train-box').innerHTML,/ИААА №/);
run("setSrc('own')");
run('revealTrain(trOrder[trIdx])');
run('pick("train",trOrder[trIdx],ansSet(byId(trOrder[trIdx]))[0])');
const first=run('trOrder[trIdx]');assert.equal(run(`S.ans[${first}].ok`),1);
run('pick("train",trOrder[trIdx],0)');assert.equal(run(`S.ans[${first}].ok`),1,'no double count');
run('trIdx=trOrder.indexOf(60);revealTrain(60);pick("train",60,0);pick("train",60,1)');
assert.match(element('train-box').innerHTML,/Провери \(2\/2\)/);
assert.equal(run('S.ans[60]'),undefined,'multi waits for confirm');
run('submitDraft("train",60)');assert.equal(run('S.ans[60].ok'),1,'multi scored correct');

// 4. Интервали: 1 → 3 → 7 → 14 дни, после усвоен
run('registerAnswer(41,false,"mist")');
const due=()=>run('dueList()').includes(41);
assert.ok(!due());
for(const [wait,label] of [[1,'1d'],[1,'1d'],[3,'3d'],[7,'7d'],[14,'14d']]){
  now+=wait*DAY-60000;assert.ok(!due(),`not due before ${label}`);
  now+=60000;assert.ok(due(),`due after ${label}`);
  run('registerAnswer(41,true,"mist")');
}
assert.ok(!due(),'mastered after 5 correct');assert.equal(run('S.ans[41].box'),5);

// 5. Изпит: баланс, без непроверени, многоотговорен, пази се при презареждане
run("switchMode('exam');startExam()");
const qs=JSON.parse(run('JSON.stringify(exam.qs)'));assert.equal(qs.length,30);assert.equal(new Set(qs).size,30);
const dist=JSON.parse(run('JSON.stringify(exam.qs.map(id=>byId(id).t).reduce((o,t)=>(o[t]=(o[t]||0)+1,o),{}))'));
assert.deepEqual(dist,{R1:2,R2:13,R3:10,R4:2,R5:2,R6:1},'Table 16 distribution '+JSON.stringify(dist));
assert.equal(run('exam.qs.reduce((a,id)=>a+qPts(byId(id)),0)'),66,'exam totals 66 points');
assert.ok(run('exam.qs.every(id=>isOff(byId(id)))'),'exam only official');
run('exam.qs.forEach((id,i)=>{exam.i=i;const q=byId(id);ansSet(q).forEach(c=>examPick(id,c));})');
run('exam.i=0;{const q=byId(exam.qs[0]);examPick(q.id,q.a.findIndex((_,i)=>!ansSet(q).includes(i)));}'); // една грешка
const saved=JSON.parse(storage.get('ccat_v3')).cur;assert.ok(saved&&saved.qs.length===30,'exam persisted');
({run,element}=boot(storage)); // „презареждане“
assert.deepEqual(JSON.parse(run('JSON.stringify(exam.qs)')),qs,'exam resumed');
run("switchMode('exam')");assert.match(element('exam-box').innerHTML,/Остава/);
run('requestFinishExam()');
assert.equal(run('exam'),null);
const last=JSON.parse(run('JSON.stringify(S.exams[S.exams.length-1])'));assert.equal(last.version,3);assert.equal(last.ok,29);
assert.equal(last.pts,66-run('qPts(byId('+qs[0]+'))'),'real points '+last.pts);
assert.equal(JSON.parse(storage.get('ccat_v3')).cur,undefined,'cur cleared');

// 6. Изтекъл тест при отваряне → приключва сам и резултатът чака
run('startExam()');now+=31*60000;
const before=run('S.exams.length');
({run,element}=boot(storage));
assert.equal(run('exam'),null);assert.equal(run('S.exams.length'),before+1,'expired exam finished');
assert.equal(run('resultPending'),true);assert.match(element('exam-box').innerHTML,/ВРЕМЕТО ИЗТЕЧЕ/);
run("switchMode('exam')");assert.match(element('exam-box').innerHTML,/ВРЕМЕТО ИЗТЕЧЕ/,'result shown, not overwritten');

// 7. Преговор, казуси, прогрес
run("switchMode('mist')");assert.match(element('mist-box').innerHTML,/Преговор с интервали/);
run('if(mist.length){renderMistQ();mistPick(mist[0],ansSet(byId(mist[0]))[0]);}');
run("switchMode('cases');chooseCase(0,0)");assert.equal(run('S.cases[0]'),0);
run("switchMode('stats')");assert.match(element('stats-box').innerHTML,/Официален масив по раздели/);

// 8. Service worker не трие чужди кешове
const sw=src('sw.js');
assert.match(sw,/k\.startsWith\('ccat3-'\)/);assert.match(sw,/registration\.scope/);
console.log(`PASS: ${no} официални + ${n} учебни въпроса, Таблица 16 = 66 т., пренос от v2, табели без издаден отговор, припомняне, многоотговорни, интервали 1/3/7/14, баланс и пазене на изпита, изтичане, преговор, казуси, прогрес, SW.`);
