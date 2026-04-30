#!/bin/sh
set -eu

mc alias set local http://minio:9000 "$S3_ACCESS_KEY" "$S3_SECRET_KEY"

if ! mc ls "local/$S3_BUCKET" >/dev/null 2>&1; then
  mc mb "local/$S3_BUCKET"
fi

cat <<JSON > /tmp/cors.json
{
  "CORSRules": [
    {
      "AllowedOrigins": ["http://localhost:3000"],
      "AllowedMethods": ["GET", "PUT", "HEAD"],
      "AllowedHeaders": ["*"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3000
    }
  ]
}
JSON

mc anonymous set download "local/$S3_BUCKET" || true
mc cors set /tmp/cors.json "local/$S3_BUCKET" 2>/dev/null || true

echo "bucket $S3_BUCKET ready"
