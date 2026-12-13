"""Robot d'import des feuilles de match FFHandball vers le Google Sheets des stats.

Usage : python robot/robot.py robot/config_honneur.json
Variables d'environnement :
  ROBOT_MODE   controle (par défaut) : écrit seulement l'onglet _Import_Controle, ne touche à rien d'autre
               reel : remplit les onglets clubs (uniquement les journées encore vides)
  NOMS_OFFICIELS  1 pour réécrire les noms avec l'orthographe de la feuille de match
  GOOGLE_CREDENTIALS  contenu JSON de la clé du compte de service
  ROBOT_MODE=test-notif  envoie seulement une notification de test sur chaque abonnement (résultats et alertes)
Notifications (service gratuit ntfy.sh), deux abonnements possibles dans la configuration :
  « ntfy_topic »       : le match de « notre_equipe » et chaque journée complète ;
  « ntfy_topic_tous »  : chaque nouveau résultat du championnat, plus les journées complètes.
"""
import os, sys, re, json, html, time, datetime, unicodedata, difflib
import requests
from fdm import parse_fdm, controles, parse_deroule, parse_events, analyse_events, stats_equipes, evenements, arbitres, corrections

UA = {"User-Agent": "Mozilla/5.0 (stats PRHB, import hebdomadaire)"}
ROW_P = 7                       # première ligne joueur ; les autres lignes (fin des joueurs, gardiens, score adverse)
NB_LIGNES = 70                  # sont repérées dans chaque onglet grâce aux libellés de la colonne A (voir Club.layout)
ROW_HEAD = 5                    # en-têtes « J1 vs ... »
PLACEHOLDER = "non detaille"
LIC_TAB, LOG_TAB, CTRL_TAB, MATCH_TAB = "_Licences", "_Robot_Journal", "_Import_Controle", "_Matchs"
MATCH_HEAD = ["J", "Domicile", "Extérieur", "Date", "Salle", "Adresse", "Lat", "Lng", "Equipement",
              "MT dom", "MT ext", "Deroule", "Buts 7m", "Rouges", "FDM", "Mise a jour", "Exclusions", "Tirs", "V", "Evts", "Arbitres"]
MATCH_V = "6"   # version du contenu de _Matchs : une ligne d'une version antérieure est relue


def norm(s):
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode()
    s = re.sub(r"\(ne\.?e?\s[^)]*\)", "", s.lower())
    return re.sub(r"[^a-z]+", " ", s).strip()


def sim(a, b):
    a, b = norm(a), norm(b)
    if not a or not b: return 0.0
    r1 = difflib.SequenceMatcher(None, a, b).ratio()
    r2 = difflib.SequenceMatcher(None, " ".join(sorted(a.split())), " ".join(sorted(b.split()))).ratio()
    return max(r1, r2)


def split_np(s):
    """Sépare NOM (mots en majuscules) et Prénom. Renvoie (nom, prénom) normalisés, ou None."""
    s = re.sub(r"\(N[ée]\.?e?\s[^)]*\)", "", str(s or ""))
    toks = s.split()
    up = [t for t in toks if re.sub(r"[^A-Za-zÀ-ÿ]", "", t).isupper() and len(re.sub(r"[^A-Za-zÀ-ÿ]", "", t)) > 1]
    lo = [t for t in toks if t not in up]
    if not up or not lo: return None
    return norm(" ".join(up)), norm(" ".join(lo))


def sim_person(a, b):
    """Ressemblance entre deux noms de joueur (0 à 1), NOM et Prénom comparés séparément."""
    A, B = split_np(a), split_np(b)
    if not A or not B: return sim(a, b)
    r = lambda x, y: difflib.SequenceMatcher(None, x, y).ratio()
    na, nb = set(A[0].split()), set(B[0].split())
    s_nom = 1.0 if (na <= nb or nb <= na) else r(A[0], B[0])            # ANNEQUIN / ANNEQUIN-INGRASSIA
    pa, pb = A[1], B[1]
    s_pre = 0.95 if min(len(pa), len(pb)) >= 3 and (pa.startswith(pb) or pb.startswith(pa)) else r(pa, pb)   # Abdel / Abdelghani
    if pa == pb: s_pre = 1.0
    return 0.6 * s_nom + 0.4 * s_pre


def feuille_suspecte(team):
    """Tous les buts de l'équipe attribués à un seul joueur : erreur de saisie à la table de marque."""
    b = [p["buts"] for p in team["joueurs"]]
    return len(b) >= 5 and sum(b) >= 10 and max(b) == sum(b)


def col_letter(n):
    s = ""
    while n: n, r = divmod(n - 1, 26); s = chr(65 + r) + s
    return s


# ---------------------------------------------------------------- site FFHandball
def fetch(url, binary=False):
    for essai in range(5):
        try:
            r = requests.get(url, headers=UA, timeout=30)
            if r.status_code == 404: return None
            if r.status_code in (429, 503) and essai < 4:          # serveur saturé : on attend avant de réessayer
                ra = r.headers.get("Retry-After", "")
                time.sleep(min(int(ra), 90) if ra.isdigit() else 20 * (essai + 1)); continue
            r.raise_for_status()
            if binary: time.sleep(1.5)                              # pause entre deux feuilles de match
            return r.content if binary else r.text
        except requests.RequestException:
            if essai >= 2: raise
            time.sleep(5)


def nom_arbitre(s):
    """« TISSERAND JOHANN » (site) -> « TISSERAND Johann », comme sur la feuille de match (prénom = dernier mot)."""
    p = (s or "").split()
    return " ".join(p[:-1]).upper() + " " + p[-1].title() if len(p) > 1 else (s or "").title()


def rencontres_journee(poule_url, j):
    page = fetch(f"{poule_url}journee-{j}/")
    if not page: return []
    for m in re.finditer(r'<smartfire-component[^>]*?attributes="([^"]*)"', page):
        raw = html.unescape(m.group(1))
        if '"rencontres"' not in raw: continue
        data = json.loads(raw)
        return [{"j": int(x.get("journeeNumero") or j), "dom": x["equipe1Libelle"], "ext": x["equipe2Libelle"],
                 "sd": x.get("equipe1Score"), "se": x.get("equipe2Score"), "code": x.get("fdmCode"),
                 "date": (x.get("date") or "")[:10], "datetime": (x.get("date") or "")[:16],
                 "rid": x.get("ext_rencontreId"), "eq": x.get("equipementId") or "",
                 "mtd": x.get("equipe1ScoreMT"), "mte": x.get("equipe2ScoreMT"),
                 "arb": " / ".join(nom_arbitre(a) for a in (x.get("arbitre1"), x.get("arbitre2")) if a)} for x in data["rencontres"]]
    raise RuntimeError(f"journée {j} : données introuvables sur la page (le site a peut-être changé)")


