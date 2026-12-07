# Rapport QA : CASAHOST

| Élément | Valeur |
|---|---|
| Projet | CASAHOST (`github.com/master1yoshi/casahost`) |
| Auteur | Ziad |
| Branche | `feature/ziad-docs-qa` |
| Commit de base | `53a0be7` : Merge pull request #1 from master1yoshi/feature/achraf-core-integration |
| Date des tests | 2026-12-07 (premier passage à 11:16, second passage à 12:01) |
| Système | Microsoft Windows 10 Professionnel |
| Node.js / npm | v24.15.0 / 11.12.1 |
| Mode d'exécution | Mock Mode (admin-desktop et frontend-v2) |

---

## 1. Résumé exécutif

La vérification de la branche `feature/ziad-docs-qa` met en évidence des anomalies à corriger avant la fusion dans `main` :

- **Tests automatisés (`npm test`)** : échec. 5 tests sur 202 échouent (2 fichiers sur 32), de façon reproductible sur deux exécutions.
- **Lint (`npm run lint`)** : échec. 2 erreurs, 0 avertissement.
- **Typecheck (`npm run typecheck`)** : réussi, aucune erreur de typage (code de sortie 0).
- **admin-desktop (Mock Mode)** : l'application démarre ; les pages Executive Overview et Villas & Portfolio s'affichent correctement, y compris la section matérielle ESP32-S3. Les autres pages restent à vérifier.
- **frontend-v2 (Mock Mode)** : le serveur démarre sur `http://localhost:3000`, mais la page `/login` affiche une erreur de connexion malgré le mode Mock.

**Verdict provisoire : la branche n'est pas prête à être fusionnée tant que les échecs listés en section 5 ne sont pas traités ou explicitement acceptés.**

---

## 2. Périmètre et méthode

Les vérifications ont été réalisées en local, sous PowerShell (Windows), dans `D:\PROJET Casahost\casahost`. Aucun correctif n'a été appliqué au code : ce rapport constate et documente.

| Domaine | Commande ou action |
|---|---|
| Tests | `npm test` dans `admin-desktop/` |
| Typage | `npm run typecheck` dans `admin-desktop/` |
| Lint | `npm run lint` dans `admin-desktop/` |
| Application desktop | `npm start` dans `admin-desktop/` (identifiants de démonstration) |
| Portail Owner | `npm run dev` dans `frontend-v2/` avec `NEXT_PUBLIC_USE_MOCK_API=true`, sur `http://localhost:3000` |

État Git au moment des tests : `admin-desktop/package-lock.json` modifié (effet de `npm install`) et dossier `docs/` non suivi. Le fichier `package-lock.json` modifié ne fait pas partie des livrables et n'est pas inclus dans le commit.

---

## 3. Résultats des commandes automatisées

| Commande | Résultat | Détails |
|---|---|---|
| `npm test` | **FAIL** | 5 tests en échec, 197 réussis (202). 2 fichiers en échec, 30 réussis (32). Durée 36,25 s au second passage (34,77 s au premier). |
| `npm run typecheck` | **PASS** | Commande `tsc --noEmit` terminée sans erreur, code de sortie 0. |
| `npm run lint` | **FAIL** | 2 erreurs, 0 avertissement (`✖ 2 problems (2 errors, 0 warnings)`), observé à deux reprises. |

### Reproductibilité

| Commande | Passage 1 | Passage 2 |
|---|---|---|
| `npm test` | 11:16:55 : 2 fichiers et 5 tests en échec | 12:01:05 : 2 fichiers et 5 tests en échec |
| `npm run lint` | 2 erreurs | 2 erreurs |

Les échecs sont reproductibles : ils ne sont pas dus à un incident ponctuel.

---

## 4. Détail des échecs de tests (`npm test`)

Cinq tests échouent, répartis sur deux fichiers :

| Réf. | Fichier | Test en échec |
|---|---|---|
| QA-T1 | `src/renderer/pages/dashboard-page.test.tsx` (1 échec sur 8) | executive overview dashboard > exposes all operational context through an accessible responsive drawer |
| QA-T2 | `src/renderer/pages/housings-portfolio-page.test.tsx` (4 échecs sur 9) | villas and housings portfolio > renders the repository-backed Oceanic property and portfolio table |
| QA-T3 | idem | villas and housings portfolio > navigates from Onboard Property and integrates at /admin/housings |
| QA-T4 | idem | villas and housings portfolio > traps context focus, closes on Escape, and restores the trigger |
| QA-T5 | idem | villas and housings portfolio > fully manages mobile navigation focus, Escape, state, and trigger restoration |

