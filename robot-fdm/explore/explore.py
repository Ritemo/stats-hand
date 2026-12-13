import sys, io
sys.path.insert(0, "robot-fdm/robot"); import robot, fdm, pdfplumber
data = robot.fetch(robot.fdm_url("WAHBNBN"), binary=True)
with pdfplumber.open(io.BytesIO(data)) as p:
    t = p.pages[0].extract_text()
for l in t.splitlines()[:30]: print("TXT", l[:160])
f = fdm.parse_fdm(data)
for i, e in enumerate(f["equipes"]): print("EQ", i, [k for k in e if k != "joueurs"], {k: v for k, v in e.items() if k != "joueurs"}, [p["nom"] for p in e["joueurs"]][:4])
