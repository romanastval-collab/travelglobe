#!/usr/bin/env python3
"""Build sealed M12k / Paced Safari QA sites. Root is a harmless preflight; /app/ only is the app."""
import argparse,hashlib,importlib.util,json,re,shutil,subprocess,sys,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-paced-iphone'))
import phone_pair as base
from derive import derive,one,sha
from mobile_ui import CSS,prejs,guide
REV=sha((HERE/'portable_task.js').read_bytes()+(HERE/'derive.py').read_bytes())
def checkjs(s):subprocess.run(['node','--check','-'],input=s.encode(),check=True,capture_output=True)
def build(source,out,a,b,extra):
 out.mkdir(parents=True,exist_ok=True)
 assert a!=b
 with tempfile.TemporaryDirectory() as td:
  parent=Path(td)/'fixtures';m=base.pair(source,parent,a,b,extra)
  for f in m['builds']:
   role='control' if f['variant']=='control' else 'candidate'
   f['url']=f['url'].replace(f['origin']+'/?',f['origin']+'/app/index.html?',1)
   if role=='candidate':f['url']+='&m15portable=1'
   f['preflight']=f['origin']+'/'
   f['portableRevision']=REV
  A,B=m['builds']
  for role,f in [('control',A),('candidate',B)]:
   d=out/role/'dist'
   d.mkdir(parents=True,exist_ok=True)
   if list(d.iterdir()):raise ValueError('nonempty dist')
   src=parent/role;app=d/'app'
   shutil.copytree(src,app,ignore=shutil.ignore_patterns('qa-preflight.html'))
   if role=='candidate':
    patch=derive(app/'js/fields.js')
    field=next(x for x in f['changedDerivedFiles'] if x['path']=='js/fields.js')
    if field['after']!=patch['before']:raise ValueError('chain mismatch')
    field['after']=patch['after'];f['portableDelta']=patch
   # Root preflight does not seed app storage, load any app JS/assets, or register a SW.
   label='M12k — контроль' if role=='control' else 'Paced Safari — кандидат'
   conf=json.dumps({k:f[k] for k in ('variant','url','origin')},ensure_ascii=False)
   js=(HERE/'portable_task.js').read_text()+'\n'+prejs.replace('__CFG__',conf);checkjs(js)
   pre=f'''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Travel Lights · Safari QA</title><style>{CSS}[hidden]{{display:none!important}}</style><main><div class="kicker">TRAVEL LIGHTS / M15</div><h1>Проверка на iPhone</h1><p>{label}</p><section class="card"><h2>Короткий A/B</h2><p>Три запуска: холодный, повторный, офлайн. Сравним полный глобус, рельеф, FPS и WebGL.</p><p>Откройте в Safari, держите телефон вертикально и не сворачивайте экран во время измерений. Только тестовые данные.</p><button id="check">Проверить Safari</button><p class="status" id="status" aria-live="polite">Ожидается предварительная проверка.</p><button id="start" hidden>Начать тестирование</button><button class="secondary" id="export" hidden>Сохранить предварительный JSON</button><details><summary>Технические данные</summary><pre id="detail"></pre></details></section><p><small>После появления глобуса нажмите «QA · Продолжить». Следуйте подсказкам. Не перезагружайте вручную. Системная память проверяется отдельно.</small></p></main><script>{js}</script></html>'''
   for name in ('index.html','qa-preflight.html'):(d/name).write_text(pre)
   # Change only test observer in original app index; preserve pinned renderer and SW.
   p=app/'index.html';s=p.read_text();match=re.search(r'(<head>\s*<script>)(/\* M14 test-only inline harness\..*?)(</script>)',s,re.S);assert match
   probe=match.group(2);cfgm=re.search(r'const cfg=(\{.*?\});\nconst KEY=',probe,re.S);assert cfgm
   cfg=json.loads(cfgm.group(1));cfg['changes']=f['changedDerivedFiles'];cfg['portableRevision']=REV
   probe=probe[:cfgm.start(1)]+json.dumps(cfg,ensure_ascii=True).replace('</','<\\/')+probe[cfgm.end(1):]
   probe=one(probe,"const supportsPacing=typeof globalThis.scheduler?.postTask==='function'&&typeof AbortController==='function';","const supportsPacing=typeof AbortController==='function'&&(typeof globalThis.scheduler?.postTask==='function'||typeof globalThis.MessageChannel==='function');")
   probe=one(probe,'return {time:performance.now(),supportsPacing,heapTotal:', 'return {time:performance.now(),supportsPacing,pacingBackend:f?.m15PacedBackend??null,heapTotal:')
   start=probe.index(" panel.append(status);add(");end=probe.index("document.body.append(b,panel)",start)+len("document.body.append(b,panel)")
   probe=probe[:start]+guide.replace('__OTHER__',json.dumps(B['preflight'] if role=='control' else None))+probe[end:]
   checkjs(probe);p.write_text(s[:match.start(2)]+probe+s[match.end(2):])
   h={str(x.relative_to(app)):sha(x.read_bytes()) for x in app.rglob('*') if x.is_file()}
   old={k:v for k,v in f['files'].items() if k!='qa-preflight.html'}
   expected={'index.html'}|({'js/fields.js'} if role=='candidate' else set())
   assert set(h)==set(old) and {k for k in h if h[k]!=old[k]}==expected
   assert h['sw.js']==old['sw.js']
   assert len(h)==250
   f['files']=h;f['hostedFiles']={str(x.relative_to(d)):sha(x.read_bytes()) for x in d.rglob('*') if x.is_file()}
   assert len(f['hostedFiles'])==252
   print(role,'250 sealed app files plus two preflight entries; unchanged SW')
  m['portableRevision']=REV;m['portableParent']='77b3a12527d39b8148f23323241ac6134abe7f79';m['hostedIsolation']='root-preflight /app/index.html';m['activationAuthorized']=False;m['publicationAuthorized']=False
  (out/'PORTABLE-FIXTURES.json').write_text(json.dumps(m,indent=2)+'\n')
  return m
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--control-origin',required=True);p.add_argument('--candidate-origin',required=True);p.add_argument('--authorized-private-host',action='append',default=[]);a=p.parse_args()
 build(a.source.resolve(),a.out.resolve(),a.control_origin,a.candidate_origin,a.authorized_private_host)