### Cause visible pour l'un des échecs

La trace affichée juste avant le marqueur `[5/5]` pointe vers `src/renderer/pages/housings-portfolio-page.test.tsx`, ligne 148, colonne 27 :

```
const opener = screen.getByRole('button', { name: 'Open navigation…' });
```

Testing Library ne trouve pas de bouton dont le nom accessible correspond à `Open navigation…`. Le test attend ensuite que ce bouton passe à `aria-expanded="true"` après un clic. Le rendu de la page contient pourtant de nombreux boutons (notifications, filtres, onglets, etc.), ce qui indique un décalage entre le test et le composant : bouton renommé, absent, ou rendu différemment selon la largeur de fenêtre simulée.

### Observation transversale

Quatre des cinq échecs portent sur `housings-portfolio-page`, et ce même composant est concerné par l'erreur de lint QA-L1 (section 5). Les échecs de focus, de tiroir et de navigation mobile suggèrent un travail récent en cours sur ce composant.

**Gravité : élevée.** Ces tests couvrent l'accessibilité (focus, touche Échap, navigation mobile) et le rendu principal de la page Villas & Portfolio.

**Recommandation (Achraf)** : relire d'abord le test de la ligne 148 pour comparer le nom accessible attendu avec le libellé réel du bouton, puis examiner les quatre autres échecs de la même page et celui du tiroir de `dashboard-page`.

---

## 5. Détail des erreurs de lint (`npm run lint`)

| Réf. | Fichier | Position | Règle | Gravité |
|---|---|---|---|---|
| QA-L1 | `src/renderer/pages/housings-portfolio-page.tsx` | 187:7 | `react-hooks/set-state-in-effect` | Faible à moyenne |
| QA-L2 | `src/renderer/pages/owner-permission-explorer-page.tsx` | 228:27 | `@typescript-eslint/no-misused-promises` | Moyenne |

### QA-L1 : `setState` appelé de façon synchrone dans un effet

Code concerné :

```
useEffect(() => {
  if (mode !== 'LIVE') {
    setBridgeConnected(false);
    return undefined;
  }
  ...
```

Message : appeler `setState` de façon synchrone dans un effet peut déclencher des rendus en cascade, avec un impact sur les performances.

**Recommandation** : calculer l'état « bridge connecté » à partir de `mode` au rendu, ou limiter le `setState` à un callback déclenché par un événement externe.

### QA-L2 : fonction asynchrone passée à un attribut attendant un retour `void`