def salle_rencontre(poule_url, rid):
    """Gymnase d'une rencontre (nom, adresse, coordonnées) depuis la page du match."""
    page = fetch(f"{poule_url}rencontre-{rid}/")
    if not page: return None
    for m in re.finditer(r'<smartfire-component[^>]*?attributes="([^"]*)"', page):
        raw = html.unescape(m.group(1))
        if '"equipement"' not in raw: continue
        e = json.loads(raw).get("equipement") or {}
        if not e: return None
        adr = ", ".join(x for x in [(e.get("rue") or "").strip(), " ".join(x for x in [(e.get("codePostal") or "").strip(), (e.get("ville") or "").strip()] if x)] if x)
        return {"salle": (e.get("libelle") or "").strip(), "adresse": adr, "lat": e.get("latitude") or "", "lng": e.get("longitude") or ""}
    return None


def court_brut(nom):
    """Nom court tiré du nom d'onglet (« CA Pontarlier HB (B) » -> « Pontarlier ») : sert aussi au lien vers l'appli."""
    n = re.sub(r"\s*\([A-Z]\)\s*$", "", nom)
    n = re.sub(r"^(HBC|HB|CA|CS|JA|AS|US|ALC|ASCAP|Ent\.?)\s+", "", n)
    n = re.sub(r"\s+(HB|HS|Haute-Sa[oô]ne)$", "", n).replace("des Monts", "Monts")
    return n.strip()


NOMS_USAGE = {"Pays de Montbeliard": "Montbéliard", "BEEX-VA PM": "Montbéliard", "Saone Mamirolle": "Mamirolle", "Ledonienne": "Lédonienne",
              "Maiche": "Maîche", "Palente Besancon": "Palente Besançon", "Vesulien": "Vesoul", "Quingey Val de Loue": "Quingey",
              "Chevigny St Sauveur": "Chevigny"}


def court(nom):
    """Nom d'usage dans les notifications, avec les accents (« JA Maiche » -> « Maîche »)."""
    n = court_brut(nom); return NOMS_USAGE.get(n, n)


def notifier(cfg, titre, message, lien="", cibles=("ntfy_topic", "ntfy_topic_tous")):
    """Envoie une notification ntfy sur les abonnements demandés (ne bloque jamais le robot)."""
    if os.environ.get("NTFY_OFF") == "1": return False
    ok = False
    for c in cibles:
        topic = (cfg.get(c) or "").strip()
        if not topic: continue
        try:
            r = requests.post("https://ntfy.sh/", json={"topic": topic, "title": titre, "message": message,
                              **({"click": lien} if lien else {})}, timeout=15)
            print(f"notification {c} ({r.status_code}) : {titre}")
            ok = ok or r.ok
        except requests.RequestException as e:
            print(f"notification {c} non envoyée : {e}")
    return ok


TRANSITOIRE = re.compile(r"429|500|503|502|Internal error|Too Many Requests|timed out|Timeout|Connection (aborted|reset|refused)|Max retries", re.I)


def alerter(cfg, cfg_path, problemes):
    """Alerte ntfy (abonnement « ntfy_alerte ») quand un nouveau problème apparaît. La liste des problèmes en cours est
    gardée dans alertes_<championnat>.txt (enregistré dans le dépôt) : une panne qui dure n'est signalée qu'une fois,
    pas à chaque passage, et un message « tout est rentré dans l'ordre » part quand elle disparaît.
    Renvoie True si une nouvelle alerte est partie."""
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), "alertes_" + os.path.splitext(os.path.basename(cfg_path))[0].replace("config_", "") + ".txt")
    try: avant = [l for l in open(f, encoding="utf-8").read().split("\n") if l.strip()]
    except OSError: avant = []
    maintenant = sorted({p.strip() for p in problemes if p.strip()})
    if maintenant == sorted(avant): return False
    try:
        with open(f, "w", encoding="utf-8") as fh: fh.write("".join(l + "\n" for l in maintenant))
    except OSError: pass
    nom = cfg.get("nom", "")
    run = os.environ.get("GITHUB_RUN_ID")
    lien = f"{os.environ.get('GITHUB_SERVER_URL', 'https://github.com')}/{os.environ.get('GITHUB_REPOSITORY', '')}/actions/runs/{run}" if run else ""
    if not maintenant:
        notifier(cfg, f"Robot : tout est rentré dans l'ordre ({nom})", "Le problème signalé précédemment a disparu.", lien, cibles=("ntfy_alerte",))
        return False
    nouveaux = [p for p in maintenant if p not in avant]
    if not nouveaux: return False                  # un problème a disparu, les autres étaient déjà signalés
    msg = "\n".join("- " + p for p in nouveaux[:8]) + (f"\n(+ {len(nouveaux) - 8} autres)" if len(nouveaux) > 8 else "")
    if len(maintenant) > len(nouveaux): msg += f"\nDéjà signalé{'s' if len(maintenant) - len(nouveaux) > 1 else ''} et toujours en cours : {len(maintenant) - len(nouveaux)}."
    notifier(cfg, f"Robot : problème ({nom})", msg + "\nVoir le mode d'emploi (README du dépôt stats-hand), rubrique « Si ça ne marche plus ».", lien, cibles=("ntfy_alerte",))
    return True


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", norm(s)).strip("-")


def notifications(cfg, joues, matchs, clubs, journal, pdf_cache):
    """Après un passage : notre match importé, journée devenue complète. Chaque match n'est importé qu'une fois,
    donc chaque notification ne part qu'une fois."""
    lab = lambda m: f"J{m['j']} {m['dom']} {m['sd']}-{m['se']} {m['ext']}"
    importes = [m for m in joues if any(l[2] == lab(m) and l[3] == "IMPORTÉ" for l in journal)]
    if not importes: return
    nous, url = cfg.get("notre_equipe", ""), cfg.get("app_url", "")
    complet = lambda j: all(cfg["equipes"].get(x["dom"]) in clubs and cfg["equipes"].get(x["ext"]) in clubs
                            and clubs[cfg["equipes"][x["dom"]]].filled(j) and clubs[cfg["equipes"][x["ext"]]].filled(j)
                            for x in matchs if x["j"] == j)
    js = sorted({m["j"] for m in importes}); faits = set()
    def ini(nom):            # « BANGOURA Come » -> « C. Bangoura »
        toks = str(nom).split(); up = [t for t in toks if t.isupper() and len(t) > 1]; lo = [t for t in toks if t not in up]
        return ((lo[0][:1] + ". ") if lo else "") + " ".join(up or toks).title()
    def buteurs(m, side, n):
        try:
            f = parse_fdm(pdf_cache[m["code"]])
            return sorted([p for p in f["equipes"][side]["joueurs"] if p["buts"] > 0], key=lambda p: -p["buts"])[:n]
        except Exception: return []
    for m in importes:
        tabs = [cfg["equipes"].get(m["dom"]), cfg["equipes"].get(m["ext"])]
        sc = (int(m["sd"]), int(m["se"])); titre = f"J{m['j']} : {court(tabs[0])} {sc[0]}-{sc[1]} {court(tabs[1])}"
        if nous and nous in tabs:          # notre match : message détaillé, sur les deux abonnements
            side = tabs.index(nous); a, b = sc[side], sc[1 - side]
            res = "Victoire" if a > b else "Défaite" if a < b else "Match nul"
            top = buteurs(m, side, 3)
            msg = f"{res} de {court(nous)}." + (" Buteurs : " + ", ".join(f"{ini(p['nom'])} {p['buts']}" for p in top) + "." if top else "")
            if complet(m["j"]): msg += " La journée est complète : l'article À la une est prêt."; faits.add(m["j"])
            notifier(cfg, titre, msg + " Débrief dans l'appli.", f"{url}#/duel/{m['j']}/nous" if url else "")
        else:                              # autre match : abonnement « tous les résultats » seulement
            w = 0 if sc[0] > sc[1] else 1 if sc[1] > sc[0] else None
            msg = (f"Victoire de {court(tabs[w])}." if w is not None else "Match nul.")
            tops = [(t, buteurs(m, k, 1)) for k, t in enumerate(tabs)]
            tops = [f"{ini(b[0]['nom'])} {b[0]['buts']} ({court(t)})" for t, b in tops if b]
            if tops: msg += " Meilleurs buteurs : " + ", ".join(tops) + "."
            notifier(cfg, titre, msg + " Débrief dans l'appli.", f"{url}#/duel/{m['j']}/{slug(court_brut(tabs[0]))}" if url else "",
                     cibles=("ntfy_topic_tous",))
    for j in js:
        if j in faits or not complet(j): continue
        n = sum(1 for x in matchs if x["j"] == j)
        notifier(cfg, f"Journée {j} terminée", f"Les {n} matchs sont joués : l'article À la une de la {j}e journée est prêt.",
                 f"{url}#/une/{j}" if url else "")


