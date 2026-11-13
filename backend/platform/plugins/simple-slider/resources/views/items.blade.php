@include('core/table::simple-table')

@push('footer')
    <x-core::modal id="simple-slider-item-modal">
        <x-core::loading />

        <x-slot:footer>
            <x-core::button data-bs-dismiss="modal">
                {{ trans('core/base::forms.cancel') }}
            </x-core::button>

            <x-core::button
                type="submit"
                color="primary"
            >
                {{ trans('core/base::forms.save_and_continue') }}
            </x-core::button>
        </x-slot:footer>
    </x-core::modal>

    <x-core::modal.action
        type="danger"
        class="single-action-confirm-modal"
        title="''"
        description="''"
        submit-button-label=""
        :submit-button-attrs="['class' => 'confirm-trigger-single-action-button']"
    />

    <script>
        $(function () {
            let lastSliderItemUrl = null;
            let lastSliderItemTime = 0;

            function fetchSliderItemModal(url) {
                if (!url || typeof url !== 'string' || url === '#' || url.startsWith('javascript:')) {
                    return;
                }

                const now = Date.now();
                if (lastSliderItemUrl === url && (now - lastSliderItemTime) < 800) {
                    return;
                }
                lastSliderItemUrl = url;
                lastSliderItemTime = now;

                const modal = $('#simple-slider-item-modal');
                modal.find('.modal-header .modal-title').text('');
                modal.find('.modal-body').html('<div class="loading-spinner"></div>');

                if (typeof $httpClient !== 'undefined') {
                    $httpClient
                        .make()
                        .withLoading(modal.find('.modal-content'))
                        .get(url)
                        .then(function (response) {
                            const data = response.data;
                            modal.find('.modal-header .modal-title').text(data.data.title);
                            modal.find('.modal-body').html(data.data.content);

                            if (window.Botble) {
                                Botble.initMediaIntegrate();
                                Botble.initResources();
                            }
                        })
                        .catch(function (error) {
                            if (window.Botble) {
                                Botble.handleError(error);
                            }
                        });
                }
            }

            $(document).off('click.sliderItemModal').on('click.sliderItemModal', '[data-bs-target="#simple-slider-item-modal"], [data-target="#simple-slider-item-modal"], .btn-trigger-simple-slider-item', function () {
                const $this = $(this);
                const url = $this.attr('href') || $this.data('url') || $this.attr('data-url') || $this.data('href') || $this.closest('a').attr('href') || $this.prop('href');
                if (url) {
                    fetchSliderItemModal(url);
                }
            });

            $('#simple-slider-item-modal').off('show.bs.modal.sliderItemModal').on('show.bs.modal.sliderItemModal', function (e) {
                const trigger = e.relatedTarget || (e.originalEvent && e.originalEvent.relatedTarget) || document.activeElement;
                if (trigger) {
                    const $trig = $(trigger);
                    const url = $trig.attr('href') || $trig.data('url') || $trig.attr('data-url') || $trig.data('href') || $trig.closest('a').attr('href') || $trig.prop('href');
                    if (url) {
                        fetchSliderItemModal(url);
                    }
                }
            });

            $(document).off('click.sliderItemSubmit').on('click.sliderItemSubmit', '#simple-slider-item-modal button[type="submit"]', function (e) {
                e.preventDefault();
                const button = $(this);
                const modal = button.closest('.modal');
                const form = modal.find('form');

                if (!form.length) {
                    return;
                }

                const actionUrl = form.prop('action') || form.attr('action');
                if (!actionUrl) {
                    return;
                }

                if (typeof $httpClient !== 'undefined') {
                    $httpClient
                        .make()
                        .withLoading(form)
                        .withButtonLoading(button)
                        .post(actionUrl, form.serialize())
                        .then(function (response) {
                            if (window.Botble) {
                                Botble.showSuccess(response.data.message);
                            }
                            modal.modal('hide');
                            const table = $('#botble-simple-slider-tables-simple-slider-item-table');
                            if (table.length && $.fn.DataTable && $.fn.DataTable.isDataTable(table)) {
                                table.DataTable().draw();
                            }
                        })
                        .catch(function (error) {
                            if (window.Botble) {
                                Botble.handleError(error);
                            }
                        });
                }
            });
        });
    </script>
@endpush