Message : « Promise-returning function provided to attribute where a void return was expected ». Une fonction `async` est passée à un attribut JSX (par exemple un gestionnaire d'événement). Si la promesse est rejetée, l'erreur n'est pas gérée.

**Recommandation** : encapsuler l'appel dans une fonction non asynchrone qui gère explicitement le résultat (`void` ou `.catch()`).

---

## 6. Vérification de l'application admin-desktop (Mock Mode)

### Démarrage

L'application démarre avec `npm start` (Electron Forge). Le serveur Vite choisit le port **5174** car le port 5173 est déjà utilisé. Les bundles main et preload sont construits sans erreur.

Le terminal affiche des erreurs Electron non bloquantes liées au cache Windows :

```
ERROR:cache_util_win.cc(20)] Unable to move the cache: Accès refusé. (0x5)
ERROR:disk_cache.cc(216)] Unable to create cache
ERROR:gpu_disk_cache.cc(711)] Gpu Cache Creation failed: -2
```

Elles indiquent un problème de permissions sur le dossier de cache, sans effet visible sur l'application.

### Pages vérifiées

| Page | Statut | Observation |
|---|---|---|
| Overview (Executive Overview) | OK | KPI affichés (128 villas, 86 propriétaires VIP, 102 maisons connectées, 7 alertes), graphiques, répartition régionale, activations à venir, santé système. |
| Villas | OK | Villa Oceanic affichée avec télémétrie, graphiques d'énergie et de température. Section « ESP32-S3 Maquette Hardware Control » présente avec `CSHOST-DOOR-01` (Entrance Access Control, état CLOSED) et `CSHOST-KITCHEN-02` (Kitchen Environmental & Safety, Green LED Active). Mode Mock Simulation actif. |
| Clients | Non vérifié | |
| Devices | Non vérifié | |
| Permissions | Non vérifié | Page liée à l'erreur de lint QA-L2. |
| Villas, mode Live IRL Maquette | Non vérifié | |

### Observations d'interface

- La carte HVAC affiche « 24°c » : l'unité s'écrit « °C ».
- Sur la page Villas, le champ de recherche est tronqué sur le bord droit de la capture. Cela peut dépendre de la largeur de la fenêtre.

---

## 7. Vérification du portail Owner frontend-v2 (Mock Mode)

### Démarrage

Next.js 16.3.1 (webpack) démarre en 704 ms sur `http://localhost:3000`. La racine `/` redirige (307) vers `/login`, qui répond 200.

Avertissement au démarrage : la convention de fichier `middleware` est dépréciée au profit de `proxy`. La commande de migration suggérée par Next.js est `npx @next/codemod@canary middleware-to-proxy .`.

### Pages vérifiées

| URL | Statut | Observation |
|---|---|---|
| `/login` | **Problème** | Message rouge « Unable to reach CASAHOST. Check your connection and try again. », bandeau jaune « Secure sign-in context could not be verified. QR authentication remains available. », QR en chargement permanent et compteur « Expires in 00:00 ». |
| Autres pages Owner (About, Security, Privacy, Help Center, Contact Us, tableau de bord) | Non vérifié | |

### Analyse

En Mock Mode, la page de connexion devrait fonctionner sans backend. L'erreur laisse penser qu'une requête réseau est tentée vers un service réel.

Vérification effectuée ensuite dans `frontend-v2/` : la commande `Get-Content .env.local` retourne une erreur indiquant que le fichier `.env.local` **n'existe pas**. La variable `NEXT_PUBLIC_USE_MOCK_API=true` n'était donc pas définie pour cette instance, ce qui est la cause probable de l'erreur de connexion. L'étape `Copy-Item .env.example .env.local` du guide d'installation n'avait pas été effectuée.

Cette hypothèse reste à confirmer en créant le fichier, en redémarrant `npm run dev` (Next.js ne lit les variables qu'au démarrage) et en rechargeant `/login`.

Point d'attention documentaire : l'application ne signale pas clairement l'absence de configuration. Le message affiché (« Unable to reach CASAHOST ») oriente vers un problème réseau plutôt que vers une variable d'environnement manquante.

Observation mineure : en bas à gauche, le pied de page (« ©24 Casahost ») est partiellement masqué par l'indicateur de développement Next.js. Il s'agit probablement d'un artefact du mode dev.

---

## 8. Recommandations priorisées

| Priorité | Action | Réf. |
|---|---|---|
| 1 | Corriger ou mettre à jour les 5 tests en échec, en commençant par le bouton `Open navigation…` | QA-T1 à QA-T5 |
| 2 | Créer `frontend-v2/.env.local` (absent), revérifier `/login`, puis rendre l'erreur plus explicite lorsque la configuration est manquante | Section 7 |
| 3 | Corriger les 2 erreurs de lint | QA-L1, QA-L2 |
| 4 | Vérifier les pages admin restantes (Clients, Devices, Permissions, Live IRL Maquette) | Section 6 |
| 5 | Migrer `middleware` vers `proxy` dans frontend-v2 | Section 7 |
| 6 | Corriger l'unité « °c » en « °C » et vérifier le champ de recherche tronqué | Section 6 |

---

## 9. Conclusion

À la date du 2026-12-07, la branche présente des échecs reproductibles aux tests et au lint, et la page de connexion du portail Owner ne fonctionne pas en Mock Mode. Le typage TypeScript est valide (`npm run typecheck` : PASS). Les écrans admin vérifiés (Overview, Villas) et la section matérielle ESP32-S3 s'affichent correctement.

**Décision recommandée : ne pas fusionner dans `main` avant correction des points de priorité 1 à 3, ou acceptation explicite de ces écarts par Achraf.** Ce rapport devra être complété une fois les pages restantes vérifiées.