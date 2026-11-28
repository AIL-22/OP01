import os, subprocess
from playwright.sync_api import sync_playwright
files = [f for f in subprocess.check_output("git ls-files -m -o --exclude-standard slides", shell=True, text=True).split() if f.endswith(".html")]
os.makedirs("slides/_qa", exist_ok=True)
rep = []
with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    for f in files[:1]:
        rep.append("file: " + f)
        for name, vp in (("desk", {"width": 1280, "height": 720}), ("mob", {"width": 390, "height": 844})):
            pg = b.new_page(viewport=vp); errs = []
            pg.on("console", lambda m: errs.append(m.text[:160]) if m.type == "error" else None)
            pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
            try:
                pg.goto("file://" + os.path.abspath(f)); pg.wait_for_timeout(2500)
                n = min(max(pg.evaluate("document.querySelectorAll('.slide').length") or 6, 1), 12)
                rep.append(f"{name}: slides={n}")
                for i in range(n):
                    pg.screenshot(path=f"slides/_qa/{name}-{i+1:02d}.jpg", type="jpeg", quality=62)
                    pg.keyboard.press("ArrowLeft"); pg.wait_for_timeout(2300)
                rep.append(f"{name}: hscroll={pg.evaluate('document.documentElement.scrollWidth>innerWidth+2')} errors={errs[:5]}")
            except Exception as e:
                rep.append(f"{name}: QA failed {str(e)[:200]}")
open("slides/_qa/report.txt", "w").write("\n".join(rep))
