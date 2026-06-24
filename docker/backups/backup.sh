#!/bin/sh
# Sauvegarde quotidienne PostgreSQL (meta_bot + n8n) + volume n8n.
# A placer en cron sur le VPS :
#   0 3 * * * /opt/facebook-meta-bot-v2/docker/backups/backup.sh >> /var/log/meta-backup.log 2>&1
set -e

BACKUP_DIR="$(dirname "$0")"
STAMP="$(date +%Y%m%d_%H%M%S)"
RETENTION_DAYS="${RETENTION_DAYS:-14}"

echo "[backup] Demarrage $STAMP"

docker exec postgres pg_dump -U "${DB_USER:-meta_bot}" "${DB_NAME:-meta_bot}" \
  | gzip > "$BACKUP_DIR/meta_bot_$STAMP.sql.gz"

docker exec postgres pg_dump -U "${DB_USER:-meta_bot}" "${N8N_DB_NAME:-n8n}" \
  | gzip > "$BACKUP_DIR/n8n_$STAMP.sql.gz"

# Volume n8n (workflows + credentials chiffres)
docker run --rm \
  -v facebook-meta-bot-v2_n8n_data:/data:ro \
  -v "$BACKUP_DIR":/backup \
  alpine tar czf "/backup/n8n_data_$STAMP.tar.gz" -C /data .

find "$BACKUP_DIR" -name '*.gz' -mtime +"$RETENTION_DAYS" -delete

echo "[backup] Termine $STAMP"
