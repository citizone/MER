<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Contact\Enums\ContactStatusEnum;
use Botble\Contact\Models\Contact;
use Botble\Mer\Tables\MerContactTable;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Pagination\LengthAwarePaginator;
use Throwable;

class MerContactController extends BaseController
{
    public function index(Request $request)
    {
        $this->pageTitle('MER: Contact Submissions');

        if (! $this->hasContactPlugin()) {
            return $this->renderUnavailableView($request);
        }

        /** @var MerContactTable $table */
        $table = app(MerContactTable::class);

        $total = $this->safeCount(static fn (): int => (int) Contact::query()->count());
        $unread = $this->safeCount(
            static fn (): int => (int) Contact::query()->where('status', ContactStatusEnum::UNREAD)->count()
        );
        $read = $this->safeCount(
            static fn (): int => (int) Contact::query()->where('status', ContactStatusEnum::READ)->count()
        );
        $createdInSevenDays = $this->safeCount(
            static fn (): int => (int) Contact::query()->where('created_at', '>=', now()->subDays(7))->count()
        );

        return $table->renderProfessional([
            'title' => 'Contact Submissions',
            'subtitle' => 'Track inbound contact requests with a clean workflow for triage, response status, and operator actions.',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Customers & Contact'],
                ['label' => 'Contact submissions'],
            ],
            'stats' => [
                [
                    'label' => 'Total submissions',
                    'value' => number_format($total),
                    'icon' => 'ti ti-mail-opened',
                    'tone' => 'primary',
                ],
                [
                    'label' => 'Unread',
                    'value' => number_format($unread),
                    'icon' => 'ti ti-mail',
                    'tone' => 'warning',
                ],
                [
                    'label' => 'Read',
                    'value' => number_format($read),
                    'icon' => 'ti ti-mail-check',
                    'tone' => 'success',
                ],
                [
                    'label' => 'Created in 7 days',
                    'value' => number_format($createdInSevenDays),
                    'icon' => 'ti ti-calendar-event',
                    'tone' => 'info',
                ],
            ],
            'filter_title' => 'Submission filters',
            'filter_hint' => 'Use table search and filters to prioritize unread requests, then open each row for full message handling.',
            'toolbar_note' => 'Contact queue workspace: review, update status, and keep communication records auditable.',
            'filter_tags' => [
                'Search by name, email, phone, subject, message',
                'Status: unread / read',
                'Per page + column visibility',
            ],
        ]);
    }

    public function create(): View|RedirectResponse
    {
        $this->pageTitle('MER: Create Contact');

        if (! $this->hasContactPlugin()) {
            return redirect()
                ->route('mer.contact.index')
                ->with('warning_msg', 'Contact module is disabled. This action is unavailable.');
        }

        $contact = new Contact([
            'status' => ContactStatusEnum::UNREAD,
        ]);

        return view('plugins/mer::contacts.create', [
            'contact' => $contact,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        if (! $this->hasContactPlugin()) {
            return redirect()
                ->route('mer.contact.index')
                ->with('warning_msg', 'Contact module is disabled. This action is unavailable.');
        }

        $validated = $request->validate($this->contactValidationRules());

        $contact = Contact::query()->create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'address' => $validated['address'] ?? null,
            'subject' => $validated['subject'] ?? null,
            'content' => $validated['content'] ?? null,
            'status' => $validated['status'] ?? ContactStatusEnum::UNREAD,
        ]);

        if ($request->input('submit') === 'save_exit') {
            return redirect()
                ->route('mer.contact.index')
                ->with('success_msg', 'Contact created successfully.');
        }

        return redirect()
            ->route('mer.contact.edit', $contact->getKey())
            ->with('success_msg', 'Contact created successfully.');
    }

    public function show(int $contact): View|RedirectResponse
    {
        $this->pageTitle('MER: View Contact');

        $record = $this->resolveContact($contact);
        if (! $record) {
            return redirect()
                ->route('mer.contact.index')
                ->with('warning_msg', 'Contact module is disabled or contact was not found.');
        }

        return view('plugins/mer::contacts.show', [
            'contact' => $record,
        ]);
    }

    public function edit(int $contact): View|RedirectResponse
    {
        $this->pageTitle('MER: Edit Contact');

        $record = $this->resolveContact($contact);
        if (! $record) {
            return redirect()
                ->route('mer.contact.index')
                ->with('warning_msg', 'Contact module is disabled or contact was not found.');
        }

        return view('plugins/mer::contacts.edit', [
            'contact' => $record,
        ]);
    }

    public function update(int $contact, Request $request): RedirectResponse
    {
        if (! $this->hasContactPlugin()) {
            return redirect()
                ->route('mer.contact.index')
                ->with('warning_msg', 'Contact module is disabled. This action is unavailable.');
        }

        $record = $this->resolveContact($contact);
        if (! $record) {
            return redirect()
                ->route('mer.contact.index')
                ->with('error_msg', 'Contact not found.');
        }

        $validated = $request->validate($this->contactValidationRules());

        $record->update([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'address' => $validated['address'] ?? null,
            'subject' => $validated['subject'] ?? null,
            'content' => $validated['content'] ?? null,
            'status' => $validated['status'] ?? $record->status,
        ]);

        if ($request->input('submit') === 'save_exit') {
            return redirect()
                ->route('mer.contact.index')
                ->with('success_msg', 'Contact updated successfully.');
        }

        return redirect()
            ->route('mer.contact.edit', $record->getKey())
            ->with('success_msg', 'Contact updated successfully.');
    }

    public function destroy(int $contact): RedirectResponse
    {
        $record = $this->resolveContact($contact);
        if (! $record) {
            return redirect()
                ->route('mer.contact.index')
                ->with('warning_msg', 'Contact module is disabled or contact was not found.');
        }

        $record->delete();

        return redirect()
            ->route('mer.contact.index')
            ->with('success_msg', 'Contact deleted successfully.');
    }

    protected function hasContactPlugin(): bool
    {
        return class_exists(Contact::class) && class_exists(ContactStatusEnum::class);
    }

    protected function safeCount(callable $resolver): int
    {
        try {
            return (int) $resolver();
        } catch (Throwable) {
            return 0;
        }
    }

    protected function resolveContact(int $id)
    {
        if (! $this->hasContactPlugin()) {
            return null;
        }

        try {
            return Contact::query()->find($id);
        } catch (Throwable) {
            return null;
        }
    }

    protected function renderUnavailableView(Request $request): View
    {
        $contacts = new LengthAwarePaginator(
            [],
            0,
            20,
            max(1, (int) $request->input('page', 1)),
            [
                'path' => $request->url(),
                'query' => $request->query(),
            ]
        );

        return view('plugins/mer::contact', [
            'contacts' => $contacts,
            'keyword' => '',
            'status' => '',
            'statusOptions' => [],
        ]);
    }

    protected function contactValidationRules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:50'],
            'address' => ['nullable', 'string', 'max:500'],
            'subject' => ['nullable', 'string', 'max:255'],
            'content' => ['nullable', 'string', 'max:5000'],
            'status' => ['nullable', 'in:' . implode(',', $this->contactStatusValues())],
        ];
    }

    protected function contactStatusValues(): array
    {
        if (class_exists(ContactStatusEnum::class) && method_exists(ContactStatusEnum::class, 'values')) {
            try {
                $values = ContactStatusEnum::values();

                if (is_array($values) && $values !== []) {
                    return array_values(array_filter(array_map('strval', $values)));
                }
            } catch (Throwable) {
            }
        }

        return ['unread', 'read'];
    }
}
