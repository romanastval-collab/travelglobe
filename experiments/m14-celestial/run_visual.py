#!/usr/bin/env python3
"""Reuse unchanged M14 visual-only physical tests for each new independent option.
Requires Mac arm64 + existing M12k kit; no deployment/activation or full A/B."""
import argparse,asyncio,sys,importlib.util
from pathlib import Path
from build import build,VARIANTS
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m14-visual'))
spec=importlib.util.spec_from_file_location('m14_visual_original',HERE.parent/'m14-visual'/'run_visual.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);m.build=build
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',type=Path,required=True);p.add_argument('--variant',choices=VARIANTS,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');asyncio.run(m.main(p.parse_args()))
