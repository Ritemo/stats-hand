/* Concours de pronostics des applis Stats Hand (garçons « hon », filles « n3f »).
   Script Google Apps Script autonome, publié en « application Web » : les applis lui envoient les paris et relisent la liste.
   Tout est rangé dans le classeur rattaché (onglets Joueurs et Paris, créés tout seuls).
   Le calcul des points se fait dans les applis, à partir des résultats du championnat : ici, on ne fait que stocker. */

const CREDITS = 5;                         // crédits par joueur et par journée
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
    paris: onglet("Paris", ["Id", "App", "Nom", "Journée", "Match", "Marché", "Choix", "Ligne", "Cote", "Mise", "Coup d'envoi", "Posé le", "Annulé le"]),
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
  const paris = lignes_(c.paris).filter(r => r[1] === app && !r[12]).map(r => ({
    id: String(r[0]), nom: String(r[2]), j: +r[3], match: String(r[4]), marche: String(r[5]), choix: String(r[6]),
    ligne: r[7] === "" ? null : +r[7], cote: +r[8], mise: +r[9], ko: +r[10], pose: +new Date(r[11]),
  }));
  return json_({ ok: true, credits: CREDITS, joueurs, paris, maintenant: Date.now() });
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
    if (q.action === "parier") {
      const mise = Math.round(+q.mise), cote = +q.cote, j = Math.round(+q.j), ko = +q.ko;
      if (!(mise >= 1) || !(cote >= 1.01 && cote <= 50) || !(j >= 1) || !q.match || !q.marche || !q.choix) return json_({ ok: false, erreur: "Pari incomplet." });
      if (!(ko > now)) return json_({ ok: false, erreur: "Le match a commencé : les paris sont fermés." });
      const deja = lignes_(c.paris).filter(r => r[1] === app && String(r[2]).toLowerCase() === vrai.toLowerCase() && +r[3] === j && !r[12]).reduce((s, r) => s + (+r[9]), 0);
      if (deja + mise > CREDITS) return json_({ ok: false, erreur: `Plus que ${CREDITS - deja} crédit(s) sur cette journée.` });
      const id = Utilities.getUuid().slice(0, 8);
      c.paris.appendRow([id, app, vrai, j, String(q.match), String(q.marche), String(q.choix), q.ligne == null ? "" : +q.ligne, cote, mise, ko, new Date(now), ""]);
      return json_({ ok: true, id });
    }
    if (q.action === "annuler") {
      const v = c.paris.getDataRange().getValues();
      for (let i = 1; i < v.length; i++) {
        const r = v[i];
        if (String(r[0]) === String(q.id) && r[1] === app && String(r[2]).toLowerCase() === vrai.toLowerCase() && !r[12]) {
          if (!(+r[10] > now)) return json_({ ok: false, erreur: "Le match a commencé : ce pari ne peut plus être annulé." });
          c.paris.getRange(i + 1, 13).setValue(new Date(now));
          return json_({ ok: true });
        }
      }
      return json_({ ok: false, erreur: "Pari introuvable." });
    }
    return json_({ ok: false, erreur: "Action inconnue." });
  } catch (err) {
    return json_({ ok: false, erreur: "Erreur du serveur : " + err });
  } finally { verrou.releaseLock(); }
}

/* À lancer une fois depuis l'éditeur (bouton Exécuter) : autorise le script et crée le classeur. */
function installer() { const c = classeur_(); Logger.log("Classeur prêt : " + SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("SHEET_ID")).getUrl()); return c; }
