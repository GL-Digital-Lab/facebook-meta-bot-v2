# facebook-meta-bot-v2

Gateway **Node.js durci** pour les webhooks Meta (Messenger + commentaires
Facebook), avec **n8n** en périphérie pour les routines, escalades et
automatisations secondaires. Prêt à déployer sur un **VPS Hostinger** via
Docker Compose + reverse proxy HTTPS.

> ⚠️ Ce service **répond** aux messages et commentaires. Il ne touche
> **jamais** aux comptes publicitaires, budgets ou campagnes Meta.

---

## Architecture

```
Internet → Reverse Proxy HTTPS (Nginx Proxy Manager)
              ├── meta.example.com  → facebook-meta-bot:3000   (gateway Meta)
              └── n8n.example.com   → n8n:5678                 (routines)

facebook-meta-bot ──┐
facebook-meta-worker ├─→ PostgreSQL (conversations, événements, audit)
facebook-meta-retry ─┘   Redis (files Bull, retries)
                          n8n + n8n-worker (queue mode, base n8n séparée)
```

| Service | Rôle | Exposé Internet |
|---|---|---|
| `reverse-proxy` | HTTPS, SSL Let's Encrypt, routage | **Oui** (80/443) |
| `facebook-meta-bot` | Webhook GET/POST Meta, HMAC, policy | via proxy |
| `facebook-meta-worker` | Traitement asynchrone des événements | Non |
| `facebook-meta-retry-worker` | Retry exponentiel des envois | Non |
| `facebook-meta-report-worker` | Rapport quotidien (Graph API + DeepSeek → WhatsApp) | Non |
| `facebook-meta-sampler-worker` | Échantillonnage des métriques par page (courbes) | Non |
| `dashboard` | Dashboard Vue 3 (multi-pages + récap + graphiques), image dédiée | via proxy |
| `postgres` | Persistance métier + base n8n | Non |
| `redis` | Files Bull + queue n8n | Non |
| `n8n` / `n8n-worker` | Routines & orchestration | via proxy |

**Le webhook Meta n'est jamais branché directement sur n8n** : Node.js
garantit le raw body, la signature HMAC SHA-256, l'idempotence et les policies.

---

## Prérequis

- VPS Hostinger (Ubuntu) avec **Docker** + **Docker Compose v2**
- Un domaine avec 2 sous-domaines pointant sur l'IP du VPS :
  `meta.example.com` et `n8n.example.com`
- Une application Meta (Business) avec Messenger activé

> 🔴 **À LIRE EN PREMIER — [Points critiques de configuration](docs/POINTS-CRITIQUES-CONFIGURATION.md)**
> Il faut un **accès Admin aux pages Facebook/Instagram** et la **double
> authentification (2FA) active** sur ton compte Meta, sinon la génération des
> tokens échoue et le dashboard reste vide. Ce sont des prérequis **humains/Meta**,
> pas logiciels — aucun `docker compose up` ne les remplace.

---

## Démarrage rapide

```bash
git clone <repo> facebook-meta-bot-v2
cd facebook-meta-bot-v2

cp .env.example .env
cp .env.n8n.example .env.n8n
nano .env        # remplir TOUTES les variables
nano .env.n8n    # DB_POSTGRESDB_PASSWORD == N8N_DB_PASSWORD du .env

docker compose up -d --build
docker compose ps
```

Vérifier la santé du gateway :

```bash
docker compose logs facebook-meta-bot --tail=30
curl -s http://localhost:3000/health   # depuis le VPS (avant proxy)
```

> Le schéma SQL (`sql/schema.sql`) **et** la base n8n sont créés
> automatiquement au premier démarrage par `docker/postgres/init/00-init.sh`.

---

## Secrets à générer

```bash
openssl rand -hex 32      # META_WEBHOOK_VERIFY_TOKEN, INTERNAL_HOOK_SECRET, N8N_ENCRYPTION_KEY
openssl rand -base64 24   # DB_PASSWORD, N8N_DB_PASSWORD, REDIS_PASSWORD
```

Aucune clé n'est jamais codée en dur : tout passe par `.env` / `.env.n8n`
(gitignorés). `.env.example` ne contient que des `change-me`.

