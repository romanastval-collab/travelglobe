#!/usr/bin/env python3
"""1.800 s VISUAL MODEL from real archived M12k screenshots. Existing M14b
retiming equation with explicit hypothetical clocks, not measured startup."""
import argparse,hashlib,json,math,subprocess,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from final_candidate import HERE,LAYERS,NAME,timing_plan,progress
from render_review import CURVES,archive,Model,font,centered,curves,bezier
import copy
CURVES[NAME]=copy.deepcopy(CURVES['silk'])
for k,(_,_,_,c) in LAYERS.items():CURVES[NAME][k]=c
P=timing_plan(100,750)
FPS=60
N=108
END=1800
# At t=0 the hypothetical visual model shows the existing brand still. This is
# not a measurement of browser FCP or the iOS operating system launch screen.
def at(model,t,variant=NAME):
    if t<=P['layers']['glints']['start']:return model.images['first'].copy()
    if t>=END:return model.images['final'].copy()
    return model.frame(progress(t,P),variant)
def metrics():
    # Optical derivative proxy: not frame cadence, compositing time or GPU cost.
    results={}
    for k,(d,du,old,new) in LAYERS.items():
        def peak(x):
            z=np.array([bezier(i/du,x) for i in range(du+1)])
            return float(np.max(np.diff(z))*1000)
        a,b=peak(old),peak(new);results[k]={'B_peakAlphaChangePerSecond':a,'B_final_peakAlphaChangePerSecond':b,'changePercent':(b/a-1)*100}
    # Optical overlap proxy in one point on globe: weighted visible surface
    # (same existing scrims) and wordmark alpha. Equal normalized CSS clocks.
    for name in ('silk',NAME):
        a=[]
        for t in range(1500,2201):
            o=curves(t,name);opacity=o['base']+(1-o['base'])*o['veil']*.75
            a.append(o['word']*(1-opacity))
        results[name+'_logoSurfaceOverlapPeak']=max(a)
    return results
def board(model,out):
    labels=[(0,'0,00 с','Логотип'),(1100,'1,10 с','Звёзды'),(1217,'1,22 с','Раскрытие'),(1450,'1,45 с','Глобус'),(1800,'1,80 с','Готовая сцена')]
    W=1488;tw=270;th=round(tw*2556/1179);gap=20;top=145;left=29;H=top+th+117
    sheet=Image.new('RGB',(W,H),'#11141c');d=ImageDraw.Draw(sheet)
    d.text((29,27),'Travel Lights · Шёлк Final',font=font(43,True),fill='#f3f5fa')
    d.text((30,84),'Модель полного перехода за 1,80 секунды · одна сцена, без новых эффектов',font=font(22),fill='#aab4c8')
    for i,(t,l,cap) in enumerate(labels):
        x=left+i*(tw+gap)
        img=at(model,t).resize((tw,th),Image.Resampling.LANCZOS)
        sheet.paste(img,(x,top));d.rectangle((x,top,x+tw-1,top+th-1),outline='#333b49',width=1)
        centered(d,x+tw/2,112,l,font(21,True),'#b5d3ff')
        centered(d,x+tw/2,top+th+13,cap,font(20,True),'#dbe6f8')
    d.text((29,H-38),'Начало и финал — реальные архивные кадры Mac; переход — модель, не аппаратный замер.',font=font(18),fill='#aab4c8')
    sheet.save(out/'Travel-Lights-Splash-Silk-Final-Storyboard.png',optimize=True)
def video(model,out):
    # 108 frames at 60 fps, exact 1.800 seconds of preview playback. Full
    # content render at 786x1704, encoded movie only, not app framebuffer.
    p=out/'Travel-Lights-Splash-Silk-Final-1.8s.mp4'
    cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{model.w}x{model.h}','-framerate',str(FPS),'-i','-','-frames:v',str(N),'-an','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',str(p)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE,stderr=subprocess.PIPE)
    assert proc.stdin is not None
    try:
        # Last frame is exact final source reference scaled for video, held
        # on final frame by a player that does not restart automatically.
        for i in range(N):
            t=END*i/(N-1)
            proc.stdin.write(at(model,t).tobytes())
        proc.stdin.close();err=proc.stderr.read();code=proc.wait()
        if code:raise RuntimeError(err.decode())
    except BaseException:
        proc.kill();proc.wait();raise
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=width,height,r_frame_rate,nb_frames,duration:format=duration,size','-of','json',str(p)]))
    stream=probe['streams'][0]
    assert int(stream['nb_frames'])==108 and stream['r_frame_rate']=='60/1' and abs(float(probe['format']['duration'])-1.8)<.001
    return probe
def render(a):
    a.out.mkdir(parents=True,exist_ok=False)
    images,meta=archive(a.archive)
    board(Model(images,w=393),a.out)
    model=Model(images,w=786)
    probe=video(model,a.out)
    r={'status':'visual-model-not-hardware-result','archivedNativeFrames':meta,'assumedTiming':P,'animationPreview':probe,'opticalMetrics':metrics(),'limitation':'The 1.8s animation is a recomposited visual model (assumed FCP 100ms, valid full DPR3 proof 750ms), not a newly measured app launch. Source endpoints are historical real M12k images; transition includes estimated star glints, scrim geometry and UI backdrop. 60 fps denotes video encoding, not app performance. The prior M14b fast runtime remains rejected; no new runtime change, no acceptance.'}
    (a.out/'VISUAL-PROOF.json').write_text(json.dumps(r,indent=2)+'\n')
    print(json.dumps(r['animationPreview'],indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--archive',type=Path,required=True);p.add_argument('--out',type=Path,required=True);render(p.parse_args())
