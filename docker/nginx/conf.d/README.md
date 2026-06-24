# Reverse proxy — Nginx Proxy Manager (par défaut)

Le `docker-compose.yml` lance **Nginx Proxy Manager** (image `jc21/...`).
La configuration se fait via l'interface web, pas par des fichiers ici.

## Configuration via l'interface (port 81)

1. Ouvrir `http://IP_DU_VPS:81`
2. Login par défaut : `admin@example.com` / `changeme` (à changer immédiatement)
3. **Hosts → Proxy Hosts → Add Proxy Host** :

| Domaine | Forward Hostname | Forward Port | Scheme |
|---|---|---|---|
| `meta.example.com` | `facebook-meta-bot` | `3000` | http |
| `n8n.example.com` | `n8n` | `5678` | http |
| `dashboard.example.com` | `dashboard` | `3001` | http |

4. Onglet **SSL** → *Request a new SSL Certificate* (Let's Encrypt) → Force SSL
5. Onglet **Advanced** (recommandé) pour `meta.example.com` :

```
proxy_set_header X-Real-IP $remote_addr;
proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
client_max_body_size 5m;
```

> Une fois la config terminée, fermer le port **81** au pare-feu du VPS.

Ce dossier `conf.d/` n'est utile que si tu remplaces NPM par un Nginx
« config-as-code ». Voir aussi `docker/traefik/` pour l'alternative Traefik.