---

## Variables clés (`.env`)

| Variable | Description |
|---|---|
| `META_VERIFY_TOKEN` | Token de validation du webhook (identique côté Meta) |
| `META_APP_SECRET` | App Secret Meta → vérification HMAC SHA-256 |
| `META_PAGE_ACCESS_TOKEN` | Page Access Token (Send API + commentaires) |
| `META_PAGE_ID` | ID de la Page Facebook gérée |
| `AUTO_REPLY_ENABLED` | `true`/`false` — coupe-circuit global des réponses auto |
| `MESSENGER_WINDOW_HOURS` | Fenêtre standard Messenger (défaut 24) |
| `ENABLE_N8N_ROUTINES` | Active l'émission vers n8n |
| `INTERNAL_HOOK_SECRET` | Secret partagé gateway ↔ n8n |
| `AI_PROVIDER` | `deepseek` \| `anthropic` \| `none` (défaut `none`) |

**Couche IA** : si `AI_PROVIDER=none` ou clé absente, le bot envoie une
réponse d'accueil par défaut et escalade si besoin — il ne plante jamais.
Pour activer DeepSeek : `AI_PROVIDER=deepseek`, `AI_API_KEY=...`.

---

## Configuration du reverse proxy

Voir [`docker/nginx/conf.d/README.md`](docker/nginx/conf.d/README.md).
En résumé, via l'interface NPM (port 81) : créer 2 Proxy Hosts
(`meta.example.com → facebook-meta-bot:3000`,
`n8n.example.com → n8n:5678`), activer SSL Let's Encrypt + Force SSL,
puis fermer le port 81.

---

## Configuration de l'application Meta

