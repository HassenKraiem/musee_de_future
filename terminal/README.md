# >_ Musée des Futurs · version terminal

**Défi « curl-moi ça » · Nuit de l'Info 2026**

Le même musée que le site web, servi en texte (80 colonnes, couleurs ANSI) à `curl`, `wget`, HTTPie ou
PowerShell, **à la même adresse que le site**. Un navigateur reçoit le jeu web, un terminal reçoit cette version.

> **Le plus rapide :**
>
> ```bash
> curl -sL https://musee-de-future.vercel.app/
> ```
>
> Et pour **jouer au jeu complet au clavier** (macOS, Linux, WSL, Git Bash) :
>
> ```bash
> curl -sL https://musee-de-future.vercel.app/jouer | sh
> ```

---

## 1. Visiter le musée (un écran par commande)

| Commande | Écran |
|---|---|
| `curl -sL https://musee-de-future.vercel.app/` | Accueil : le musée et la liste des commandes |
| `curl -sL https://musee-de-future.vercel.app/salles` | Les 4 salles et leurs statistiques |
| `curl -sL https://musee-de-future.vercel.app/salle/espace` | Le grand livre 2006 – 2026 (faits réels) et le 1er souvenir brouillé |
| `curl -sL https://musee-de-future.vercel.app/salle/espace/AB` | Ton parcours après les choix A puis B |
| `curl -sL https://musee-de-future.vercel.app/archives` | La frise 2006 → 2046 (82 événements) |
| `curl -sL https://musee-de-future.vercel.app/archives/ia` | La frise filtrée : une année (`/archives/2035`), un thème (`/archives/ia`) ou un événement |
| `curl -sL https://musee-de-future.vercel.app/galerie` | Les futurs exposés par les visiteurs : web, terminal et IA |
| `curl -sN https://musee-de-future.vercel.app/machine` | Animation : le voyage vers 2046 (≈ 7 s, `-N` pour la voir en direct) |
| `curl -sL https://musee-de-future.vercel.app/aide` | Toutes les commandes |

Salles : `sante` · `planete` · `espace` · `societe`

## 2. Changer l'avenir (écriture)

Chaque salle a 3 souvenirs du futur (2030, 2035, 2040) à réparer en choisissant **A** ou **B** :

```bash
curl -sL -d choix=A https://musee-de-future.vercel.app/salle/espace       # 1er souvenir
curl -sL -d choix=B https://musee-de-future.vercel.app/salle/espace/A     # 2e souvenir, après A
curl -sL -d choix=A https://musee-de-future.vercel.app/salle/espace/AB    # 3e souvenir → ta fin en 2046
```

Chaque choix est **enregistré dans la même base que le jeu web** : il compte dans les statistiques
« X % des visiteurs ont choisi ce futur », et la fin apparaît en direct dans la galerie du site
(tag **>_ terminal**) et dans `curl -sL https://musee-de-future.vercel.app/galerie`.

## 3. Le jeu complet au clavier

```bash
curl -sL https://musee-de-future.vercel.app/jouer | sh
```

| Touche | Action |
|---|---|
| ← ↑ → ↓ | Se déplacer |
| Entrée ou E | Traverser un portail, examiner un objet, choisir |
| Ctrl + C | Quitter |

Le même jeu que sur le site : prologue, hall aux quatre portails, salles, souvenirs à réparer, fins de 2046 et
galerie, dessinés en 80 × 24 caractères. Le petit script lancé par `sh` lit tes touches et les envoie au serveur,
qui dessine chaque image. Ta progression reste dans un fichier cookie sur ta machine : chaque joueur a sa propre partie.

Utilise une fenêtre de terminal d'au moins **80 × 24** et clique dedans avant de jouer.

## 4. Lancer le projet en local

```bash
npm install
npm run dev               # affiche « Local: http://localhost:5173 »
```

Puis, dans **un autre** terminal, remplace `https://musee-de-future.vercel.app` par l'adresse affichée par `npm run dev` :

```bash
curl -sL localhost:5173/
curl -sL localhost:5173/jouer | sh
```

Pour partager la galerie et les statistiques, ajoute les clés Supabase dans `.env.local` (voir `.env.example`).
Sans elles, la version terminal marche quand même avec une mémoire locale (non partagée).

## 5. Problèmes fréquents

| Symptôme | Solution |
|---|---|
| **Rien ne s'affiche**, la commande se termine aussitôt | Mauvaise adresse ou mauvais port : `-s` cache l'erreur. Vérifie le port affiché par `npm run dev` (5173 peut être pris : Vite passe alors à 5174…) et essaie `curl -L <adresse>/` sans `| sh`. |
| Codes bizarres comme `[38;5;…m` | Ton terminal n'affiche pas les couleurs : ajoute `?couleur=non` à l'adresse. |
| Page trop longue | `curl -sL https://musee-de-future.vercel.app/archives \| less -R` |
| Windows (PowerShell) | Tape `curl.exe` au lieu de `curl`. Le jeu au clavier (`/jouer \| sh`) demande WSL ou Git Bash. |
| Le jeu ne réagit pas aux touches | Clique dans la fenêtre du terminal, puis relance la commande. |

## Code

`handler.ts` (routes, détection des clients terminal) · `screens.ts` (écrans texte) · `game.ts` + `canvas.ts`
(jeu jouable) · `machine.ts` (animation) · `data.ts` (mêmes contenus et même base que le jeu web) ·
`../middleware.ts` (aiguillage navigateur / terminal sur Vercel).
