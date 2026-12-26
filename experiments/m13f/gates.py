#!/usr/bin/env python3
"""M13d strict confirmation math, retained for M13f."""
import argparse, json, os, platform, statistics, subprocess, sys, time, zipfile
from pathlib import Path

BUILDS=('m13b','m13c-guard','m13c')
KEYS=('baseMs','reliefMs','baseSubmitMs','fullSubmitMs','fcp')
REF='m12k'
CAND='m13c'  # historical report key, actual build is row.build / environment.candidate
def median(values): return statistics.median(values) if values and all(isinstance(v,(int,float)) for v in values) else None
def le(a,b): return a is not None and b is not None and a<=b
def by(report,v): return [r for r in report.get('rows',[]) if r.get('variant')==v]
def starts(report,v,label): return [s for r in by(report,v) for s in r.get('startup',[]) if s.get('label')==label]
def native(report,s):
    e=report.get('environment',{})
    return (e.get('os')=='Darwin' and e.get('machine')=='arm64' and e.get('native_requested') is True
            and not e.get('headless') and e.get('dpr')==3
            and 'angle metal renderer: apple m4' in (s.get('renderer') or '').lower()
            and s.get('buffer')==[1179,2556] and s.get('size')==[393,852,3])
def target(s):
    return (le(s.get('baseMs'),1500) and le(s.get('reliefMs'),2000) and le(s.get('fullSubmitMs'),2000)
            and s.get('beforeNominal') is True and s.get('beforeHandoff') is True
            and le(s.get('handoffLateByMs'),50) and s.get('step')==1 and s.get('ready') is True and s.get('full') is True)
def full_rows(report,n,labels):
    return report.get('status')=='complete' and all(len(by(report,v))==n and all(
        r.get('status')=='complete' and not r.get('errors') and not r.get('cleanupError')
        and [s.get('label') for s in r.get('startup',[])]==list(labels)
        and bool(r.get('browserVersion'))
        for r in by(report,v)) for v in (REF,CAND))
def timings(report,labels):
    return {l:{v:{k:median([s.get(k) for s in starts(report,v,l)]) for k in KEYS} for v in (REF,CAND)} for l in labels}
def screen(report,n=2):
    a=starts(report,REF,'cold'); b=starts(report,CAND,'cold')
    t=timings(report,('cold',))['cold']
    gates={'complete':full_rows(report,n,('cold',)),'nativeM4FullResolution':len(a)==len(b)==n and all(native(report,x) for x in a+b),
           'everyCandidateWithinTarget':len(b)==n and all(target(s) for s in b),
           'noMedianStartupRegression':all(le(t[CAND][k],t[REF][k]) for k in KEYS)}
    return {'eligible':all(gates.values()),'gates':gates,'medianMs':t,'candidateWorstFullMs':max((s['fullSubmitMs'] for s in b if isinstance(s.get('fullSubmitMs'),(int,float))),default=None)}
def select(screens):
    eligible=[b for b in BUILDS if screens.get(b,{}).get('eligible')]
    return (min(eligible,key=lambda b:(screens[b]['medianMs'][CAND]['fullSubmitMs'],BUILDS.index(b))),True) if eligible else ('m13b',False)

def memory(report,n):
    out={}; gates={}
    def rss(x):
        a=(x or {}).get('browserRSS') or {}
        return a.get('rssKiBSum') if a.get('available') and not a.get('partial') else None
    def heap(x):return (x or {}).get('heap')
    for v in (REF,CAND):
        rows=by(report,v)
        out[v]={l:{'rssKiB':median([rss(s) for s in starts(report,v,l)]),'heapBytes':median([heap(s) for s in starts(report,v,l)])} for l in ('cold','warm','offline')}
        settled=[r.get('settledMemory') or {} for r in rows]
        out[v]['settledAfterRestore']={'rssKiB':median([rss(s) for s in settled]),'heapBytes':median([heap(s) for s in settled])}
        # Only bounded/empty app resources at idle; not a claim about a GPU leak.
        gates[v+'SettledState']=len(settled)==n and all(s.get('jobs')==0 and s.get('step')==1 and s.get('buffer')==[1179,2556] and isinstance(s.get('retainedSources'),int) for s in settled)
        # Compare resource counts between successive cycles at fixed pose; the first cycle
        # deliberately skips RSS to keep the rapid second loss unchanged.
        gates[v+'RestoreResourceCounts']=len(rows)==n and all(len(r.get('restore',[]))==3 and all(c.get('status')=='complete' and (c.get('memory') or {}).get('jobs')==0 for c in r['restore']) and
           (r['restore'][2].get('memory') or {}).get('retainedSources') is not None and
           (r['restore'][2]['memory']['retainedSources']==r['restore'][1]['memory'].get('retainedSources')) for r in rows)
    gates['rssAndHeapMedianNonRegression']=all(le(out[CAND][l][k],out[REF][l][k]) for l in out[REF] for k in ('rssKiB','heapBytes'))
    return {'diagnosticPass':all(gates.values()),'gates':gates,'medians':out,'limitation':'RSS sums resident pages, may double-count shared pages. JS heap is GC-sensitive. Physical GPU memory and leak-free behavior are NOT certified.'}

