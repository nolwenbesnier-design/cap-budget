import { versDate, versIso } from './dates'
import { CATEGORIES_DEPENSE, type NouvelleOperation, type Source, type TypeOperation } from './operations'

/** Une opération comprise dans la dictée, à vérifier avant l'enregistrement. */
export interface Brouillon {
  op: NouvelleOperation
  /** La personne n'a dit ni « liquide » ni « compte » : la source est supposée. */
  sourceSupposee: boolean
  /** Le sens ou le montant a été deviné. */
  douteux: boolean
}

export interface Analyse {
  lignes: Brouillon[]
  /** Morceaux de phrase qui n'ont donné aucune opération. */
  incompris: string[]
}

type Zone = [debut: number, fin: number]

/** Minuscules sans accents. Garde la longueur, pour retrouver le texte d'origine. */
const aplatir = (texte: string) =>
  [...texte.normalize('NFC')]
    .map((c) => {
      const plat = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      return plat.length === c.length ? plat : c
    })
    .join('')
    .replace(/[’ʼ]/g, "'")
    .replace(/[\u00a0\u202f\t]/g, ' ')

// ——— Nombres ———

const VALEURS: Record<string, number> = {
  zero: 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10,
  onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16, vingt: 20, vingts: 20, trente: 30,
  quarante: 40, cinquante: 50, soixante: 60, septante: 70, huitante: 80, nonante: 90, cent: 100, cents: 100, mille: 1000,
}
const MOT = `(?:${Object.keys(VALEURS).sort((a, b) => b.length - a.length).join('|')})(?![a-z])`
const EN_LETTRES = `(?<![a-z])${MOT}(?:[ -]+(?:et[ -]+)?${MOT})*`
const EN_CHIFFRES = '(?<![\\d.,])(?:\\d{1,3}(?:[ .]\\d{3})+(?!\\d)|\\d+)(?:[.,]\\d{1,2}(?!\\d))?'
const NOMBRE = `(?:${EN_CHIFFRES}|${EN_LETTRES})`
const EURO = '(?:€|(?:euros?|balles)(?![a-z]))'

function valeur(texte: string): number {
  if (/\d/.test(texte)) return Number(texte.replace(/[ .](?=\d{3}(?!\d))/g, '').replace(',', '.'))
  let total = 0
  let groupe = 0
  for (const mot of texte.split(/[ -]+/)) {
    if (mot === 'et') continue
    const n = VALEURS[mot]
    if (n === 1000) {
      total += (groupe || 1) * 1000
      groupe = 0
    } else if (n === 100) groupe = (groupe || 1) * 100
    // « quatre-vingt » multiplie, « cent quatre-vingt » aussi.
    else if (n === 20 && groupe % 100 === 4) groupe += 76
    else groupe += n
  }
  return total + groupe
}

interface Montant {
  zone: Zone
  centimes: number
}

/** « 12,50 € », « 12 € 50 », « douze euros cinquante », « 80 centimes »… */
function trouverMontants(plat: string): Montant[] {
  const montants: Montant[] = []
  const principal = new RegExp(`(${NOMBRE}) ?(${EURO}|centimes?(?![a-z]))`, 'g')
  const suite = new RegExp(`(?: et)? ?(${NOMBRE})( ?centimes?(?![a-z]))?`, 'y')
  for (let m; (m = principal.exec(plat)); ) {
    let fin = m.index + m[0].length
    let centimes = Math.round(valeur(m[1]) * (m[2].startsWith('centime') ? 1 : 100))
    if (!m[2].startsWith('centime')) {
      suite.lastIndex = fin
      const s = suite.exec(plat)
      if (s) {
        const n = valeur(s[1])
        const apres = plat.slice(suite.lastIndex)
        // « 12 euros 50 », mais pas « 12 euros 50 euros » ni « 12 euros et 20 au café ».
        const colle = !s[0].startsWith(' et') && n >= 10 && /^\s*(?:$|[.,;!?\n]|(?:au|aux|a|en|de|du|d'|des|pour|chez|sur|dans|avec|par|hier|et|puis|j'ai|je)(?![a-z]))/.test(apres)
        if (Number.isInteger(n) && n < 100 && (s[2] || colle)) {
          centimes += n
          fin = suite.lastIndex
        }
      }
    }
    montants.push({ zone: [m.index, fin], centimes })
    principal.lastIndex = fin
  }
  return montants
}

