"use strict";
/* 20 bài nội dung gốc nằm trong lessons.js. Tiến độ, streak và thẻ ôn lưu trong localStorage. */
function progressOf(n){return MODES.map(m=>state.progress[n+"|"+m[0]]).filter(Boolean)}
function saveProgress(lesson,mode,score,total,missed=[]){
  if(!total)return;
  const k=lesson+"|"+mode,old=state.progress[k];
  if(!old||score/total>=old.score/Math.max(1,old.total))
    state.progress[k]={lesson,mode,score,total,times:(old?.times||0)+1,updated:Date.now()};
  else{old.times=(old.times||1)+1;old.updated=Date.now()}
  for(const m of missed){
    if(!m.prompt||!m.answer)continue;
    const key=(lesson+"|"+m.kind+"|"+m.prompt).slice(0,360);
    const r=state.review.find(x=>x.key===key);
    if(r){r.misses++;r.box=0;r.updated=Date.now()}
    else state.review.push({id:Date.now()+Math.random(),key,lesson,kind:m.kind,
      prompt:String(m.prompt).slice(0,300),answer:String(m.answer).slice(0,300),
      detail:String(m.detail||"").slice(0,400),misses:1,box:0,updated:Date.now()});
  }
  touch();persist();notice="Đã lưu tiến độ trên máy ✓";
}
function answerReview(id,correct){
  const r=state.review.find(x=>String(x.id)===String(id));if(!r)return;
  if(correct&&r.box>=2)state.review=state.review.filter(x=>x!==r);
  else{r.box=correct?r.box+1:0;if(!correct)r.misses++;r.updated=Date.now()}
  touch();persist();
}

/* Giọng đọc của máy, ưu tiên tiếng Anh-Anh */
let enVoice=null;
function pickVoice(){const vs=window.speechSynthesis?.getVoices()||[];
  enVoice=vs.find(v=>/^en[-_]GB/i.test(v.lang)&&/google|natural|sonia|libby|female/i.test(v.name))
    ||vs.find(v=>/^en[-_]GB/i.test(v.lang))
    ||vs.find(v=>/^en/i.test(v.lang)&&/google/i.test(v.name))
    ||vs.find(v=>/^en/i.test(v.lang))||null}
if(window.speechSynthesis){pickVoice();window.speechSynthesis.onvoiceschanged=pickVoice}
function speak(text,rate=1,onEnd){
  if(!window.speechSynthesis){onEnd&&onEnd();return}
  window.speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(String(text).replace(/…/g,""));
  u.lang="en-GB";u.rate=rate;u.volume=1;if(enVoice)u.voice=enVoice;
  if(onEnd){let done=false;const f=()=>{if(!done){done=true;onEnd()}};u.onend=f;u.onerror=f}
  window.speechSynthesis.speak(u);
}
const stopSpeak=()=>window.speechSynthesis?.cancel();