def motion(report,n):
    result={}; gate=True
    for name in ('rotation','zoom'):
        result[name]={}
        for v in (REF,CAND):
            samples=[m for r in by(report,v) for m in r.get('motion',[]) if m.get('name')==name]
            frames=[m.get('drawIntervalStats',{}) for m in samples]
            result[name][v]={'renderedFPS':median([m.get('renderedFPS') for m in samples]),'drawP95Ms':median([f.get('p95') for f in frames]),'drawP99Ms':median([f.get('p99') for f in frames]),'sampleCounts':[f.get('n',0) for f in frames],'worstDrawP95Ms':max((f['p95'] for f in frames if isinstance(f.get('p95'),(int,float))),default=None),'worstDrawP99Ms':max((f['p99'] for f in frames if isinstance(f.get('p99'),(int,float))),default=None),'minimumRenderedFPS':min((m['renderedFPS'] for m in samples if isinstance(m.get('renderedFPS'),(int,float))),default=None)}
            gate=gate and len(samples)==n and all(f.get('n',0)>=100 for f in frames) and all(m.get('finalStep')==1 and bool(m.get('steps')) and all(x==1 for x in m['steps']) for m in samples)
        a,b=result[name][REF],result[name][CAND]
        gate=bool(gate and le(a['renderedFPS'],b['renderedFPS']) and le(b['drawP95Ms'],a['drawP95Ms']) and le(b['drawP99Ms'],a['drawP99Ms']) and le(b['worstDrawP95Ms'],a['worstDrawP95Ms']) and le(b['worstDrawP99Ms'],a['worstDrawP99Ms']) and le(a['minimumRenderedFPS'],b['minimumRenderedFPS']))
    return {'pass':gate,'metrics':result}

def confirmation(report,summary,n=3):
    labels=('cold','warm','offline'); t=timings(report,labels)
    a=[s for l in labels for s in starts(report,REF,l)]; b=[s for l in labels for s in starts(report,CAND,l)]
    mem=memory(report,n); mot=motion(report,n)
    # First visible paint and first submitted base frame must not regress, as well as full readiness.
    g={'complete':full_rows(report,n,labels),'nativeM4FullResolution':len(a)==len(b)==n*3 and all(native(report,s) for s in a+b),
       'allNineCandidateStartsWithinTarget':len(b)==n*3 and all(target(s) for s in b),
       'allStartupMediansNonRegression':all(le(t[l][CAND][k],t[l][REF][k]) for l in labels for k in KEYS),
       'drawnFrameCadenceNonRegression':mot['pass'],'memoryDiagnosticsNonRegression':mem['diagnosticPass']}
    needed=('controlledCacheBehaviorUnchanged','fpsSamplesSufficient','fpsNonRegression','textureSamplesEqual','fixedFieldPosesEqual','repeatedOfflineRestoreCandidate','repeatedOfflineRestoreM12kReference','modernRowsClean')
    g.update({k:summary.get('gates',{}).get(k) is True for k in needed})
    return {'nativeDiagnosticPass':all(g.values()),'gates':g,'medianMs':t,'drawnFrames':mot,'memory':mem,
            'releaseGatesStillOpen':['whole-scene visual approval','physical iPhone/PWA','native GPU allocations/footprint','integration from latest Main (only in feature branch)']}


