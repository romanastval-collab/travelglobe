"""Verify actual standalone timeline from the committed measurements."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
HERE=Path(__file__).resolve().parent
def main():
    out={}
    with sync_playwright() as p:
        args={'headless':True,'args':['--no-sandbox']}
        if os.getenv('CHROME_PATH'):args['executable_path']=os.environ['CHROME_PATH']
        b=p.chromium.launch(**args)
        for width in [320,393,1000]:
            pg=b.new_page(viewport={'width':width,'height':852});err=[];pg.on('pageerror',lambda e:err.append(str(e)))
            pg.goto((HERE/'startup-timeline.html').as_uri())
            for group,size in [('cold',4),('cache',4 if (HERE/'install-offline-results.json').exists() else 3)]:
                pg.select_option('#group',group)
                for clock in ['nav','fcp','fields0']:
                    pg.select_option('#origin',clock)
                    r=pg.evaluate('()=>({n:document.querySelectorAll(".run").length,w:document.documentElement.scrollWidth,targets:document.querySelectorAll(".target").length})')
                    assert r['n']==size and r['w']==width and r['targets']==(0 if clock=='fields0' else size*2),r
                    out[f'{width}-{group}-{clock}']=r
            assert not err,err;pg.close()
        b.close()
    (HERE/'graph-results.json').write_text(json.dumps(out,indent=2))
    print('18 graph layouts and clocks OK')
if __name__=='__main__':main()
