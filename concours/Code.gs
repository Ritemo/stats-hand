/* Concours de pronostics des applis Stats Hand (garçons « hon », filles « n3f »).
   Script Google Apps Script autonome, publié en « application Web » : les applis lui envoient les paris et relisent la liste.
   Tout est rangé dans le classeur « Concours pronos Stats Hand » (onglets Joueurs et Tickets, créés tout seuls).
   Le calcul des points se fait dans les applis, à partir des résultats du championnat : ici, on ne fait que stocker. */

const CREDITS = 10;                        // jetons par joueur et par journée
const APPS = ["hon", "n3f"];          // identifiants des deux applis (config.js : id)

function classeur_() {
  const id = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
  let ss = id ? SpreadsheetApp.openById(id) : null;
  if (!ss) {                               // premier lancement : on crée le classeur dans le Drive du propriétaire
    ss = SpreadsheetApp.create("Concours pronos Stats Hand");
    PropertiesService.getScriptProperties().setProperty("SHEET_ID", ss.getId());
  }
  const onglet = (nom, entete) => {
    let sh = ss.getSheetByName(nom);
    if (!sh) { sh = ss.insertSheet(nom); sh.appendRow(entete); sh.setFrozenRows(1); }
    return sh;
  };
  return {
    joueurs: onglet("Joueurs", ["App", "Nom", "Code (empreinte)", "Inscrit le"]),
    tickets: onglet("Tickets", ["Id", "App", "Nom", "Journée", "Sélections", "Cote", "Mise", "Coup d'envoi", "Posé le", "Annulé le"]),
  };
}

const json_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const empreinte_ = (app, nom, pin) => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, app + "|" + nom.toLowerCase() + "|" + pin));
const lignes_ = sh => sh.getDataRange().getValues().slice(1);

/* Lecture : tous les joueurs (sans leur code) et tous les paris non annulés d'une appli. */
function doGet(e) {
  const app = (e.parameter.app || "").trim();
  if (APPS.indexOf(app) < 0) return json_({ ok: false, erreur: "appli inconnue" });
  const c = classeur_();
  const joueurs = lignes_(c.joueurs).filter(r => r[0] === app).map(r => String(r[1]));
  const tickets = lignes_(c.tickets).filter(r => r[1] === app && !r[9]).map(r => {
    let sel = []; try { sel = JSON.parse(r[4]); } catch (err) {}
    return { id: String(r[0]), nom: String(r[2]), j: +r[3], sel, cote: +r[5], mise: +r[6], ko: +r[7], pose: +new Date(r[8]) };
  });
  return json_({ ok: true, credits: CREDITS, joueurs, tickets, maintenant: Date.now() });
}

/* Écriture : inscription, pari, annulation. Le code (4 chiffres) protège le nom de chaque joueur. */
function doPost(e) {
  const verrou = LockService.getScriptLock(); verrou.waitLock(20000);
  try {
    const q = JSON.parse(e.postData.contents || "{}");
    const app = String(q.app || ""), nom = String(q.nom || "").trim().slice(0, 24), pin = String(q.pin || "");
    if (APPS.indexOf(app) < 0) return json_({ ok: false, erreur: "Appli inconnue." });
    if (!nom || !/^\d{4}$/.test(pin)) return json_({ ok: false, erreur: "Il faut un nom et un code à 4 chiffres." });
    const c = classeur_(), J = lignes_(c.joueurs), moi = J.find(r => r[0] === app && String(r[1]).toLowerCase() === nom.toLowerCase());
    const emp = empreinte_(app, nom, pin);
    if (moi && moi[2] !== emp) return json_({ ok: false, erreur: "Ce nom est déjà pris, ou le code est faux." });
    if (!moi) c.joueurs.appendRow([app, nom, emp, new Date()]);
    const vrai = moi ? String(moi[1]) : nom;
    if (q.action === "inscrire") return json_({ ok: true, nom: vrai });

    const now = Date.now();
    if (q.action === "parier") {          // un ticket : une sélection (simple) ou plusieurs (combiné, toutes doivent passer)
      const mise = Math.round(+q.mise), j = Math.round(+q.j), sel = Array.isArray(q.sel) ? q.sel.slice(0, 8) : [];
      const ok = sel.length && sel.every(x => x && x.match && x.marche && x.choix && +x.cote >= 1.01 && +x.cote <= 50 && +x.ko > 0);
      if (!(mise >= 1) || !(j >= 1) || !ok) return json_({ ok: false, erreur: "Ticket incomplet." });
      if (new Set(sel.map(x => x.match)).size < sel.length) return json_({ ok: false, erreur: "Un seul pari par match dans un combiné." });
      const ko = Math.min(...sel.map(x => +x.ko));
      if (!(ko > now)) return json_({ ok: false, erreur: "Un des matchs a commencé : les paris sont fermés." });
      const deja = lignes_(c.tickets).filter(r => r[1] === app && String(r[2]).toLowerCase() === vrai.toLowerCase() && +r[3] === j && !r[9]).reduce((s, r) => s + (+r[6]), 0);
      if (deja + mise > CREDITS) return json_({ ok: false, erreur: `Plus que ${CREDITS - deja} jeton(s) sur cette journée.` });
      const propre = sel.map(x => ({ match: String(x.match), marche: String(x.marche), choix: String(x.choix), ligne: x.ligne == null ? null : +x.ligne, cote: +(+x.cote).toFixed(2), ko: +x.ko }));
      const cote = +propre.reduce((p, x) => p * x.cote, 1).toFixed(2), id = Utilities.getUuid().slice(0, 8);
      c.tickets.appendRow([id, app, vrai, j, JSON.stringify(propre), cote, mise, ko, new Date(now), ""]);
      return json_({ ok: true, id });
    }
    if (q.action === "annuler") {
      const v = c.tickets.getDataRange().getValues();
      for (let i = 1; i < v.length; i++) {
        const r = v[i];
        if (String(r[0]) === String(q.id) && r[1] === app && String(r[2]).toLowerCase() === vrai.toLowerCase() && !r[9]) {
          if (!(+r[7] > now)) return json_({ ok: false, erreur: "Le match a commencé : ce ticket ne peut plus être annulé." });
          c.tickets.getRange(i + 1, 10).setValue(new Date(now));
          return json_({ ok: true });
        }
      }
      return json_({ ok: false, erreur: "Ticket introuvable." });
    }
    return json_({ ok: false, erreur: "Action inconnue." });
  } catch (err) {
    return json_({ ok: false, erreur: "Erreur du serveur : " + err });
  } finally { verrou.releaseLock(); }
}

/* À lancer une fois depuis l'éditeur (bouton Exécuter) : autorise le script et crée le classeur. */
function installer() { const c = classeur_(); Logger.log("Classeur prêt : " + SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("SHEET_ID")).getUrl()); return c; }
