#!/usr/bin/env bash
set -euo pipefail
api=http://localhost:13001/api/v1
curl --retry 30 --retry-all-errors --retry-delay 2 -fsS "$api/health" | jq -e '.status == "ok"'
curl --retry 30 --retry-all-errors -fsS http://localhost:13000/ | grep -q 'API đang hoạt động'
org=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa
other=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb
token=$(openssl rand -hex 32)
digest=$(printf %s "$token" | sha256sum | cut -d' ' -f1)
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U mer -d mer <<SQL
INSERT INTO api_sessions VALUES ('$digest', '$org', ARRAY['catalog.product.read'], now() + interval '1 hour');
INSERT INTO catalog_products(tenant_id,sku,name) VALUES ('$org','A','First'),('$other','A','Other');
SQL
status(){ curl -sS -o /dev/null -w '%{http_code}' "$@"; }
test "$(status "$api/orgs/$org/products")" = 401
test "$(status -H "Authorization: Bearer $token" "$api/orgs/$other/products")" = 403
curl -fsS -H "Authorization: Bearer $token" "$api/orgs/$org/products" | jq -e '.data | length == 1 and .[0].name == "First"'
