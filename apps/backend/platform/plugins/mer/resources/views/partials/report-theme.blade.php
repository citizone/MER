@once
    <style>
        .mer-report-page .mer-report-hero {
            position: relative;
            overflow: hidden;
            border: 1px solid var(--bb-border-color);
            background:
                radial-gradient(circle at top right, rgba(var(--bb-primary-rgb), 0.16), transparent 32%),
                linear-gradient(135deg, rgba(var(--bb-primary-rgb), 0.08), rgba(var(--bb-info-rgb), 0.05));
        }

        .mer-report-page .mer-report-hero::after {
            content: '';
            position: absolute;
            right: -42px;
            bottom: -42px;
            width: 156px;
            height: 156px;
            border-radius: 999px;
            background: rgba(var(--bb-primary-rgb), 0.08);
        }

        .mer-report-page .mer-report-kicker {
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
            margin-bottom: 0.75rem;
            padding: 0.35rem 0.7rem;
            border-radius: 999px;
            background: rgba(var(--bb-primary-rgb), 0.12);
            color: var(--bb-primary);
            font-size: 0.75rem;
            font-weight: 700;
            letter-spacing: 0.04em;
            text-transform: uppercase;
        }

        .mer-report-page .mer-report-title {
            margin: 0;
            font-size: 1.85rem;
            font-weight: 700;
            line-height: 1.2;
        }

        .mer-report-page .mer-report-subtitle {
            margin: 0.9rem 0 0;
            max-width: 720px;
            color: var(--bb-secondary-color);
            font-size: 0.96rem;
            line-height: 1.65;
        }

        .mer-report-page .mer-report-meta {
            display: flex;
            flex-wrap: wrap;
            gap: 0.75rem 1.25rem;
            margin-top: 1rem;
            color: var(--bb-secondary-color);
            font-size: 0.9rem;
        }

        .mer-report-page .mer-report-filter {
            position: relative;
            z-index: 1;
        }

        .mer-report-page .mer-report-filter .form-select {
            min-width: 210px;
        }

        .mer-report-page .mer-metric-card {
            height: 100%;
            padding: 1.15rem 1.2rem;
            border: 1px solid rgba(15, 23, 42, 0.06);
            border-radius: 16px;
            background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(248, 250, 252, 0.96));
            box-shadow: 0 10px 24px rgba(15, 23, 42, 0.04);
        }

        .mer-report-page .mer-metric-label {
            color: var(--bb-secondary-color);
            font-size: 0.8rem;
            font-weight: 700;
            letter-spacing: 0.04em;
            text-transform: uppercase;
        }

        .mer-report-page .mer-metric-value {
            margin-top: 0.55rem;
            font-size: 1.9rem;
            font-weight: 700;
            line-height: 1.15;
        }

        .mer-report-page .mer-metric-note {
            margin-top: 0.45rem;
            color: var(--bb-secondary-color);
            font-size: 0.88rem;
        }

        .mer-report-page .mer-metric-icon {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 48px;
            height: 48px;
            border-radius: 14px;
            font-size: 1.35rem;
            flex-shrink: 0;
        }

        .mer-report-page .mer-metric-icon.is-primary {
            color: var(--bb-primary);
            background: rgba(var(--bb-primary-rgb), 0.12);
        }

        .mer-report-page .mer-metric-icon.is-success {
            color: var(--bb-success);
            background: rgba(var(--bb-success-rgb), 0.12);
        }

        .mer-report-page .mer-metric-icon.is-warning {
            color: var(--bb-warning);
            background: rgba(var(--bb-warning-rgb), 0.18);
        }

        .mer-report-page .mer-metric-icon.is-danger {
            color: var(--bb-danger);
            background: rgba(var(--bb-danger-rgb), 0.12);
        }

        .mer-report-page .mer-metric-icon.is-info {
            color: var(--bb-info);
            background: rgba(var(--bb-info-rgb), 0.12);
        }

        .mer-report-page .mer-metric-icon.is-secondary {
            color: var(--bb-secondary-color);
            background: rgba(var(--bb-secondary-rgb), 0.12);
        }

        .mer-report-page .mer-report-card {
            height: 100%;
            border: 1px solid var(--bb-border-color);
            box-shadow: 0 8px 24px rgba(15, 23, 42, 0.03);
        }

        .mer-report-page .mer-report-card .card-title {
            font-size: 1rem;
            font-weight: 700;
        }

        .mer-report-page .mer-section-note {
            color: var(--bb-secondary-color);
            font-size: 0.88rem;
        }

        .mer-report-page .mer-report-table thead th {
            padding: 0.8rem 0.9rem;
            border-bottom-width: 1px;
            color: var(--bb-secondary-color);
            background: rgba(var(--bb-secondary-rgb), 0.04);
            font-size: 0.76rem;
            font-weight: 700;
            letter-spacing: 0.04em;
            text-transform: uppercase;
        }

        .mer-report-page .mer-report-table tbody td {
            padding: 0.9rem;
            vertical-align: middle;
        }

        .mer-report-page .mer-report-empty {
            padding: 2rem 1rem;
            color: var(--bb-secondary-color);
            text-align: center;
        }

        .mer-report-page .mer-report-rank {
            display: flex;
            align-items: center;
            gap: 0.75rem;
        }

        .mer-report-page .mer-report-rank-index {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 30px;
            height: 30px;
            border-radius: 999px;
            background: rgba(var(--bb-primary-rgb), 0.1);
            color: var(--bb-primary);
            font-size: 0.78rem;
            font-weight: 700;
        }

        .mer-report-page .mer-report-track {
            overflow: hidden;
            width: 100%;
            height: 8px;
            border-radius: 999px;
            background: rgba(var(--bb-secondary-rgb), 0.12);
        }

        .mer-report-page .mer-report-track > span {
            display: block;
            height: 100%;
            border-radius: inherit;
            background: linear-gradient(90deg, var(--bb-primary), var(--bb-info));
        }

        .mer-report-page .mer-report-badge {
            display: inline-flex;
            align-items: center;
            gap: 0.35rem;
            padding: 0.3rem 0.65rem;
            border-radius: 999px;
            background: rgba(var(--bb-secondary-rgb), 0.1);
            color: var(--bb-body-color);
            font-size: 0.8rem;
            font-weight: 600;
        }
    </style>
@endonce
