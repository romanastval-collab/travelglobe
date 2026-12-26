"""M12l: opt-in reuse exact M12k initial canvas sizing under a live Service Worker.
No change to the original ordinary-browser / stable-viewport / standalone guards;
no shader, asset, fade, texture, DPR, LOD, or normal/default runtime changes.
"""
def once(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)

def fields(s):
    return once(s,"          !navigator.serviceWorker?.controller;}catch{} // fail closed", "          // M12l: isolate controlled ordinary-browser launches. The same\n          // exact sizing and all other guards remain authoritative. Default off.\n          (!navigator.serviceWorker?.controller||hq.get('m12lcachebuffer')==='1');}catch{} // fail closed")
