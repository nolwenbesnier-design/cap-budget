// Réunit le résultat de « vite build --mode claude » dans une seule page.
import { readFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs'
const dossier = 'dist-claude/assets/'
const lire = (ext) => readFileSync(dossier + readdirSync(dossier).find((f) => f.endsWith(ext)), 'utf8')
const js = lire('.js').replaceAll('</script', '<\\/script')
const page = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<title>Cap Budget</title>
<meta name="claude:search" content="Cap Budget : application de budget personnel en français, pensée pour le téléphone, sans accès à la banque. On y note son liquide, son compte, ses gains et ses dépenses, on simule un achat, on convertit des devises et on suit des courbes. Fond clair ou bleu nuit, logo en forme de boussole.">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>${lire('.css')}</style>
</head>
<body>
<div id="root"><p class="attente">Chargement…</p></div>
<script type="module">${js}</script>
</body>
</html>
`
rmSync(dossier, { recursive: true })
writeFileSync('dist-claude/index.html', page)
