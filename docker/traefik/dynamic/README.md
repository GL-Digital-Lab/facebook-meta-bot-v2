# Alternative Traefik (optionnel)

Si tu préfères Traefik à Nginx Proxy Manager, remplace le service
`reverse-proxy` du `docker-compose.yml` par Traefik et ajoute des labels
aux services `facebook-meta-bot` et `n8n`.

Exemple de labels à ajouter sur `facebook-meta-bot` :

```yaml
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.meta.rule=Host(`meta.example.com`)"
      - "traefik.http.routers.meta.entrypoints=websecure"
      - "traefik.http.routers.meta.tls.certresolver=le"
      - "traefik.http.services.meta.loadbalancer.server.port=3000"
```

Service Traefik minimal :

```yaml
  reverse-proxy:
    image: traefik:v3.2
    command:
      - "--providers.docker=true"
      - "--providers.docker.exposedbydefault=false"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.le.acme.tlschallenge=true"
      - "--certificatesresolvers.le.acme.email=ton@email.com"
      - "--certificatesresolvers.le.acme.storage=/letsencrypt/acme.json"
    ports: ["80:80", "443:443"]
    volumes:
      - traefik_letsencrypt:/letsencrypt
      - /var/run/docker.sock:/var/run/docker.sock:ro
    networks: [public, private]
```

Garder Postgres/Redis **hors** du réseau `public`.
