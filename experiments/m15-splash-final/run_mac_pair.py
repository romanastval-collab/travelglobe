#!/usr/bin/env python3
"""Fail-closed physical Mac independent B-final pair, original strict gates."""
import argparse,importlib.util,sys
from pathlib import Path
from final_candidate import HERE,NAME
spec=importlib.util.spec_from_file_location('splash_final_previous_pair',HERE.parent/'m15-splash-polish'/'run_mac_pair.py')
prev=importlib.util.module_from_spec(spec);spec.loader.exec_module(prev)
prev.HERE=HERE;prev.REPLACEMENTS={NAME:True}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--kit',required=True,type=Path);p.add_argument('--output',required=True,type=Path);p.add_argument('--chrome',default=prev.mac.CHROME);a=p.parse_args()
    r=prev.run_pair(a.kit.resolve(),a.output.resolve(),NAME,a.chrome);print(r['status']);raise SystemExit(0 if r['status']=='diagnostic-complete-not-accepted' else 2)
