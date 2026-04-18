<style>
    .mer-aff-shell {
        display: grid;
        gap: 1rem;
    }
    .mer-aff-hero {
        background: linear-gradient(135deg, #0f172a 0%, #1d4ed8 55%, #0f766e 100%);
        color: #fff;
        border: 0;
        overflow: hidden;
    }
    .mer-aff-kicker {
        display: inline-flex;
        align-items: center;
        gap: .5rem;
        font-size: .85rem;
        letter-spacing: .08em;
        text-transform: uppercase;
        opacity: .85;
    }
    .mer-aff-title {
        font-size: 2rem;
        font-weight: 700;
        margin: .75rem 0 .5rem;
    }
    .mer-aff-subtitle {
        max-width: 58rem;
        color: rgba(255,255,255,.82);
        margin-bottom: 0;
    }
    .mer-aff-nav {
        display: flex;
        flex-wrap: wrap;
        gap: .75rem;
    }
    .mer-aff-nav a {
        border-radius: 999px;
        padding: .65rem 1rem;
        font-weight: 600;
        text-decoration: none;
        border: 1px solid rgba(15, 23, 42, .08);
        background: #fff;
        color: #0f172a;
    }
    .mer-aff-nav a.is-active {
        background: #0f172a;
        color: #fff;
        border-color: #0f172a;
    }
    .mer-aff-card {
        border: 1px solid rgba(15, 23, 42, .08);
        border-radius: 18px;
        box-shadow: 0 18px 40px rgba(15, 23, 42, .05);
        background: #fff;
    }
    .mer-aff-metric {
        height: 100%;
        border: 1px solid rgba(15, 23, 42, .08);
        border-radius: 18px;
        background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
        padding: 1.15rem;
    }
    .mer-aff-metric-label {
        color: #475569;
        font-size: .85rem;
        text-transform: uppercase;
        letter-spacing: .06em;
        margin-bottom: .35rem;
    }
    .mer-aff-metric-value {
        font-size: 1.8rem;
        font-weight: 700;
        color: #0f172a;
        margin-bottom: .25rem;
    }
    .mer-aff-metric-note {
        color: #64748b;
        font-size: .92rem;
    }
    .mer-aff-table th {
        font-size: .78rem;
        text-transform: uppercase;
        letter-spacing: .04em;
        color: #64748b;
        border-bottom-width: 1px;
    }
    .mer-aff-table td {
        vertical-align: middle;
    }
    .mer-aff-empty {
        text-align: center;
        color: #64748b;
        padding: 2rem 1rem;
    }
    .mer-aff-badge {
        display: inline-flex;
        align-items: center;
        gap: .35rem;
        border-radius: 999px;
        padding: .35rem .7rem;
        background: #eff6ff;
        color: #1d4ed8;
        font-weight: 600;
        font-size: .78rem;
    }
    .mer-aff-badge.is-success { background: #ecfdf5; color: #059669; }
    .mer-aff-badge.is-warning { background: #fffbeb; color: #d97706; }
    .mer-aff-badge.is-danger { background: #fef2f2; color: #dc2626; }
    .mer-aff-badge.is-secondary { background: #f1f5f9; color: #334155; }
    .mer-aff-inline-form {
        display: inline-flex;
        gap: .5rem;
        align-items: center;
        flex-wrap: wrap;
    }
</style>
