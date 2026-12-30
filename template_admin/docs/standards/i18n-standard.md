# i18n / l10n standard (ARCH-09)

*Ghi chú tiếng Việt: Chuẩn quốc tế hóa và kiểm thử locale.*

## Rules

1. All user-visible platform strings live in `@mer/i18n`
   (`packages/i18n/src/index.ts`) as a flat dictionary per locale. No
   hard-coded UI copy in components or API responses; error messages sent
   to clients use stable codes (see the API error envelope) plus a
   translated message key.
2. Supported locales at launch: `vi` (default for VN tenants) and `en`.
   Every locale must expose **exactly the same key set** — enforced by
   `tests/contract/i18n.test.ts`. A PR adding a key must add it to all
   locales in the same commit.
3. Keys are camelCase and named by meaning (`traceNotFound`), never by
   screen position (`ordersTitle2`).
4. Formatting is locale-aware: dates, numbers and currency are formatted
   with `Intl.DateTimeFormat` / `Intl.NumberFormat` using the tenant's
   locale; never concatenate localized fragments into sentences — use a
   full sentence key so word order can differ per language.
5. Tenant content (product names, notes) is data, not dictionary content,
   and is never translated by the platform.

## Locale testing checklist

- [ ] Contract test passes (identical key sets, non-empty values).
- [ ] Smoke through the UI in `vi` and `en`: login, health status,
      error states (not found, permission denied, trace lookup).
- [ ] Long-string check: Vietnamese and English labels fit buttons/menus
      at mobile width.
- [ ] Date/number formats verified for `vi-VN` and `en-US` on one report
      and one invoice before release.
