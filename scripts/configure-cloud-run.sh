#!/usr/bin/env bash
set -euo pipefail
: "${GOOGLE_CLOUD_PROJECT:?El asistente debe seleccionar un proyecto de Google Cloud}"
: "${GOOGLE_CLOUD_REGION:?El asistente debe seleccionar una región}"
: "${K_SERVICE:?Falta el nombre del servicio creado}"
# WebSockets: 60-minute request timeout and best-effort reconnect affinity.
# In-memory rooms require a single instance. Do not redeploy during a match.
gcloud run services update "$K_SERVICE" \
  --project "$GOOGLE_CLOUD_PROJECT" \
  --region "$GOOGLE_CLOUD_REGION" \
  --timeout 3600 \
  --session-affinity \
  --min-instances 0 \
  --max-instances 1 \
  --concurrency 80 \
  --quiet
printf '\nNEON RELAY está configurado para pruebas de grupos pequeños.\n'
printf 'Comparte la URL HTTPS del servicio; ya no hace falta estar en la misma Wi-Fi.\n'
printf 'No redespliegues durante una partida: las salas se guardan en memoria.\n'
