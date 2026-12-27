#!/usr/bin/env python3
"""Independent B-final hardware visual run only; no fast runtime."""
import importlib.util,sys
from pathlib import Path
from final_candidate import HERE,NAME,final_transform
PREV=HERE.parent/'m15-splash-polish'
def previous_runner():
    spec=importlib.util.spec_from_file_location('splash_final_previous_native',PREV/'native_runner.py')
    p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
    p.HERE=HERE;p.REPLACEMENTS={NAME:True};p.transform=final_transform
    return p
if __name__=='__main__':previous_runner().main()
