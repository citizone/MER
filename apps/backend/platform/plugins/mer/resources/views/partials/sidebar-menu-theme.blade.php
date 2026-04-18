<style id="mer-sidebar-menu-theme">
    a#cms-plugins-mer.nav-link {
        border-radius: 0.7rem;
        border: 1px solid #334155;
        background: linear-gradient(135deg, #334155, #1f2937);
        font-weight: 700;
        color: #f8fafc;
        text-transform: none !important;
    }

    a#cms-plugins-mer.nav-link.active,
    a#cms-plugins-mer.nav-link:hover {
        border-color: #0f172a;
        background: linear-gradient(135deg, #1f2937, #0f172a);
        color: #ffffff;
    }

    a#cms-plugins-mer + .dropdown-menu {
        border: 1px solid #d6deee;
        border-radius: 0.8rem;
        padding: 0.4rem;
        background: #ffffff;
        box-shadow: 0 14px 35px -24px rgba(15, 23, 42, 0.35);
    }

    a#cms-plugins-mer + .dropdown-menu a[id^="cms-plugins-mer-"].dropdown-item {
        border-radius: 0.58rem;
        padding: 0.45rem 0.66rem;
        color: #0f172a;
        background: transparent;
        white-space: normal;
        line-height: 1.25;
    }

    a#cms-plugins-mer + .dropdown-menu a[id^="cms-plugins-mer-"].dropdown-item:hover {
        background: #cbd5e1;
        color: #0f172a;
    }

    a#cms-plugins-mer + .dropdown-menu a[id^="cms-plugins-mer-"].dropdown-item.active {
        background: linear-gradient(135deg, #334155, #1f2937);
        color: #f8fafc;
    }

    a#cms-plugins-mer + .dropdown-menu .dropdown-menu {
        border: 1px solid #d6deee;
        border-radius: 0.72rem;
        padding: 0.35rem;
        background: #ffffff;
    }

    /* In MER pages, neutralize Senci root style to avoid false "active" perception. */
    a#cms-plugins-senci.nav-link,
    a#cms-plugins-senci.nav-link.active,
    a#cms-plugins-senci.nav-link:hover,
    a#cms-plugins-senci.nav-link.show {
        border: 1px solid #d6deee !important;
        background: #ffffff !important;
        color: #475569 !important;
        font-weight: 600 !important;
    }

    a#cms-plugins-senci + .dropdown-menu > .dropdown > a.dropdown-item.dropdown-toggle.active,
    a#cms-plugins-senci + .dropdown-menu > .dropdown > a.dropdown-item.dropdown-toggle.show,
    a#cms-plugins-senci + .dropdown-menu a[id^="cms-plugins-senci-"].dropdown-item.active,
    a#cms-plugins-senci + .dropdown-menu a[id^="cms-plugins-senci-"].dropdown-item.show {
        background: transparent !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
    }

    .mer-grid-table {
        border: 1px solid #dbe7fb;
        border-radius: 0.8rem;
        overflow: hidden;
        background: #fff;
    }

    .mer-grid-table thead th {
        border-bottom: 1px solid #dbe7fb;
        background: linear-gradient(180deg, #eef4ff 0%, #f8fbff 100%);
        color: #1e293b;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.01em;
        text-transform: uppercase;
    }

    .mer-grid-table > :not(caption) > * > * {
        border-color: #e8efff;
        vertical-align: middle;
    }

    .mer-grid-table tbody tr:hover {
        background: #f8fbff;
    }
</style>
<script>
    document.addEventListener('DOMContentLoaded', function () {
        var clearSenciBranchActiveState = function () {
            var senciNodes = document.querySelectorAll('[id^="cms-plugins-senci"]');

            senciNodes.forEach(function (node) {
                if (!(node instanceof HTMLElement)) {
                    return;
                }

                node.classList.remove('active', 'show');

                if (node.hasAttribute('aria-expanded')) {
                    node.setAttribute('aria-expanded', 'false');
                }

                var parentNavItem = node.closest('.nav-item');
                var parentDropdown = node.closest('.dropdown');

                if (parentNavItem) {
                    parentNavItem.classList.remove('active', 'show');
                }

                if (parentDropdown) {
                    parentDropdown.classList.remove('active', 'show');
                }
            });
        };

        var clearSenciActiveState = function () {
            var senciRoot = document.getElementById('cms-plugins-senci');

            if (!senciRoot) {
                return;
            }

            senciRoot.classList.remove('active', 'show');
            senciRoot.setAttribute('aria-expanded', 'false');
            senciRoot.style.setProperty('background', '#ffffff', 'important');
            senciRoot.style.setProperty('color', '#475569', 'important');
            senciRoot.style.setProperty('border', '1px solid #d6deee', 'important');

            var senciRootItem = senciRoot.closest('.nav-item');

            if (senciRootItem) {
                senciRootItem.classList.remove('active');
            }

            var dropdown = senciRoot.nextElementSibling;

            if (!dropdown || !dropdown.classList.contains('dropdown-menu')) {
                return;
            }

            dropdown.classList.remove('show');
            dropdown.querySelectorAll('.active, .show').forEach(function (item) {
                item.classList.remove('active', 'show');
            });

            dropdown.querySelectorAll('[aria-expanded=\"true\"]').forEach(function (item) {
                item.setAttribute('aria-expanded', 'false');
            });

            clearSenciBranchActiveState();
        };

        clearSenciActiveState();
        window.setTimeout(clearSenciActiveState, 100);
        window.setTimeout(clearSenciActiveState, 400);
        window.setTimeout(clearSenciActiveState, 1200);
        window.setTimeout(clearSenciActiveState, 2500);

        var observerTarget = document.querySelector('.navbar-nav') || document.body;

        if (observerTarget && window.MutationObserver) {
            var observer = new MutationObserver(function (mutations) {
                var shouldNormalize = mutations.some(function (mutation) {
                    if (mutation.type === 'attributes') {
                        var target = mutation.target;

                        if (!(target instanceof HTMLElement)) {
                            return false;
                        }

                        return target.id.indexOf('cms-plugins-senci') === 0
                            || target.classList.contains('active')
                            || target.classList.contains('show');
                    }

                    if (mutation.type === 'childList') {
                        return Array.from(mutation.addedNodes).some(function (node) {
                            if (!(node instanceof HTMLElement)) {
                                return false;
                            }

                            if (node.id && node.id.indexOf('cms-plugins-senci') === 0) {
                                return true;
                            }

                            return !!node.querySelector('[id^=\"cms-plugins-senci\"]');
                        });
                    }

                    return false;
                });

                if (shouldNormalize) {
                    clearSenciActiveState();
                }
            });

            observer.observe(observerTarget, {
                attributes: true,
                attributeFilter: ['class', 'aria-expanded'],
                childList: true,
                subtree: true,
            });
        }
    });
</script>