/** Un nombre sans « euros » : « j'ai dépensé 20 au marché ». */
function montantSansUnite(plat: string, [debut, fin]: Zone): Montant | null {
  const cherche = new RegExp(NOMBRE, 'g')
  const texte = plat.slice(0, fin)
  cherche.lastIndex = debut
  for (let m; (m = cherche.exec(texte)); ) {
    const n = valeur(m[0])
    const suivi = /^\s*(?:$|[.,;!?]|(?:au|aux|a|en|de|d'|du|pour|chez|sur|dans|avec|par|hier|aujourd'hui)(?![a-z]))/.test(texte.slice(m.index + m[0].length))
    const estDate = /(?:^|[ ])(?:le|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) $/.test(texte.slice(0, m.index))
    if (suivi && !estDate && (n >= 2 || /\d/.test(m[0]))) {
      return { zone: [m.index, m.index + m[0].length], centimes: Math.round(n * 100) }
    }
  }
  return null
}

// ——— Dates ———

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre']
const JOUR = new RegExp(
  `(?<![a-z])(?:(avant[ -]hier)|(hier)|(aujourd'hui|ce (?:matin|midi|soir)|cet apres[ -]midi)|il y a (${NOMBRE}) jours?` +
    `|(?:(?:${JOURS.join('|')}) )?le (\\d{1,2}|1er|premier)(?: (${MOIS.join('|')}))?(?! ?(?:[\\d€h]|[.,]\\d|euro|balle|centime))` +
    `|(?:le )?(${JOURS.join('|')})(?: dernier)?)(?: (?:matin|midi|soir|apres[ -]midi))?(?![a-z])`,
)

function lireJour(plat: string, jour: string): string | null {
  const m = JOUR.exec(plat)
  if (!m) return null
  const d = versDate(jour)
  const reculer = (n: number) => {
    d.setDate(d.getDate() - n)
    return versIso(d)
  }
  if (m[1]) return reculer(2)
  if (m[2]) return reculer(1)
  if (m[3]) return jour
  if (m[4]) return reculer(valeur(m[4]))
  if (m[7]) return reculer((d.getDay() - JOURS.indexOf(m[7]) + 7) % 7)
  // Le « 12 » ou le « 12 décembre » le plus récent.
  const numero = parseInt(m[5]) || 1
  for (let i = 0; i < 48; i++) {
    const essai = new Date(d.getFullYear(), d.getMonth() - i, numero)
    if (essai <= d && essai.getDate() === numero && (!m[6] || essai.getMonth() === MOIS.indexOf(m[6]))) return versIso(essai)
  }
  return null
}

// ——— Sens de l'opération ———

