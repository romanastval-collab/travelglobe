#!/usr/bin/env python3
"""Synthetic Git-tree verification: no network or production repositories."""
import contextlib,io,shutil,subprocess,tempfile,unittest
from pathlib import Path
import visual_flags as v
class VisualFlags(unittest.TestCase):
    def test_exact_missing_and_divergence(self):
        with tempfile.TemporaryDirectory() as t:
            root=Path(t);repo=root/'repo';repo.mkdir()
            def git(*args):return subprocess.check_output(['git','-C',str(repo),*args],stderr=subprocess.DEVNULL)
            git('init');git('config','user.name','Fixture');git('config','user.email','fixture@example.invalid')
            flags=['img/flags-svg/4x3/aa.svg','img/flags-svg/1x1/aa.svg','img/flags-svg/4x3/bb.webp','img/flags-svg/1x1/bb.webp']
            for i,f in enumerate(flags):
                p=repo/f;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(f'blob {i}'.encode())
            git('add','.');git('commit','-m','Synthetic flags');newpin=git('rev-parse','HEAD').decode().strip()
            source=root/'source';source.mkdir();(source/'sw.js').write_text("const FLAG_RASTER = new Set('bb'.split(' '));\nconst FLAG_CODES = 'aa bb';")
            p=source/flags[0];p.parent.mkdir(parents=True);shutil.copyfile(repo/flags[0],p)
            oldpin,oldprepare=v.PIN,v.prepare
            try:
                v.PIN=newpin
                def prepare(s,d):shutil.copytree(s,d);return {'synthetic':True}
                v.prepare=prepare
                with contextlib.redirect_stdout(io.StringIO()):r=v.build(source,repo,root/'complete')
                self.assertEqual(len(r['added']),3);self.assertEqual(r['flags'],4)
                for f in flags:self.assertEqual((root/'complete'/f).read_bytes(),(repo/f).read_bytes())
                p.write_bytes(b'divergent original')
                with self.assertRaisesRegex(ValueError,'differs from checkpoint'):v.build(source,repo,root/'divergent')
                self.assertEqual(p.read_bytes(),b'divergent original')
                self.assertEqual(git('status','--porcelain'),b'')
            finally:v.PIN,v.prepare=oldpin,oldprepare
if __name__=='__main__':unittest.main()
