# Routines n8n — facebook-meta-bot-v2

n8n n'est **jamais** sur le chemin critique Meta. Le gateway Node.js valide,
normalise et persiste l'événement, puis pousse vers n8n un événement déjà
fiable via `POST {N8N_INTERNAL_WEBHOOK_URL}` avec l'en-tête
`x-internal-hook-secret`.

## Événements émis par le gateway

| eventName | Quand | Routine recommandée |
|---|---|---|
| `meta.message.processed` | Réponse envoyée avec succès | Log / reporting |
| `meta.send.failed` | Échec d'envoi (avant retry) | Alerte Discord/Slack |
| `meta.send.permanently-failed` | Retry épuisé | Ticket + escalade |
| `meta.needs-human-followup` | Hors fenêtre 24h Messenger | Handoff opérateur |
| `meta.human-takeover-active` | Conversation en prise en main humaine | Notifier l'équipe |
| `meta.event.skipped` | Policy refusée (spam, page inattendue…) | Audit |
| `meta.daily-report` | Rapport quotidien (si `REPORT_EMAIL_ENABLED=true`) | Envoi email du rapport complet |

## Import du workflow d'exemple

1. Ouvrir `https://n8n.example.com`
2. **Workflows → Import from File** → `n8n/workflows/internal-meta-event.json`
3. Le webhook écoute sur `/webhook/internal-meta-event`
4. Le nœud « Vérifier secret » compare l'en-tête à `$env.INTERNAL_HOOK_SECRET`
5. Brancher les nœuds NoOp sur tes intégrations réelles (Discord, CRM, etc.)
6. **Activer** le workflow

## Retour vers le gateway (handoff humain)

Pour basculer une conversation en prise en main humaine depuis n8n :

```
POST https://meta.example.com/internal/human-takeover
Header: x-internal-hook-secret: <INTERNAL_HOOK_SECRET>
Body:   { "conversationId": "<uuid>", "active": true }
```