def visible_gate(s,limit=2000):
    v=s.get('handoffVisible') or {}
    marks=s.get('marks') or []
    reveal=next((m for m in marks if m.get('name')=='w-m13f-reveal-start'),None)
    handoff=next((m for m in marks if m.get('name')=='w-m13f-handoff'),None)
    detail=(s.get('fullSubmitDetail') or {})
    rd=(reveal or {}).get('detail') or {}
    hd=(handoff or {}).get('detail') or {}
    fail=[m for m in marks if m.get('name') in ('w-m13f-fallback','w-m13f-skip')]
    checks=[m.get('detail') or {} for m in marks if m.get('name')=='w-m13f-viewport-check']
    initialized=0
    for c in checks:
        b,a,e=c.get('before') or {},c.get('after') or {},c.get('expected')
        if not (c.get('sameGeometry') is True and b.get('geometry') and b.get('geometry')==a.get('geometry') and e==[1179,2556]):return False
        if c.get('decision')=='unchanged':
            if c.get('sameBuffer') is not True or b.get('buffer')!=a.get('buffer'):return False
        elif c.get('decision')=='expected-initialization':
            initialized+=1
            if initialized>1 or c.get('sameBuffer') is not False or a.get('buffer')!=e:return False
        else:return False
    return bool(not fail and reveal and handoff and
      all(v.get(k) is True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive','full')) and
      v.get('hit')=='globe' and v.get('step')==1 and v.get('buffer')==[1179,2556] and
      detail.get('buffer')==rd.get('buffer')==hd.get('buffer')==v['buffer'] and detail.get('epoch')==rd.get('epoch')==hd.get('epoch')==v.get('epoch') and
      detail.get('gen')==rd.get('gen')==hd.get('gen') and detail.get('step')==rd.get('step')==hd.get('step')==1 and detail.get('height') and detail.get('ice') and detail.get('hw')==1 and
      le(s.get('fullSubmitMs'),reveal.get('t')) and le(reveal.get('t'),handoff.get('t')) and le(handoff.get('t'),s.get('actualEndMs')) and
      le(s.get('actualEndMs'),v.get('secondFrameOpportunityMs')) and le(v.get('secondFrameOpportunityMs'),limit))

def m13f_confirmation(report,summary,n=3):
    result=confirmation(report,summary,n)
    labels=('cold','warm','offline')
    data={v:[s for l in labels for s in starts(report,v,l)] for v in (REF,CAND)}
    result['gates']['allNineFullResolutionVisibleAndInteractiveWithin2s']=len(data[CAND])==3*n and all(visible_gate(s) for s in data[CAND])
    result['gates']['allReferenceVisibilityObserversValid']=len(data[REF])==3*n and all((s.get('handoffVisible') or {}).get('splashAbsent') is True and (s.get('handoffVisible') or {}).get('secondFrameOpportunityMs') is not None for s in data[REF])
    result['gates']['onlyM12kAndM13f']=all(r.get('build')==('m12k' if r.get('variant')==REF else 'm13f') for r in report.get('rows',[])) and report.get('environment',{}).get('candidate')=='m13f'
    result['nativeDiagnosticPass']=all(result['gates'].values())
    result['visibleByBuild']={}
    for v,rows in data.items():
        a=[(s.get('handoffVisible') or {}).get('secondFrameOpportunityMs') for s in rows]
        result['visibleByBuild'][v]={'n':len(a),'medianMs':median(a),'worstMs':max(a) if a and all(x is not None for x in a) else None,
          'samples':[{'type':s.get('label'),'submitMs':s.get('fullSubmitMs'),'endMs':s.get('actualEndMs'),'visible':s.get('handoffVisible'),'firstFullBuffer':(s.get('fullSubmitDetail') or {}).get('buffer'),'viewportChecks':[m.get('detail') for m in s.get('marks',[]) if m.get('name')=='w-m13f-viewport-check'],'viewportInitial':next((m.get('detail') for m in s.get('marks',[]) if m.get('name')=='w-m13f-viewport-initial'),None),'passesFastGate':visible_gate(s) if v==CAND else None} for s in rows]}
    return result