1. [Meta for Developers](https://developers.facebook.com/) → créer une app **Business**
2. Ajouter **Messenger** + **Webhooks**
3. Webhook → URL de callback : `https://meta.example.com/webhooks/meta`
4. Verify Token : la valeur de `META_VERIFY_TOKEN`
5. S'abonner aux champs : `messages`, `messaging_postbacks`,
   `message_deliveries`, `message_reads`, et `feed` (commentaires)
6. Générer le **Page Access Token** → le mettre dans `META_PAGE_ACCESS_TOKEN`
7. Cliquer **Vérifier et enregistrer** : le gateway répond au `hub.challenge`

Vérifier en base :

```bash
docker exec -it postgres psql -U meta_bot -d meta_bot \
  -c "SELECT received_at, request_id FROM raw_webhook_events ORDER BY received_at DESC LIMIT 5;"
```

---

## Endpoints

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/webhooks/meta` | Validation `hub.challenge` |
| POST | `/webhooks/meta` | Réception events (HMAC requis) |
| POST | `/internal/human-takeover` | Handoff humain (secret interne) |
| GET | `/health` | Santé (DB + Redis) |

---

## Pipeline de traitement

1. **POST /webhooks/meta** → vérif HMAC → insert `raw_webhook_events` → file Bull → `200 OK`
2. **Worker** → normalisation Messenger/commentaire en modèle unifié
3. Idempotence (`idempotency_key`), anti-écho, anti-doublon
4. **Policy engine** : fenêtre 24h, page attendue, spam, commentaire top-level, prise en main humaine
5. Génération réponse (IA si activée, sinon fallback) → **Send API** / `POST /{comment-id}/comments`
6. Échec retryable (429/5xx) → **retry exponentiel** (1m → 6h, 5 tentatives)
7. Émission de l'événement métier vers **n8n** (non bloquant)

---

## Scripts npm

| Script | Commande | Conteneur |
|---|---|---|
| `npm start` | `node src/app.js` | facebook-meta-bot |
| `npm run worker` | `node src/workers/processMetaPayload.js` | facebook-meta-worker |
| `npm run retry-worker` | `node src/workers/processOutboundRetry.js` | facebook-meta-retry-worker |
| `npm run report-worker` | `node src/workers/dailyReport.js` | facebook-meta-report-worker |
| `npm run dashboard` | `node src/dashboard/server.js` | dashboard |

---

## Multi-pages, accès & graphiques (V3)

Le dashboard est un **SPA Vue 3** (build Vite, image Docker dédiée
`Dockerfile.dashboard`). Il gère **plusieurs pages Facebook/Instagram**, chacune
avec ses propres identifiants, plus un onglet **Récap** qui agrège tout.

### Pages pré-connectées

Les 6 pages JOF sont pré-chargées avec leurs **IDs Facebook** (seed
`sql/seed-pages.sql`). Il ne reste qu'à coller le **Page Access Token** de
chaque page dans le board → l'Instagram lié est détecté automatiquement.

| Donnée | Source | Action requise |
|---|---|---|
| Nom, URL, ID Facebook | pré-rempli | — |
| Instagram | auto-découvert à la saisie du token | — |
| Page Access Token | **toi**, dans le board (write-only, chiffré AES-256-GCM) | coller |

### Connexion & comptes

L'accès est protégé par **login email / mot de passe** (token signé, scrypt).
Le premier compte se crée en one-shot (tu choisis le mot de passe) :

```bash
docker compose run --rm \
  -e ADMIN_EMAIL=toi@exemple.fr -e ADMIN_PASSWORD='un-mot-de-passe-fort' \
  dashboard node src/scripts/bootstrapAdmin.js
```

Ensuite, d'autres accès se créent depuis l'onglet **Configuration** du dashboard.

> Prérequis : `ENCRYPTION_KEY` et `DASHBOARD_JWT_SECRET` dans `.env`
> (`openssl rand -hex 32`). Sans `ENCRYPTION_KEY`, le board refuse d'enregistrer
> un token (fail-closed, jamais de secret en clair).

### Graphiques temporels

Le worker `facebook-meta-sampler-worker` capture les métriques par page toutes
les 6 h (`METRICS_SAMPLER_CRON`) et alimente 4 courbes sur 14 jours :
**Vues, Couverture, Interactions, Nouveaux abonnés** — par page et en récap.

### Sécurité dashboard

- API **agrégats uniquement** (jamais de PSID, contenu de message ni token)
- Tokens de page **write-only** : jamais renvoyés au navigateur, masqués (« défini / manquant »)
- Un token expiré sur une page n'affecte pas les autres (`Promise.allSettled`)

---

## Dashboard temps réel

Le SPA s'auto-rafraîchit toutes les 5 s (`DASHBOARD_REFRESH_MS`) pour l'activité
du bot et la file ; les analytics Meta sont un snapshot (Meta a des heures de
décalage) + bouton « Rafraîchir ».

| Bloc | Source | Temps réel ? |
|---|---|---|
| Activité bot (reçus/envoyés/échecs, taux auto, conversations, canaux) | PostgreSQL | **Oui** (live) |
| File & système (Bull : attente/actifs/échoués…) | Redis/Bull | **Oui** (live) |
| Analytics Meta (vues, couverture, interactions, dépense) | dernier `daily_reports` + bouton « Rafraîchir » | Snapshot (Meta a des heures de décalage) |
| Flux d'événements + derniers rapports | PostgreSQL | **Oui** (live) |

- **Accès** : derrière le proxy → `dashboard.example.com` (Proxy Host → `dashboard:3001`).
- **Auth** : Basic Auth via `DASHBOARD_USER` / `DASHBOARD_PASSWORD`.
- **Sécurité** : l'API ne renvoie que des **agrégats** — jamais de PSID, de contenu de message ni de token.
- **Bouton « Rafraîchir »** : force un appel Graph API, protégé par un cooldown serveur (`DASHBOARD_INSIGHTS_COOLDOWN_MS`, défaut 60 s).

> Les analytics Meta ne sont pas « à la seconde » : Meta publie ses insights avec
> plusieurs heures de décalage. Le dashboard affiche le dernier snapshot connu.

---

## Rapport quotidien Meta (WhatsApp)

Le service `facebook-meta-report-worker` génère **chaque jour** (cron
`DAILY_REPORT_CRON`, défaut 7h00) un rapport :

1. **Collecte** des métriques via l'**API Graph** (Page Insights + Ads Insights).
   Chaque métrique est interrogée isolément : une métrique dépréciée (API v19+)
   est ignorée sans casser le rapport.
2. **Rédaction** par **DeepSeek** (réutilise `AI_PROVIDER=deepseek`) : points
   saillants, tendances, recommandations. Le texte complet est stocké en base
   (`daily_reports`).
3. **Diffusion** : un **résumé concis** est poussé sur **WhatsApp** ; le rapport
   complet reste en base (et peut partir par email via n8n si réactivé).

### ⚠️ Prérequis WhatsApp — template approuvé

Un message **envoyé à heure fixe** est *initié par l'entreprise* (hors fenêtre
24h) : Meta **exige un template pré-approuvé**. À faire une fois dans
**WhatsApp Manager → Modèles de messages** :

- **Nom** : `daily_report` (= `WHATSAPP_TEMPLATE_NAME`)
- **Catégorie** : `UTILITY`
- **Langue** : `Français (fr)` — doit correspondre **exactement** à `WHATSAPP_TEMPLATE_LANG`
- **Corps** :
  ```
  Rapport Meta du jour : {{1}}
  ```
- Exemple pour `{{1}}` : `lundi 24 juin 2026 : Vues 168 000 - Interactions 1 200 - +39 abonnes`

Validation Meta ≈ quelques heures à 1 jour. Le destinataire doit avoir **opté-in**
(t'écrire une fois sur le numéro WhatsApp Business suffit pour ton propre numéro).

### Configuration (`.env`)

| Variable | Description |
|---|---|
| `WHATSAPP_ENABLED` | `true` pour activer l'envoi |
| `WHATSAPP_ACCESS_TOKEN` | Token **dédié WhatsApp** (≠ `META_PAGE_ACCESS_TOKEN`) |
| `WHATSAPP_PHONE_NUMBER_ID` | ID du numéro WhatsApp Business |
| `WHATSAPP_RECIPIENTS` | Numéros internationaux sans `+`, séparés par virgule |
| `WHATSAPP_TEMPLATE_NAME` / `_LANG` | Nom + langue **exacts** du template approuvé |
| `META_AD_ACCOUNT_ID` | Compte pub pour la section publicités (optionnel) |
| `DAILY_REPORT_CRON` | Planning (défaut `0 7 * * *`, fuseau `APP_TIMEZONE`) |

> Sans config WhatsApp, le worker génère et **stocke** quand même le rapport en
> base — il saute simplement l'envoi (dégradation propre).

### Déclencher manuellement (test)

```bash
docker exec -it postgres psql -U meta_bot -d meta_bot \
  -c "SELECT report_date, summary, delivered_at FROM daily_reports ORDER BY created_at DESC LIMIT 3;"
```

---

## Sécurité VPS

- Ouvrir uniquement **80, 443** (et **22** SSH par clé). Fermer **81** après config NPM.
- **Jamais** d'exposition publique de 5432 (Postgres), 6379 (Redis), 3000, 5678.
- Mots de passe forts partout, OS + Docker à jour.
- Sauvegardes : [`docker/backups/backup.sh`](docker/backups/backup.sh) en cron.

---

## Sauvegardes

```bash
chmod +x docker/backups/backup.sh
# crontab -e
0 3 * * * /opt/facebook-meta-bot-v2/docker/backups/backup.sh >> /var/log/meta-backup.log 2>&1
```

Sauvegarde : dump `meta_bot`, dump `n8n`, archive du volume `n8n_data`,
rétention 14 jours.

---

## Production

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Ajoute des limites mémoire et une rotation des logs Docker.

---

## Dépannage

| Symptôme | Cause probable |
|---|---|
| `401` sur POST webhook | Mauvais `META_APP_SECRET` ou body altéré par un proxy |
| Bot en crash-loop au boot | Postgres/Redis pas prêts — voir healthchecks |
| n8n ne se connecte pas à la base | `DB_POSTGRESDB_PASSWORD` ≠ `N8N_DB_PASSWORD` |
| Changement de `N8N_DB_PASSWORD` sans effet | L'init ne tourne qu'une fois ; recréer le volume postgres |
| Messages non envoyés | Fenêtre 24h dépassée ou Page Access Token expiré |
