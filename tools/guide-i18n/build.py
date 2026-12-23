#!/usr/bin/env python3
"""사진 가이드 영어·중국어판 만들기.
원본은 한국어 두 쪽(guide/index.html, guide/try/index.html)이다. 한국어를 고친 뒤 text.txt에 번역을 맞추고 이 파일을 돌리면
guide/en, guide/zh, guide/try/en, guide/try/zh 의 index.html 이 다시 만들어진다. (python3 tools/guide-i18n/build.py)
text.txt: 한국어·영어·중국어 석 줄씩, 빈 줄로 나눔. {0}{1}…은 링크·아이콘 같은 태그 자리.
그림은 guide/img/en·zh 에 같은 이름이 있으면 그것을, 없으면(내보낸 PDF·엑셀 그림) 한국어 그림을 쓴다."""
import re,sys,pathlib
H=re.compile('[가-힣]')
TOK=re.compile(r'<svg.*?</svg>|<!--.*?-->|<style>.*?</style>|<script>.*?</script>|<[^>]+>|[^<]+',re.S)
INL=re.compile(r'</?(?:b|i|small|br|span|a)\b|<svg')
KEEP=re.compile(r'</?(?:b|small|br)>')
def segs(html):
    """본문을 블록 태그 사이 덩어리로 나눈다: [(시작,끝,짧은 글,자리표 태그들)]. <b><small><br>만 그대로 두고 다른 글자 태그는 {0}{1}…로."""
    out=[];run=[]
    def flush():
        r=run[:]; run.clear()
        while r and (INL.match(r[0][2]) or not r[0][2].strip()) and not H.search(r[0][2]) and not r[0][2].startswith(('<b','<small')): r.pop(0)
        while r and (INL.match(r[-1][2]) or not r[-1][2].strip()) and not r[-1][2].startswith(('</b','</small')): r.pop()
        if not r or not any(H.search(x[2]) for x in r if not x[2].startswith('<')): return
        tg=[];s=''
        for a,b,t in r:
            if t.startswith('<') and not KEEP.fullmatch(t): s+='{%d}'%len(tg); tg.append(t)
            else: s+=t
        s0=len(s)-len(s.lstrip()); 
        a=r[0][0]+(len(r[0][2])-len(r[0][2].lstrip())); e=r[-1][1]-(len(r[-1][2])-len(r[-1][2].rstrip()))
        out.append((a,e,re.sub(r'\s*\n\s*',' ',s.strip()),tg))
    for m in TOK.finditer(html):
        t=m.group()
        if t.startswith('<') and not INL.match(t):
            flush()
            for a in re.finditer(r'(?:alt|aria-label|content)="([^"]*[가-힣][^"]*)"',t): out.append((m.start()+a.start(1),m.start()+a.end(1),a.group(1),[]))
        else: run.append((m.start(),m.end(),t))
    flush()
    return sorted(out)
ROOT=pathlib.Path(__file__).resolve().parents[2]; HERE=pathlib.Path(__file__).resolve().parent
JS={"지금 홈 화면의 핀톡 아이콘으로 열고 있어요. 이미 설치돼 있어요.":("You opened this from the PinTalk icon on your home screen. It is already installed.","现在是从主屏幕的 PinTalk 图标打开的，已经安装好了。"),
"이 휴대폰은 아이폰이에요. 아이폰 방법을 먼저 보여 드려요.":("This phone is an iPhone, so the iPhone steps are shown first.","这台手机是 iPhone，先显示 iPhone 的方法。"),
"이 휴대폰은 안드로이드폰이에요. 안드로이드 방법을 먼저 보여 드려요.":("This is an Android phone, so the Android steps are shown first.","这台手机是安卓手机，先显示安卓的方法。")}
def load():
    d={}
    for blk in (HERE/"text.txt").read_text(encoding="utf-8").strip().split("\n\n"):
        ko,en,zh=blk.split("\n"); d[ko]=(en,zh)
    return d
def build(page,lang,T):
    src=ROOT/page; n={"en":0,"zh":1}[lang]; html=src.read_text(encoding="utf-8")
    a,b=html.index("<!--lang-->"),html.index("<!--/lang-->")
    html=html[:a]+"<!--LANG-->"+html[b+len("<!--/lang-->"):]
    miss=[]; out=[]; p=0
    for s,e,t,tg in segs(html):
        if t not in T: miss.append(t); continue
        out.append(html[p:s]); out.append(re.sub(r"\{(\d+)\}",lambda m:tg[int(m[1])],T[t][n])); p=e
    if miss: sys.exit(f"{page} {lang}: text.txt에 없는 글 {len(miss)}개\n"+"\n".join(miss))
    html="".join(out)+html[p:]
    for k,v in JS.items():
        html=html.replace(k,v[n])
    def rel(m):
        u=m[2]
        if re.match(r"#|https?:|data:|mailto:",u): return m[0]
        if u.startswith("img/"):
            f=u[4:]; u=f"img/{lang}/{f}" if (src.parent/"img"/lang/f).exists() else u
        if "?tour=1" in u: u+="&lang="+lang
        elif re.fullmatch(r"(\.\./)+(try/)?",u): u+="?lang="+lang
        return m[1]+"../"+u+m[3]
    html=re.sub(r'((?:href|src)=")([^"]*)(")',rel,html); html=re.sub(r"(url\()([^)]*)(\))",rel,html)
    names=[("ko","한국어"),("en","English"),("zh","中文")]
    sw="".join('<a href="%s" lang="%s"%s>%s</a>'%("../" if k=="ko" else "./" if k==lang else f"../{k}/",k,' aria-current="page"' if k==lang else "",v) for k,v in names)
    html=html.replace("<!--LANG-->",f'<div class="lang">{sw}</div>')
    html=html.replace('<html lang="ko">','<html lang="%s">'%{"en":"en","zh":"zh-CN"}[lang])
    if lang=="zh": html=html.replace('"Apple SD Gothic Neo","Malgun Gothic"','"PingFang SC","Microsoft YaHei","Noto Sans SC","Apple SD Gothic Neo","Malgun Gothic"')
    o=src.parent/lang/"index.html"; o.parent.mkdir(exist_ok=True); o.write_text(html,encoding="utf-8"); print(o.relative_to(ROOT),len(html))
if __name__=="__main__":
    T=load()
    for page in ("guide/index.html","guide/try/index.html"):
        for lang in ("en","zh"): build(page,lang,T)