function shuffled(arr,seed){const a=[...arr];let s=(Math.abs(seed)*2654435761)%4294967296||1;
  const rnd=()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296};
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const norm=s=>String(s).toLowerCase().replace(/[’‘]/g,"'").replace(/[^a-z0-9' ]/g," ").replace(/\s+/g," ").trim();
function wordScore(target,said){const t=norm(target).split(" ").filter(Boolean),
  s=new Set(norm(said).split(" ").filter(Boolean));
  return t.length?Math.round(t.filter(w=>s.has(w)).length/t.length*100):0}
function practiceLines(l,min=12,max=90){const seen=new Set();
  return l.dialogue.filter(d=>{const k=norm(d.en);
    if(seen.has(k)||d.en.length<min||d.en.length>max||/easy english conversations/i.test(d.en))return false;
    seen.add(k);return true})}
const STOP=new Set("the a an is are am i you he she it we they my your his her this that and but to of in on at for with do does what where when how".split(" "));
function cloze(line){const words=line.en.split(" ");
  const cands=words.map((w,i)=>({w:w.replace(/[^A-Za-z']/g,""),i}))
    .filter(c=>c.w.length>=4&&!STOP.has(c.w.toLowerCase())&&!/^[A-Z]/.test(c.w));
  const c=cands[Math.floor(cands.length/2)];if(!c)return null;
  const out=[...words];out[c.i]=words[c.i].replace(c.w,"_____");
  return{text:out.join(" "),answer:c.w}}
function recognition(){const C=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!C)return null;const r=new C();r.lang="en-GB";r.interimResults=false;return r}
const byN=n=>lessons.find(l=>l.n===n);
const shortTitle=t=>String(t||"").replace(/\s*\([^)]*\)\s*$/,"");
function bar(i,n){return `<div class="progress"><div class="bar"><i style="width:${n?Math.round(i/n*100):0}%"></i></div><b class="dim small">${Math.min(i+1,n)}/${n}</b></div>`}
function doneCard(score,total,action="again"){const p=total?Math.round(score/total*100):0;
  return `<section class="card center" style="padding:34px 18px"><div style="font-size:48px">${p>=80?"🏆":p>=50?"💪":"🌱"}</div>
  <div class="big mt">${score}/${total} · ${p}%</div>
  <p class="dim">${p>=80?"Rất tốt, Linh! Chỗ sai nếu có đã vào phần Ôn tập.":"Chỗ chưa đúng đã được đưa vào Ôn tập để gặp lại sau."}</p>
  <button class="btn orange" data-act="${action}">Làm lại bộ khác</button></section>`}
function speakBtn(text,label){return `<button class="speak" data-speak="${esc(text)}" aria-label="${esc(label||("Nghe: "+text))}">🔊</button>`}

/* ---------- Giao diện ---------- */
function header(){
  return `<div class="top"><img class="logo" src="icon-192.png" alt="">
  <div><div class="kicker">REAL ENGLISH · LEVEL 1</div><h1 style="font-size:23px">Giao tiếp thật, mỗi ngày một ít.</h1></div>
  <button class="iconbtn" data-act="install">⬇ Cài app</button></div>`;
}
function home(){
  const done=Object.keys(state.progress).length;
  const next=lessons.find(l=>progressOf(l.n).length<MODES.length)||lessons[lessons.length-1];
  const week=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));
    return{label:["CN","T2","T3","T4","T5","T6","T7"][d.getDay()],on:!!state.days[today(d)],today:i===6}});
  let h=header()+(notice?`<p class="notice mt">${esc(notice)}</p>`:"");
  h+=`<section class="card mt"><div class="stats">
    <div class="stat"><b style="color:var(--orange)">🔥 ${streak()}</b><span>ngày liên tiếp</span></div>
    <div class="stat"><b>${Math.round(done/(20*MODES.length)*100)}%</b><span>toàn khoá</span></div>
    <button class="stat reviewbtn" data-act="review"><b>${state.review.length}</b><span>thẻ cần ôn →</span></button></div>
    <div class="week">${week.map(d=>`<div class="day"><div class="dot ${d.on?"on":""} ${d.today?"today":""}">${d.on?"✓":"·"}</div>${d.label}</div>`).join("")}</div></section>`;
  if(next)h+=`<button class="continue" data-open="${next.n}"><span class="grow">
    <span class="sub"><b>${done?"HỌC TIẾP":"BẮT ĐẦU"} · BÀI ${next.n}</b></span>
    <b>${esc(shortTitle(next.title))}</b><span class="sub">${esc(next.grammarTitle)}</span></span><b style="font-size:22px">→</b></button>`;
  h+=`<div class="row mt2 mb"><h2 class="grow" style="margin:0">20 bài học</h2><span class="dim small"><b>20 bài</b> có sẵn</span></div><div class="grid">`;
  for(let n=1;n<=20;n++){const l=byN(n),ps=progressOf(n),pct=Math.round(ps.length/MODES.length*100);
    h+=l?`<button class="tile ${next?.n===n&&pct<100?"next":""}" data-open="${n}" aria-label="Mở bài ${n}: ${esc(l.title)}">
      <span class="row"><span class="num ${pct===100?"done":pct?"part":""}">${pct===100?"✓":n}</span><span class="grow"></span><b class="dim small">${ps.length}/${MODES.length}</b></span>
      <span class="tiletitle">${esc(shortTitle(l.title))}</span><span class="bar"><i style="width:${pct}%"></i></span></button>`
    :"";
  }
  return h+`</div>${manage()}<p class="footer">20 bài nội dung gốc có sẵn trong app · tiến độ lưu trên thiết bị này</p>`;
}
function manage(){
  return `<details class="mt2"><summary>⚙ Dữ liệu trên máy</summary>
  <p class="dim small">Sao lưu gồm tiến độ, streak và thẻ ôn để chuyển sang máy khác.</p>
  <div class="wrap"><button class="pill" data-act="export">⬇ Sao lưu tiến độ</button>
  <button class="pill" data-act="import-backup">⬆ Khôi phục tiến độ</button></div></details>`;
}
function lessonShell(l,body){
  return `<button class="back" data-act="home">← 20 bài học</button>
  <div class="kicker">BÀI ${l.n} · ${l.dialogue.length} CÂU · ${l.vocab.length} CỤM TỪ</div>
  <h1 style="font-size:24px">${esc(l.title)}</h1>
  <nav class="modes" aria-label="Chế độ học">${MODES.map(m=>{
    const p=state.progress[l.n+"|"+m[0]];
    return `<button class="pill ${view.mode===m[0]?"on":""}" data-mode="${m[0]}">${m[1]}${p?' <span style="color:var(--sage)">✓</span>':""}</button>`}).join("")}</nav>
  ${notice?`<p class="notice">${esc(notice)}</p>`:""}<div class="mt">${body}</div>
  <div class="row mt2"><button class="btn" data-nav="-1" ${!byN(l.n-1)?"disabled":""}>← Bài trước</button><span class="grow"></span>
  <button class="btn navy" data-nav="1" ${!byN(l.n+1)?"disabled":""}>Bài sau →</button></div>`;
}
function newSession(l,mode,round=0){
  stopSpeak();
  session={lesson:l.n,mode,round,i:0,score:0,missed:[],pick:"",flip:false,text:"",
    shown:false,hint:0,rate:1,vi:true,ipa:true,cur:-1,playing:false,hide:false,
    tried:false,pct:null,said:"",audio:"",err:"",recording:false,reveal:false,picked:{},checked:false};
  if(mode==="tuvung")session.items=shuffled(l.vocab,l.n*7+round);
  if(mode==="quiz")session.items=buildQuiz(l,round);
  if(mode==="chep")session.items=shuffled(practiceLines(l,14,70),l.n*17+round*57).slice(0,8);
  if(mode==="shadowing")session.items=shuffled(practiceLines(l,14,80),l.n*23+round*71).slice(0,8);
  if(mode==="noi"){const out=[];
    l.dialogue.forEach((d,i)=>{const nx=l.dialogue[i+1];
      if(d.en.includes("?")&&nx&&d.en.length>=10&&nx.en.length>=6&&!out.some(p=>p.q===d.en))
        out.push({q:d.en,qvi:d.vi,a:nx.en,avi:nx.vi})});
    session.items=shuffled(out,l.n*29+round*83).slice(0,8)}
  if(mode==="nguphap")session.items=grammarQuestions(l,round);
}
function openLesson(n,mode="nghe"){const l=byN(n);if(!l)return;
  view={name:"lesson",n,mode};notice="";newSession(l,mode);render();window.scrollTo(0,0);
  if(mode==="noi"&&session.items[0]){const s=session;setTimeout(()=>{if(session===s)speak(s.items[0].q)},250)}}
function grammarQuestions(l,round){
  const lines=shuffled(practiceLines(l,18,80),l.n*13+round);
  const pool=[...new Set(l.vocab.flatMap(v=>v.term.split(" ")).filter(w=>w.length>=4))],out=[];
  for(const line of lines){const c=cloze(line);if(!c)continue;
    const wrong=shuffled(pool.filter(w=>norm(w)!==norm(c.answer)),out.length+l.n).slice(0,3);
    if(wrong.length<3)continue;
    out.push({...c,vi:line.vi,opts:shuffled([c.answer,...wrong],out.length*3+1)});
    if(out.length>=6)break}
  return out;
}
function buildQuiz(l,round){
  const s=l.n*31+round*101,vocab=shuffled(l.vocab,s),
    lines=shuffled(practiceLines(l,15,75),s+5),qs=[];
  vocab.slice(0,4).forEach((v,i)=>{
    const wrong=shuffled(l.vocab.filter(x=>x!==v),s+i).slice(0,3).map(x=>x.meaning);
    qs.push({kind:"từ vựng",q:"“"+v.term+"” nghĩa là gì?",sub:v.ipa,listen:v.term,
      opts:shuffled([v.meaning,...wrong],s+i*3),answer:v.meaning,detail:v.example})});
  vocab.slice(4,6).forEach((v,i)=>{
    const wrong=shuffled(l.vocab.filter(x=>x!==v),s+20+i).slice(0,3).map(x=>x.term);
    qs.push({kind:"từ vựng",q:"“"+v.meaning+"” nói thế nào?",
      opts:shuffled([v.term,...wrong],s+i*7),answer:v.term,detail:v.ipa+" · "+v.example})});
  lines.slice(0,2).forEach((line,i)=>{
    const wrong=shuffled(lines.filter(x=>x!==line),s+40+i).slice(0,3).map(x=>x.en);
    qs.push({kind:"nghe hiểu",q:"Nghe rồi chọn đúng câu bạn vừa nghe",listen:line.en,
      opts:shuffled([line.en,...wrong],s+i*11),answer:line.en,detail:line.vi})});
  for(const line of lines.slice(2)){if(qs.length>=10)break;const c=cloze(line);if(!c)continue;
    const pool=[...new Set(l.vocab.flatMap(v=>v.term.split(" "))
      .filter(w=>w.length>=4&&norm(w)!==norm(c.answer)))];
    const wrong=shuffled(pool,s+qs.length).slice(0,3);if(wrong.length<3)continue;
    qs.push({kind:"điền khuyết",q:c.text,sub:line.vi,
      opts:shuffled([c.answer,...wrong],s+qs.length*3),answer:c.answer,detail:line.en})}
  return shuffled(qs,s+99);
}
function listenMode(l){
  const s=session;
  return `
  <div class="wrap mt">
    ${s.cur>=0?`<button class="btn orange" data-act="stop-listen">⏸ Dừng</button>`
      :`<button class="btn orange" data-act="play-all">▶ Nghe cả bài</button>`}
    <button class="pill ${s.rate===.75?"on":""}" data-rate="0.75">0.75</button>
    <button class="pill ${s.rate===1?"on":""}" data-rate="1">1x</button>
    <button class="pill ${s.vi?"on":""}" data-act="toggle-vi">Nghĩa</button>
</div>
  <p class="dim small">Bấm một câu để nghe riêng câu đó. IPA nằm ở phần Từ vựng của bài.</p>
  <section class="card" style="padding:8px">${l.dialogue.map((d,i)=>`
    <button class="line ${s.cur===i?"cur":""}" id="line-${i}" data-line="${i}" aria-label="Nghe câu ${i+1}">
    <span class="n">${i+1}</span><span class="grow"><span class="en">${esc(d.en)}</span>
    ${s.vi&&d.vi?`<br><span class="vi">${esc(d.vi)}</span>`:""}</span><span>🔊</span></button>`).join("")}</section>
  <button class="btn sage wide mt" data-act="heard">✓ Mình đã nghe xong bài này</button>`;
}
function playFrom(l,i){
  const s=session;s.playing=true;
  const step=k=>{if(!s.playing||session!==s)return;
    const line=l.dialogue[k];
    if(!line){s.cur=-1;s.playing=false;saveProgress(l.n,"nghe",l.dialogue.length,l.dialogue.length,[]);render();return}
    s.cur=k;render();
    document.getElementById("line-"+k)?.scrollIntoView({behavior:"smooth",block:"center"});
    speak(line.en,s.rate,()=>setTimeout(()=>step(k+1),250))};
  step(i);
}
function vocabMode(l){
  const s=session,c=s.items[s.i];
  if(!c)return doneCard(s.score,s.items.length);
  return bar(s.i,s.items.length)+`<section class="card center" style="padding:32px 18px">
    <div class="kicker">${esc((c.pos||"cụm từ").toUpperCase())}</div>
    <div class="big mt" style="font-size:32px">${esc(c.term)}</div><p class="dim">${esc(c.ipa)}</p>
    <div class="wrap" style="justify-content:center">${speakBtn(c.term)}
    <button class="pill" data-speak="${esc(c.term)}" data-speak-rate="0.7">🐢 Chậm</button></div>
    ${s.flip?`<h2 class="mt2">${esc(c.meaning)}</h2><p class="feedback dim">${esc(c.example)}</p>`
      :`<button class="btn navy mt2" data-act="flip">Lật thẻ xem nghĩa</button>`}</section>
  ${s.flip?`<div class="row mt"><button class="btn grow" data-act="vocab-no">Chưa nhớ</button>
    <button class="btn sage grow" data-act="vocab-yes">Nhớ rồi ✓</button></div>`:""}
  <h3 class="mt2">Tất cả cụm từ bài ${l.n}</h3><section class="card" style="padding:6px 14px">
  ${l.vocab.map(v=>`<div class="vocabrow"><div class="grow"><b style="color:var(--navy)">${esc(v.term)}</b>
    <span class="ipa small">${esc(v.ipa)}</span><br><span class="dim small">${esc(v.meaning)}</span></div>${speakBtn(v.term)}</div>`).join("")}</section>`;
}
function grammarMode(l){
  const s=session,qs=s.items,score=qs.filter((q,i)=>s.picked[i]===q.answer).length;
  let h=`<section class="card"><h2 style="margin-top:0">${esc(l.grammarTitle)}</h2>`;
  l.grammar.forEach((row,i)=>{
    if(row.length>1)h+=`<div class="cells ${row.length===2?"two":""} ${i===1?"head":""}">${row.map((c,j)=>`<span>${j===0?"<b>"+esc(c)+"</b>":esc(c)}</span>`).join("")}</div>`;
    else if(/Lỗi hay gặp/i.test(row[0]))h+=`<p class="warn">${esc(row[0])}</p>`;
    else h+=`<p class="${row[0].length<70?"":"dim "}small"><b>${esc(row[0])}</b></p>`;
  });
  h+=`</section><h3 class="mt2">Mẫu câu của bài</h3>`;
  for(const p of l.patterns){
    h+=`<section class="card mt"><div class="row"><h3 class="grow" style="margin:0">${esc(p.title)}</h3>${speakBtn(p.video||p.title)}</div>
    <p class="dim small" style="line-height:1.65">${esc(p.note)}</p>
    ${p.video?`<p class="small"><b style="color:var(--orange)">Trong video:</b> “${esc(p.video)}”</p>`:""}
    ${p.examples.map(e=>`<div class="example"><span class="grow">${esc(e)}</span>${speakBtn(e.split(" – ")[0]||e)}</div>`).join("")}</section>`;
  }
  h+=`<h3 class="mt2">Điền khuyết — câu thật trong bài</h3>`;
  qs.forEach((q,i)=>{h+=`<section class="card mt"><b>${i+1}. ${esc(q.text)}</b><p class="dim small">${esc(q.vi)}</p>
    <div class="wrap">${q.opts.map(o=>{
      const cls=s.checked&&o===q.answer?"sage":s.checked&&s.picked[i]===o?"orange":s.picked[i]===o?"navy":"soft";
      return `<button class="btn ${cls}" data-gq="${i}" data-gopt="${esc(o)}" ${s.checked?"disabled":""}>${esc(o)}</button>`}).join("")}</div></section>`});
  h+=s.checked?`<div class="mt">${doneCard(score,qs.length)}</div>`
    :`<button class="btn orange wide mt" data-act="check-grammar" ${Object.keys(s.picked).length<qs.length?"disabled":""}>Kiểm tra (${Object.keys(s.picked).length}/${qs.length})</button>`;
  return h;
}
function quizMode(){
  const s=session,q=s.items[s.i];
  if(!q)return doneCard(s.score,s.items.length);
  return bar(s.i,s.items.length)+`<section class="card"><div class="kicker">${esc(q.kind.toUpperCase())}</div>
  <div class="row mt"><div class="big grow" style="font-size:20px">${esc(q.q)}</div>${q.listen?speakBtn(q.listen,"Nghe câu hỏi"):""}</div>
  ${q.sub?`<p class="dim small">${esc(q.sub)}</p>`:""}
  ${q.opts.map(o=>`<button class="choice ${s.pick&&o===q.answer?"good":s.pick===o?"bad":""}" data-choice="${esc(o)}" ${s.pick?"disabled":""}>${esc(o)}</button>`).join("")}
  ${s.pick?`<div class="feedback"><b>${s.pick===q.answer?"✓ Đúng rồi!":"Đáp án: "+esc(q.answer)}</b><p class="dim small">${esc(q.detail)}</p></div>`:""}
  </section>${s.pick?`<button class="btn navy wide mt" data-act="quiz-next">Câu tiếp theo →</button>`:""}`;
}
function dictationMode(){
  const s=session,line=s.items[s.i];
  if(!line)return doneCard(s.score,s.items.length);
  const pct=wordScore(line.en,s.text),words=line.en.split(" ");
  return bar(s.i,s.items.length)+`<section class="card"><div class="wrap">
    <button class="btn orange" data-speak="${esc(line.en)}">🔊 Nghe câu</button>
    <button class="pill" data-speak="${esc(line.en)}" data-speak-rate="0.7">🐢 Chậm</button>
    <button class="pill" data-act="hint">Gợi ý 1 từ</button></div>
  ${s.hint?`<p class="dim small">${esc(words.slice(0,s.hint).join(" "))} …</p>`:""}
  <label class="small" for="dict"><b>Gõ lại câu Linh nghe được</b></label>
  <textarea id="dict" rows="2" autocapitalize="off" autocomplete="off" spellcheck="false" placeholder="Type what you hear…">${esc(s.text)}</textarea>
  ${s.shown?`<div class="feedback"><div class="big" style="color:${pct>=80?"var(--sage)":"var(--orange)"}">${pct}% đúng từ</div>
    <p class="en" style="font-size:18px">${words.map(w=>norm(s.text).split(" ").includes(norm(w))?esc(w):`<u style="color:var(--orange)">${esc(w)}</u>`).join(" ")}</p>
    <p class="dim small">${esc(line.vi)}</p></div>`
    :`<button class="btn navy wide mt" data-act="show-dict" ${s.text.trim()?"":"disabled"}>Kiểm tra</button>`}
  </section>${s.shown?`<button class="btn navy wide mt" data-act="dict-next">Câu tiếp theo →</button>`:""}`;
}
function voiceBox(){
  const s=session;
  return `<div class="mt">${s.recording
    ?`<button class="btn pulse" style="background:#dc2626;color:#fff" data-act="stop-voice">● Đang nghe… bấm để dừng</button>`
    :`<button class="btn orange" data-act="start-voice">🎙 ${s.tried?"Nói lại":"Bấm rồi nói"}</button>`}
  ${s.err?`<p class="small" style="color:var(--orange)">${esc(s.err)}</p>`:""}
  ${s.said?`<p class="feedback small"><b>Máy nghe được:</b> “${esc(s.said)}”</p>`:""}
  ${s.audio?`<audio class="mt" style="width:100%" controls src="${s.audio}" aria-label="Nghe lại giọng của mình"></audio>`:""}</div>`;
}
let stopVoiceFn=null;
async function startVoice(target,onResult){
  const s=session;s.err="";s.said="";s.audio="";
  const r=recognition();
  if(r){s.recording=true;render();
    r.onresult=e=>{const t=e.results[0]?.[0]?.transcript||"";
      s.said=t;s.recording=false;s.tried=true;onResult(wordScore(target,t),t);render()};
    r.onerror=()=>{s.recording=false;s.err="Máy chưa nghe rõ hoặc chưa cấp quyền micro. Linh thử lại, hoặc đọc to rồi tự chấm nhé.";render()};
    stopVoiceFn=()=>r.stop();
    try{r.start();return}catch(e){s.recording=false}}
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const mr=new MediaRecorder(stream),chunks=[];
    mr.ondataavailable=e=>chunks.push(e.data);
    mr.onstop=()=>{stream.getTracks().forEach(t=>t.stop());
      s.audio=URL.createObjectURL(new Blob(chunks,{type:mr.mimeType}));
      s.recording=false;s.tried=true;onResult(null,"");render()};
    s.recording=true;mr.start();stopVoiceFn=()=>mr.stop();render();
  }catch(e){s.err="Chưa dùng được micro trên máy này. Linh đọc to thành tiếng rồi tự chấm nhé.";render()}
}
function shadowingMode(){
  const s=session,line=s.items[s.i];
  if(!line)return doneCard(s.score,s.items.length);
  return bar(s.i,s.items.length)+`<section class="card">
  <p class="dim small">Nghe mẫu, rồi nói đuổi theo ngay — bắt chước cả ngữ điệu.</p>
  ${s.hide?`<div class="big dim">🙈 Đang ẩn chữ</div>`
    :`<div class="big">${esc(line.en)}</div><p class="dim small">${esc(line.vi)}</p>`}
  <div class="wrap mt"><button class="btn navy" data-speak="${esc(line.en)}">🔊 Nghe mẫu</button>
  <button class="pill" data-speak="${esc(line.en)}" data-speak-rate="0.7">🐢 Chậm</button>
  <button class="pill" data-act="repeat3">🔁 Lặp 3 lần</button>
  <button class="pill ${s.hide?"on":""}" data-act="toggle-hide">${s.hide?"Hiện chữ":"Ẩn chữ"}</button></div>
  ${voiceBox()}
  ${s.pct!==null?`<p class="big" style="font-size:20px;color:${s.pct>=70?"var(--sage)":"var(--orange)"}">Máy chấm: ${s.pct}% số từ</p>`:""}
  </section><div class="row mt"><button class="btn grow" data-act="shadow-no">Còn khó</button>
  <button class="btn sage grow" data-act="shadow-yes">${s.tried?"Ổn rồi, tiếp →":"Đọc to rồi, tiếp →"}</button></div>`;
}
function speakingMode(){
  const s=session,p=s.items[s.i];
  if(!p)return doneCard(s.score,s.items.length);
  return bar(s.i,s.items.length)+`<section class="card">
  <div class="kicker">APP HỎI — LINH TRẢ LỜI BẰNG TIẾNG ANH</div>
  <div class="row mt"><div class="big grow">${esc(p.q)}</div>${speakBtn(p.q,"Nghe lại câu hỏi")}</div>
  <p class="dim small">${esc(p.qvi)}</p>${voiceBox()}
  ${s.reveal?`<div class="feedback"><div class="row"><b class="grow" style="color:var(--navy);font-size:18px">${esc(p.a)}</b>${speakBtn(p.a)}</div>
    <p class="dim small">${esc(p.avi)}</p><p class="dim small">Câu của Linh khác mẫu mà đúng ý vẫn tính là được nhé.</p></div>`
    :`<button class="pill mt" data-act="reveal">Xem câu trả lời mẫu</button>`}
  </section><div class="row mt"><button class="btn grow" data-act="speak-no">Chưa nói được</button>
  <button class="btn sage grow" data-act="speak-yes">Nói được rồi ✓</button></div>`;
}
function reviewView(){
  const s=session,cards=s.items,c=cards[s.i];
  let h=`<button class="back" data-act="home">← Danh sách bài</button><h1>Ôn tập thông minh</h1>
  <p class="dim">Câu và từ Linh từng làm sai tự quay lại đây. Đúng 3 lần là thẻ được tốt nghiệp.</p>`;
  if(!cards.length)return h+`<section class="card center mt2" style="padding:38px"><div style="font-size:46px">🌿</div><h2>Chưa có thẻ nào cần ôn</h2><p class="dim">Làm Quiz, chính tả hay lật thẻ từ vựng — chỗ sai sẽ tự vào đây.</p></section>`;
  if(!c)return h+`<section class="card center mt2" style="padding:38px"><div style="font-size:46px">🏆</div><h2>Ôn xong ${s.score} thẻ hôm nay</h2><button class="btn orange" data-act="home">Về danh sách bài</button></section>`;
  return h+`<p class="dim small mt2"><b>Thẻ ${s.i+1}/${cards.length} · bài ${c.lesson} · ${esc(c.kind)} · đã sai ${c.misses} lần</b></p>
  <section class="card center" style="padding:34px 18px"><div class="big" style="font-size:21px">${esc(c.prompt)}</div>
  ${s.flip?`<div class="big mt2" style="color:var(--sage)">${esc(c.answer)}</div><p class="dim small">${esc(c.detail)}</p>
    <button class="pill" data-speak="${esc(/[a-z]/i.test(c.answer)?c.answer:c.prompt)}">🔊 Nghe</button>`
    :`<button class="btn navy mt2" data-act="flip">Lật thẻ</button>`}</section>
  ${s.flip?`<div class="row mt"><button class="btn grow" data-act="review-no">Chưa nhớ</button>
  <button class="btn sage grow" data-act="review-yes">Nhớ rồi ✓</button></div>`:""}`;
}
function render(){
  if(view.name==="home")app.innerHTML=home();
  else if(view.name==="review")app.innerHTML=reviewView();
  else{const l=byN(view.n);if(!l){view={name:"home"};app.innerHTML=home();return}
    const body={nghe:listenMode,quiz:quizMode,nguphap:grammarMode,tuvung:vocabMode,
      chep:dictationMode,shadowing:shadowingMode,noi:speakingMode}[view.mode](l);
    app.innerHTML=lessonShell(l,body)}
  const t=$("#dict");
  if(t)t.addEventListener("input",()=>{session.text=t.value;
    const b=document.querySelector('[data-act="show-dict"]');if(b)b.disabled=!t.value.trim()});
}
function advance(ok,missed,mode){
  const s=session;if(ok)s.score++;
  if(!ok&&missed)s.missed.push(missed);
  if(s.i+1>=s.items.length)saveProgress(view.n,mode,s.score,s.items.length,s.missed);
  s.i++;s.pick="";s.flip=false;s.text="";s.shown=false;s.hint=0;s.pct=null;
  s.tried=false;s.said="";s.audio="";s.err="";s.reveal=false;s.recording=false;
  render();
  if(mode==="noi"&&s.items[s.i])setTimeout(()=>speak(s.items[s.i].q),250);
}
async function installApp(){
  if(deferredInstall){deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;return}
  notice="Nếu chưa hiện hộp cài: mở bằng Chrome, bấm menu ⋮ rồi chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.";
  render();window.scrollTo(0,0);
}
function exportBackup(){
  const blob=new Blob([JSON.stringify({app:"real-english-l1-original",version:1,state},null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="real-english-level-1-tien-do.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
document.addEventListener("click",async e=>{
  const el=e.target.closest("button,a");if(!el)return;
  if(el.dataset.speak!==undefined){e.preventDefault();speak(el.dataset.speak,+(el.dataset.speakRate||1));return}
  if(el.dataset.open){openLesson(+el.dataset.open);return}
  if(el.dataset.mode){openLesson(view.n,el.dataset.mode);return}
  if(el.dataset.nav){openLesson(view.n+ +el.dataset.nav);return}
  if(el.dataset.rate){session.rate=+el.dataset.rate;render();return}
  if(el.dataset.line!==undefined){const l=byN(view.n),i=+el.dataset.line;
    session.playing=false;stopSpeak();session.cur=i;render();
    speak(l.dialogue[i].en,session.rate,()=>{if(session.cur===i){session.cur=-1;render()}});return}
  if(el.dataset.choice!==undefined){session.pick=el.dataset.choice;render();return}
  if(el.dataset.gq!==undefined){session.picked[+el.dataset.gq]=el.dataset.gopt;render();return}
  const act=el.dataset.act;if(!act)return;
  const l=view.n?byN(view.n):null,s=session;
  if(act==="home"){stopSpeak();view={name:"home"};notice="";render();window.scrollTo(0,0)}
  else if(act==="install")installApp();
  else if(act==="export")exportBackup();
  else if(act==="import-backup")$("#backupInput").click();
  else if(act==="review"){view={name:"review"};notice="";
    session={i:0,score:0,flip:false,items:[...state.review].sort((a,b)=>a.box-b.box||b.misses-a.misses||a.updated-b.updated)};
    render();window.scrollTo(0,0)}
  else if(act==="again"){newSession(l,view.mode,s.round+1);notice="";render();
    if(view.mode==="noi"&&session.items[0]){const ns=session;setTimeout(()=>{if(session===ns)speak(ns.items[0].q)},250)}}
  else if(act==="play-all")playFrom(l,0);
  else if(act==="stop-listen"){s.playing=false;s.cur=-1;stopSpeak();render()}
  else if(act==="toggle-vi"){s.vi=!s.vi;render()}
  else if(act==="toggle-ipa"){s.ipa=!s.ipa;render()}
  else if(act==="heard"){saveProgress(l.n,"nghe",l.dialogue.length,l.dialogue.length,[]);render()}
  else if(act==="flip"){s.flip=true;render()}
  else if(act==="toggle-hide"){s.hide=!s.hide;render()}
  else if(act==="reveal"){s.reveal=true;render()}
  else if(act==="hint"){s.hint=Math.min(s.items[s.i].en.split(" ").length,s.hint+1);render()}
  else if(act==="show-dict"){s.shown=true;render()}
  else if(act==="repeat3"){let k=0;const go=()=>{if(k++<3)speak(s.items[s.i].en,1,()=>setTimeout(go,500))};go()}
  else if(act==="vocab-yes"||act==="vocab-no"){const c=s.items[s.i];
    advance(act==="vocab-yes",{kind:"từ vựng",prompt:c.term,answer:c.meaning,detail:c.ipa+" · "+c.example},"tuvung")}
  else if(act==="quiz-next"){const q=s.items[s.i];
    advance(s.pick===q.answer,{kind:q.kind,prompt:q.q,answer:q.answer,detail:q.detail},"quiz")}
  else if(act==="dict-next"){const line=s.items[s.i];
    advance(wordScore(line.en,s.text)>=80,{kind:"chính tả",prompt:line.vi,answer:line.en,detail:""},"chep")}
  else if(act==="shadow-yes"||act==="shadow-no"){const line=s.items[s.i];
    advance(act==="shadow-yes",{kind:"shadowing",prompt:line.vi,answer:line.en,detail:""},"shadowing")}
  else if(act==="speak-yes"||act==="speak-no"){const p=s.items[s.i];
    advance(act==="speak-yes",{kind:"phản xạ nói",prompt:p.q,answer:p.a,detail:p.qvi+" — "+p.avi},"noi")}
  else if(act==="check-grammar"){s.checked=true;
    const score=s.items.filter((q,i)=>s.picked[i]===q.answer).length;
    saveProgress(l.n,"nguphap",score,s.items.length,
      s.items.filter((q,i)=>s.picked[i]!==q.answer)
        .map(q=>({kind:"điền khuyết",prompt:q.text,answer:q.answer,detail:q.vi})));
    render()}
  else if(act==="start-voice"){
    if(view.mode==="shadowing")startVoice(s.items[s.i].en,p=>{s.pct=p});
    else if(view.mode==="noi")startVoice(s.items[s.i].a,()=>{s.reveal=true});
  }
  else if(act==="stop-voice"){stopVoiceFn&&stopVoiceFn()}
  else if(act==="review-yes"||act==="review-no"){
    answerReview(s.items[s.i].id,act==="review-yes");s.score++;s.i++;s.flip=false;render()}
});
$("#backupInput").addEventListener("change",async e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  try{const j=JSON.parse(await f.text()),s=j.state||j;
    if(!s.progress||!s.days||!Array.isArray(s.review))throw new Error("sai định dạng");
    state=s;persist();notice="Đã khôi phục tiến độ ✓";
  }catch(err){notice="File sao lưu không đúng định dạng."}
  render();
});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e});
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))
  window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
lessons=LESSONS;
render();
