#!/usr/bin/env python3
"""One native A/B, no promotion. Reuse M12k kit and Chrome, no package downloads."""
import argparse,json,platform,subprocess,sys,time,zipfile
from pathlib import Path
from gates import m13f_confirmation
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source',required=True,type=Path);p.add_argument('--chrome',type=Path,default=Path('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'))
    p.add_argument('--output-dir',type=Path,default=Path.home()/'Downloads');p.add_argument('--software-smoke',action='store_true')
    a=p.parse_args()
    if not a.software_smoke and (platform.system()!='Darwin' or platform.machine()!='arm64'):p.error('Requires native arm64 Mac; Linux is diagnostic only.')
    if not a.chrome.is_file():p.error('Chrome executable not found')
    root=a.output_dir.resolve()/('M13f-Mac-'+time.strftime('%Y%m%d-%H%M%S')+('-software' if a.software_smoke else ''))
    root.mkdir(parents=True,exist_ok=False)
    archive=root.with_suffix('.zip'); matrix={'status':'running','promotion':'NONE — app/Main untouched','candidate':'m13f'}
    def read(name):
        try:return json.loads((root/name).read_text())
        except (OSError,ValueError):return {}
    try:
        cmd=[sys.executable,str(Path(__file__).with_name('runner.py')),'--source',str(a.source),'--chrome',str(a.chrome),'--candidate','m13f','--out',str(root/'report.json')]
        cmd += ['--software','--small','--cold-only','--pairs','1','--restore-cycles','0'] if a.software_smoke else ['--pairs','3','--poses','--motion-ms','5000','--restore-cycles','3','--reverse']
        with (root/'run.log').open('w') as log:
            with subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1) as sub:
                try:
                    for line in sub.stdout:log.write(line);log.flush();print(line,end='',flush=True)
                except KeyboardInterrupt:
                    sub.terminate()
                    try:sub.wait(timeout=10)
                    except subprocess.TimeoutExpired:sub.kill();sub.wait()
                    raise
                rc=sub.wait()
        matrix['confirmation']=m13f_confirmation(read('report.json'),read('summary.json'))
        matrix['exitCode']=rc
        matrix['nativeDiagnosticPass']=not a.software_smoke and rc==0 and matrix['confirmation']['nativeDiagnosticPass']
        matrix['status']='native-diagnostic-pass' if matrix['nativeDiagnosticPass'] else 'software-smoke-only' if a.software_smoke else 'not-accepted'
    except KeyboardInterrupt:matrix['status']='interrupted'
    except Exception as e:matrix['status']='error';matrix['error']=str(e)
    finally:
        (root/'matrix.json').write_text(json.dumps(matrix,indent=2,ensure_ascii=False,allow_nan=False))
        c=matrix.get('confirmation',{})
        lines=['# Travel Lights M13f — final A/B', '', 'Status: '+matrix['status'],
               'Candidate not activated; Main unchanged by this runner.', '',
               'Native hardware diagnostic pass: '+str(matrix.get('nativeDiagnosticPass',False)),
               '', '## Strict gates']
        lines.extend('- '+k+': '+('PASS' if v else 'FAIL') for k,v in c.get('gates',{}).items())
        lines += ['', '## Visible and interactive full-resolution starts']
        for build,d in c.get('visibleByBuild',{}).items():
            lines.append('- '+('M12k' if build=='m12k' else 'M13f')+': '+str(d.get('n'))+' starts; median '+str(d.get('medianMs'))+' ms; worst '+str(d.get('worstMs'))+' ms.')
            for row in d.get('samples',[]):
                v=row.get('visible') or {}
                lines.append('  - '+str(row.get('type'))+': '+str(v.get('secondFrameOpportunityMs'))+' ms, fast gate '+str(row.get('passesFastGate'))+
                    '; viewport decisions '+str([x.get('decision') for x in row.get('viewportChecks',[]) if x]))
        lines+=['','See matrix.json and report.json for exact metrics and viewport before/after; these are animation opportunities, not a physical display measurement.',
                'RSS is not physical GPU memory. No further M13 candidate is enabled by this runner.']
        (root/'REPORT.md').write_text('\n'.join(lines)+'\n')
        tmp=archive.with_suffix('.tmp')
        with zipfile.ZipFile(tmp,'w',zipfile.ZIP_DEFLATED) as z:
            for n in ('report.json','summary.json','matrix.json','run.log','REPORT.md'):
                f=root/n
                if f.is_file():z.write(f,n)
        tmp.replace(archive)
        print('RESULT ZIP:',archive,'\nStatus:',matrix['status'],'| NO PROMOTION',flush=True)
    return 0
if __name__=='__main__':sys.exit(main())
