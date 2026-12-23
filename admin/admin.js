/* 핀톡 관리자 페이지 (4.88). 서버(PinsCode.gs)의 관리자용 요청만 쓴다. 받은 자료는 이 창 안에만 두고 저장하지 않는다.
   로그인: 같은 브라우저에서 핀톡 앱에 로그인해 두었으면 그대로 쓰고, 아니면 여기서 로그인한다(pinsAdmin). */
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0"), DAY=864e5;
const day=t=>{ if(!t) return "-"; const d=new Date(t); return `${d.getFullYear()}.${pad(d.getMonth()+1)}.${pad(d.getDate())}`; };
const dtm=t=>{ if(!t) return "-"; const d=new Date(t); return `${day(t)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const ago=t=>{ if(!t) return "-"; const m=Math.floor((Date.now()-t)/6e4); return m<1?"방금":m<60?m+"분 전":m<1440?Math.floor(m/60)+"시간 전":m<10080?Math.floor(m/1440)+"일 전":day(t); };
const num=n=>(+n||0).toLocaleString("ko-KR");
let toastT; function toast(t,ms=3200){ const e=$("#toast"); e.textContent=t; e.hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>e.hidden=true,ms); }

/* ---------- 로그인·서버 ---------- */
let C=null, own=false;
function readLogin(){
  const get=(s,k)=>{ try{ return s.getItem(k); }catch(e){ return null; } }, J=x=>{ try{ return JSON.parse(x)||null; }catch(e){ return null; } };
  const mine=J(get(sessionStorage,"pinsAdmin"))||J(get(localStorage,"pinsAdmin"));
  if(mine&&mine.tok){ own=true; return mine; }
  own=false; const a=J(get(localStorage,"pinsCloud"))||{};
  return {url:a.url||(mine&&mine.url)||"",name:a.name||(mine&&mine.name)||"",tok:mine&&mine.out?"":(a.tok||get(sessionStorage,"pinsTok")||"")};
}
function keepLogin(o,remember){ try{ sessionStorage.removeItem("pinsAdmin"); localStorage.removeItem("pinsAdmin"); (remember?localStorage:sessionStorage).setItem("pinsAdmin",JSON.stringify(o)); }catch(e){} }
const okUrl=u=>/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);
async function post(body,url=C.url){
  let r,j; try{ r=await fetch(url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body),redirect:"follow"}); }catch(e){ throw new Error("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요"); }
  try{ j=await r.json(); }catch(e){ throw new Error("서버 응답을 읽지 못했어요. 잠시 뒤에 다시 해 주세요"); }
  if(!j.ok){ const e=new Error(/알 수 없는 요청/.test(j.error||"")?"서버가 아직 새 코드로 바뀌지 않았어요. 5분쯤 뒤에 다시 해 주세요":j.error||"서버 오류"); e.raw=j.error||""; throw e; }
  return j;
}
async function api(action,o={}){
  try{ return await post({tok:C.tok,action,...o}); }
  catch(e){ if(/로그인이 필요|등록되지 않은|승인을 기다/.test(e.raw||"")) gate("로그인이 끝났어요. 다시 로그인해 주세요."); throw e; }
}
function gate(msg=""){
  closeDlg(); $("#light").hidden=true; $("#app").hidden=true; const g=$("#gate"); g.hidden=false; const u=C&&C.url||"";
  g.innerHTML=`<form class="box"><img src="../icon-192.png" alt=""><h1>핀톡 관리자</h1><p class="muted">관리자로 지정된 사람만 들어올 수 있어요.</p>
    <label class="lab" for="gU">서버 주소</label><input class="inp" id="gU" value="${esc(u)}" placeholder="https://script.google.com/…/exec" autocomplete="off" spellcheck="false">
    <label class="lab" for="gP">팀 PIN</label><input class="inp" id="gP" type="password" autocomplete="off">
    <label class="lab" for="gN">이름</label><input class="inp" id="gN" value="${esc(C&&C.name||"")}" autocomplete="username">
    <label class="lab" for="gW">비밀번호</label><input class="inp" id="gW" type="password" autocomplete="current-password">
    <label class="sw2"><input type="checkbox" id="gR">이 컴퓨터에서 로그인 유지</label>
    <p class="err" role="alert">${esc(msg)}</p><button class="btn pri" style="width:100%;height:44px">로그인</button></form>`;
  const f=$("form",g), er=t=>$(".err",g).textContent=t;
  (u?$("#gP"):$("#gU")).focus();
  f.onsubmit=async e=>{ e.preventDefault(); const url=$("#gU").value.trim(), name=$("#gN").value.trim(), pw=$("#gW").value, pin=$("#gP").value.trim(), rem=$("#gR").checked, b=$("button",f);
    if(!okUrl(url)) return er("서버 주소를 확인해 주세요. https://script.google.com 으로 시작해요."); if(!name||!pw||!pin) return er("PIN, 이름, 비밀번호를 모두 넣어 주세요.");
    b.disabled=true; er("로그인하는 중…");
    try{ const j=await post({action:"login",user:name,pw,pin,wantTok:true},url);
      if(j.newUser) throw new Error("등록되지 않은 이름이에요."); if(!j.me.admin){ post({action:"logout",tok:j.tok},url).catch(()=>{}); throw new Error("관리자가 아닌 계정이에요. 관리자에게 권한을 부탁하세요."); }
      C={url,name,tok:j.tok}; own=true; keepLogin(C,rem); start(); }
    catch(x){ er(x.message); b.disabled=false; } };
}
async function logout(){
  if(own){ api("logout").catch(()=>{}); keepLogin({url:C.url,name:C.name,out:true},false); }
  else { keepLogin({url:C.url,name:C.name,out:true},false); }   // 앱의 로그인은 그대로 두고 이 창에서만 나간다
  A=null; C={url:C.url,name:C.name,tok:""}; gate("로그아웃했어요.");
}

/* ---------- 자료 ---------- */
let A=null, X=null, view="home", loadedAt=0, loading=false;
const TEAMS0=[["공사","공사팀","#2563EB","공",false],["안전","안전팀","#EA580C","안",false],["품질","품질팀","#9333EA","품",false],["전기","전기팀","#CA8A04","전",false],["설비","설비팀","#0D9488","설",false]];
const hex=c=>/^#[0-9A-Fa-f]{6}$/.test(c)?c:"#6B7280";
const teamRow=k=>X.teams.find(t=>t[0]===k), teamName=k=>k?(teamRow(k)||[0,k])[1]:"팀 없음", teamColor=k=>hex((teamRow(k)||[])[2]), letter=k=>(teamRow(k)||[])[3]||String(k||"").charAt(0);
const memo=p=>p.rec==="memo", isOpen=p=>!memo(p)&&p.status!=="done", isDone=p=>!memo(p)&&p.status==="done";
const late=p=>isOpen(p)?Math.floor((Date.now()-p.created)/DAY):0, LATE=7;
const pgName=(d,n)=>{ const nm=(d.pageNames||[])[n-1]; return nm||(d.pages>1?n+"쪽":""); };
const pTag=p=>`<span class="pin"><i style="background:${teamColor(p.team)}"></i>${esc(p.lb)}</span>`;
const pSt=p=>memo(p)?'<span class="st m">기록</span>':isDone(p)?'<span class="st d">조치완료</span>':'<span class="st o">미조치</span>';
function prep(){
  const s=A.settings||{}, vend=(s.vendors||[]).map(v=>v[0]);
  X={teams:Array.isArray(s.teams)&&s.teams.length?s.teams:TEAMS0,D:{},pins:[],cm:{},users:A.users.filter(u=>!u.wait&&!u.off)};
  A.drawings.forEach(d=>X.D[d.id]=d);
  A.comments.forEach(c=>(X.cm[c.pinId]=X.cm[c.pinId]||[]).push(c));
  const G={};
  A.pins.forEach(p=>{ if(p.vendor===undefined&&p.work===undefined){ const t=String(p.trade||"").trim(), v=vend.find(n=>t.startsWith(n)), i=t.indexOf(" "); if(v){ p.vendor=v; p.work=t.slice(v.length).replace(/^[\s\-·/]+/,""); } else { p.vendor=i>0?t.slice(0,i):t; p.work=i>0?t.slice(i+1).trim():""; } }
    p.v=String(p.vendor||"").trim(); if(p.v==="미분류") p.v=""; p.w=String(p.work||"").trim(); p.d=X.D[p.drawingId]; p.nc=(X.cm[p.id]||[]).length; p.np=(p.photos||[]).length+(p.donePhotos||[]).length;
    const k=p.drawingId+"|"+(p.team||"")+"|"+(memo(p)?1:0); (G[k]=G[k]||[]).push(p); });
  Object.values(G).forEach(l=>l.sort((a,b)=>a.created-b.created||(String(a.id)<String(b.id)?-1:1)).forEach((p,i)=>{ p.n=i+1; p.lb=letter(p.team)+p.n; }));   // 앱과 같은 규칙: 도면·팀마다 찍은 날짜 순서
  X.pins=A.pins.filter(p=>p.d&&!p.d.deleted);
  X.by={}; X.pins.forEach(p=>(X.by[p.drawingId]=X.by[p.drawingId]||[]).push(p));
}
async function load(quiet){
  if(loading) return; loading=true; $("#reloadBtn").disabled=true; if(!quiet) $("#syncTxt").textContent="불러오는 중…";
  try{ const j=await api("adminAll"); A=j; loadedAt=Date.now(); prep(); $("#gate").hidden=true; $("#app").hidden=false; if(!(quiet&&busy())) draw(); else nav(); }
  catch(e){ if($("#gate").hidden===false&&$("#app").hidden&&!$("form",$("#gate"))) fail(e); else if(!A&&/관리자만/.test(e.message)) gate("지금 앱에 로그인된 계정은 관리자가 아니에요. 관리자 계정으로 로그인해 주세요."); else if(A) toast(e.message,4500); else if(!$("form",$("#gate"))) fail(e); }
  finally{ loading=false; $("#reloadBtn").disabled=false; sync(); }
}
function fail(e){ if(/관리자만/.test(e.message)) return gate("지금 앱에 로그인된 계정은 관리자가 아니에요. 관리자 계정으로 로그인해 주세요."); const g=$("#gate"); g.hidden=false; g.innerHTML=`<div class="box"><img src="../icon-192.png" alt=""><h1>불러오지 못했어요</h1><p>${esc(e.message)}</p><div class="acts"><button class="btn pri" id="gA">다시 해 보기</button><button class="btn" id="gB">다른 계정으로 로그인</button></div></div>`; $("#gA").onclick=start; $("#gB").onclick=()=>gate(); }
function sync(){ if(loadedAt) $("#syncTxt").textContent=ago(loadedAt)+" 불러옴"; }
/* 적고 있는 중이면 자동 새로고침이 화면을 다시 그리지 않는다 */
const busy=()=>!$("#dlg").hidden||!$("#light").hidden||(L&&(L.dirty||L.ed))||/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||"")||$$("#main textarea").some(t=>t.value.trim());
function start(){ $("#gate").hidden=false; $("#app").hidden=true; $("#gate").innerHTML='<p class="muted">불러오는 중…</p>'; load(); }

/* ---------- 창 ---------- */
let dlgOff=null;
function closeDlg(v){ const f=dlgOff; dlgOff=null; $("#dlg").hidden=true; $("#dlg").innerHTML=""; if(f) f(v); }
function dialog(html,after){ closeDlg(); const back=document.activeElement; return new Promise(res=>{ dlgOff=v=>{ res(v); if(back&&back.isConnected) back.focus(); }; const d=$("#dlg"); d.innerHTML=`<div class="box" role="dialog" aria-modal="true">${html}</div>`; d.hidden=false; if(after) after(d); const f=$("input,textarea,.pri,button",d); if(f) f.focus(); }); }
const ask=(title,text,ok="확인",danger)=>dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="foot"><button class="btn" data-dlg="0">취소</button><button class="btn ${danger?"pri":"dark"}" data-dlg="1">${esc(ok)}</button></div>`).then(v=>v==="1");
const askText=(title,text,val,ok,o={})=>dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p><form><input class="inp" id="dVal" value="${esc(val||"")}" maxlength="${o.max||80}" autocomplete="off"><div class="foot"><button type="button" class="btn" data-dlg="">취소</button><button class="btn dark">${esc(ok)}</button></div></form>`,d=>{ $("form",d).onsubmit=e=>{ e.preventDefault(); const v=$("#dVal").value.trim(); if(v.length<(o.min||1)) return toast(o.min>1?`${o.min}자 이상 적어 주세요`:"내용을 적어 주세요"); closeDlg(v); }; });
const pickPeople=(title,text,names,ok,msg)=>dialog(`<h2>${esc(title)}</h2><p>${esc(text)}</p>${names.length?`<div class="people">${names.map(n=>`<label><input type="checkbox" value="${esc(n)}">${esc(n)}</label>`).join("")}</div>`:'<p class="muted">고를 수 있는 사람이 없어요.</p>'}${msg?`<label class="lab" for="dM">전할 말 <small>· 선택</small></label><textarea class="inp" id="dM" rows="2" maxlength="300"></textarea>`:""}<div class="foot"><button class="btn" data-dlg="">취소</button><button class="btn dark" id="dGo" ${names.length?"":"disabled"}>${esc(ok)}</button></div>`,d=>{ $("#dGo").onclick=()=>{ const to=$$(".people input:checked",d).map(x=>x.value); if(!to.length) return toast("보낼 사람을 골라 주세요"); closeDlg({to,msg:msg?$("#dM").value.trim():""}); }; });
async function copy(t){ try{ await navigator.clipboard.writeText(t); toast("복사했어요"); }catch(e){ toast("복사하지 못했어요. 글자를 직접 골라 복사해 주세요"); } }

/* ---------- 메뉴 ---------- */
const IC={home:'<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',pins:'<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.300"/>',draw:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>',users:'<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c.6-4 3-6 6.500-6s5.900 2 6.500 6M16 5a3.300 3.300 0 0 1 0 6.200M18 14.300c2 .8 3.100 2.700 3.500 5.700"/>',lists:'<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>',fb:'<path d="M4 5h16v11H9l-5 4z"/>',set:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'};
const MENU=[["home","현황"],["pins","핀"],["draw","도면"],["users","사용자"],["lists","팀·업체·공종"],["fb","문의"],["set","설정"]];
const waits=()=>A.users.filter(u=>u.wait), news=()=>A.feedback.filter(f=>f.state==="new");
function nav(){ const n={pins:num(X.pins.length),draw:num(A.drawings.filter(d=>!d.deleted).length),users:X.users.length}, hot={users:waits().length,fb:news().length};
  $("#nav").innerHTML=MENU.map(([k,t])=>`<a href="#${k}" ${view===k?'aria-current="page"':""}><svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>${t}${hot[k]?`<span class="n hot" title="처리할 일">${hot[k]}</span>`:n[k]?`<span class="n">${n[k]}</span>`:""}</a>`).join("");
  $("#sideSite").textContent=A.settings.site||""; $("#whoName").textContent=A.me.name; }
let stay=false;
async function route(){
  const k=location.hash.slice(1), to=MENU.some(m=>m[0]===k)?k:"home"; if(stay){ stay=false; return; }
  if(view==="lists"&&to!=="lists"&&L&&L.dirty){ stay=true; location.hash="lists"; if(!await ask("저장하지 않고 나갈까요?","고친 팀·업체·공종 목록이 사라져요.","나가기",true)) return; L=null; stay=false; location.hash=to; view=to; if(A) draw(); return; }
  if(to!=="lists") L=null; view=to; if(A){ draw(); $("#main").scrollTop=0; }
}
function draw(){ const m=$("#main"), sc=$$(".tw,.pb",m).map(e=>e.scrollTop), top=m.scrollTop; nav(); const t=MENU.find(x=>x[0]===view)[1]; $("#title").textContent=t; document.title=t+" · 핀톡 관리자"; V[view](m); m.scrollTop=top; $$(".tw,.pb",m).forEach((e,i)=>{ if(sc[i]) e.scrollTop=sc[i]; }); }
const V={};

/* ---------- 현황 ---------- */
const F0=()=>({q:"",d:"",t:"",v:"",w:"",s:"",p:"",sort:"created",dir:-1,n:100});
let F=F0(), selPin=null;
const goPins=o=>{ F=Object.assign(F0(),o); selPin=null; if(location.hash==="#pins") draw(); else location.hash="pins"; };
const weekOf=t=>{ const d=new Date(t); d.setHours(0,0,0,0); d.setDate(d.getDate()-(d.getDay()+6)%7); return d.getTime(); };
function barList(rows,act){ const mx=Math.max(1,...rows.map(r=>r.o)); return rows.length?`<div class="bars">${rows.map(r=>`<div class="barrow" data-act="${act}" data-k="${esc(r.k)}"><button class="bn" title="${esc(r.n)}">${r.c?`<i style="background:${r.c}"></i>`:""}${esc(r.n)}</button><span class="track"><i style="width:${r.o/mx*100}%;${r.o?"":"display:none"}"></i></span><span class="bv"><b>${num(r.o)}</b> / ${num(r.a)}</span></div>`).join("")}</div>`:'<p class="empty">핀이 아직 없어요.</p>'; }
const group=(l,f)=>{ const m=new Map(); l.forEach(p=>{ if(memo(p)) return; const k=f(p); const o=m.get(k)||{k,o:0,a:0}; o.a++; if(isOpen(p)) o.o++; m.set(k,o); }); return [...m.values()].sort((a,b)=>b.o-a.o||b.a-a.a); };
V.home=m=>{
  const P=X.pins, op=P.filter(isOpen), dn=P.filter(isDone), old=op.filter(p=>late(p)>LATE), all=op.length+dn.length, w0=weekOf(Date.now());
  const wn=P.filter(p=>p.created>=w0).length, wd=dn.filter(p=>+p.doneAt>=w0).length;
  const td=[[waits().length,"가입 신청 승인","승인해야 로그인할 수 있어요","go","users"],[news().length,"답장하지 않은 문의","문의·개선 요청·오류 신고","go","fb"],[old.length,`${LATE}일 넘게 미조치인 핀`,"오래된 것부터 볼 수 있어요","old",""],[op.filter(p=>!p.v&&p.team!=="품질").length,"업체가 정해지지 않은 미조치 핀","업체를 정하면 조치를 요청하기 쉬워요","nov",""],[A.me.pinWeak?1:0,"팀 PIN 바꾸기","지금 PIN이 6자보다 짧아요","go","set"]].filter(x=>x[0]);
  const W=Array.from({length:8},(_,i)=>{ const d=new Date(w0); d.setDate(d.getDate()-7*(7-i)); const e=new Date(d); e.setDate(e.getDate()+7); return {s:+d,e:+e,n:0,d:0}; });
  P.forEach(p=>{ const a=W.find(w=>p.created>=w.s&&p.created<w.e); if(a) a.n++; if(isDone(p)){ const b=W.find(w=>+p.doneAt>=w.s&&+p.doneAt<w.e); if(b) b.d++; } });
  const mx0=Math.max(4,...W.map(w=>Math.max(w.n,w.d))), st=[1,2,3,5,10,20,25,50,100,200,500,1000].find(s=>s*4>=mx0)||Math.ceil(mx0/4), mx=st*4, md=t=>{ const d=new Date(t); return `${d.getMonth()+1}.${d.getDate()}`; };
  const ev=[]; P.forEach(p=>{ ev.push({t:p.created,k:"새 핀",p,by:p.by,x:p.text}); if(isDone(p)&&p.doneAt) ev.push({t:+p.doneAt,k:"조치완료",p,by:p.doneBy,x:p.doneText||p.text}); (X.cm[p.id]||[]).forEach(c=>ev.push({t:c.created,k:"댓글",p,by:c.by,x:c.text})); }); ev.sort((a,b)=>b.t-a.t);
  m.innerHTML=`<div class="kpis">
    <button class="kpi" data-act="kopen"><span>미조치</span><b>${num(op.length)}<i>개</i></b><small>${old.length?`<em>${LATE}일 넘은 것 ${num(old.length)}개</em>`:`${LATE}일 넘은 핀이 없어요`}</small></button>
    <div class="kpi"><span>조치율</span><b>${all?Math.round(dn.length/all*100):0}<i>%</i></b><small>조치 관리 핀 ${num(all)}개 중 ${num(dn.length)}개 완료</small></div>
    <div class="kpi"><span>이번 주</span><b>${num(wn)}<i>개 새로 찍음</i></b><small>${num(wd)}개 조치완료</small></div>
    <button class="kpi" data-act="go" data-k="draw"><span>협업 도면</span><b>${num(A.drawings.filter(d=>!d.deleted).length)}<i>개</i></b><small>사용자 ${num(X.users.length)}명 · 개인 도면 ${num(A.privateCount)}개는 본인만 봐요</small></button></div>
  <div class="grid g2"><section class="card"><h2>처리할 일</h2>${td.length?`<ul class="todo">${td.map(t=>`<li><button data-act="${t[3]}" data-k="${t[4]}"><b>${num(t[0])}</b><span>${t[1]}<small>${t[2]}</small></span>›</button></li>`).join("")}</ul>`:'<p class="empty">지금 처리할 일이 없어요.</p>'}</section>
    <section class="card"><h2>주별 핀 <small>최근 8주, 월요일부터</small><span class="legend"><span><i style="background:var(--blue)"></i>새로 찍음</span><span><i style="background:var(--green)"></i>조치완료</span></span></h2>
      <div class="cols">${[0,1,2,3,4].map(i=>`<div class="gl" style="bottom:${i*25}%"><span>${i*st}</span></div>`).join("")}${W.map(w=>`<div class="wk" data-tip="${md(w.s)} ~ ${md(w.e-1)}\n새로 찍음 ${w.n}개\n조치완료 ${w.d}개"><i style="height:${w.n/mx*100}%;background:var(--blue)"></i><i style="height:${w.d/mx*100}%;background:var(--green)"></i></div>`).join("")}</div>
      <div class="xl">${W.map((w,i)=>`<span>${i===7?"이번 주":md(w.s)}</span>`).join("")}</div>
      <details class="tv"><summary>표로 보기</summary><table><tr><th>주 시작</th><th>새로 찍음</th><th>조치완료</th></tr>${W.map(w=>`<tr><td>${md(w.s)}</td><td>${w.n}</td><td>${w.d}</td></tr>`).join("")}</table></details></section></div>
  <div class="grid g3"><section class="card"><h2>팀별 미조치 <small>미조치 / 전체</small></h2>${barList(group(P,p=>p.team||"").map(r=>({...r,n:teamName(r.k),c:teamColor(r.k)})),"kt")}</section>
    <section class="card"><h2>업체별 미조치 <small>많은 순 8곳</small></h2>${barList(group(P.filter(p=>p.team!=="품질"),p=>p.v).slice(0,8).map(r=>({...r,k:r.k||"-",n:r.k||"업체 미분류"})),"kv")}</section>
    <section class="card"><h2>도면별 미조치 <small>많은 순 8개</small></h2>${barList(group(P,p=>p.drawingId).slice(0,8).map(r=>({...r,n:X.D[r.k].name})),"kd")}</section></div>
  <section class="card" style="margin-top:14px"><h2>최근 활동</h2>${ev.length?`<ul class="act">${ev.slice(0,12).map(e=>`<li><button data-act="openpin" data-k="${esc(e.p.id)}"><span class="muted">${ago(e.t)}</span><span class="st ${e.k==="조치완료"?"d":e.k==="댓글"?"w":"m"}" style="justify-self:start">${e.k}</span><span class="t">${pTag(e.p)}&nbsp; ${esc(e.x||"내용 없음")}</span><span class="muted hideS">${esc(e.p.d.name)} · ${esc(e.by||"-")}</span></button></li>`).join("")}</ul>`:'<p class="empty">아직 활동이 없어요.</p>'}</section>`;
};

/* ---------- 핀 ---------- */
const PER=[["","전체 기간"],["7","최근 7일"],["30","최근 30일"],["m","이번 달"],["old","오래된 미조치"]];
function pinsBase(){ const q=F.q.trim().toLowerCase(), now=Date.now(), n=new Date(), m0=new Date(n.getFullYear(),n.getMonth(),1).getTime();
  return X.pins.filter(p=>(!F.d||p.drawingId===F.d)&&(!F.t||(p.team||"-")===F.t)&&(!F.v||(p.v||"-")===F.v)&&(!F.w||p.w===F.w)
    &&(!F.p||(F.p==="m"?p.created>=m0:F.p==="old"?late(p)>LATE:p.created>=now-F.p*DAY))
    &&(!q||[p.lb,p.text,p.doneText,p.v,p.w,p.by,p.doneBy,p.d.name,...(X.cm[p.id]||[]).map(c=>c.text)].join(" ").toLowerCase().includes(q))); }
const SORT={lb:p=>[teamName(p.team),memo(p)?1:0,p.n],st:p=>memo(p)?2:isDone(p)?1:0,text:p=>p.text||"",d:p=>p.d.name,v:p=>p.v||"힣",w:p=>p.w||"힣",by:p=>p.by||"",created:p=>p.created,late:p=>late(p)};
function cmp(a,b){ if(Array.isArray(a)){ for(let i=0;i<a.length;i++){ const c=cmp(a[i],b[i]); if(c) return c; } return 0; } return typeof a==="string"?a.localeCompare(b,"ko",{numeric:true}):a-b; }
function pinsNow(){ const S={o:isOpen,d:isDone,m:memo}, f=SORT[F.sort]; return pinsBase().filter(p=>!F.s||S[F.s](p)).sort((a,b)=>cmp(f(a),f(b))*F.dir||b.created-a.created); }
const opt=(l,v,all)=>`<option value="">${all}</option>`+l.map(([k,n])=>`<option value="${esc(k)}" ${k===v?"selected":""}>${esc(n)}</option>`).join("");
V.pins=m=>{
  const uniq=f=>[...new Set(X.pins.map(f))], vs=uniq(p=>p.v).filter(Boolean).sort((a,b)=>a.localeCompare(b,"ko")), ws=uniq(p=>p.w).filter(Boolean).sort((a,b)=>a.localeCompare(b,"ko")), ds=Object.keys(X.by).map(id=>[id,X.D[id].name]).sort((a,b)=>cmp(a[1],b[1]));
  const ts=X.teams.map(t=>[t[0],t[1]]); if(X.pins.some(p=>!p.team)) ts.push(["-","팀 없음"]);
  if(!$("#pQ",m)) m.innerHTML=`<div class="fill"><div class="bar" id="pBar"></div><div class="split" id="pSplit"><div class="tw" id="pT"></div><aside class="pane" id="pP" hidden aria-label="핀 자세히"></aside></div></div>`;
  const keep=document.activeElement&&document.activeElement.id==="pQ"&&document.activeElement.selectionStart;
  $("#pBar").innerHTML=`<input class="inp q" id="pQ" type="search" placeholder="내용·업체·사람·댓글에서 찾기  ( / )" value="${esc(F.q)}" autocomplete="off"><span class="seg" id="pS" role="group" aria-label="조치 상태"></span>
    <select class="inp" data-f="d" aria-label="도면" style="max-width:210px">${opt(ds,F.d,"모든 도면")}</select><select class="inp" data-f="t" aria-label="팀">${opt(ts,F.t,"모든 팀")}</select>
    <select class="inp" data-f="v" aria-label="업체" style="max-width:150px">${opt([...vs.map(v=>[v,v]),["-","업체 미분류"]],F.v,"모든 업체")}</select><select class="inp" data-f="w" aria-label="공종" style="max-width:130px">${opt(ws.map(v=>[v,v]),F.w,"모든 공종")}</select>
    <select class="inp" data-f="p" aria-label="기간">${PER.map(([k,n])=>`<option value="${k}" ${F.p===k?"selected":""}>${n}</option>`).join("")}</select>
    <button class="btn" data-act="preset" id="pReset">거르기 지우기</button><span class="sp"></span><button class="btn dark" data-act="xls">엑셀로 받기</button>`;
  if(typeof keep==="number"){ $("#pQ").focus(); $("#pQ").setSelectionRange(keep,keep); }
  pinTable(); pinPane();
};
function pinTable(){
  const base=pinsBase(), l=pinsNow(), c=[base.length,base.filter(isOpen).length,base.filter(isDone).length,base.filter(memo).length];
  $("#pS").innerHTML=[["","전체"],["o","미조치"],["d","조치완료"],["m","기록"]].map(([k,n],i)=>`<button data-act="pst" data-k="${k}" aria-pressed="${F.s===k}">${n}<small>${num(c[i])}</small></button>`).join("");
  $("#pReset").disabled=!(F.q||F.d||F.t||F.v||F.w||F.s||F.p);
  const H=[["lb","핀"],["st","상태"],["text","내용"],["d","도면"],["v","업체","hideP"],["w","공종","hideP"],["by","만든 사람","hideM hideP"],["created","찍은 날"],["late","지난 날","r"]];
  $("#pT").innerHTML=l.length?`<table class="t"><thead><tr>${H.map(([k,n,cl])=>`<th class="${cl||""}" ${F.sort===k?`aria-sort="${F.dir>0?"ascending":"descending"}"`:""}><button data-act="sort" data-k="${k}">${n}${F.sort===k?(F.dir>0?" ↑":" ↓"):""}</button></th>`).join("")}<th class="hideM hideP">사진·댓글</th></tr></thead><tbody>${l.slice(0,F.n).map(p=>`<tr data-row data-act="row" data-k="${esc(p.id)}" class="${selPin===p.id?"on":""}"><td>${pTag(p)}</td><td>${pSt(p)}</td><td class="x" title="${esc(p.text)}">${esc(p.text)||'<span class="muted">내용 없음</span>'}</td><td class="d1" title="${esc(p.d.name)}">${esc(p.d.name)}${pgName(p.d,p.page)&&p.d.pages>1?`<br><small class="muted">${esc(pgName(p.d,p.page))}</small>`:""}</td><td class="nw hideP">${esc(p.v)||'<span class="muted">-</span>'}</td><td class="nw hideP">${esc(p.w)||'<span class="muted">-</span>'}</td><td class="nw hideM hideP">${esc(p.by)}</td><td class="nw">${day(p.created)}</td><td class="r nw">${isOpen(p)?`<span class="${late(p)>LATE?"late":""}">${late(p)}일</span>`:'<span class="muted">-</span>'}</td><td class="nw hideM hideP muted">${p.np?`사진 ${p.np}`:""}${p.np&&p.nc?" · ":""}${p.nc?`댓글 ${p.nc}`:""}</td></tr>`).join("")}</tbody></table>${l.length>F.n?`<div class="more"><button class="btn" data-act="more">다음 100개 더 보기 (${num(l.length-F.n)}개 남음)</button></div>`:""}`:`<p class="empty">${X.pins.length?"조건에 맞는 핀이 없어요.":"협업 도면에 찍은 핀이 아직 없어요."}</p>`;
}
const PH=new Map();
function photo(did,id,size){ const k=id+"@"+size; if(!PH.has(k)){ const p=api("photo",{id,size}).then(j=>{ const b=atob(j.data), h=b.slice(0,12); const mt=h.startsWith("\x89PNG")?"image/png":h.slice(8,12)==="WEBP"?"image/webp":"image/jpeg"; const u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return URL.createObjectURL(new Blob([u],{type:mt})); }); p.catch(()=>PH.delete(k)); PH.set(k,p); if(PH.size>240){ const o=PH.keys().next().value, q=PH.get(o); PH.delete(o); q.then(u=>setTimeout(()=>URL.revokeObjectURL(u),6e4)).catch(()=>{}); } } return PH.get(k); }
const phGrid=(l,off)=>`<div class="phs">${l.map((x,i)=>`<button data-act="light" data-i="${i+off}" data-ph="${esc(x.id)}" aria-label="사진 크게 보기">불러오는 중</button>`).join("")}</div>`;
function pinPane(){
  const p=selPin&&X.pins.find(x=>x.id===selPin), e=$("#pP"); $("#pSplit").classList.toggle("open",!!p); e.hidden=!p; if(!p){ selPin=null; e.innerHTML=""; return; }
  const a=p.photos||[], b=p.donePhotos||[], cs=X.cm[p.id]||[], ck=p.crack;
  e.innerHTML=`<div class="ph"><h2>${pTag(p)} &nbsp;${pSt(p)}</h2><button class="ib" data-act="step" data-k="-1" aria-label="이전 핀" title="이전 핀 (↑)">↑</button><button class="ib" data-act="step" data-k="1" aria-label="다음 핀" title="다음 핀 (↓)">↓</button><button class="ib" data-act="unsel" aria-label="닫기" title="닫기 (Esc)">✕</button></div>
  <div class="pb"><div class="txt" style="margin-top:0">${esc(p.text)||'<span class="muted">내용 없음</span>'}</div>
    <dl class="kv"><dt>도면</dt><dd>${esc(p.d.name)}${p.d.pages>1?" · "+esc(pgName(p.d,p.page)):""}</dd><dt>팀</dt><dd>${esc(teamName(p.team))}</dd>${p.team==="품질"?`<dt>종류</dt><dd>${esc(p.w)||"-"}</dd>`:`<dt>업체 · 공종</dt><dd>${esc(p.v)||"미분류"} · ${esc(p.w)||"-"}</dd>`}<dt>찍은 날</dt><dd>${dtm(p.created)} · ${esc(p.by)}${isOpen(p)?` · <span class="${late(p)>LATE?"late":""}">${late(p)}일 지남</span>`:""}</dd>${isDone(p)?`<dt>조치완료</dt><dd>${dtm(+p.doneAt)} · ${esc(p.doneBy||"-")}</dd>`:""}${ck&&(ck.w||ck.len)?`<dt>균열</dt><dd>폭 ${esc(ck.w||"-")} mm · 길이 ${esc(ck.len||"-")} m</dd>`:""}</dl>
    ${a.length?`<h3>사진 ${memo(p)?"":"(조치 전) "}${a.length}장</h3>${phGrid(a,0)}`:""}${b.length||p.doneText?`<h3>조치 후${b.length?` ${b.length}장`:""}</h3>${p.doneText?`<div class="txt" style="margin:0 0 10px">${esc(p.doneText)}</div>`:""}${b.length?phGrid(b,a.length):""}`:""}
    <h3>댓글 ${cs.length}개</h3>${cs.map(c=>`<div class="cm"><b>${esc(c.by)}</b><small>${dtm(c.created)}${c.edited?" · 수정됨":""}</small><p>${esc(c.text)}</p></div>`).join("")||'<p class="muted" style="margin:0">아직 댓글이 없어요.</p>'}
    <label class="lab" for="cmT">댓글 달기</label><textarea class="inp" id="cmT" rows="2" maxlength="1000"></textarea><div class="acts" style="margin-top:8px;justify-content:flex-end"><button class="btn sm" data-act="cmadd">등록</button></div></div>
  <div class="pf"><a class="btn dark" style="display:grid;place-items:center;text-decoration:none" href="../?open=${encodeURIComponent(p.drawingId)}&pin=${encodeURIComponent(p.id)}" target="pintalk">앱에서 열기 ↗</a><button class="btn" data-act="call">이 핀 봐 달라고 호출하기</button></div>`;
  $$("[data-ph]",e).forEach(x=>photo(p.drawingId,x.dataset.ph,480).then(u=>{ if(x.isConnected) x.innerHTML=`<img src="${u}" alt="">`; }).catch(()=>{ x.textContent="불러오지 못함"; }));
}
let LT=null;
function light(i){ const p=X.pins.find(x=>x.id===selPin), l=(p.photos||[]).map(x=>[x,memo(p)?"사진":"조치 전"]).concat((p.donePhotos||[]).map(x=>[x,"조치 후"])); i=(i+l.length)%l.length; LT=i; const e=$("#light"), [x,t]=l[i]; e.hidden=false;
  e.innerHTML=`<p>불러오는 중…</p>${l.length>1?'<button class="lb" style="left:18px" data-act="lt" data-k="-1" aria-label="이전 사진">‹</button><button class="lb" style="right:18px" data-act="lt" data-k="1" aria-label="다음 사진">›</button>':""}<button class="lb" style="top:16px;right:18px" data-act="ltx" aria-label="닫기">✕</button><span class="cap">${t} · ${i+1} / ${l.length}</span>`;
  photo(p.drawingId,x.id,1600).then(u=>{ if(LT===i&&!e.hidden) $("p,img",e).outerHTML=`<img src="${u}" alt="${t} 사진">`; }).catch(()=>{ if(LT===i) $("p",e).textContent="사진을 불러오지 못했어요."; }); }
let xl; const loadXl=()=>window.ExcelJS?Promise.resolve():xl=xl||new Promise((res,rej)=>{ const s=document.createElement("script"); s.src="../lib/exceljs.min.js"; s.onload=res; s.onerror=()=>{ xl=null; rej(new Error("엑셀 기능을 불러오지 못했어요")); }; document.head.append(s); });
async function xls(b){
  const l=pinsNow(); if(!l.length) return toast("받을 핀이 없어요"); b.disabled=true;
  try{ await loadXl(); const w=new ExcelJS.Workbook(), s=w.addWorksheet("핀 목록",{views:[{state:"frozen",ySplit:1}]});
    s.columns=[["핀",8],["상태",10],["내용",52],["도면",28],["쪽",16],["팀",11],["업체",16],["공종",13],["만든 사람",11],["찍은 날",12],["지난 날(미조치)",15],["조치완료 날",13],["완료한 사람",12],["조치 후 코멘트",36],["사진 수",9],["댓글 수",9]].map(([header,width])=>({header,width}));
    const D=t=>{ if(!t) return null; const d=new Date(+t); return new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())); };
    l.forEach(p=>s.addRow([p.lb,memo(p)?"기록":isDone(p)?"조치완료":"미조치",p.text||"",p.d.name,pgName(p.d,p.page),teamName(p.team),p.v,p.w,p.by,D(p.created),isOpen(p)?late(p):null,isDone(p)?D(p.doneAt):null,isDone(p)?p.doneBy||"":"",p.doneText||"",p.np,p.nc]));
    s.getColumn(10).numFmt=s.getColumn(12).numFmt="yyyy-mm-dd"; s.eachRow((r,i)=>{ r.alignment={vertical:"middle",wrapText:true}; if(i===1){ r.font={bold:true}; r.height=24; r.eachCell(c=>{ c.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFE4E4E1"}}; }); } }); s.autoFilter={from:{row:1,column:1},to:{row:l.length+1,column:16}};
    const u=URL.createObjectURL(new Blob([await w.xlsx.writeBuffer()],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"})), a=document.createElement("a"); a.href=u; a.download=`핀톡_핀목록_${day(Date.now()).replace(/\./g,"").slice(2)}.xlsx`; a.click(); setTimeout(()=>URL.revokeObjectURL(u),3e4); toast(`핀 ${num(l.length)}개를 엑셀로 받았어요`);
  }catch(e){ toast(e.message); } finally{ b.disabled=false; } }

/* ---------- 도면 ---------- */
let DF={q:"",del:false,sort:"open",dir:-1}, selD=null;
const dStat=d=>{ const l=X.by[d.id]||A.pins.filter(p=>p.drawingId===d.id), o=l.filter(isOpen).length, n=l.filter(isDone).length, t=Math.max(0,...l.map(p=>p.updated||0)); return {o,n,a:l.length,r:o+n?Math.round(n/(o+n)*100):-1,t,parts:[...new Set(l.flatMap(p=>[p.by,isDone(p)?p.doneBy:""]).filter(Boolean))]}; };
V.draw=m=>{
  const all=A.drawings.map(d=>({d,s:dStat(d)})), l=all.filter(x=>!!x.d.deleted===DF.del&&(!DF.q||(x.d.name+" "+x.d.by).toLowerCase().includes(DF.q.toLowerCase()))), f={name:x=>x.d.name,open:x=>x.s.o,rate:x=>x.s.r,mem:x=>x.d.members.length,by:x=>x.d.by,created:x=>x.d.created,upd:x=>x.s.t,size:x=>x.d.size}[DF.sort]; l.sort((a,b)=>cmp(f(a),f(b))*DF.dir);
  const H=[["name","도면 이름"],["open","미조치","r"],["rate","조치율"],["mem","협업 인원","r"],["by","올린 사람"],["created","올린 날","hideM"],["upd","최근 핀 변경"],["size","크기","r hideM"]], n=all.filter(x=>x.d.deleted).length, sd=selD&&all.find(x=>x.d.id===selD&&!!x.d.deleted===DF.del);
  if(!$("#dQ",m)) m.innerHTML=`<div class="fill"><div class="bar"><input class="inp q" id="dQ" type="search" placeholder="도면 이름·올린 사람 찾기  ( / )" value="${esc(DF.q)}" autocomplete="off"><span class="seg" id="dS"></span><span class="sp"></span><span class="muted">개인 도면은 만든 사람만 볼 수 있어서 여기에 나오지 않아요</span></div><div class="split" id="dW"><div class="tw" id="dT"></div><aside class="pane" id="dP" aria-label="도면 자세히"></aside></div></div>`;
  $("#dS").innerHTML=`<button data-act="ddel" data-k="" aria-pressed="${!DF.del}">사용 중<small>${all.length-n}</small></button><button data-act="ddel" data-k="1" aria-pressed="${DF.del}">삭제됨<small>${n}</small></button>`;
  $("#dT").innerHTML=l.length?`<table class="t"><thead><tr>${H.map(([k,t,c])=>`<th class="${c||""}" ${DF.sort===k?`aria-sort="${DF.dir>0?"ascending":"descending"}"`:""}><button data-act="dsort" data-k="${k}">${t}${DF.sort===k?(DF.dir>0?" ↑":" ↓"):""}</button></th>`).join("")}</tr></thead><tbody>${l.map(({d,s})=>`<tr data-row data-act="drow" data-k="${esc(d.id)}" class="${selD===d.id?"on":""}"><td><b>${esc(d.name)}</b>${d.locked?' <span class="st m">비밀번호</span>':""}<br><small class="muted">${d.pages}쪽${d.kind?" · "+esc(d.kind.toUpperCase()):""} · 핀 ${s.a}개</small></td><td class="r">${s.o?`<b class="late">${s.o}</b>`:0}</td><td>${s.r<0?'<span class="muted">-</span>':`<span class="prog"><u><i style="width:${s.r}%"></i></u>${s.r}%</span>`}</td><td class="r">${d.members.length}</td><td class="nw">${esc(d.by)||"-"}</td><td class="nw hideM">${day(d.created)}</td><td class="nw">${s.t?ago(s.t):"-"}</td><td class="r nw hideM">${d.size?(d.size/1048576).toFixed(1)+" MB":"-"}</td></tr>`).join("")}</tbody></table>`:`<p class="empty">${DF.del?"삭제한 도면이 없어요.":"도면이 없어요."}</p>`;
  $("#dW").classList.toggle("open",!!sd); const e=$("#dP"); e.hidden=!sd; if(!sd){ selD=null; e.innerHTML=""; return; }
  const {d,s}=sd, inv=A.invites.filter(i=>i.drawingId===d.id), ext=s.parts.filter(p=>p!==d.by&&!d.members.includes(p));
  e.innerHTML=`<div class="ph"><h2>${esc(d.name)}</h2><button class="ib" data-act="dunsel" aria-label="닫기" title="닫기 (Esc)">✕</button></div><div class="pb">
    <dl class="kv"><dt>핀</dt><dd>미조치 ${s.o} · 완료 ${s.n} · 기록 ${s.a-s.o-s.n}</dd><dt>쪽</dt><dd>${d.pages}쪽${(d.pageNames||[]).filter(Boolean).length?" · "+esc(d.pageNames.filter(Boolean).join(", ")):""}</dd><dt>올림</dt><dd>${day(d.created)} · ${esc(d.by)||"-"}</dd><dt>비밀번호</dt><dd>${d.locked?"걸려 있음":"없음"}</dd></dl>
    ${d.deleted?'<p class="warn" style="margin-top:18px">삭제한 도면이에요. 되살리면 핀과 함께 협업 도면 목록에 다시 나와요.</p>':`<h3>협업하는 사람 ${d.members.length+(d.by?1:0)}명</h3>${d.by?`<div class="pp"><span>${esc(d.by)}</span><small class="muted">올린 사람</small></div>`:""}${d.members.map(n=>`<div class="pp"><span>${esc(n)}${s.parts.includes(n)?' <small class="muted">핀 있음</small>':""}</span><button class="btn sm" data-act="dkick" data-k="${esc(n)}">빼기</button></div>`).join("")}
    ${inv.length?`<h3>답을 기다리는 협업 요청 ${inv.length}건</h3>${inv.map(i=>`<div class="pp"><span>${esc(i.to)}</span><small class="muted">${ago(i.created)}</small></div>`).join("")}`:""}
    ${ext.length?`<h3>핀으로 참여한 사람 ${ext.length}명</h3><p class="hint" style="margin-top:0">${esc(ext.join(", "))}<br>이 도면에 핀을 찍거나 조치완료한 사람은 협업에서 빼도 계속 볼 수 있어요.</p>`:""}<p class="hint">관리자는 협업에 없어도 모든 협업 도면을 볼 수 있어요.</p>`}</div>
  <div class="pf">${d.deleted?'<button class="btn dark" data-act="drest">되살리기</button>':`<button class="btn dark" data-act="dinv">협업 요청 보내기</button><button class="btn" data-act="dpins">핀 보기</button><button class="btn" data-act="dname">이름 바꾸기</button><button class="btn" data-act="dlock">${d.locked?"비밀번호 바꾸기·풀기":"비밀번호 걸기"}</button><button class="btn danger" data-act="ddelete">삭제</button>`}</div>`;
};
const putD=d=>{ const i=A.drawings.findIndex(x=>x.id===d.id), size=i>=0?A.drawings[i].size:0; if(i>=0) A.drawings[i]={...d,size}; prep(); draw(); };

/* ---------- 사용자 ---------- */
let UF={q:"",sort:"last",dir:-1};
V.users=m=>{
  const W=waits(), st={}; const g=n=>st[n]=st[n]||{c:0,d:0,o:0,t:0};
  X.pins.forEach(p=>{ if(p.by){ const s=g(p.by); s.c++; if(isOpen(p)) s.o++; s.t=Math.max(s.t,p.created); } if(isDone(p)&&p.doneBy){ const s=g(p.doneBy); s.d++; s.t=Math.max(s.t,+p.doneAt||0); } }); A.comments.forEach(c=>{ const s=g(c.by); s.t=Math.max(s.t,c.created); });
  const f={name:u=>u.name,role:u=>u.off?2:u.admin?0:1,joined:u=>u.created,last:u=>u.lastLogin,c:u=>g(u.name).c,o:u=>g(u.name).o,d:u=>g(u.name).d,act:u=>g(u.name).t}[UF.sort], l=A.users.filter(u=>!u.wait&&u.name.toLowerCase().includes(UF.q.toLowerCase())).sort((a,b)=>!!a.off-!!b.off||cmp(f(a),f(b))*UF.dir);
  const H=[["name","이름"],["role","권한"],["c","찍은 핀","r"],["o","그중 미조치","r hideM"],["d","조치완료 처리","r"],["act","최근 활동"],["last","최근 로그인"],["joined","가입한 날","hideM"]];
  if(!$("#uQ",m)) m.innerHTML=`<div class="fill"><div id="uW"></div><div class="bar"><input class="inp q" id="uQ" type="search" placeholder="이름 찾기  ( / )" value="${esc(UF.q)}" autocomplete="off"><span class="sp"></span><button class="btn dark" data-act="link">연결 링크 만들기</button></div><div class="tw" id="uT"></div></div>`;
  $("#uW").innerHTML=W.length?`<section class="card" style="margin-bottom:14px"><h2>가입 신청 ${W.length}건 <small>아는 사람인지 확인하고 승인해 주세요</small></h2>${W.map(u=>`<div class="pp"><span><b>${esc(u.name)}</b> &nbsp;<small class="muted">${dtm(u.created)} 신청</small></span><button class="btn sm dark" data-act="uok" data-k="${esc(u.name)}">승인</button><button class="btn sm" data-act="uno" data-k="${esc(u.name)}">거절</button></div>`).join("")}</section>`:"";
  $("#uT").innerHTML=l.length?`<table class="t"><thead><tr>${H.map(([k,t,c])=>`<th class="${c||""}" ${UF.sort===k?`aria-sort="${UF.dir>0?"ascending":"descending"}"`:""}><button data-act="usort" data-k="${k}">${t}${UF.sort===k?(UF.dir>0?" ↑":" ↓"):""}</button></th>`).join("")}<th></th></tr></thead><tbody>${l.map(u=>{ const s=g(u.name), me=u.name===A.me.name, k=esc(u.name); return `<tr><td class="nw"><b ${u.off?'class="muted"':""}>${k}</b>${me?' <small class="muted">나</small>':""}</td><td>${u.off?'<span class="st m">사용 중지</span>':u.admin?'<span class="st w">관리자</span>':"일반"}</td><td class="r">${s.c?`<button class="btn sm" data-act="upins" data-k="${k}" title="이 사람이 찍은 핀 보기">${s.c}</button>`:0}</td><td class="r hideM">${s.o}</td><td class="r">${s.d}</td><td class="nw">${s.t?ago(s.t):"-"}</td><td class="nw">${ago(u.lastLogin)}</td><td class="nw hideM">${day(u.created)}</td><td class="r nw">${u.off?`<button class="btn sm" data-act="uon" data-k="${k}">다시 사용</button>`:`<button class="btn sm" data-act="uadm" data-k="${k}" ${me?"disabled":""}>${u.admin?"관리자 해제":"관리자로"}</button> <button class="btn sm" data-act="upw" data-k="${k}">비밀번호 초기화</button> <button class="btn sm danger" data-act="uoff" data-k="${k}" ${me?"disabled":""}>사용 중지</button>`}</td></tr>`; }).join("")}</tbody></table>`:'<p class="empty">찾는 사람이 없어요.</p>';
};
const putU=u=>{ A.users=u; prep(); draw(); };

/* ---------- 팀·업체·공종 ---------- */
let L=null, LT0="v";
const PALT=["#2563EB","#EA580C","#9333EA","#CA8A04","#0D9488","#E31937","#DB2777","#4D7C0F","#0891B2","#92400E","#4338CA","#475569"];
function initL(){
  const s=A.settings, vs=s.vendors||[], meta=v=>v[3]&&typeof v[3]==="object"?v[3]:{}, wk=v=>{ const w=meta(v).works; return Array.isArray(w)&&w.length?w:v[1]?[v[1]]:[]; };
  L={teams:X.teams.map(t=>[t[0],t[1],hex(t[2]),t[3]||"",!!t[4]]),v:vs.map(v=>({n:v[0],o:v[0],w:[...wk(v)],t:Array.isArray(v[2])?[...v[2]]:[],c:meta(v).contact||"",off:!!meta(v).off})),q:[...(s.qkinds&&s.qkinds.length?s.qkinds:["균열","재료분리"])],ren:[],ed:null,dirty:false,find:"",add:0};
  L.w=Array.isArray(s.works)&&s.works.length?[...s.works]:[...new Set(L.v.flatMap(v=>v.w))];
  A.drawings.filter(d=>!d.deleted).forEach(d=>(d.vendors||[]).forEach(x=>{ const n=String(x&&x[0]||"").trim(), w=String(x&&x[1]||"").trim(); if(!n||L.v.some(v=>v.n===n)) return; L.v.push({n,o:n,w:w?[w]:[],t:Array.isArray(x[2])?[...x[2]]:[],c:"",off:false}); L.add++; L.dirty=true; if(w&&!L.w.includes(w)) L.w.push(w); }));   // 예전에 도면마다 따로 넣은 업체
}
const cntP=f=>X.pins.filter(f).length;
V.lists=m=>{
  if(!L) initL(); const tn=k=>(L.teams.find(t=>t[0]===k)||[0,k])[1], tc=k=>hex((L.teams.find(t=>t[0]===k)||[])[2]), q=L.find.toLowerCase(), on=(k,i)=>L.ed&&L.ed.k===k&&L.ed.i===i?"on":"";
  const T={v:()=>{ const l=L.v.map((v,i)=>[v,i]).filter(([v])=>!q||(v.n+" "+v.w.join(" ")).toLowerCase().includes(q)); return `<table class="t"><thead><tr><th>업체</th><th>맡은 공종</th><th>나오는 팀</th><th>담당자·연락처</th><th class="r">핀</th><th class="r">미조치</th></tr></thead><tbody>${l.map(([v,i])=>`<tr data-row data-act="led" data-k="v" data-i="${i}" class="${on("v",i)}"><td><b class="${v.off?"muted":""}">${esc(v.n)}</b>${v.off?' <span class="st m">사용 안 함</span>':""}</td><td><span class="chips">${v.w.map(w=>`<span class="chip">${esc(w)}</span>`).join("")||'<span class="muted">-</span>'}</span></td><td><span class="chips">${v.t.map(k=>`<span class="chip c" style="background:${tc(k)}">${esc(tn(k))}</span>`).join("")||'<span class="muted">모든 팀</span>'}</span></td><td>${esc(v.c)||'<span class="muted">-</span>'}</td><td class="r">${cntP(p=>p.team!=="품질"&&p.v===v.o)}</td><td class="r">${cntP(p=>p.team!=="품질"&&p.v===v.o&&isOpen(p))}</td></tr>`).join("")||'<tr><td colspan="6" class="empty">찾는 업체가 없어요.</td></tr>'}</tbody></table>`; },
    t:()=>`<table class="t"><thead><tr><th>팀</th><th>핀 글자</th><th>새 핀에서</th><th class="r">핀</th><th class="r">미조치</th><th class="r">순서</th></tr></thead><tbody>${L.teams.map((t,i)=>`<tr data-row data-act="led" data-k="t" data-i="${i}" class="${on("t",i)}"><td><i class="dot" style="background:${hex(t[2])}"></i><b class="${t[4]?"muted":""}">${esc(t[1])}</b></td><td>${esc(t[3]||t[0].charAt(0))}</td><td>${t[4]?'<span class="st m">숨김</span>':"고를 수 있음"}</td><td class="r">${cntP(p=>p.team===t[0])}</td><td class="r">${cntP(p=>p.team===t[0]&&isOpen(p))}</td><td class="r"><button class="btn sm" data-act="lup" data-i="${i}" ${i?"":"disabled"} aria-label="위로 옮기기">↑</button></td></tr>`).join("")}</tbody></table>`,
    w:()=>{ const row=(k,l)=>l.map((w,i)=>[w,i]).filter(([w])=>!q||w.toLowerCase().includes(q)).map(([w,i])=>`<tr data-row data-act="led" data-k="${k}" data-i="${i}" class="${on(k,i)}"><td><b>${esc(w)}</b></td><td>${k==="q"?`<span class="muted">${esc(tn("품질"))} 종류</span>`:esc(L.v.filter(v=>v.w.includes(w)).map(v=>v.n).join(", "))||'<span class="muted">맡은 업체 없음</span>'}</td><td class="r">${cntP(p=>(p.team==="품질")===(k==="q")&&p.w===w)}</td></tr>`).join(""); return `<table class="t"><thead><tr><th>공종</th><th>맡은 업체</th><th class="r">핀</th></tr></thead><tbody>${row("w",L.w)}</tbody></table><table class="t" style="border-top:8px solid var(--bg)"><thead><tr><th>${esc(tn("품질"))} 종류</th><th></th><th class="r">핀</th></tr></thead><tbody>${row("q",L.q)}</tbody></table>`; }};
  const foc=document.activeElement&&document.activeElement.id==="lQ"&&document.activeElement.selectionStart;
  m.innerHTML=`<div class="fill">${L.dirty?`<div class="savebar"><span>${L.add?`도면마다 따로 넣어 둔 업체 ${L.add}곳을 가져왔어요. `:""}저장해야 모든 사람에게 적용돼요.</span><button class="btn" data-act="lrev">되돌리기</button><button class="btn pri" data-act="lsave">저장</button></div>`:""}
    <div class="bar"><span class="seg">${[["v","업체",L.v.filter(v=>!v.off).length],["t","팀",L.teams.filter(t=>!t[4]).length],["w","공종",L.w.length]].map(([k,n,c])=>`<button data-act="ltab" data-k="${k}" aria-pressed="${LT0===k}">${n}<small>${c}</small></button>`).join("")}</span>${LT0==="t"?"":`<input class="inp q" id="lQ" type="search" placeholder="찾기  ( / )" value="${esc(L.find)}" autocomplete="off">`}<span class="sp"></span>${LT0==="w"?'<button class="btn" data-act="lnew" data-k="q">＋ 종류 추가</button>':""}<button class="btn dark" data-act="lnew" data-k="${LT0}">＋ ${{v:"업체",t:"팀",w:"공종"}[LT0]} 추가</button></div>
    <div class="split ${L.ed?"open":""}"><div class="tw">${T[LT0]()}</div>${L.ed?`<aside class="pane">${edL()}</aside>`:""}</div></div>`;
  if(typeof foc==="number"){ $("#lQ").focus(); $("#lQ").setSelectionRange(foc,foc); }
};
function edL(){ const {k,i,x}=L.ed, nw=i<0, nm={v:"업체",t:"팀",w:"공종",q:"종류"}[k];
  const used=nw?0:k==="v"?cntP(p=>p.team!=="품질"&&p.v===x.o):k==="t"?cntP(p=>p.team===x[0]):cntP(p=>(p.team==="품질")===(k==="q")&&p.w===L.ed.o);
  const body=k==="v"?`<label class="lab" for="eN">업체 이름</label><input class="inp" id="eN" data-e="n" value="${esc(x.n)}" maxlength="40">${used?`<p class="hint">이름을 바꾸면 이 업체로 적힌 핀도 함께 바뀌어요.</p>`:""}
      <span class="lab">맡은 공종 <small>· 여러 개</small></span><div class="pick">${[...new Set(L.w.concat(x.w))].map(w=>`<button data-act="ew" data-k="${esc(w)}" aria-pressed="${x.w.includes(w)}">${esc(w)}</button>`).join("")}</div><div class="line" style="margin-top:8px"><input class="inp" id="eW" placeholder="새 공종 이름" maxlength="40"><button class="btn" data-act="eaddw">넣기</button></div>
      <span class="lab">나오는 팀 <small>· 고르지 않으면 모든 팀</small></span><div class="pick">${L.teams.filter(t=>t[0]!=="품질"&&(!t[4]||x.t.includes(t[0]))).map(t=>`<button data-act="et" data-k="${esc(t[0])}" aria-pressed="${x.t.includes(t[0])}">${esc(t[1])}</button>`).join("")}</div>
      <label class="lab" for="eC">담당자·연락처 <small>· 선택</small></label><input class="inp" id="eC" data-e="c" value="${esc(x.c)}" maxlength="80"><label class="sw2"><input type="checkbox" data-e="on" ${x.off?"":"checked"}>현장에서 사용 중</label><p class="hint">공사가 끝난 업체는 꺼 두면 새 핀에 안 나와요. 예전 핀은 그대로예요.</p>`
    :k==="t"?`<label class="lab" for="eN">팀 이름</label><input class="inp" id="eN" data-e="1" value="${esc(x[1])}" maxlength="20"><label class="lab" for="eL">핀 글자 <small>· 핀 이름 앞에 붙어요 (예: 공3)</small></label><input class="inp" id="eL" data-e="3" value="${esc(x[3])}" maxlength="2" style="width:80px"><span class="lab">색</span><div class="pal">${[...new Set(PALT.concat([x[2]]))].map(c=>`<button data-act="ec" data-k="${c}" aria-pressed="${x[2]===c}" style="background:${c}" aria-label="색 ${c}"></button>`).join("")}</div><label class="sw2"><input type="checkbox" data-e="vis" ${x[4]?"":"checked"}>새 핀에서 고를 수 있게</label><p class="hint">끄면 새 핀에는 안 나오고, 이 팀의 예전 핀은 그대로 보여요.</p>`
    :`<label class="lab" for="eN">${nm} 이름</label><input class="inp" id="eN" data-e="name" value="${esc(x.name)}" maxlength="40">${used?`<p class="hint">이름을 바꾸면 이 ${nm}(으)로 적힌 핀도 함께 바뀌어요.</p>`:""}`;
  const del=!nw&&!(k==="t"&&(used||x[0]==="품질"))&&!(k==="q"&&L.q.length<2);
  return `<div class="ph"><h2>${nm} ${nw?"추가":"고치기"}</h2><button class="ib" data-act="lcancel" aria-label="닫기">✕</button></div><div class="pb">${used?`<p class="muted" style="margin:0">핀 ${num(used)}개에 쓰이고 있어요.</p>`:""}${body}</div><div class="pf"><button class="btn dark" data-act="lok">확인</button><button class="btn" data-act="lcancel">취소</button><span style="flex:1"></span>${del?'<button class="btn danger" data-act="ldel">지우기</button>':""}</div>`; }
function okL(){ const {k,i,x}=L.ed, dup=(l,n)=>l.some((y,j)=>j!==i&&y===n);
  if(k==="v"){ const n=x.n.trim(); if(!n) return toast("업체 이름을 적어 주세요"); if(dup(L.v.map(v=>v.n),n)) return toast("같은 이름의 업체가 있어요"); if(i>=0&&L.v[i].n!==n) L.ren.push({k:"v",from:L.v[i].n,to:n}); x.n=n; x.w.forEach(w=>{ if(!L.w.includes(w)) L.w.push(w); }); if(i<0) L.v.push(x); else L.v[i]=x; }
  else if(k==="t"){ const n=x[1].trim(); if(!n) return toast("팀 이름을 적어 주세요"); if(dup(L.teams.map(t=>t[1]),n)) return toast("같은 이름의 팀이 있어요"); x[1]=n; x[3]=x[3].trim(); if(i<0){ const b=(n.replace(/팀$/,"")||n).slice(0,8); let key=b,c=2; while(L.teams.some(t=>t[0]===key)) key=b+c++; x[0]=key; if(!x[3]) x[3]=key.charAt(0); L.teams.push(x); } else L.teams[i]=x; }
  else { const l=k==="q"?L.q:L.w, n=x.name.trim(); if(!n) return toast("이름을 적어 주세요"); if(dup(l,n)) return toast("같은 이름이 있어요"); if(i<0) l.push(n); else if(l[i]!==n){ L.ren.push({k:"w",from:l[i],to:n}); if(k==="w") L.v.forEach(v=>{ v.w=v.w.map(y=>y===l[i]?n:y); }); l[i]=n; } }
  L.ed=null; L.dirty=true; draw(); }

/* ---------- 문의 ---------- */
let selF=null, FF="";
V.fb=m=>{
  const all=A.feedback, l=all.filter(f=>!FF||(FF==="n")===(f.state==="new")), f=all.find(x=>x.id===selF);
  m.innerHTML=`<div class="fill"><div class="bar"><span class="seg">${[["","전체",all.length],["n","답장 전",news().length],["a","답장함",all.length-news().length]].map(([k,t,c])=>`<button data-act="fst" data-k="${k}" aria-pressed="${FF===k}">${t}<small>${c}</small></button>`).join("")}</span></div><div class="split ${f?"open":""}"><div class="tw">${l.length?`<table class="t"><thead><tr><th>상태</th><th>종류</th><th>내용</th><th>보낸 사람</th><th>보낸 때</th></tr></thead><tbody>${l.map(x=>`<tr data-row data-act="frow" data-k="${esc(x.id)}" class="${x.id===selF?"on":""}"><td>${x.state==="new"?'<span class="st o">답장 전</span>':'<span class="st d">답장함</span>'}</td><td class="nw">${esc(x.kind)}</td><td class="x" style="width:60%">${esc(x.text)}</td><td class="nw">${esc(x.from)}</td><td class="nw">${dtm(x.created)}</td></tr>`).join("")}</tbody></table>`:'<p class="empty">받은 문의가 없어요.</p>'}</div>
    ${f?`<aside class="pane"><div class="ph"><h2>${esc(f.kind)} · ${esc(f.from)}</h2><button class="ib" data-act="funsel" aria-label="닫기">✕</button></div><div class="pb"><small class="muted">${dtm(f.created)}</small><div class="fbq">${esc(f.text)}</div>${f.reply?`<h3>${esc(f.repliedBy)}님의 답장 · ${dtm(f.repliedAt)}</h3><div class="fba">${esc(f.reply)}</div>`:""}<label class="lab" for="fT">${f.reply?"답장 다시 보내기":"답장 쓰기"}</label><textarea class="inp" id="fT" rows="6" maxlength="2000"></textarea><p class="hint">보낸 사람에게 알림으로 가요.</p></div><div class="pf"><button class="btn dark" data-act="fsend">답장 보내기</button></div></aside>`:""}</div></div>`;
};

/* ---------- 설정 ---------- */
V.set=m=>{ const s=A.settings;
  m.innerHTML=`<div class="set"><section class="card"><h2>현장 이름</h2><p>사진대지 맨 위에 나오는 이름이에요.</p><div class="line"><input class="inp" id="sN" value="${esc(s.site||"")}" maxlength="80"><button class="btn dark" data-act="ssite">저장</button></div></section>
  <section class="card"><h2>팀 PIN</h2>${A.me.pinWeak?'<div class="warn">지금 PIN이 6자보다 짧아요. 새 PIN으로 바꿔 주세요.</div>':""}<p>새로 가입하거나 다시 로그인할 때 쓰는 번호예요. 바꾸면 예전 PIN과 예전에 만든 연결 링크·QR은 쓸 수 없고, 지금 로그인된 기기는 그대로 쓸 수 있어요.</p><div class="line"><input class="inp" id="sP" type="password" placeholder="새 PIN (6자 이상)" autocomplete="new-password"><input class="inp" id="sP2" type="password" placeholder="한 번 더" autocomplete="new-password"><button class="btn dark" data-act="spin">바꾸기</button></div></section>
  <section class="card"><h2>자동 연결 링크</h2><p>새 사람에게 보내면 서버 주소와 PIN을 넣지 않고 바로 가입할 수 있어요. 7일 동안 쓸 수 있고, 가입은 관리자가 승인해야 끝나요.</p><button class="btn dark" data-act="link">연결 링크 만들기</button></section>
  <section class="card"><h2>휴대폰 알림</h2><p>${s.pushReady?'<span class="st d">준비됨</span> &nbsp;각자 휴대폰의 핀톡 설정에서 ‘휴대폰 알림 켜기’를 눌러야 알림을 받아요.':'<span class="st m">설정 전</span> &nbsp;관리자가 알림 서버를 한 번 설정하면, 각자 휴대폰에서 알림을 켤 수 있어요. 앱의 설정 › 관리자 › 휴대폰 알림 서버 설정에서 해 주세요.'}</p><a class="btn" style="display:inline-grid;place-items:center;text-decoration:none" href="../" target="pintalk">핀톡 앱 열기 ↗</a></section>
  <section class="card"><h2>따라하기 알림</h2><p>모든 사용자에게 연습 도면으로 따라하기를 해 보라는 알림을 보내요.</p><button class="btn" data-act="tour">${num(X.users.length)}명에게 보내기</button></section>
  <section class="card"><h2>사용 가이드</h2><p>새로 온 사람에게 보여 줄 수 있는 사진 가이드예요.</p><div class="acts"><a class="btn" style="display:grid;place-items:center;text-decoration:none" href="../guide/" target="_blank" rel="noopener">한국어 ↗</a><a class="btn" style="display:grid;place-items:center;text-decoration:none" href="../guide/en/" target="_blank" rel="noopener">English ↗</a><a class="btn" style="display:grid;place-items:center;text-decoration:none" href="../guide/zh/" target="_blank" rel="noopener">中文 ↗</a></div></section></div>`; };

/* ---------- 누르기 ---------- */
const sorter=(o,k,desc)=>{ if(o.sort===k) o.dir*=-1; else { o.sort=k; o.dir=desc.includes(k)?-1:1; } };
const curD=()=>X.D[selD];
const ACT={
  reload:()=>load(), logout, go:(b,k)=>{ location.hash=k; },
  kopen:()=>goPins({s:"o",sort:"late"}), old:()=>goPins({s:"o",p:"old",sort:"late"}), nov:()=>goPins({s:"o",v:"-",sort:"late"}), kt:(b,k)=>goPins({s:"o",t:k||"-"}), kv:(b,k)=>goPins({s:"o",v:k}), kd:(b,k)=>goPins({s:"o",d:k}),
  openpin:(b,k)=>{ goPins({}); selPin=k; if(view==="pins") draw(); },
  pst:(b,k)=>{ F.s=k; F.n=100; pinTable(); }, sort:(b,k)=>{ sorter(F,k,["created","late"]); pinTable(); }, more:()=>{ F.n+=100; const e=$("#pT"), t=e.scrollTop; pinTable(); e.scrollTop=t; }, preset:()=>{ F=Object.assign(F0(),{sort:F.sort,dir:F.dir}); draw(); },
  row:(b,k)=>{ selPin=selPin===k?null:k; $$("#pT tr.on").forEach(x=>x.classList.remove("on")); if(selPin) b.classList.add("on"); pinPane(); }, unsel:()=>ACT.row(null,selPin), step:(b,k)=>step(+k), xls,
  light:b=>light(+b.dataset.i), lt:(b,k)=>light(LT+ +k), ltx:()=>{ $("#light").hidden=true; },
  cmadd:async()=>{ const t=$("#cmT").value.trim(), p=X.pins.find(x=>x.id===selPin); if(!t) return toast("댓글 내용을 적어 주세요"); const j=await api("addComment",{drawingId:p.drawingId,pinId:p.id,text:t}); A.comments=A.comments.filter(c=>c.pinId!==p.id).concat(j.comments.filter(c=>c.pinId===p.id)); $("#cmT").value=""; prep(); draw(); toast("댓글을 달았어요"); },
  call:async()=>{ const p=X.pins.find(x=>x.id===selPin), r=await pickPeople(p.lb+" 핀 호출","고른 사람에게 이 핀을 봐 달라는 알림이 가요.",X.users.map(u=>u.name).filter(n=>n!==A.me.name),"호출하기",true); if(!r) return; const j=await api("callPin",{drawingId:p.drawingId,pinId:p.id,label:p.lb,to:r.to,text:r.msg}); const o=j.outside||[]; toast((j.sent?`${j.sent}명에게 알림을 보냈어요. `:"")+(o.length?`${o.join(", ")}님은 이 도면 협업에 없어 보내지 못했어요. 도면 메뉴에서 협업 요청을 먼저 보내 주세요.`:""),o.length?7000:3000); },
  ddel:(b,k)=>{ DF.del=!!k; selD=null; draw(); }, dsort:(b,k)=>{ sorter(DF,k,["open","mem","created","upd","size"]); draw(); }, drow:(b,k)=>{ selD=selD===k?null:k; draw(); }, dunsel:()=>{ selD=null; draw(); }, dpins:()=>goPins({d:selD}),
  dkick:async(b,k)=>{ const d=curD(), has=(X.by[d.id]||[]).some(p=>p.by===k||p.doneBy===k); if(!await ask(`${k}님을 협업에서 뺄까요?`,has?"이 도면에 핀이 있는 사람이라, 빼도 도면을 계속 볼 수 있어요.":"이 도면이 그 사람의 목록에서 사라져요. 협업 요청을 다시 보내면 돌아올 수 있어요.","빼기",true)) return; putD((await api("removeMember",{id:d.id,name:k})).drawing); toast(`${k}님을 뺐어요`); },
  dinv:async()=>{ const d=curD(), no=new Set([d.by,...d.members,...A.invites.filter(i=>i.drawingId===d.id).map(i=>i.to)]), r=await pickPeople("협업 요청 보내기",`「${d.name}」을 함께 볼 사람을 골라 주세요. 알림에서 수락하면 도면이 보여요.`,X.users.map(u=>u.name).filter(n=>!no.has(n)),"보내기"); if(!r) return; const j=await api("invite",{id:d.id,to:r.to}); toast(`협업 요청을 ${j.sent}명에게 보냈어요`); load(true); },
  dname:async()=>{ const d=curD(), n=await askText("도면 이름 바꾸기","모든 사람의 목록에서 이름이 바뀌어요.",d.name,"바꾸기"); if(!n||n===d.name) return; putD((await api("renameDrawing",{id:d.id,name:n})).drawing); toast("이름을 바꿨어요"); },
  dlock:async()=>{ const d=curD(), v=await dialog(`<h2>도면 비밀번호</h2><p>올린 사람, 관리자, 협업하는 사람은 비밀번호 없이 열어요.</p><form><input class="inp" id="dVal" type="password" placeholder="새 비밀번호 (4자 이상)" autocomplete="new-password"><div class="foot">${d.locked?'<button type="button" class="btn danger" data-dlg="off" style="margin-right:auto">비밀번호 풀기</button>':""}<button type="button" class="btn" data-dlg="">취소</button><button class="btn dark">${d.locked?"바꾸기":"걸기"}</button></div></form>`,e=>{ $("form",e).onsubmit=x=>{ x.preventDefault(); const p=$("#dVal").value; if(p.length<4) return toast("4자 이상으로 해 주세요"); closeDlg({p}); }; }); if(!v) return; putD((await api("setLock",{id:d.id,lockNew:v==="off"?"":v.p})).drawing); toast(v==="off"?"비밀번호를 풀었어요":"비밀번호를 걸었어요"); },
  ddelete:async()=>{ const d=curD(), n=(X.by[d.id]||[]).length; if(!await ask(`「${d.name}」을 삭제할까요?`,`함께 쓰는 모든 사람의 목록에서 사라져요${n?` (핀 ${n}개 포함)`:""}.\n나중에 ‘삭제됨’에서 되살릴 수 있어요.`,"삭제",true)) return; putD((await api("deleteDrawing",{id:d.id})).drawing); toast("도면을 삭제했어요"); },
  drest:async()=>{ const d=curD(); putD((await api("restoreDrawing",{id:d.id})).drawing); toast(`「${d.name}」을 되살렸어요`); },
  usort:(b,k)=>{ sorter(UF,k,["c","o","d","act","last","joined"]); draw(); }, upins:(b,k)=>goPins({q:k}),
  uok:async(b,k)=>{ putU((await api("approveUser",{name:k,ok:true})).users); toast(`${k}님의 가입을 승인했어요`); },
  uno:async(b,k)=>{ if(!await ask(`${k}님의 가입 신청을 거절할까요?`,"신청이 지워져요. 다시 신청할 수는 있어요.","거절",true)) return; putU((await api("approveUser",{name:k,ok:false})).users); toast("가입 신청을 거절했어요"); },
  uadm:async(b,k)=>{ const u=A.users.find(x=>x.name===k); if(!await ask(u.admin?`${k}님의 관리자 권한을 해제할까요?`:`${k}님을 관리자로 지정할까요?`,u.admin?"일반 사용자로 바뀌어요.":"모든 협업 도면을 보고, 모든 핀을 고치고 지울 수 있게 돼요. 이 페이지도 쓸 수 있어요.",u.admin?"해제":"지정")) return; putU((await api("setAdmin",{name:k,admin:!u.admin})).users); toast("권한을 바꿨어요"); },
  upw:async(b,k)=>{ const me=k===A.me.name; if(!await ask(`${k}님의 비밀번호를 초기화할까요?`,"지금 비밀번호는 더 이상 쓸 수 없고, 로그인된 모든 기기에서 로그아웃돼요."+(me?"\n내 계정이라 이 페이지와 앱에서도 다시 로그인해야 해요.":""),"초기화",true)) return; const j=await api("resetPw",{name:k}); if(me&&j.tok){ C.tok=j.tok; own=true; keepLogin(C,false); } await dialog(`<h2>${esc(k)}님 임시 비밀번호</h2><p>이 번호를 알려 주고, 로그인한 뒤 설정에서 바꾸게 해 주세요. 이 창을 닫으면 다시 볼 수 없어요.</p><div class="temp">${esc(j.temp)}</div><div class="foot"><button class="btn" id="tc">복사</button><button class="btn dark" data-dlg="1">닫기</button></div>`,()=>{ $("#tc").onclick=()=>copy(j.temp); }); },
  uoff:async(b,k)=>{ if(!await ask(`${k}님의 사용을 중지할까요?`,"모든 기기에서 로그아웃되고 다시 로그인할 수 없어요. 그 사람이 남긴 핀·사진·댓글은 그대로 남고, 언제든 다시 풀 수 있어요.","사용 중지",true)) return; putU((await api("stopUser",{name:k,stop:true})).users); toast(`${k}님의 사용을 중지했어요`); },
  uon:async(b,k)=>{ putU((await api("stopUser",{name:k,stop:false})).users); toast(`${k}님이 다시 로그인할 수 있어요`); },
  link:async()=>{ const j=await api("mkInvite"), u=new URL("../",location.href).href+"#c="+encodeURIComponent(btoa(JSON.stringify({u:C.url,i:j.inv}))); await dialog(`<h2>자동 연결 링크</h2><p>문자나 메신저로 보내 주세요. 오늘부터 7일 동안 쓸 수 있어요.</p><textarea class="inp" id="lkT" rows="4" readonly>${esc(u)}</textarea><div class="foot"><button class="btn" data-dlg="">닫기</button><button class="btn dark" id="lkC">링크 복사</button></div>`,()=>{ $("#lkC").onclick=()=>copy(u); $("#lkT").onclick=e=>e.target.select(); }); },
  ltab:(b,k)=>{ LT0=k; L.ed=null; L.find=""; draw(); }, lcancel:()=>{ L.ed=null; draw(); }, lok:okL,
  led:(b,k)=>{ const i=+b.dataset.i; L.ed=k==="v"?{k,i,x:{...L.v[i],w:[...L.v[i].w],t:[...L.v[i].t]}}:k==="t"?{k,i,x:[...L.teams[i]]}:{k,i,o:(k==="q"?L.q:L.w)[i],x:{name:(k==="q"?L.q:L.w)[i]}}; draw(); },
  lnew:(b,k)=>{ L.ed={k,i:-1,x:k==="v"?{n:"",o:null,w:[],t:[],c:"",off:false}:k==="t"?["","",PALT.find(c=>!L.teams.some(t=>t[2]===c))||PALT[0],"",false]:{name:""}}; draw(); $("#eN").focus(); },
  lup:b=>{ const i=+b.dataset.i; [L.teams[i-1],L.teams[i]]=[L.teams[i],L.teams[i-1]]; L.ed=null; L.dirty=true; draw(); },
  ew:(b,k)=>{ const x=L.ed.x; x.w=x.w.includes(k)?x.w.filter(y=>y!==k):[...x.w,k]; b.setAttribute("aria-pressed",x.w.includes(k)); }, et:(b,k)=>{ const x=L.ed.x; x.t=x.t.includes(k)?x.t.filter(y=>y!==k):[...x.t,k]; b.setAttribute("aria-pressed",x.t.includes(k)); }, ec:(b,k)=>{ L.ed.x[2]=k; draw(); },
  eaddw:()=>{ const w=$("#eW").value.trim(), x=L.ed.x; if(!w) return; if(!x.w.includes(w)) x.w.push(w); draw(); },
  ldel:async()=>{ const {k,i,x}=L.ed;
    if(k==="v"){ const n=cntP(p=>p.team!=="품질"&&p.v===x.o); if(n){ if(!await ask("지우지 않고 ‘사용 안 함’으로 바꿀까요?",`핀 ${n}개에 쓰인 업체예요. 새 핀에는 안 나오고 예전 핀은 그대로예요.`,"사용 안 함으로")) return; L.v[i].off=true; } else L.v.splice(i,1); }
    else if(k==="t") L.teams.splice(i,1);
    else { const l=k==="q"?L.q:L.w, w=l[i], n=cntP(p=>(p.team==="품질")===(k==="q")&&p.w===w); if(n&&!await ask(`「${w}」을 지울까요?`,`핀 ${n}개에 적혀 있어요. 목록에서만 빠지고 핀에 적힌 이름은 그대로 남아요.`,"지우기",true)) return; l.splice(i,1); if(k==="w") L.v.forEach(v=>{ v.w=v.w.filter(y=>y!==w); }); }
    L.ed=null; L.dirty=true; draw(); },
  lrev:async()=>{ if(!await ask("고친 내용을 되돌릴까요?","마지막으로 저장한 목록으로 돌아가요.","되돌리기")) return; L=null; draw(); },
  lsave:async()=>{ if(L.ed) return toast("오른쪽 칸의 확인이나 취소를 먼저 눌러 주세요"); const j=await api("saveSettings",{settings:{teams:L.teams,vendors:L.v.map(v=>[v.n,v.w[0]||"",v.t,{works:v.w,contact:v.c.trim(),off:v.off}]),works:L.w,qkinds:L.q,renames:L.ren}}), rn=L.ren.length; A.settings=j.settings; L=null; prep(); toast("목록을 저장했어요. 모든 사람에게 적용돼요"); if(rn) await load(); else draw(); },
  fst:(b,k)=>{ FF=k; draw(); }, frow:(b,k)=>{ selF=selF===k?null:k; draw(); }, funsel:()=>{ selF=null; draw(); },
  fsend:async()=>{ const t=$("#fT").value.trim(); if(!t) return toast("답장 내용을 적어 주세요"); A.feedback=(await api("feedbackReply",{id:selF,text:t})).list; draw(); toast("답장을 보냈어요"); },
  ssite:async()=>{ const v=$("#sN").value.trim(); if(!v) return toast("현장 이름을 적어 주세요"); A.settings=(await api("saveSettings",{settings:{site:v}})).settings; prep(); draw(); toast("현장 이름을 저장했어요"); },
  spin:async()=>{ const a=$("#sP").value.trim(), b=$("#sP2").value.trim(); if(a.length<6) return toast("PIN은 6자 이상으로 해 주세요"); if(a!==b) return toast("두 번 적은 PIN이 서로 달라요"); if(!await ask("팀 PIN을 바꿀까요?","예전 PIN과 예전에 만든 연결 링크·QR은 더 이상 쓸 수 없어요.","바꾸기",true)) return; await api("setPin",{newPin:a}); delete A.me.pinWeak; draw(); toast("PIN을 바꿨어요. 새로 들어올 사람에게는 새 PIN이나 연결 링크를 보내 주세요",5000); },
  tour:async()=>{ if(!await ask("따라하기 알림을 보낼까요?",`사용자 ${X.users.length}명 모두에게 알림이 가요.`,"보내기")) return; const j=await api("tourAll"); toast(`${j.sent}명에게 알림을 보냈어요`); }
};
function step(n){ const l=pinsNow().slice(0,F.n), i=l.findIndex(p=>p.id===selPin), p=l[i+n]; if(!p) return; selPin=p.id; $$("#pT tr.on").forEach(x=>x.classList.remove("on")); const r=$$("#pT [data-row]")[i+n]; if(r){ r.classList.add("on"); r.scrollIntoView({block:"nearest"}); } pinPane(); }
document.addEventListener("click",async e=>{
  const g=e.target.closest("[data-dlg]"); if(g){ closeDlg(g.dataset.dlg); return; } if(e.target.id==="dlg"){ closeDlg(""); return; } if(e.target.id==="light"){ e.target.hidden=true; return; }
  const b=e.target.closest("[data-act]"); if(!b||b.disabled) return; const f=ACT[b.dataset.act]; if(!f) return;
  const btn=b.tagName==="BUTTON"; try{ const r=f(b,b.dataset.k); if(r&&r.then){ if(btn) b.disabled=true; await r; } }catch(x){ toast(x.message,5000); } finally{ if(btn&&b.isConnected&&b.disabled&&b.id!=="reloadBtn") b.disabled=false; } });
document.addEventListener("input",e=>{ const t=e.target;
  if(t.id==="pQ"){ F.q=t.value; F.n=100; pinTable(); } else if(t.id==="dQ"){ DF.q=t.value; draw(); } else if(t.id==="uQ"){ UF.q=t.value; draw(); } else if(t.id==="lQ"){ L.find=t.value; if(!e.isComposing) draw(); }
  else if(t.dataset.e!==undefined&&L&&L.ed){ const k=t.dataset.e, x=L.ed.x; if(k==="on") x.off=!t.checked; else if(k==="vis") x[4]=!t.checked; else x[k]=t.value; } });
document.addEventListener("compositionend",e=>{ if(e.target.id==="lQ"){ L.find=e.target.value; draw(); } });
document.addEventListener("change",e=>{ const f=e.target.dataset.f; if(f){ F[f]=e.target.value; F.n=100; if(F.p==="old"){ F.sort="late"; F.dir=-1; } draw(); } });
document.addEventListener("keydown",e=>{ const ty=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if(!$("#light").hidden){ if(e.key==="Escape") ACT.ltx(); if(e.key==="ArrowLeft") light(LT-1); if(e.key==="ArrowRight") light(LT+1); return; }
  if(!$("#dlg").hidden){ if(e.key==="Escape") closeDlg(""); if(e.key==="Tab"){ const l=$$("button,input,textarea,a","#dlg"&&$("#dlg")).filter(x=>!x.disabled); if(!l.length) return; const a=l[0], z=l[l.length-1]; if(e.shiftKey&&document.activeElement===a){ e.preventDefault(); z.focus(); } else if(!e.shiftKey&&document.activeElement===z){ e.preventDefault(); a.focus(); } } return; }
  if(!A||$("#app").hidden) return;
  if(e.key==="/"&&!ty){ const q=$("#main input[type=search]"); if(q){ e.preventDefault(); q.focus(); q.select(); } }
  if(e.key==="Escape"){ if(ty) e.target.blur(); else if(view==="pins"&&selPin) ACT.unsel(); else if(view==="draw"&&selD) ACT.dunsel(); else if(view==="fb"&&selF) ACT.funsel(); else if(view==="lists"&&L&&L.ed) ACT.lcancel(); }
  if(!ty&&view==="pins"&&selPin&&(e.key==="ArrowDown"||e.key==="ArrowUp")){ e.preventDefault(); step(e.key==="ArrowDown"?1:-1); } });
document.addEventListener("mousemove",e=>{ const t=$("#tip"), w=e.target.closest&&e.target.closest("[data-tip]"); if(!w){ t.hidden=true; return; } t.textContent=w.dataset.tip; t.hidden=false; const r=t.getBoundingClientRect(); t.style.left=Math.min(innerWidth-r.width-8,e.clientX+14)+"px"; t.style.top=Math.max(8,e.clientY-r.height-12)+"px"; });
addEventListener("hashchange",route); addEventListener("beforeunload",e=>{ if(L&&L.dirty) e.preventDefault(); });
setInterval(()=>{ if(!A||document.hidden||$("#app").hidden) return; sync(); if(Date.now()-loadedAt>12e4) load(true); },3e4);   // 보고 있는 동안 2분마다 새로 받는다
document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&A&&!$("#app").hidden&&Date.now()-loadedAt>12e4) load(true); });
C=readLogin(); view=MENU.some(m=>m[0]===location.hash.slice(1))?location.hash.slice(1):"home"; if(C.url&&C.tok) start(); else gate();