def fdm_url(code):
    return f"https://fdm.fdme.ffhandball.fr/{code[0]}/{code[1]}/{code[2]}/{code[3]}/{code}.pdf"


# ---------------------------------------------------------------- Google Sheets
def essai(fn, n=4):
    """Appel à Google Sheets, réessayé si Google refuse un instant (quota de lectures par minute 429, 500, 503) :
    attente de 30 s, 60 s puis 90 s avant d'abandonner."""
    for k in range(n):
        try: return fn()
        except Exception as e:
            if k == n - 1 or not TRANSITOIRE.search(str(e)): raise
            print(f"Google Sheets occupé ({str(e)[:80]}), nouvel essai dans {30 * (k + 1)} s")
            time.sleep(30 * (k + 1))


class GBook:
    def __init__(self, sheet_id):
        import gspread
        from google.oauth2.service_account import Credentials
        info = json.loads(os.environ["GOOGLE_CREDENTIALS"])
        creds = Credentials.from_service_account_info(info, scopes=["https://www.googleapis.com/auth/spreadsheets"])
        client = gspread.authorize(creds)
        for essai in range(4):          # Google indisponible un instant (503, 429...) : on réessaie avant de crier au problème
            try:
                self.sh = client.open_by_key(sheet_id)
                self._ws = {ws.title: ws for ws in self.sh.worksheets()}
                break
            except Exception as e:
                if essai == 3 or not TRANSITOIRE.search(str(e)): raise
                print(f"Google Sheets indisponible ({e}), nouvel essai dans {30 * (essai + 1)} s")
                time.sleep(30 * (essai + 1))

    def tabs(self): return list(self._ws)

    def read(self, tab, rng=f"A1:BT{NB_LIGNES}"):
        v = essai(lambda: self._ws[tab].get(rng))
        return [row + [""] * (72 - len(row)) for row in v] + [[""] * 72 for _ in range(NB_LIGNES - len(v))]

    def read_all(self, tab):
        return essai(lambda: self._ws[tab].get_all_values()) if tab in self._ws else None

    def ensure(self, tab, header):
        if tab not in self._ws:
            ws = self.sh.add_worksheet(tab, rows=500, cols=max(12, len(header)))
            ws.update([header], "A1"); self._ws[tab] = ws

    def write(self, tab, cells):          # cells : liste de (ligne, colonne, valeur)
        if not cells: return
        data = [{"range": f"{col_letter(c)}{r}", "values": [[v]]} for r, c, v in cells]
        essai(lambda: self._ws[tab].batch_update(data, value_input_option="USER_ENTERED"))

    def append(self, tab, rows):
        if rows: essai(lambda: self._ws[tab].append_rows(rows, value_input_option="USER_ENTERED"))

    def replace(self, tab, rows, raw=False):
        ws = self._ws[tab]
        def tout():
            ws.clear()
            ws.update([[str(x) if raw else x for x in r] for r in rows], "A1", value_input_option="RAW" if raw else "USER_ENTERED")
        essai(tout)


