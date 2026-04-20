<style>
    .mer-page-shell {
        display: grid;
        gap: 1.25rem;
    }
    .mer-page-hero {
        background: linear-gradient(135deg, #0f172a 0%, #0f766e 45%, #f97316 100%);
        color: #fff;
        border: 0;
        overflow: hidden;
        border-radius: 24px;
        box-shadow: 0 24px 55px rgba(15, 23, 42, .15);
    }
    .mer-page-kicker {
        display: inline-flex;
        align-items: center;
        gap: .55rem;
        font-size: .82rem;
        letter-spacing: .1em;
        text-transform: uppercase;
        opacity: .88;
    }
    .mer-page-title {
        font-size: 2rem;
        font-weight: 700;
        margin: .85rem 0 .55rem;
    }
    .mer-page-subtitle {
        max-width: 62rem;
        color: rgba(255,255,255,.82);
        margin: 0;
    }
    .mer-page-toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: .75rem;
        margin-top: 1rem;
    }
    .mer-page-filter {
        display: inline-flex;
        align-items: center;
        gap: .5rem;
        border-radius: 999px;
        padding: .62rem 1rem;
        background: rgba(255,255,255,.14);
        color: #fff;
        text-decoration: none;
        border: 1px solid rgba(255,255,255,.18);
    }
    .mer-page-filter.is-active {
        background: #fff;
        color: #0f172a;
        border-color: #fff;
    }
    .mer-page-card,
    .mer-page-panel {
        border-radius: 22px;
        border: 1px solid rgba(15, 23, 42, .08);
        box-shadow: 0 18px 40px rgba(15, 23, 42, .05);
        background: #fff;
        overflow: hidden;
    }
    .mer-page-metric {
        height: 100%;
        border-radius: 18px;
        padding: 1.15rem;
        border: 1px solid rgba(15, 23, 42, .08);
        background: linear-gradient(180deg, #fff 0%, #f8fafc 100%);
    }
    .mer-page-metric-label {
        color: #475569;
        font-size: .8rem;
        text-transform: uppercase;
        letter-spacing: .07em;
        margin-bottom: .35rem;
    }
    .mer-page-metric-value {
        font-size: 1.85rem;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: .25rem;
    }
    .mer-page-metric-note {
        color: #64748b;
        font-size: .92rem;
    }
    .mer-page-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 1rem;
    }
    .mer-page-link-card {
        display: grid;
        grid-template-rows: 150px auto;
        text-decoration: none;
        color: inherit;
        border-radius: 22px;
        overflow: hidden;
        border: 1px solid rgba(15, 23, 42, .08);
        background: #fff;
        transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
        box-shadow: 0 16px 32px rgba(15, 23, 42, .05);
    }
    .mer-page-link-card:hover {
        transform: translateY(-2px);
        box-shadow: 0 20px 40px rgba(15, 23, 42, .1);
    }
    .mer-page-link-card.is-active {
        border-color: #0f766e;
        box-shadow: 0 20px 42px rgba(15, 118, 110, .18);
    }
    .mer-page-preview {
        position: relative;
        background: radial-gradient(circle at top left, rgba(15,118,110,.18), rgba(15,23,42,.92));
        display: flex;
        align-items: stretch;
        justify-content: center;
    }
    .mer-page-preview img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
    }
    .mer-page-preview-fallback {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
        color: rgba(255,255,255,.88);
        font-size: 1rem;
        letter-spacing: .08em;
        text-transform: uppercase;
        font-weight: 700;
    }
    .mer-page-card-body {
        padding: 1rem 1rem 1.1rem;
    }
    .mer-page-card-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: .75rem;
        margin-bottom: .7rem;
    }
    .mer-page-badge {
        display: inline-flex;
        align-items: center;
        gap: .35rem;
        border-radius: 999px;
        padding: .35rem .75rem;
        font-weight: 600;
        font-size: .78rem;
        background: #eff6ff;
        color: #1d4ed8;
    }
    .mer-page-badge.is-success {
        background: #ecfdf5;
        color: #059669;
    }
    .mer-page-badge.is-warning {
        background: #fffbeb;
        color: #d97706;
    }
    .mer-page-badge.is-muted {
        background: #f1f5f9;
        color: #334155;
    }
    .mer-page-card-title {
        font-size: 1rem;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: .2rem;
    }
    .mer-page-card-path {
        color: #64748b;
        font-size: .88rem;
        margin-bottom: .65rem;
    }
    .mer-page-card-text {
        color: #475569;
        font-size: .92rem;
        line-height: 1.55;
        min-height: 3rem;
    }
    .mer-page-card-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: .75rem;
        margin-top: .9rem;
        color: #64748b;
        font-size: .82rem;
    }
    .mer-page-table th {
        font-size: .78rem;
        text-transform: uppercase;
        letter-spacing: .05em;
        color: #64748b;
        border-bottom-width: 1px;
        white-space: nowrap;
    }
    .mer-page-table td {
        vertical-align: middle;
    }
    .mer-page-table tr.is-selected {
        background: #f0fdfa;
    }
    .mer-page-form-shell {
        display: grid;
        grid-template-columns: minmax(0, 1.7fr) minmax(280px, .9fr);
        gap: 1.25rem;
    }
    .mer-page-form-title {
        font-size: 1.35rem;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: .4rem;
    }
    .mer-page-form-subtitle {
        color: #64748b;
        margin-bottom: 0;
    }
    .mer-page-tabbar {
        display: flex;
        flex-wrap: wrap;
        gap: .65rem;
        margin-bottom: 1rem;
    }
    .mer-page-tabbar .nav-link {
        border-radius: 999px;
        border: 1px solid rgba(15, 23, 42, .08);
        padding: .7rem 1rem;
        color: #0f172a;
        font-weight: 600;
        background: #f8fafc;
    }
    .mer-page-tabbar .nav-link.active {
        color: #fff;
        background: #0f172a;
        border-color: #0f172a;
    }
    .mer-page-field-card {
        border-radius: 18px;
        border: 1px solid rgba(15, 23, 42, .08);
        background: #f8fafc;
        padding: 1rem;
        height: 100%;
    }
    .mer-page-field-card .form-label {
        font-weight: 700;
        color: #0f172a;
    }
    .mer-page-field-card .form-text {
        color: #64748b;
        min-height: 2rem;
    }
    .mer-page-sidebar-list {
        display: grid;
        gap: .9rem;
    }
    .mer-page-sidebar-item {
        border-radius: 18px;
        border: 1px solid rgba(15, 23, 42, .08);
        padding: 1rem;
        background: linear-gradient(180deg, #fff 0%, #f8fafc 100%);
    }
    .mer-page-api-item {
        border-radius: 16px;
        padding: .85rem .95rem;
        background: #0f172a;
        color: #fff;
    }
    .mer-page-api-item code {
        color: #86efac;
        word-break: break-word;
    }
    .mer-page-inline-meta {
        display: grid;
        gap: .35rem;
        font-size: .92rem;
        color: #475569;
    }
    .mer-page-route {
        display: inline-flex;
        align-items: center;
        gap: .45rem;
        border-radius: 999px;
        background: #f1f5f9;
        color: #334155;
        padding: .4rem .8rem;
        font-size: .82rem;
    }
    @media (max-width: 991.98px) {
        .mer-page-form-shell {
            grid-template-columns: 1fr;
        }
    }
</style>
