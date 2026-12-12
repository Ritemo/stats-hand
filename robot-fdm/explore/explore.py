import sys, json, re, html
sys.path.insert(0, "robot-fdm/robot"); import robot
def comps(page):
    for m in re.finditer(r"<smartfire-component([^>]*?)attributes=\"([^\"]*)\"", page or ""):
        n = re.search(r"name='([^']*)'", m.group(1))
        try: yield (n.group(1) if n else ""), json.loads(html.unescape(m.group(2)))
        except ValueError: pass
for cfgp in ["config_honneur.json", "config_n3f.json"]:
    cfg = json.load(open("robot-fdm/robot/" + cfgp)); pu = cfg["poule_url"]
    for j in range(1, cfg["journees"] + 1):
        rs = [x for n, c in comps(robot.fetch(f"{pu}journee-{j}/")) if n == "competitions---rencontre-list" for x in c.get("rencontres") or []]
        ours = [x for x in rs if "RIOLAIS" in (x["equipe1Libelle"] + x["equipe2Libelle"]).upper()]
        if ours and ours[0].get("equipe1Score") in (None, ""): break
    x = ours[0]; print("##", cfgp, j, x["equipe1Libelle"], "-", x["equipe2Libelle"], x.get("date"))
    print("  cles:", sorted(x.keys()))
    for k, v in x.items():
        if re.search(r"arbit|offic|juge", k, re.I): print("  R", k, v)
    page = robot.fetch(f"{pu}rencontre-{x['ext_rencontreId']}/")
    for n, c in comps(page):
        s = json.dumps(c, ensure_ascii=False)
        if re.search(r"arbit|juge|officiel", s, re.I): print("  C", n, list(c.keys())[:20]); [print("    ", z.group(0)[:300]) for z in re.finditer(r'.{0,100}(arbit|juge|officiel).{0,200}', s, re.I)][:5]
    print("  texte:", [t.strip()[:200] for t in re.findall(r">[^<>]{0,80}[Aa]rbitr[^<>]{0,120}<", page or "")][:6])
