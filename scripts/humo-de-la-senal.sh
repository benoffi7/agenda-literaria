#!/usr/bin/env bash
# Humo del contador de los banners después de un deploy — B-2239.
#
# Hosting y Functions se deployan en jobs distintos. Si el de Functions falla
# (o el rewrite apunta a una Function que no existe), `/senal` contesta 404 o
# 5xx, el navegador no se entera —la señal no espera respuesta— y el reporte
# del anunciante sale en cero sin ningún error. Este script manda un POST que el
# contador tiene que **rechazar** (`{}` no es una señal) y exige que lo rechace
# él: 400, 403 o 405. Cualquier otra cosa es que `/senal` no llega al contador.
#
# No suma nada: un cuerpo inválido nunca cuenta.
#
# Uso: scripts/humo-de-la-senal.sh [URL base] [intentos] [espera en segundos]
set -euo pipefail

BASE="${1:-https://agendaleh.ar}"
INTENTOS="${2:-6}"
ESPERA="${3:-15}"
URL="${BASE%/}/senal"

codigo=''
for i in $(seq 1 "$INTENTOS"); do
  codigo=$(curl -sS -o /dev/null -w '%{http_code}' -X POST \
    -H "Origin: ${BASE%/}" -H 'Content-Type: text/plain' \
    --data '{}' --max-time 20 "$URL" || echo 000)
  case "$codigo" in
    400|403|405)
      echo "/senal contesta $codigo: el rewrite llega al contador"
      exit 0;;
  esac
  echo "intento $i de $INTENTOS: /senal contestó $codigo"
  [ "$i" -lt "$INTENTOS" ] && sleep "$ESPERA"
done

echo "::error::/senal contestó $codigo y no 400/403/405: el rewrite de Hosting no llega a contarVidriera, y los banners no se están contando"
exit 1
