# ⚠️ Points critiques de configuration

> À lire **avant** toute tentative de déploiement. Ces prérequis ne sont pas
> optionnels : sans eux, **aucune page ne pourra être activée** et le dashboard
> restera vide. Ils dépendent de toi (accès humains), pas du code.

---

## 1. Accès administrateur aux comptes Facebook / Instagram — PRÉREQUIS ABSOLU

Le système **lit** les données de chaque page via un *Page Access Token*. Ce
token ne peut être généré que par une personne **administratrice de la page**.

### Ce qu'il te faut, page par page
- [ ] Être **Admin** (rôle complet) de **chaque** Page Facebook à connecter
- [ ] Chaque Page doit appartenir à un **Business Manager** (Meta Business Suite)
- [ ] Pour Instagram : le compte doit être **Professionnel (Business/Creator)** et
      **lié à sa Page Facebook** (Paramètres de la page → Comptes liés → Instagram)
- [ ] Le rôle « Éditeur » **ne suffit pas** pour générer un token — il faut **Admin**

### Conséquence directe
Si tu n'as pas l'accès Admin d'une page, tu ne pourras pas coller son token dans
le board → la page restera `enabled = false` et n'affichera **aucune donnée**.
Il faut alors demander à l'admin de la page de générer le token, ou de t'ajouter
comme administrateur.

### Les 6 pages du projet
| Page | Accès requis | Instagram lié requis |
|---|---|---|
| Bordeaux Japan Otaku Festival | Admin | si IG à suivre |
| Metz Japan Otaku Festival | Admin | si IG à suivre |
| Metz JOF 2 | Admin | si IG à suivre |
| Évreux Japan Otaku Festival | Admin | si IG à suivre |
| Évreux JOF 2 | Admin | si IG à suivre |
| Nevers Japan Otaku Festival | Admin | si IG à suivre |

---

## 2. Double authentification (2FA) — OBLIGATOIRE pour la mise en place

Meta **impose la double authentification** pour sécuriser les actifs business.
Sans 2FA active sur le compte qui fait la configuration, plusieurs étapes
**seront bloquées** :

| Étape de mise en place | 2FA requise ? |
|---|---|
| Gérer l'application Meta (developers.facebook.com) | ✅ Oui |
| Générer / prolonger un Page Access Token longue durée | ✅ Oui |
| Accéder à l'administration du Business Manager | ✅ Oui |
| **WhatsApp Business Platform** (canal du rapport quotidien) | ✅ Oui (obligatoire) |
| Soumettre l'App Review (passage en production) | ✅ Oui |

### À faire
- [ ] Activer la **2FA sur ton compte Meta personnel** (celui qui administre les pages)
- [ ] Privilégier une **application d'authentification** (Google Authenticator,
      Authy…) plutôt que le SMS (plus robuste, et exigé dans certains cas)
- [ ] Dans le **Business Manager** → *Paramètres de l'entreprise → Centre de
      sécurité* : activer **« Exiger la 2FA »** pour toutes les personnes ayant
      accès aux pages (recommandé fortement)
- [ ] Garder les **codes de récupération 2FA** en lieu sûr — les perdre peut
      bloquer l'accès aux tokens et donc tout le dashboard

> ⚠️ Si la 2FA n'est pas active, la génération du token échoue ou le token
> obtenu est de courte durée / révoqué → la page tombe en
> « données indisponibles » dans le dashboard.

---

## 3. Génération du token, page par page

1. Aller dans **[Explorateur de l'API Graph](https://developers.facebook.com/tools/explorer/)**
2. Sélectionner ton **application** puis ta **Page** dans le menu déroulant
3. Permissions minimales : `pages_read_engagement`, `pages_show_list`,
   `read_insights`, et pour IG `instagram_basic`, `instagram_manage_insights`
4. Générer le token (tu passes la **2FA** à ce moment-là)
5. Le convertir en **token longue durée (~60 jours)** :
   ```bash
   curl "https://graph.facebook.com/oauth/access_token?grant_type=fb_exchange_token&client_id=APP_ID&client_secret=APP_SECRET&fb_exchange_token=TOKEN_COURT"
   ```
6. Récupérer le **Page Access Token** permanent :
   ```bash
   curl "https://graph.facebook.com/v20.0/me/accounts?access_token=TOKEN_LONG_DUREE"
   ```
7. **Coller ce token** dans le board (onglet *Configuration* → *Configurer*)

> Les tokens **expirent (~60 jours)**. Prévois un rappel de renouvellement —
> un token expiré ne casse pas le dashboard (les autres pages continuent),
> mais la page concernée n'a plus de données jusqu'au renouvellement.

---

## 4. WhatsApp (rapport quotidien) — exigences supplémentaires

- [ ] **Compte WhatsApp Business** (WABA) avec un **numéro vérifié**
- [ ] **2FA activée** sur le WABA (obligatoire côté Meta)
- [ ] Un **template approuvé** (`daily_report`) — voir le README, section « Rapport quotidien »
- [ ] Un **token + phone_number_id dédiés WhatsApp** (≠ Page Access Token)
- [ ] Le destinataire doit avoir **opté-in** (t'écrire une fois sur le numéro suffit)

---

## 5. Application Meta — production

- [ ] App en mode **Business**, produits **Webhooks / Messenger / Instagram** activés
- [ ] **Business verification** + **App Review** pour les permissions avancées
      (réponses Messenger/DM en production, insights) — **2FA requise**
- [ ] En mode développement, seuls les **admins/testeurs** de l'app peuvent
      interagir : pour des pages réelles, l'App Review est **obligatoire**

---

## ✅ Checklist avant déploiement

- [ ] Accès **Admin** confirmé sur les 6 pages
- [ ] Comptes Instagram **professionnels et liés** aux pages
- [ ] **2FA active** sur ton compte Meta + (recommandé) **2FA exigée** côté Business Manager
- [ ] Codes de récupération 2FA sauvegardés
- [ ] App Meta créée, permissions configurées
- [ ] Un **Page Access Token longue durée par page** généré
- [ ] (Si rapport WhatsApp) WABA + 2FA + template approuvé + token dédié
- [ ] `.env` rempli : `ENCRYPTION_KEY`, `DASHBOARD_JWT_SECRET`, DB/Redis, DeepSeek

> Tant que les points 1 et 2 ne sont pas réglés, **aucun déploiement technique ne
> donnera de données** : ce sont des prérequis humains/Meta, pas logiciels.
