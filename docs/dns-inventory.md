# DNS inventory — mercms.shop (ARCH-23)

*Ghi chú tiếng Việt: Sổ quản trị mọi bản ghi DNS của mercms.shop — bản ghi nào tồn tại, vì sao, ai sở hữu, đổi thế nào. Mọi thay đổi DNS phải đi qua quy trình ở cuối tài liệu này và được ghi vào bảng nhật ký.*

This file is the **versioned inventory** of every DNS record the
project needs. The registrar/DNS provider console is the live truth;
this inventory is what the live zone must match — the quarterly
review (see "Change process") diffs the two and removes orphans
(records that exist live but are not listed here, or whose owner is
unknown).

Placeholders in angle brackets (`<...>`) are values only the
operator has (server IP, verification tokens, mail provider data).
Never invent them; each row says where the real value comes from.

## 1. Host records — the domain architecture (ARCH-18..21)

All five web hosts point at the production server. The table also lists a sixth host, `db` — it is NOT a website (see its row). `A` records are the
canonical form; a `CNAME` to the apex is acceptable for the four
subdomains if the provider prefers it — pick ONE form per host and
keep the inventory honest about which.

| Name | Type | Value | TTL | Purpose | Card |
| --- | --- | --- | --- | --- | --- |
| `mercms.shop` | A | `<SERVER_IPV4>` | 3600 | Apex — main site / storefront | ARCH-18 |
| `mercms.shop` | AAAA | `<SERVER_IPV6>` (only if the server has IPv6) | 3600 | Apex over IPv6 | ARCH-18 |
| `www.mercms.shop` | A | `<SERVER_IPV4>` | 3600 | Redirects 301 to the apex | ARCH-18 |
| `admin.mercms.shop` | A | `<SERVER_IPV4>` | 3600 | Admin console (noindex) | ARCH-19 |
| `api.mercms.shop` | A | `<SERVER_IPV4>` | 3600 | REST API gateway (noindex) | ARCH-20 |
| `docs.mercms.shop` | A | `<SERVER_IPV4>` | 3600 | Public documentation | ARCH-21 |
| `db.mercms.shop` | A | `<SERVER_IPV4>` | 3600 | Remote dev-database endpoint (ARCH-28): PostgreSQL over TLS on `MER_DB_PORT` (default 15432) for the laptop local-dev mode. **NOT a website** — no HTTP service answers for this name; it exists so the TLS certificate can be verified against it. It must never appear in a sitemap, a robots file, or any search index | ARCH-28 |

## 2. TLS — DNS-01 challenge (ARCH-22)

| Name | Type | Value | TTL | Purpose |
| --- | --- | --- | --- | --- |
| `_acme-challenge.mercms.shop` | TXT | *(transient — created and removed by certbot at issuance/renewal)* | 60 | Let's Encrypt DNS-01 proof for the apex + wildcard certificate. With a DNS plugin this record is automatic and must NOT be hand-edited; in manual mode the operator adds the two values certbot prints (apex + wildcard share this name). |
| `mercms.shop` | CAA | `0 issue "letsencrypt.org"` | 3600 | Only Let's Encrypt may issue certificates for this domain. |

## 3. Search Console — domain verification (ARCH-23, PSEO-23)

| Name | Type | Value | TTL | Purpose |
| --- | --- | --- | --- | --- |
| `mercms.shop` | TXT | `google-site-verification=<TOKEN_FROM_GSC>` | 3600 | Verifies the **Domain Property** for mercms.shop in Google Search Console — one property covering apex + every subdomain. The token comes from GSC (Settings → Ownership verification → DNS record) when the property is created; it is NOT the per-tenant token the platform-seo module generates for tenant domains. Never delete this record while the property is in use. |

## 4. Email authentication (ARCH-23)

MER sends transactional email (invoices, notifications) through ONE
provider — the records below are templates for whichever provider
is chosen; `<...>` values come from that provider's dashboard. Do
not publish SPF/DKIM/DMARC until the provider is decided: a wrong
SPF is worse than none.

| Name | Type | Value | Purpose |
| --- | --- | --- | --- |
| `mercms.shop` | TXT | `v=spf1 include:<<PROVIDER_SPF_INCLUDE>> -all` | SPF: only the chosen provider may send as @mercms.shop. Exactly ONE SPF record may exist — merge includes into this one, never add a second. |
| `<SELECTOR>._domainkey.mercms.shop` | CNAME or TXT | `<VALUE_FROM_PROVIDER>` | DKIM signing key published by the provider (selector name is provider-chosen, e.g. `google`, `s1`, `mandrill`). |
| `_dmarc.mercms.shop` | TXT | `v=DMARC1; p=none; rua=mailto:dmarc@mercms.shop` | DMARC reporting mode first. Rollout: `p=none` (monitor ≥ 2 weeks, read the rua reports) → `p=quarantine; pct=25` → `p=quarantine; pct=100` → `p=reject`. Change one step at a time, logging each in §6. |
| `mercms.shop` | MX | `<ONLY IF RECEIVING MAIL>` | Needed only if mailboxes on @mercms.shop exist (e.g. Google Workspace / Microsoft 365 values from that provider). Skip entirely if the domain never receives mail — but then DMARC `rua` above needs a mailbox elsewhere; point it at a real inbox on another domain instead. |

Verify after publishing (any machine with `dig`):

```bash
dig +short TXT mercms.shop
dig +short TXT _dmarc.mercms.shop
dig +short TXT <SELECTOR>._domainkey.mercms.shop
```

…then confirm with an external checker (e.g. MXToolbox SPF/DKIM/DMARC
lookups) — all three must pass before the rollout step counts as done.

## 5. Records that must NOT exist

- Any second `TXT v=spf1...` record on the apex (breaks SPF).
- `A`/`CNAME` records for subdomains nobody owns (e.g. leftover
  `test.`, `old.`, `dev.` pointing at retired servers) — orphan
  subdomains are an attack surface; the quarterly review deletes
  them or documents their owner here.
- `db.mercms.shop` in any sitemap, `robots.txt`, or search index — it is a PostgreSQL endpoint (ARCH-28), not a web host; indexing rules (PSEO-23) apply to web hosts only, and this name must stay out of every SEO surface.
- Wildcard `*` A records: MER does NOT use a DNS wildcard (the
  wildcard exists only in the TLS certificate). A DNS wildcard
  would make every typo subdomain resolve to the server.

## 6. Change process + log

1. **Propose**: describe the change (record, old value, new value,
   reason, linked card) to William — DNS changes need his approval,
   in chat or in the ticket, before they are applied.
2. **Prepare**: lower the record's TTL to 300 at least one old-TTL
   period before the change when the change is risky (host moves).
3. **Apply** at the registrar/DNS provider — one record at a time.
4. **Verify**: `dig +short <TYPE> <NAME>` from a machine OFF the
   server (public resolvers cache differently), plus the card's own
   acceptance check (HTTPS, redirect, GSC, mail test).
5. **Log** the change in the table below in the same commit/day.
6. **Rollback**: restore the previous value from this log; DNS
   mistakes are cheap exactly when the old value is written down.

| Date | Record | Old value | New value | Reason / card | Approved by | Verified |
| --- | --- | --- | --- | --- | --- | --- |
| *(example)* 2026-12-08 | `api.mercms.shop` A | — | `<SERVER_IPV4>` | API subdomain goes live / ARCH-20 | William | dig + curl health |

**Quarterly review**: export the live zone, diff it against §1–§4,
delete or document every difference, and note the review date here.
Last review: *(not yet performed — first review due after go-live).*
