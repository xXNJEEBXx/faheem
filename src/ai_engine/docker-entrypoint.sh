#!/bin/sh
set -e

PORT="${PORT:-8001}"
STORAGE_PATH="${AI_STORAGE_DIR:-/app/storage}"

mkdir -p "$STORAGE_PATH"

# Seed initial trained weights if storage (or a fresh Railway Volume) is empty
if [ ! -f "$STORAGE_PATH/state.json" ] && [ -f "/app/seed_storage/state.json" ]; then
  echo "Seeding initial AI engine weights into $STORAGE_PATH..."
  cp -n /app/seed_storage/* "$STORAGE_PATH/" || true
fi

echo "Starting Faheem Evolution Lab AI Engine on port $PORT..."
exec uvicorn main:app --host 0.0.0.0 --port "$PORT"
