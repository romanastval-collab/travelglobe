# W-166: общий запуск Chromium для tests/ui_*.py. launch(p, **kw) — как p.chromium.launch(**kw), но если браузер не запустился
# (в облаке Playwright часто не находит «свой» Chromium нужной сборки), пробует ещё раз с executable_path из CHROME_PATH (или CHROME),
# /opt/pw-browsers/chromium, /usr/bin/google-chrome — первый существующий, который ещё не пробовали. Аргументы (swiftshader и т. п.) — те же.
# Если браузер запустился сразу — ничего не меняется (сценарий сам решает, какой Chrome брать).
import os, sys
sys.dont_write_bytecode = True

FALLBACK = ('/opt/pw-browsers/chromium', '/usr/bin/google-chrome')

def _env():
    return os.environ.get('CHROME_PATH') or os.environ.get('CHROME') or None

async def launch(p, **kw):
    try:
        return await p.chromium.launch(**kw)
    except Exception as e:
        tried = kw.get('executable_path')
        for exe in (_env(), *FALLBACK):
            if exe and exe != tried and os.path.exists(exe):
                print(f'  (браузер: {str(e).splitlines()[0][:120]} — беру {exe})', flush=True)
                return await p.chromium.launch(**{**kw, 'executable_path': exe})
        raise