# ---------------------------------------------------------------- correspondance des joueurs
class Club:
    def __init__(self, tab, grid, licences):
        self.tab, self.g = tab, [list(x) + [""] * (72 - len(x)) for x in grid] + [[""] * 72 for _ in range(NB_LIGNES - len(grid))]
        self.lic = {l: (t, r) for l, (tb, t, r) in licences.items() if tb == tab}
        self.layout()

    def layout(self):
        """Lignes de l'onglet d'après les libellés de la colonne A : « TOTAL ÉQUIPE » (fin des joueurs),
        « Gardien(ne) » (en-tête des gardiens), « Buts concédés » (score adverse). Fonctionne avant et après l'agrandissement."""
        a = [norm(str(x[0])) for x in self.g]
        tot = next((i + 1 for i in range(ROW_P, len(a)) if a[i] == "total equipe"), None)
        adv = next((i + 1 for i in range(ROW_P, len(a)) if a[i].startswith("buts concedes")), None)
        gh = next((i + 1 for i in range(tot or ROW_P, len(a)) if a[i] in ("gardien", "gardienne")), None) if tot else None
        if not (tot and adv and gh and tot < gh < adv):
            raise SystemExit(f"Onglet {self.tab} : disposition inattendue (TOTAL ÉQUIPE / Gardien(ne) / Buts concédés introuvables en colonne A)")
        self.p0, self.p1, self.g0, self.g1, self.adv = ROW_P, tot - 1, gh + 2, adv - 1, adv

    def name(self, r): return str(self.g[r - 1][0]).strip()

    def block(self, j): return 7 + 3 * (j - 1)

    def head_ok(self, j):
        return re.match(rf"^\s*J{j}\b", str(self.g[ROW_HEAD - 1][self.block(j) - 1])) is not None

    def filled(self, j):
        c = self.block(j) - 1
        cells = [self.g[r - 1][c + k] for r in range(self.p0, self.p1 + 1) for k in range(3)]
        cells += [self.g[r - 1][c] for r in range(self.g0, self.g1 + 1)] + [self.g[self.adv - 1][c]]
        return any(str(x).strip() != "" for x in cells)

    def nd_row(self, j):
        """Ligne « Non détaillé » de la journée : le score de l'équipe y est saisi sans détail par joueur (None sinon)."""
        c = self.block(j)
        rows = [r for r in range(self.p0, self.p1 + 1) if str(self.g[r - 1][c]).strip() != ""]
        if len(rows) != 1: return None
        r = rows[0]
        return r if (not self.name(r) or norm(self.name(r)) == PLACEHOLDER) else None

    def nd_gardien(self):
        """Ligne gardien « Non détaillé » (ou la première ligne gardien libre)."""
        rows = [r for r in range(self.g0, self.g1 + 1) if norm(self.name(r)) == PLACEHOLDER] or \
               [r for r in range(self.g0, self.g1 + 1) if not self.name(r)]
        return rows[0] if rows else None

    def nd_incomplet(self, j):
        """Journée « Non détaillé » dont les tirs ou les arrêts d'équipe restent à compléter."""
        r = self.nd_row(j)
        if not r: return False
        c = self.block(j)
        tirs, buts = str(self.g[r - 1][c - 1]).strip(), str(self.g[r - 1][c]).strip()
        arr = any(str(self.g[x - 1][c - 1]).strip() != "" for x in range(self.g0, self.g1 + 1))
        return tirs in ("", buts) or (not arr and self.nd_gardien() is not None)

    def completer_nd(self, j, tot, exclus, individuel):
        """Complète une journée « Non détaillé » avec les totaux de l'équipe.
        tot : dict(buts, tirs, arrets) ; exclus : joueurs de la feuille ayant des 2 min ;
        individuel : les 2 min sont attribués aux joueurs reconnus (sinon tout va sur la ligne « Non détaillé »).
        Renvoie (cellules à écrire, détail pour le journal)."""
        r = self.nd_row(j); c = self.block(j)
        cell = lambda row, col: str(self.g[row - 1][col - 1]).strip()
        cells, det = [], []
        if cell(r, c + 1) != str(tot["buts"]): return [], ""
        if not self.name(r): cells.append((r, 1, "Non détaillé"))
        if tot["tirs"] > tot["buts"] or tot["arrets"] > 0:              # le déroulé contient bien les tirs et les arrêts
            if cell(r, c) in ("", cell(r, c + 1)) and tot["tirs"] > tot["buts"]:
                cells.append((r, c, tot["tirs"])); det.append(f"{tot['tirs']} tirs")
            if not any(cell(x, c) != "" for x in range(self.g0, self.g1 + 1)):
                rg = self.nd_gardien()
                if rg:
                    if not self.name(rg): cells.append((rg, 1, "Non détaillé"))
                    cells.append((rg, c, tot["arrets"])); det.append(f"{tot['arrets']} arrêts")
                else: det.append("arrêts non saisis (plus de ligne gardien libre)")
        num = lambda v: int(v) if str(v).strip().isdigit() else 0
        deja = sum(num(self.g[x - 1][c + 1]) for x in range(self.p0, self.p1 + 1))
        cible = sum(p["excl"] for p in exclus)
        if deja < cible:
            noms = []
            if individuel:
                aff = self.assign("J", exclus)
                for i, p in enumerate(exclus):
                    row, how, sc = aff[i]
                    if how in ("licence", "exact", "proche") and cell(row, c + 2) == "" and deja + p["excl"] <= cible:
                        cells.append((row, c + 2, p["excl"])); deja += p["excl"]; noms.append(self.name(row))
            if deja < cible and cell(r, c + 2) == "":
                cells.append((r, c + 2, cible - deja)); noms.append(f"{cible - deja} sur la ligne « Non détaillé »")
            if noms: det.append("2 min : " + ", ".join(noms))
        return ([] if not det else cells), ", ".join(det)

    def assign(self, kind, players):
        """Affecte chaque joueur de la feuille à une ligne : exacts d'abord, puis du plus ressemblant au moins ressemblant."""
        lo, hi = (self.p0, self.p1) if kind == "J" else (self.g0, self.g1)
        res, used = {}, set()
        others = {x[1] for l, x in self.lic.items() if x[0] == kind}
        for i, p in enumerate(players):                                     # 1. licence connue
            if p["licence"] in self.lic and self.lic[p["licence"]][0] == kind:
                r = self.lic[p["licence"]][1]
                if lo <= r <= hi and self.name(r) and r not in used:
                    res[i] = (r, "licence", 1.0); used.add(r)
        rows = [r for r in range(lo, hi + 1) if self.name(r) and norm(self.name(r)) != PLACEHOLDER]
        pairs = sorted(((sim_person(self.name(r), p["nom"]), i, r) for i, p in enumerate(players) if i not in res
                        for r in rows if r not in used and (r not in others or self.lic.get(p["licence"], (None, 0))[1] == r)), reverse=True)
        best_of = {}
        for sc, i, r in pairs: best_of.setdefault(i, []).append((sc, r))
        for sc, i, r in pairs:                                               # 2. du plus sûr au moins sûr
            if i in res or r in used: continue
            if sc >= 0.999:
                res[i] = (r, "exact" if norm(self.name(r)) == norm(players[i]["nom"]) else "proche", sc); used.add(r); continue
            alt = [x for x, rr in best_of[i] if rr != r and rr not in used]
            second = alt[0] if alt else 0
            if sc >= 0.85 and sc - second >= 0.08: res[i] = (r, "proche", sc); used.add(r)
            elif sc >= 0.60: res[i] = (r, "a_confirmer", sc); used.add(r)
        free = [r for r in range(lo, hi + 1) if not self.name(r)]           # 3. nouveaux joueurs
        for i, p in enumerate(players):
            if i not in res:
                res[i] = (free.pop(0), "nouveau", 0.0) if free else (None, "plus_de_place", 0.0)
        return res

    def resolve(self, kind, p, taken):
        """kind 'J' (joueur) ou 'G' (gardien). Renvoie (ligne, mode, score)."""
        lo, hi = (self.p0, self.p1) if kind == "J" else (self.g0, self.g1)
        if p["licence"] in self.lic and self.lic[p["licence"]][0] == kind:
            r = self.lic[p["licence"]][1]
            if lo <= r <= hi and self.name(r) and r not in taken: return r, "licence", 1.0
        cands = [(sim(self.name(r), p["nom"]), r) for r in range(lo, hi + 1)
                 if self.name(r) and norm(self.name(r)) != PLACEHOLDER and r not in taken
                 and r not in [x[1] for l, x in self.lic.items() if x[0] == kind and l != p["licence"]]]
        cands.sort(reverse=True)
        if cands:
            best, r = cands[0]; second = cands[1][0] if len(cands) > 1 else 0
            if best >= 0.999: return r, "exact", best
            if best >= 0.85 and best - second >= 0.08: return r, "proche", best
            if best >= 0.60: return r, "a_confirmer", best
        free = [r for r in range(lo, hi + 1) if not self.name(r) and r not in taken]
        return (free[0], "nouveau", 0.0) if free else (None, "plus_de_place", 0.0)


def a_corriger(code, evts):
    """Déroulé encore écrit avec un arrêt au mauvais nom (corrections.json) : à relire."""
    c = corrections().get(code)
    if not c or not evts: return False
    faux = {norm(x["de"]) for x in c.get("arrets", [])}
    return any(e.split(":")[1:2] == ["A"] and norm(e.split(":", 3)[-1]) in faux for e in str(evts).split("|") if e.count(":") >= 3)


