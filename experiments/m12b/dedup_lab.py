"""Apply only the height-preload ordering experiment on the exact M12b runtime."""
import sys,shutil
from pathlib import Path
from patch import index
src,dest=map(Path,sys.argv[1:]);assert not dest.exists()
shutil.copytree(src,dest)
p=dest/'index.html';p.write_text(index(p.read_text()))
