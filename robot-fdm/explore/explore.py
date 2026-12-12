import sys, json, re, html
sys.path.insert(0, "robot-fdm/robot"); import robot
for cfgp in ["config_honneur.json", "config_n3f.json"]:
    cfg = json.load(open("robot-fdm/robot/" + cfgp)); pu = cfg["poule_url"]
    for j in range(1, cfg["journees"] + 1):
        rs = [x for x in robot.rencontres_journee(pu, j) if "RIOLAIS" in (x["equipe1Libelle"] + x["equipe2Libelle"]).upper()]
        if rs and rs[0].get("equipe1Score") in (None, ""): break
    x = rs[0]; print("##", cfgp, j, x["equipe1Libelle"], "-", x["equipe2Libelle"], x.get("date"))
    print("  cles rencontre:", sorted(k for k in x.keys()))
    for k, v in x.items():
        if re.search(r"arbit|offic|juge", k, re.I): print("  R", k, v)
    page = robot.fetch(f"{pu}rencontre-{x['ext_rencontreId']}/")
    for m in re.finditer(r"<smartfire-component([^>]*?)attributes=\"([^\"]*)\"", page or ""):
        raw = html.unescape(m.group(2)); n = re.search(r"name='([^']*)'", m.group(1))
        for z in re.finditer(r'.{0,120}(arbit|Arbit|ARBIT|officiel|juge).{0,200}', raw): print("  C", n and n.group(1), z.group(0)[:330])
    print("  texte:", [t[:200] for t in re.findall(r"[^<>]{0,80}[Aa]rbitr[^<>]{0,120}", page or "")][:6])
