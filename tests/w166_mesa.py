"""CI-only alternate renderer. Original full scenarios and criteria stay intact."""
import asyncio, pathlib, sys, runpy, types
from playwright.async_api import async_playwright
TESTS = {p.stem for p in pathlib.Path(__file__).parent.glob("ui_*.py")}
assert len(TESTS) == 34
async def launch(p, **kw):
    args = [a for a in kw.pop("args", []) if not a.startswith(("--use-gl=", "--use-angle=")) and a not in {"--enable-unsafe-swiftshader", "--disable-gpu"}]
    kw.pop("headless", None)
    if kw.get("executable_path") is None: kw.pop("executable_path", None)
    b = await p.chromium.launch(headless=False, args=args + ["--use-gl=angle", "--use-angle=gl", "--ignore-gpu-blocklist"], **kw)
    try:
        page = await b.new_page()
        result = await page.evaluate("""() => { const gl=document.createElement('canvas').getContext('webgl2'); if(!gl)return null;const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER); }""")
        await page.close()
        print("GPU_PROBE", result, flush=True)
        if not result or "swiftshader" in result.lower(): raise RuntimeError("Alternative renderer not verified")
        return b
    except BaseException:
        await b.close()
        raise
if __name__ == "__main__":
    name=sys.argv[1]
    assert name in TESTS
    f=pathlib.Path(__file__).with_name(name+".py")
    mod=types.ModuleType("_browser");mod.launch=launch;sys.modules["_browser"]=mod
    sys.argv = [str(f), *sys.argv[2:]]
    runpy.run_path(str(f),run_name="__main__")