def reparer_corrections(book, cfg, clubs, journal, now):
    """Journée déjà importée avec une erreur connue de la feuille (corrections.json) : on déplace les arrêts
    vers le bon gardien et on libère la ligne ajoutée à tort. Sans effet une fois la réparation faite."""
    for code, c in corrections().items():
        cl, j = clubs.get(c.get("equipe")), c.get("j")
        if not cl or not j: continue
        c0, cells = cl.block(j), []
        cle = lambda n: " ".join(sorted(norm(n).replace("-", " ").split()))      # « COGNARD Mathieu » = « Mathieu Cognard »
        rows = {cle(cl.name(r)): r for r in range(cl.g0, cl.g1 + 1) if cl.name(r)}
        for x in c.get("arrets", []):
            rd, rv = rows.get(cle(x["de"])), rows.get(cle(x["vers"]))
            vd = str(cl.g[rd - 1][c0 - 1]).strip() if rd else ""
            if not rd or not rv or vd == "": continue
            vv = str(cl.g[rv - 1][c0 - 1]).strip()
            cells += [(rv, c0, int(float(vd)) + (int(float(vv)) if vv else 0)), (rd, c0, "")]
            if not any(str(cl.g[rd - 1][cl.block(k) - 1]).strip() for k in range(1, int(cfg.get("journees", 22)) + 1) if k != j):
                cells.append((rd, 1, ""))            # ligne de gardien créée à tort : on la libère
            journal.append([now, j, f"Feuille {code}", "CORRIGÉ", f"{c['equipe']} : {vd} arrêts rendus à {x['vers']} (notés au nom de {x['de']} sur la feuille)"])
        if cells:
            book.write(c["equipe"], cells)
            for r, k, v in cells: cl.g[r - 1][k - 1] = v


