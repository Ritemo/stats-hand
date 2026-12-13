import sys, json, re, html, csv, io, subprocess
sys.path.insert(0, "robot-fdm/robot"); import robot, fdm
cfg = json.load(open("robot-fdm/robot/config_honneur.json")); pu = cfg["poule_url"]
for x in robot.rencontres_journee(pu, 10):
    if "LURE" in (x["dom"] + x["ext"]).upper(): print("SITE", json.dumps(x, ensure_ascii=False)[:600]); code = x.get("code")
if code:
    data = robot.fetch(robot.fdm_url(code), binary=True)
    if data:
        f = fdm.parse_fdm(data); print("FDM", f.get("code"), f.get("score"), [ (t.get("nom") or t.get("club") or "?", sum(p["buts"] for p in t["joueurs"])) for t in f["equipes"]])
        print("HEAD", {k: v for k, v in f.items() if k not in ("equipes",)})
        d = fdm.parse_deroule(data); print("DEROULE fin", d[-3:] if d else None)