const VERBES: [TypeOperation, RegExp][] = [
  ['gain', /(?<![a-z])m'(?:a|ont|avait) (?:donne|rembourse|rendu|paye|verse|offert|file|prete|envoye|vire)/],
  ['gain', /(?<![a-z])ete (?:paye|rembourse)/],
  ['depot', /(?<![a-z])(?:mis|remis|verse|met|mets|vire|transfere|bascule|passe)(?![a-z])(?=.*(?<![a-z])(?:sur|au|vers|a|dans) (?:mon |le |la |ma )?(?:compte|banque)(?![a-z]))/],
  ['retrait', /(?<![a-z])(?:transfere|bascule|passe)(?![a-z])(?=.*(?<![a-z])(?:en|au|vers|dans) (?:mon |le )?(?:liquide|especes?)(?![a-z]))/],
  ['retrait', /(?<![a-z])(?:pris|tire|sorti)(?![a-z])(?=.*(?<![a-z])distributeur)/],
  // « Retire 20 euros du liquide » est une dépense, « retire 20 euros en liquide » un retrait.
  ['depense', /(?<![a-z])(?:retir|enlev)[a-z]*(?=.*(?:€|euros?|\d) (?:du|de mon|des|de mes) (?:liquide|especes?)(?![a-z]))/],
  // L'ordre donné à l'application, « retire 20 euros du compte », en est une aussi. « J'ai retiré » reste un retrait.
  ['depense', /(?<![a-z])(?<!(?:ai|as|a|ont|je|avoir) )retire[rz]?(?![a-z])(?!.*distributeur)(?:(?=.* (?:compte|banque)(?![a-z]))|(?<=(?:compte|banque) .*))/],
  ['retrait', /(?<![a-z])retir[a-z]*|(?<![a-z])retraits?(?![a-z])/],
  ['depot', /(?<![a-z])(?:depos(?:e|er|es|ee)|depots?)(?![a-z])/],
  ['gain', /(?<![a-z])(?:gagn(?:e|er|es|ee|ees)|gains?|recus?|recois|recu(?:e|es)|recup(?:er[a-z]*)|touch(?:e|er)|encaiss[a-z]*|vendu(?:e|s|es)?|ventes?|trouve|remboursements?)(?![a-z])/],
  [
    'depense',
    /(?<![a-z])(?:depens[a-z]*|pay(?:e|er|es|ee)|achet[a-z]*|achats?|cout[a-z]*|regl(?:e|er|ee)|donne|offert|prete|rembourse|perdu|vole|mis|pris|enlev[a-z]*|laisse|envoye|factur[a-z]*|debours[a-z]*|commande|claque|verse|vire|virement|amende|contravention|factures?)(?![a-z])/,
  ],
  ['gain', /(?<![a-z])(?:ajout[a-z]*|eu(?![a-z]))/],
]

function lireVerbe(plat: string): { type: TypeOperation; index: number; faible: boolean } | null {
  let meilleur: { type: TypeOperation; index: number; faible: boolean } | null = null
  for (const [type, motif] of VERBES) {
    const m = motif.exec(plat)
    if (!m) continue
    // « Ajoute » et « j'ai eu » ne disent pas à eux seuls s'il s'agit d'un gain.
    const faible = /^(?:ajout|eu$)/.test(m[0])
    if (!meilleur || (meilleur.faible && !faible) || (!faible && m.index < meilleur.index)) meilleur = { type, index: m.index, faible }
  }
  return meilleur
}

const LIQUIDE = /(?<![a-z])(?:(?:en|au|du|de|avec|dans|le|mon)(?: mon| ma| le| du| l'argent)* )?(?:liquide|especes?|cash|porte[ -]monnaie|petite monnaie)(?![a-z])/
const COMPTE =
  /(?<![a-z])(?:(?:par|en|avec|a) (?:la |ma |une )?(?:carte|cb)(?: bancaire| bleue)?|carte (?:bancaire|bleue)|cb|sans contact|(?:(?:sur|du|au|de|par|avec|depuis|dans) )?(?:mon |le |un |la |ma )?(?:compte(?: bancaire| courant)?|banque|virement(?: bancaire)?|cheque|prelevement|paypal))(?![a-z])/

function lireSource(plat: string): Source | null {
  if (LIQUIDE.test(plat)) return 'liquide'
  return COMPTE.test(plat) ? 'compte' : null
}

const mots = (liste: string) => new RegExp(`(?<![a-z])(?:${liste})s?(?![a-z])`)
const MOTS_DEPENSE: [string, RegExp][] = [
  ['Alimentation', mots("courses|super ?marche|hyper ?marche|marche|boulangerie|boulanger|pain|baguette|croissant|patisserie|gateau|gateaux|restaurant|resto|cafe|mange|manger|repas|petit[ -]dejeuner|dejeuner|diner|mc ?do|mac ?do|mcdonald'?s|burger|kebab|pizza|sandwich|tacos|sushi|sushis|snack|glace|gouter|lidl|aldi|carrefour|leclerc|auchan|intermarche|monoprix|franprix|casino|picard|epicerie|boucherie|boucher|poisson|fruit|legume|viande|lait|fromage|boisson|bouteille|nourriture|uber eats|deliveroo")],
  ['Logement', mots('loyer|electricite|edf|engie|gaz|eau|internet|box|charges|meuble|ikea|menage|appartement|maison|assurance habitation')],
  ['Voyage', mots("hotel|avion|voyage|airbnb|vacances|vol|auberge|valise")],
  ['Transport', mots("essence|gasoil|gazole|diesel|carburant|bus|metro|train|sncf|taxi|uber|vtc|parking|peage|tram|tramway|voiture|garage|garagiste|trottinette|navigo|plein|velo|covoiturage|blablacar|scooter|moto|transport")],
  ['Santé', mots('pharmacie|medecin|docteur|dentiste|medicament|hopital|lunettes|kine|opticien|mutuelle|ophtalmo|psy|sante')],
  ['Loisirs', mots("cinema|cine|concert|jeu|jeux|netflix|spotify|disney|sport|salle de sport|musee|sortie|bar|boite|livre|theatre|abonnement|foot|piscine|loisir|biere|soiree|fete")],
  ['Shopping', mots('vetement|chaussure|basket|habit|robe|pantalon|t[ -]?shirt|zara|amazon|shein|vinted|telephone|coiffeur|maquillage|cadeau|cadeaux|parfum|manteau|pull|jean|sac|bijou|bijoux|shopping|action|kiabi|primark|sephora')],
]
const MOTS_GAIN: [string, RegExp][] = [
  ['Remboursement', mots('rembourse|remboursement|rendu')],
  ['Vente', mots('vendu|vendue|vendue|vente|vinted|leboncoin|le bon coin|brocante')],
  ['Aides', mots('caf|apl|rsa|allocation|bourse|chomage|aide|prime d.activite|france travail|pole emploi')],
  ['Salaire', mots('salaire|paye|paie|travail|boulot|prime|pourboire|mission|patron|heures sup')],
  ['Cadeau', mots('cadeau|anniversaire|offert|donne|noel|etrenne')],
]

const classer = (plat: string, liste: [string, RegExp][]) => liste.find(([, motif]) => motif.test(plat))?.[0]

// ——— Découpage en phrases courtes ———

const COUPURE = /[;!?\n]|\.(?!\d)|,(?!\d)|(?<![a-z])(?:et|puis|ensuite|apres(?! ?-?midi)|mais|plus|alors|egalement)(?![a-z])/g
const DEBUT = new RegExp(
  `(?<![a-z])(?:(?:${JOURS.join('|')}|avant[ -]hier|(?<!avant[ -])hier|aujourd'hui|ce matin|ce midi|ce soir|le \\d{1,2}(?: (?:${MOIS.join('|')}))?) )?j(?:e |'(?:ai|en ai|avais)(?![a-z]))` +
    `|(?<![a-z'])(?:(?:mon|ma|mes|un|une|le|la|les) )?[a-z-]+ m'(?:a|ont)(?![a-z])`,
  'g',
)

function decouper(plat: string, montants: Montant[]): Zone[] {
  const protege = (i: number) => montants.some(({ zone }) => i > zone[0] && i < zone[1])
  const bords = new Set([0, plat.length])
  const enLettres = [...plat.matchAll(new RegExp(EN_LETTRES, 'g'))].map((m): Zone => [m.index, m.index + m[0].length])
  for (const m of plat.matchAll(COUPURE)) {
    if (!protege(m.index) && !enLettres.some(([d, f]) => m.index > d && m.index < f)) bords.add(m.index)
  }
  for (const m of plat.matchAll(DEBUT)) if (!protege(m.index)) bords.add(m.index)

  // La reconnaissance vocale ne met pas de ponctuation : on sépare aussi deux montants qui se suivent.
  for (let i = 1; i < montants.length; i++) {
    const [avant, apres] = [montants[i - 1].zone, montants[i].zone]
    if ([...bords].some((b) => b >= avant[1] && b <= apres[0])) continue
    const verbe = lireVerbe(plat.slice(avant[1], apres[0]))
    // « Un café à 3 euros un croissant à 2 euros », « courses 45 euros essence 60 euros » : le nom vient avant le prix.
    const debut = Math.max(...[...bords].filter((b) => b <= avant[0]))
    const tete = plat.slice(debut, avant[0])
    const etiquette =
      !lireVerbe(tete) && !!redigerNote(tete, tete, [0, 0], 0) && !new RegExp(`^ *(?:${PETITS})`).test(plat.slice(avant[1], apres[0]))
    const nomAvant = etiquette || /(?<![a-z])(?:a|pour|coute|:) ?$/.test(plat.slice(0, avant[0])) && /(?<![a-z])(?:a|pour|coute|:) ?$/.test(plat.slice(0, apres[0]))
    bords.add(verbe ? avant[1] + verbe.index : nomAvant ? avant[1] : apres[0])
  }
  const tries = [...bords].sort((a, b) => a - b)
  return tries.slice(1).map((fin, i): Zone => [tries[i], fin]).filter(([d, f]) => /[a-z\d€]/.test(plat.slice(d, f).replace(COUPURE, '')))
}

// ——— Note ———

const A_RETIRER = [
  new RegExp(JOUR.source, 'g'),
  new RegExp(LIQUIDE.source, 'g'),
  new RegExp(COMPTE.source, 'g'),
  /(?<![a-z])(?:j'en ai|j'ai|j'avais|je|j'|on m'a|il m'a|elle m'a|ils m'ont|m'a|m'ont|ca|c'etait|ete|suis alle(?:e|s)?|a midi|fait|eu|une? (?:depense|gain|achat) de)(?![a-z])/g,
  /(?<![a-z])(?:depens(?:e|es|er|ee)|gagn(?:e|er)|gains?|recus?|touche|encaisse|pay(?:e|er)|achet(?:e|er)|coute|regle|donne|offert|prete|rendu|rembourse|vendu|trouve|perdu|mis|pris|enleve|ajoute|ajouter|retire|verse|envoye|laisse)(?![a-z])/g,
  COUPURE,
]
const PETITS = "(?:et|puis|de|du|des|au|aux|a|en|pour|chez|dans|sur|avec|par|un|une|le|la|les|mon|ma|mes)(?![a-z'])|d'|l'|[,.:;-]"

function redigerNote(texte: string, plat: string, montant: Zone, debut: number): string {
  const efface = [...plat].map(() => false)
  const effacer = (d: number, f: number) => efface.fill(true, Math.max(d, 0), f)
  effacer(montant[0] - debut, montant[1] - debut)
  for (const motif of A_RETIRER) for (const m of plat.matchAll(motif)) effacer(m.index, m.index + m[0].length)
  let note = [...texte].map((c, i) => (efface[i] ? ' ' : c)).join('').replace(/\s+/g, ' ').trim()
  const auDebut = new RegExp(`^(?:${PETITS})\\s*`)
  const aLaFin = new RegExp(`\\s+(?:${PETITS})$|[,.:;-]$`)
  for (let m; (m = auDebut.exec(aplatir(note))); ) note = note.slice(m[0].length)
  for (let m; (m = aLaFin.exec(aplatir(note))); ) note = note.slice(0, m.index)
  return (note.charAt(0).toUpperCase() + note.slice(1)).slice(0, 200)
}

// ——— Analyse complète ———

const NEGATION = /(?<![a-z])(?:(?:ai|a|ont|suis) pas|rien)(?![a-z])/

/** Transforme un récit de la journée en opérations. Rien n'est enregistré ici. */
export function analyserDictee(recit: string, jour: string, sourceParDefaut: Source = 'compte'): Analyse {
  // Hors du plan de base (émojis), un caractère compte double et décalerait les positions.
  const texte = recit.normalize('NFC').replace(/[\u{10000}-\u{10ffff}]/gu, ' ')
  const plat = aplatir(texte)
  const montants = trouverMontants(plat)
  const zones = decouper(plat, montants)
  const montantDans = ([d, f]: Zone) => montants.find(({ zone }) => zone[0] >= d && zone[0] < f)
  const lire = ([d, f]: Zone) => plat.slice(d, f)

  // Rattache les morceaux sans montant à leur voisin.
  const phrases: { zone: Zone; montant?: Montant; devine?: boolean }[] = []
  let attente: number | null = null
  let sensConnu = false
  zones.forEach((zone, i) => {
    const debut = attente ?? zone[0]
    const verbe = lireVerbe(lire(zone))
    sensConnu ||= !!verbe
    const exact = montantDans(zone)
    const montant = exact ?? (sensConnu ? montantSansUnite(plat, zone) : null)
    if (montant) {
      phrases.push({ zone: [debut, zone[1]], montant, devine: !exact })
      attente = null
      return
    }
    const suivante = zones[i + 1]
    const suivanteSeule = suivante && montantDans(suivante) && !redigerNote(texte.slice(...suivante), lire(suivante), montantDans(suivante)!.zone, suivante[0])
    const jourSeul = !lire(zone).replace(COUPURE, '').replace(new RegExp(JOUR.source), '').trim()
    const precedente = phrases.at(-1)
    // « Je suis allé au marché et j'ai payé 20 euros » : le début explique la suite.
    const contexte = !verbe && /(?<![a-z])j(?:e |'ai )/.test(lire(zone)) && !NEGATION.test(lire(zone))
    const versAvant = suivante && (contexte || (!lireVerbe(lire(suivante)) && (verbe || suivanteSeule)))
    if (suivante && (versAvant || (jourSeul && attente === null) || (!verbe && attente !== null) || !precedente)) {
      // Un verbe resté sans montant ne se mélange pas à la phrase suivante, qui a le sien.
      if (verbe && lireVerbe(lire(suivante))) phrases.push({ zone: [debut, zone[1]] })
      else attente = debut
    } else if (precedente?.montant && !verbe && attente === null) precedente.zone[1] = zone[1]
    else {
      phrases.push({ zone: [debut, zone[1]] })
      attente = null
    }
  })

  const resultat: Analyse = { lignes: [], incompris: [] }
  let date = jour
  let precedent: TypeOperation | null = null
  for (const { zone, montant, devine } of phrases) {
    const p = lire(zone)
    const original = texte.slice(...zone).trim()
    date = lireJour(p, jour) ?? date
    const nie = NEGATION.test(p)
    const verbe = lireVerbe(p)
    const depense = classer(p, MOTS_DEPENSE)
    // « Il me reste 40 euros », « j'ai 50 euros » : un solde, pas une opération.
    const solde = /(?<![a-z])reste/.test(p) || (!verbe && !depense && /(?<![a-z])j'(?:ai|avais) *$/.test(plat.slice(zone[0], montant?.zone[0] ?? zone[0])))
    if (!montant || nie || solde || montant.centimes <= 0 || montant.centimes > 1e11) {
      if (montant || (verbe && !nie) || (!nie && /\d/.test(p))) resultat.incompris.push(original.replace(/^(?:[,.;]|et |puis |mais )\s*/, ''))
      continue
    }
    const gain = classer(p, MOTS_GAIN)
    let type: TypeOperation
    let douteux = !!devine
    if (verbe && !(verbe.faible && depense)) type = verbe.type
    else if (depense) type = 'depense'
    else if (gain) {
      type = 'gain'
      // « 5 euros au bar et 3 euros de pourboire » : reçu ou laissé ?
      douteux ||= precedent === 'depense'
    }
    else if (precedent === 'gain' || precedent === 'depense') type = precedent
    else {
      type = 'depense'
      douteux = true
    }
    precedent = type
    const transfert = type === 'retrait' || type === 'depot'
    const source = lireSource(p)
    resultat.lignes.push({
      op: {
        type,
        montant: montant.centimes,
        source: transfert ? null : (source ?? sourceParDefaut),
        categorie: transfert ? null : ((type === 'gain' ? gain : depense) ?? CATEGORIES_DEPENSE.at(-1)!),
        note: transfert ? '' : redigerNote(texte.slice(...zone), p, montant.zone, zone[0]),
        date,
      },
      sourceSupposee: !transfert && !source,
      douteux,
    })
  }
  return resultat
}
