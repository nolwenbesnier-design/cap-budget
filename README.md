<p align="center"><img src="public/logo.svg" alt="Logo Cap Budget" width="112"></p>

<h1 align="center">Cap Budget</h1>
<p align="center">Garde le cap sur ton argent</p>

Cap Budget est une application en français, pensée pour le téléphone, qui aide à suivre son argent **sans aucun accès à la banque**. Tu saisis toi-même ton liquide et le solde de ton compte, puis tes gains, tes dépenses, tes retraits et tes dépôts.

<p align="center">
  <img src="docs/accueil.png" alt="Écran d'accueil avec le total, le liquide et le compte" width="260">
  <img src="docs/simulateur.png" alt="Simulateur d'achat avec l'alerte rouge" width="260">
  <img src="docs/graphiques.png" alt="Résumé du mois et courbes" width="260">
</p>

*Les montants des images sont inventés.*

## Fonctions

- **Accueil** : liquide, compte et total. Un solde se corrige à tout moment, sans compter comme un gain ou une dépense.
- **Opérations** : gains, dépenses, retraits et dépôts, avec date, catégorie et note.
- **Dictée** (facultative) : raconte ta journée à voix haute, vérifie la liste, puis enregistre tout d'un coup. Chaque personne l'active ou la refuse. La voix est transcrite par le navigateur (Google pour Chrome, Apple pour Safari) et le son n'est pas enregistré par l'application. Sans reconnaissance vocale, le micro du clavier convient aussi.
- **Historique** : recherche, filtres, modification et suppression. Les soldes se recalculent.
- **Et si j'achète ?** : montre ce qu'il resterait après un achat, avec une alerte rouge si le solde passe sous zéro. Rien n'est enregistré sans confirmation.
- **Convertisseur** : euros, dollars, pesos, réals et les autres devises disponibles. Les taux sont actualisés une fois par jour, à titre indicatif.
- **Graphiques** : courbe verte des gains, courbe rouge des dépenses, évolution du solde, camembert par catégorie et résumé, par semaine, mois ou année.
- **Compte personnel** : connexion par e-mail et mot de passe. Chacun ne voit que ses propres données.
- Mode clair et sombre, installation sur l'écran d'accueil du téléphone.

## Essayer l'application

Il faut [Node.js](https://nodejs.org) 22 ou plus récent.

```sh
npm install
npm run dev
```

Sans autre réglage, l'application démarre en **mode démo** : pas de connexion, et les données restent dans le navigateur de l'appareil.

## Activer les comptes

Les comptes et les données en ligne utilisent [Supabase](https://supabase.com).

1. Crée un projet Supabase.
2. Dans **SQL Editor**, colle et exécute [`supabase/migrations/0001_operations.sql`](supabase/migrations/0001_operations.sql).
3. Copie `.env.example` sous le nom `.env.local` et remplis l'adresse du projet et la clé *publishable* (**Project Settings > API Keys**). N'utilise jamais la clé *secret* ici.
4. Dans **Authentication > URL Configuration**, indique l'adresse de l'application, pour les liens envoyés par e-mail.

Avant d'ouvrir l'application à d'autres personnes, crée deux comptes et vérifie que le second ne voit rien du premier.

## Mettre en ligne

`npm run build` prépare le site dans le dossier `dist`, à déposer chez un hébergeur de sites statiques. Ajoute-y les deux variables de `.env.example`. Un sous-dossier convient aussi, par exemple avec GitHub Pages.

`npm run build:claude` prépare la version en une seule page publiée sur claude.ai, sans Supabase.

## Organisation du code

| Dossier | Contenu |
| --- | --- |
| `src/pages` | Un fichier par écran |
| `src/components` | Formulaire, courbes, camembert et autres éléments partagés |
| `src/lib` | Calculs, dates, taux de change et enregistrement des données |
| `supabase/migrations` | Table et règles de sécurité de la base de données |
| `tests` | Tests des calculs et de la séparation des comptes (`npm test`) |

Les montants sont enregistrés en centimes, et les soldes ne sont jamais stockés : ils se calculent en additionnant les opérations.

## Vie privée

L'application ne demande ni IBAN, ni numéro de carte, ni identifiant bancaire. Le seul service extérieur, en plus de Supabase, fournit les taux de change et ne reçoit aucun montant : [Rates By Exchange Rate API](https://www.exchangerate-api.com).

## Idées pour la suite

Objectifs d'épargne, dépenses fixes, budget par catégorie avec alertes, mode voyage et code de verrouillage.