# ---------------------------------------------------------------- programme principal
def main(cfg_path):
    cfg = json.load(open(cfg_path, encoding="utf-8"))
    mode = os.environ.get("ROBOT_MODE", "controle").strip().lower()
    # rattrapage : comme reel, et en plus, pour les journées déjà saisies, met les noms à l'orthographe
    # officielle et ajoute les joueurs absents du fichier (sans toucher aux chiffres déjà saisis)
    ecrit = mode in ("reel", "rattrapage")

    if mode == "test-notif":
        ok = notifier(cfg, f"Test : {cfg.get('nom', 'stats')}", "Les notifications du robot fonctionnent. Tu seras prévenu des résultats.",
                      cfg.get("app_url", ""))
        ok_a = notifier(cfg, f"Test des alertes : {cfg.get('nom', 'stats')}", "Les alertes du robot fonctionnent : tu seras prévenu si le robot rencontre un problème.",
                        "", cibles=("ntfy_alerte",))
        print("notification de test envoyée" if ok else "pas de notification : ntfy_topic absent de la configuration ou envoi impossible",
              "| alerte de test envoyée" if ok_a else "| pas d'alerte : ntfy_alerte absent de la configuration")
        return 0 if ok else 1

    noms_off = os.environ.get("NOMS_OFFICIELS", "0") == "1" or os.environ.get("ROBOT_MODE", "").strip().lower() == "rattrapage"
    book = BOOK_FACTORY(cfg["sheet_id"])
    manquants = [t for t in cfg["equipes"].values() if t not in book.tabs()]
    if manquants: raise SystemExit(f"Onglets introuvables : {manquants}. Onglets présents : {book.tabs()}")

    if mode in ("agrandir", "agrandir-test"):          # agrandissement des onglets clubs (voir agrandir.py)
        import agrandir
        try:
            from zoneinfo import ZoneInfo
            ici0 = datetime.datetime.now(ZoneInfo("Europe/Paris")).replace(tzinfo=None)
        except Exception:
            ici0 = datetime.datetime.utcnow() + datetime.timedelta(hours=1)
        journal, code = agrandir.run(book.sh, cfg, mode == "agrandir-test", ici0.strftime("%d/%m/%Y %H:%M"))
        book.ensure(LOG_TAB, ["Date", "J", "Match", "Statut", "Détail"]); book.append(LOG_TAB, journal)
        for l in journal: print(" | ".join(str(x) for x in l))
        try:
            with open(os.path.join(os.path.dirname(__file__), "derniere_execution_" + os.path.splitext(os.path.basename(cfg_path))[0].replace("config_", "") + ".txt"), "w", encoding="utf-8") as fh:
                fh.write("\n".join(" | ".join(str(x) for x in l) for l in journal) + "\n")
        except OSError: pass
        return code

    lic_rows = book.read_all(LIC_TAB) or []
    licences = {r[0]: (r[1], r[2], int(r[3])) for r in lic_rows[1:] if len(r) >= 4 and r[0] and str(r[3]).isdigit()}
    clubs = {t: Club(t, book.read(t), licences) for t in cfg["equipes"].values()}

    matchs = []
    for j in range(1, cfg["journees"] + 1):
        matchs += rencontres_journee(cfg["poule_url"], j)
    try:
        from zoneinfo import ZoneInfo
        ici = datetime.datetime.now(ZoneInfo("Europe/Paris")).replace(tzinfo=None)
    except Exception:
        ici = datetime.datetime.utcnow() + datetime.timedelta(hours=1)
    now = ici.strftime("%d/%m/%Y %H:%M")
    pdf_cache = {}
    # Feuilles de match déjà en ligne alors que le site n'affiche pas encore le score :
    # on lit le score sur la feuille, pour les matchs commencés depuis plus de 80 minutes.
    n_ant = 0
    for m in matchs:
        if str(m["sd"] or "").strip() != "" or not m.get("code") or not m.get("datetime"): continue
        try: debut = datetime.datetime.strptime(m["datetime"], "%Y-%m-%dT%H:%M")
        except ValueError: continue
        if not (debut + datetime.timedelta(minutes=80) <= ici <= debut + datetime.timedelta(days=30)): continue
        data = fetch(fdm_url(m["code"]), binary=True)
        if not data: continue
        try: f0 = parse_fdm(data)
        except Exception: continue
        if f0["score"] and sum(f0["score"]) > 0:
            m["sd"], m["se"], m["anticipe"] = str(f0["score"][0]), str(f0["score"][1]), True
            pdf_cache[m["code"]] = data; n_ant += 1
    joues = [m for m in matchs if str(m["sd"] or "").strip() != "" and str(m["se"] or "").strip() != ""]
    print(f"{len(joues)} matchs joués trouvés" + (f", dont {n_ant} lus sur la feuille avant la mise à jour du site" if n_ant else ""))
    journal, ctrl, new_lic = [], [], []
    ctrl_head = ["J", "Match", "Onglet", "Type", "Nom sur la feuille de match", "Ligne", "Nom dans le fichier",
                 "Correspondance", "Tirs / Arrêts", "Buts", "2 min", "Déjà saisi (Tirs / Buts / 2 min)", "Écart"]

    def completer(m, f, data, tabs, label):
        """Journées « Non détaillé » : ajoute les totaux d'équipe (tirs, arrêts) et les 2 min lus sur la feuille."""
        tot_eq = None
        for side, tab in enumerate(tabs):
            cl = clubs[tab]; j = m["j"]; team = f["equipes"][side]
            if not cl.nd_incomplet(j): continue
            if sum(p["buts"] for p in team["joueurs"]) == 0:              # feuille non détaillée : totaux lus dans le déroulé
                if tot_eq is None:
                    try: tot_eq = stats_equipes(parse_events(data))
                    except Exception: tot_eq = [{"buts": -1, "tirs": 0, "arrets": 0}] * 2
                tot, indiv = tot_eq[side], True
            elif feuille_suspecte(team):                                    # tout est sur un joueur : seuls les totaux sont justes
                tot = {"buts": f["score"][side], "tirs": sum(p["tirs"] for p in team["joueurs"]),
                       "arrets": sum(p["arrets"] or 0 for p in team["joueurs"])}
                indiv = False
            else: continue
            if tot["buts"] != f["score"][side]:
                if mode != "reel": journal.append([now, j, label, "NON DÉTAILLÉE", f"{tab} : déroulé inexploitable, journée laissée en score seul"])
                continue
            cells, det = cl.completer_nd(j, tot, [p for p in team["joueurs"] if p["excl"]], indiv)
            if not cells: continue
            if not ecrit:
                journal.append([now, j, label, "NON DÉTAILLÉE", f"{tab} : serait complété ({det})"]); continue
            book.write(tab, cells)
            for rr, cc, v in cells: cl.g[rr - 1][cc - 1] = v
            journal.append([now, j, label, "COMPLÉTÉ", f"{tab} : totaux d'équipe ajoutés ({det})"])

    for m in joues:
        tabs = [cfg["equipes"].get(m["dom"]), cfg["equipes"].get(m["ext"])]
        label = f"J{m['j']} {m['dom']} {m['sd']}-{m['se']} {m['ext']}"
        if None in tabs:
            journal.append([now, m["j"], label, "ERREUR", "équipe absente de la configuration"]); continue
        todo = [t for t in tabs if not clubs[t].filled(m["j"])]
        nd_todo = [t for t in tabs if clubs[t].nd_incomplet(m["j"])]
        if mode == "reel" and not todo and not nd_todo: continue
        if not m["code"]:
            journal.append([now, m["j"], label, "EN ATTENTE", "pas encore de feuille de match"]); continue
        data = pdf_cache.get(m["code"]) or fetch(fdm_url(m["code"]), binary=True)
        if data: pdf_cache[m["code"]] = data
        if not data:
            journal.append([now, m["j"], label, "EN ATTENTE", f"feuille {m['code']} pas encore en ligne"]); continue
        try:
            f = parse_fdm(data)
        except Exception as e:
            journal.append([now, m["j"], label, "ERREUR", f"lecture de la feuille {m['code']} : {e}"]); continue
        non_detaille = f["score"] and sum(f["score"]) > 0 and all(sum(p["buts"] for p in t["joueurs"]) == 0 for t in f["equipes"])
        pb = [] if non_detaille else controles(f)
        if f["score"] != (int(m["sd"]), int(m["se"])):
            pb.append(f"score de la feuille {f['score']} différent du site {m['sd']}-{m['se']}")
        if f["journee"] and f["journee"] != m["j"]:
            pb.append(f"la feuille indique J{f['journee']}")
        if pb:
            journal.append([now, m["j"], label, "ERREUR", " ; ".join(pb)]); continue

        if non_detaille:
            for side, tab in enumerate(tabs):
                cl = clubs[tab]; j = m["j"]; c0 = cl.block(j)
                if cl.filled(j) or not cl.head_ok(j):
                    if not ecrit: journal.append([now, j, label, "NON DÉTAILLÉE", f"{tab} : feuille sans stats individuelles, journée déjà saisie"])
                    continue
                if not ecrit:
                    journal.append([now, j, label, "NON DÉTAILLÉE", f"{tab} : seul le score serait importé"]); continue
                rows = [r for r in range(cl.p0, cl.p1 + 1) if norm(cl.name(r)) == PLACEHOLDER] or \
                       [r for r in range(cl.p0, cl.p1 + 1) if not cl.name(r)]
                if not rows:
                    journal.append([now, j, label, "ERREUR", f"{tab} : pas de ligne libre pour « Non détaillé »"]); continue
                r = rows[0]
                cells = [(r, 1, "Non détaillé"), (r, c0 + 1, f["score"][side]), (cl.adv, c0, f["score"][1 - side])]
                book.write(tab, cells)
                for rr, cc, v in cells: cl.g[rr - 1][cc - 1] = v
                journal.append([now, j, label, "IMPORTÉ", f"{tab} : score seul (feuille de match non détaillée)"])
            completer(m, f, data, tabs, label)
            continue
        for side, (tab, team) in enumerate(zip(tabs, f["equipes"])):
            cl = clubs[tab]; j = m["j"]; c0 = cl.block(j)
            if not cl.head_ok(j):
                journal.append([now, j, label, "ERREUR", f"{tab} : l'en-tête de la colonne {col_letter(c0)}{ROW_HEAD} n'est pas J{j}"]); continue
            deja = cl.filled(j)
            if mode == "reel" and deja: continue
            adv = f["score"][1 - side]
            plan, douteux = [], []
            susp = feuille_suspecte(team)
            if susp and not deja:
                nom_s = max(team["joueurs"], key=lambda p: p["buts"])["nom"]
                journal.append([now, j, label, "FEUILLE SUSPECTE", f"{tab} : les {f['score'][side]} buts sont tous attribués à {nom_s} ; "
                                + ("équipe importée en non détaillé (score seul)" if ecrit else "l'équipe serait importée en non détaillé")])
            fictif = max(team["joueurs"], key=lambda p: p["buts"]) if susp else None      # feuille suspecte : ses arrêts ne sont pas fiables non plus
            groupes = {"G": [p for p in team["joueurs"] if p["arrets"] is not None and p is not fictif],
                       "J": [] if susp else [p for p in team["joueurs"] if p["arrets"] is None or p["tirs"] or p["buts"]]}
            # plus de ligne libre : les chiffres vont sur la ligne « Non détaillé » (totaux d'équipe justes, pas de détail individuel)
            r_nd = next((x for x in range(cl.p0, cl.p1 + 1) if norm(cl.name(x)) == PLACEHOLDER), None)
            nd_ok = r_nd is not None and not deja and not susp and not any(str(cl.g[r_nd - 1][c0 - 1 + i]).strip() for i in range(3))
            for k, ps in groupes.items():
                aff = cl.assign(k, ps)
                for i, p in enumerate(ps):
                    r, how, sc = aff[i]
                    if how == "a_confirmer": douteux.append(f"{p['nom']} ressemble à « {cl.name(r)} » (ligne {r}) sans certitude")
                    if how == "plus_de_place" and not (k == "J" and nd_ok): douteux.append(f"{p['nom']} : plus de ligne libre")
                    plan.append((k, p, r, how, sc))
            # onglet de contrôle
            for k, p, r, how, sc in plan:
                cur = ""; ecart = ""
                if r:
                    row = cl.g[r - 1]
                    if k == "J":
                        cur_v = [row[c0 - 1 + i] for i in range(3)]; new_v = [p["tirs"], p["buts"], p["excl"]]
                    else:
                        cur_v = [row[c0 - 1]]; new_v = [p["arrets"]]
                    if any(str(x).strip() for x in cur_v):
                        cur = " / ".join(str(x) for x in cur_v)
                        n0 = lambda x: str(x).strip() or "0"          # case vide = 0
                        ecart = "" if [n0(x) for x in cur_v] == [str(x) for x in new_v] else "ÉCART"
                ctrl.append([j, label, tab, "Gardien" if k == "G" else "Joueur", p["nom"], r or "",
                             cl.name(r) if r else "", f"{how} ({round(sc*100)} %)" if how in ("proche", "a_confirmer") else how,
                             p["arrets"] if k == "G" else p["tirs"], "" if k == "G" else p["buts"],
                             "" if k == "G" else p["excl"], cur, ecart])
            if not ecrit: continue
            if douteux:
                journal.append([now, j, label, "À CONFIRMER", f"{tab} {'non importé' if not deja else 'non corrigé'} : " + ", ".join(douteux)]); continue
            cells, renommes = [], []
            surplus = [p for k, p, r, how, sc in plan if how == "plus_de_place"]
            if surplus:
                cells += [(r_nd, c0, sum(p["tirs"] for p in surplus)), (r_nd, c0 + 1, sum(p["buts"] for p in surplus)),
                          (r_nd, c0 + 2, sum(p["excl"] for p in surplus))]
            for k, p, r, how, sc in plan:
                if how == "plus_de_place": continue
                if how == "nouveau" or (noms_off and norm(cl.name(r)) != norm(p["nom"])):   # accents et majuscules conservés
                    cells.append((r, 1, p["nom"]))
                    if how != "nouveau": renommes.append(f"{cl.name(r)} → {p['nom']}")
                if not deja or how == "nouveau":          # journée déjà saisie : seuls les joueurs absents reçoivent leurs chiffres
                    if k == "J": cells += [(r, c0, p["tirs"]), (r, c0 + 1, p["buts"]), (r, c0 + 2, p["excl"])]
                    else: cells.append((r, c0, p["arrets"]))
                if p["licence"] not in licences or licences[p["licence"]][:2] != (tab, k):
                    licences[p["licence"]] = (tab, k, r); cl.lic[p["licence"]] = (k, r)
                    new_lic.append([p["licence"], tab, k, r, p["nom"]])
            if susp and not deja:
                libres = [r for r in range(cl.p0, cl.p1 + 1) if norm(cl.name(r)) == PLACEHOLDER] or \
                         [r for r in range(cl.p0, cl.p1 + 1) if not cl.name(r)]
                if libres: cells += [(libres[0], 1, "Non détaillé"), (libres[0], c0 + 1, f["score"][side])]
            if not deja: cells.append((cl.adv, c0, adv))
            if cells: book.write(tab, cells)
            for rr, cc, v in cells:          # mise à jour de la copie locale
                cl.g[rr - 1][cc - 1] = v
            nouveaux = [p["nom"] for k, p, r, how, sc in plan if how == "nouveau"]
            if deja and not nouveaux and not renommes: continue
            det = (f"{tab} : {len(plan)} lignes" if not deja else f"{tab} (journée déjà saisie)") + \
                  (" (score lu sur la feuille, site pas encore à jour)" if m.get("anticipe") else "") + \
                  (f", ajoutés : {', '.join(nouveaux)}" if nouveaux else "") + (f", renommés : {', '.join(renommes)}" if renommes else "") + \
                  (f", comptés sur la ligne « Non détaillé » faute de ligne libre : {', '.join(p['nom'] for p in surplus)}" if surplus else "")
            journal.append([now, j, label, "IMPORTÉ" if not deja else "CORRIGÉ", det])
        completer(m, f, data, tabs, label)

    if ecrit:
        try: reparer_corrections(book, cfg, clubs, journal, now)
        except Exception as e: journal.append([now, "", "", "ERREUR", f"corrections de feuilles : {e}"])
        try:
            notifications(cfg, joues, matchs, clubs, journal, pdf_cache)
        except Exception as e:
            print(f"notifications : {e}")
        try:
            maj_matchs(book, cfg, matchs, pdf_cache, now, journal)
        except Exception as e:
            journal.append([now, "", "", "ERREUR", f"onglet {MATCH_TAB} : {e}"])
        try:      # matchs de coupe de Rioz : onglet à part, hors stats du championnat (voir coupes.py)
            import coupes
            coupes.maj_coupes(book, cfg, mode, ici, now, journal, fetch, fdm_url, parse_fdm, parse_deroule, salle_rencontre, notifier)
        except Exception as e:
            journal.append([now, "", "", "ERREUR", f"onglet _Coupes : {e}"])
        book.ensure(LIC_TAB, ["Licence", "Onglet", "Type", "Ligne", "Nom"]); book.append(LIC_TAB, new_lic)
    else:
        book.ensure(CTRL_TAB, ctrl_head); book.replace(CTRL_TAB, [ctrl_head] + ctrl)
    book.ensure(LOG_TAB, ["Date", "J", "Match", "Statut", "Détail"])
    if not ecrit:
        n_ecarts = sum(1 for l in ctrl if l[-1] == "ÉCART")
        journal.append([now, "", "", "CONTRÔLE", f"{len(ctrl)} lignes dans {CTRL_TAB}, dont {n_ecarts} écart(s)"])
    if not journal: journal = [[now, "", "", "RIEN À FAIRE" if ecrit else "CONTRÔLE", f"mode {mode}, aucune nouvelle feuille" if ecrit else f"{len(ctrl)} lignes dans {CTRL_TAB}"]]
    book.append(LOG_TAB, journal)
    for l in journal: print(" | ".join(str(x) for x in l))
    try:   # trace dans le dépôt GitHub (garde aussi le robot actif)
        with open(os.path.join(os.path.dirname(__file__), "derniere_execution_" + os.path.splitext(os.path.basename(cfg_path))[0].replace("config_", "") + ".txt"), "w", encoding="utf-8") as fh:
            fh.write("\n".join(" | ".join(str(x) for x in l) for l in journal) + "\n")
    except OSError: pass
    if not ecrit: return 0
    # ---- alertes : erreurs du passage et feuilles de match qui manquent plus de 24 h après le match
    problemes = [f"{l[2] or 'Robot'} : {l[3]} : {l[4]}" for l in journal
                 if l[3] in ("ERREUR", "À CONFIRMER", "FEUILLE SUSPECTE") and not TRANSITOIRE.search(str(l[4]))]
    for m in matchs:
        tabs = [cfg["equipes"].get(m["dom"]), cfg["equipes"].get(m["ext"])]
        if None in tabs or not m.get("datetime"): continue
        try: debut = datetime.datetime.strptime(m["datetime"], "%Y-%m-%dT%H:%M")
        except ValueError: continue
        if debut + datetime.timedelta(hours=24) <= ici <= debut + datetime.timedelta(days=10) and not all(clubs[t].filled(m["j"]) for t in tabs):
            problemes.append(f"J{m['j']} {court(tabs[0])} - {court(tabs[1])} : pas de feuille de match importée plus de 24 h après le match "
                             f"(prévu le {debut:%d/%m à %Hh%M} ; match reporté ou feuille pas encore publiée ?)")
    return 1 if alerter(cfg, cfg_path, problemes) else 0     # rouge sur GitHub seulement quand un nouveau problème apparaît


def maj_matchs(book, cfg, matchs, pdf_cache, now, journal):
    """Onglet _Matchs : date/heure, salle, mi-temps, déroulé (momentum), buts sur 7 m, cartons rouges."""
    old = book.read_all(MATCH_TAB) or []
    head = old[0] if old else MATCH_HEAD
    rows = {}
    for r in old[1:]:
        d = dict(zip(head, r + [""] * (len(head) - len(r))))
        rows[(str(d["J"]), d["Domicile"], d["Extérieur"])] = d
    salles = {d["Equipement"]: d for d in rows.values() if d.get("Equipement") and d.get("Salle")}
    n_sal = n_der = n_att = 0
    out = []
    for m in matchs:
        key = (str(m["j"]), m["dom"], m["ext"])
        d = {k: "" for k in MATCH_HEAD}; d.update(rows.get(key, {}))
        d["J"], d["Domicile"], d["Extérieur"] = m["j"], m["dom"], m["ext"]
        if m.get("datetime"): d["Date"] = m["datetime"]
        if m.get("arb") and (m.get("sd") in (None, "") or not d.get("Arbitres")): d["Arbitres"] = m["arb"]   # arbitres désignés (avant le match)
        eq = str(m.get("eq") or "")
        if eq and (eq != str(d.get("Equipement")) or not d.get("Salle")):
            if eq in salles:
                s = salles[eq]; d.update({k: s[k] for k in ("Salle", "Adresse", "Lat", "Lng")})
            elif m.get("rid") and n_sal < 40:
                s = salle_rencontre(cfg["poule_url"], m["rid"]); n_sal += 1
                if s:
                    d.update({"Salle": s["salle"], "Adresse": s["adresse"], "Lat": s["lat"], "Lng": s["lng"]})
                    salles[eq] = {"Salle": s["salle"], "Adresse": s["adresse"], "Lat": s["lat"], "Lng": s["lng"]}
            d["Equipement"] = eq
        joue = str(m["sd"] or "").strip() != "" and str(m["se"] or "").strip() != ""
        if joue:
            if m.get("mtd") not in (None, ""): d["MT dom"], d["MT ext"] = m["mtd"], m["mte"]
            if m.get("code") and (not d.get("Deroule") or d.get("FDM") != m["code"] or d.get("V") != MATCH_V or a_corriger(m["code"], d.get("Evts"))):
                data = pdf_cache.get(m["code"])
                if not data and not n_att:
                    try: data = fetch(fdm_url(m["code"]), binary=True)
                    except requests.RequestException: n_att = 1      # serveur des feuilles saturé : on s'arrête là pour ce passage
                elif not data: n_att += 1
                if data:
                    try:
                        f = parse_fdm(data); ev = parse_deroule(data)
                        try: d["Arbitres"] = " / ".join(arbitres(data))      # juges arbitres : écran « Arbitres » de l'appli
                        except Exception: pass
                        if sum(p["buts"] for t in f["equipes"] for p in t["joueurs"]) == 0 and sum(f["score"] or (0, 0)) > 0:
                            evs = parse_events(data); tq = stats_equipes(evs)      # feuille non détaillée : le déroulé est par équipe
                            if ev and (tq[0]["buts"], tq[1]["buts"]) == tuple(f["score"]):
                                d["Deroule"] = " ".join(f"{t}:{h}-{a}" for t, h, a in ev)
                                d["Exclusions"] = " ".join(f"{('D', 'E')[sd]}:{t}" for t, sd in analyse_events(f, evs)[0])
                                d["Evts"] = evenements(f, evs)
                            else:
                                d["Deroule"] = "ND"
                            d["V"] = MATCH_V
                        else:
                            d["Deroule"] = " ".join(f"{t}:{h}-{a}" for t, h, a in ev) or "ND"
                            cote = ("D", "E")
                            d["Buts 7m"] = "|".join(f"{cote[i]}:{p['nom']}={p['7m']}" for i, t in enumerate(f["equipes"]) if not feuille_suspecte(t) for p in t["joueurs"] if p["7m"])
                            d["Rouges"] = "|".join(f"{cote[i]}:{p['nom']}" for i, t in enumerate(f["equipes"]) for p in t["joueurs"] if p["dis"])
                            evs = parse_events(data)
                            excl, tirs = analyse_events(f, evs)
                            d["Evts"] = evenements(f, evs, {i for i, t in enumerate(f["equipes"]) if feuille_suspecte(t)})
                            d["Exclusions"] = " ".join(f"{cote[sd]}:{t}" for t, sd in excl)
                            d["Tirs"] = "|".join(f"{cote[sd]}:{nom}={v[0]}/{v[1]}" for (sd, nom), v in tirs.items()
                                                 if not feuille_suspecte(f["equipes"][sd]))
                            d["V"] = MATCH_V
                        d["FDM"] = m["code"]; d["Mise a jour"] = now; n_der += 1
                    except Exception as e:
                        journal.append([now, m["j"], f"J{m['j']} {m['dom']} - {m['ext']}", "ERREUR", f"déroulé illisible : {e}"])
        out.append([d.get(k, "") for k in MATCH_HEAD])
    book.ensure(MATCH_TAB, MATCH_HEAD)
    book.replace(MATCH_TAB, [MATCH_HEAD] + out, raw=True)
    if n_der or n_sal:
        journal.append([now, "", "", "MATCHS", f"{MATCH_TAB} : {n_der} déroulé(s) ajouté(s), {n_sal} salle(s) relevée(s)"])
    if n_att:
        journal.append([now, "", "", "EN ATTENTE", f"{MATCH_TAB} : {n_att} feuille(s) à relire au prochain passage (serveur des feuilles de match saturé)"])


BOOK_FACTORY = GBook
if __name__ == "__main__":
    chemin = sys.argv[1] if len(sys.argv) > 1 else "robot/config_honneur.json"
    try:
        code = main(chemin)
    except Exception as e:          # plantage (site de la fédération modifié, clé Google refusée...) : alerte, puis échec visible sur GitHub
        try:
            if os.environ.get("ROBOT_MODE", "controle").strip().lower() in ("reel", "rattrapage"):
                alerter(json.load(open(chemin, encoding="utf-8")), chemin, [f"Le robot s'est arrêté : {type(e).__name__} : {str(e)[:300]}"])
        except Exception:
            pass
        raise
    sys.exit(code)
