<?php

namespace Botble\Mer\Http\Controllers\API;

use Botble\Base\Http\Controllers\BaseController;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class ApiCoreCrmController extends BaseController
{
    protected string $connection = 'perfex_crm';

    protected function checkConnection(): bool
    {
        return false;
    }

    /**
     * Thống kê tổng quan Core CRM
     */
    public function stats(): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.cannot_connect_core_crm'),
                'data' => [
                    'connected' => false,
                    'clients' => 0,
                    'leads' => 0,
                    'projects' => 0,
                    'tasks' => 0,
                    'tickets' => 0,
                    'staff' => 0,
                    'invoices' => 0,
                ],
            ], 200);
        }

        $db = DB::connection($this->connection);

        $clients = Schema::connection($this->connection)->hasTable('tblclients') ? $db->table('tblclients')->count() : 0;
        $leads = Schema::connection($this->connection)->hasTable('tblleads') ? $db->table('tblleads')->count() : 0;
        $projects = Schema::connection($this->connection)->hasTable('tblprojects') ? $db->table('tblprojects')->count() : 0;
        $tasks = Schema::connection($this->connection)->hasTable('tbltasks') ? $db->table('tbltasks')->count() : 0;
        $tickets = Schema::connection($this->connection)->hasTable('tbltickets') ? $db->table('tbltickets')->count() : 0;
        $staff = Schema::connection($this->connection)->hasTable('tblstaff') ? $db->table('tblstaff')->count() : 0;
        $invoices = Schema::connection($this->connection)->hasTable('tblinvoices') ? $db->table('tblinvoices')->count() : 0;

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.get_crm_stats_success'),
            'data' => [
                'connected' => true,
                'clients' => $clients,
                'leads' => $leads,
                'projects' => $projects,
                'tasks' => $tasks,
                'tickets' => $tickets,
                'staff' => $staff,
                'invoices' => $invoices,
            ],
        ]);
    }

    // ── 1. CLIENTS (KHÁCH HÀNG CRM) ──────────────────────────────────────────

    public function getClients(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('tblclients');

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('company', 'like', "%{$search}%")
                  ->orWhere('phonenumber', 'like', "%{$search}%")
                  ->orWhere('vat', 'like', "%{$search}%");
            });
        }

        if ($request->has('active')) {
            $query->where('active', (int) $request->input('active'));
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $clients = $query->orderByDesc('userid')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $clients]);
    }

    public function createClient(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $request->validate(['company' => 'required|string|max:191']);

        $data = [
            'company' => $request->input('company'),
            'vat' => $request->input('vat', ''),
            'phonenumber' => $request->input('phonenumber', ''),
            'country' => (int) $request->input('country', 0),
            'city' => $request->input('city', ''),
            'zip' => $request->input('zip', ''),
            'state' => $request->input('state', ''),
            'address' => $request->input('address', ''),
            'website' => $request->input('website', ''),
            'datecreated' => now()->format('Y-m-d H:i:s'),
            'active' => (int) $request->input('active', 1),
        ];

        $id = DB::connection($this->connection)->table('tblclients')->insertGetId($data);

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.create_crm_customer_success'),
            'data' => array_merge(['userid' => $id], $data),
        ], 201);
    }

    public function getClient(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $client = DB::connection($this->connection)->table('tblclients')->where('userid', $id)->first();
        if (!$client) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_customer_not_found')], 404);
        }

        $contacts = DB::connection($this->connection)->table('tblcontacts')->where('userid', $id)->get();

        return response()->json([
            'error' => false,
            'data' => [
                'client' => $client,
                'contacts' => $contacts,
            ],
        ]);
    }

    public function updateClient(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $exists = DB::connection($this->connection)->table('tblclients')->where('userid', $id)->exists();
        if (!$exists) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_customer_not_found')], 404);
        }

        $allowed = ['company', 'vat', 'phonenumber', 'country', 'city', 'zip', 'state', 'address', 'website', 'active'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (!empty($update)) {
            DB::connection($this->connection)->table('tblclients')->where('userid', $id)->update($update);
        }

        $client = DB::connection($this->connection)->table('tblclients')->where('userid', $id)->first();

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.update_crm_customer_success'), 'data' => $client]);
    }

    public function deleteClient(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        DB::connection($this->connection)->table('tblclients')->where('userid', $id)->delete();
        DB::connection($this->connection)->table('tblcontacts')->where('userid', $id)->delete();

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_crm_customer_success')]);
    }

    // ── 2. LEADS (KHÁCH HÀNG TIỀM NĂNG) ──────────────────────────────────────

    public function getLeads(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('tblleads');

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('phonenumber', 'like', "%{$search}%");
            });
        }

        if ($status = $request->input('status')) {
            $query->where('status', (int) $status);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $leads = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $leads]);
    }

    public function createLead(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $request->validate(['name' => 'required|string|max:191']);

        $data = [
            'name' => $request->input('name'),
            'title' => $request->input('title', ''),
            'company' => $request->input('company', ''),
            'description' => $request->input('description', ''),
            'country' => (int) $request->input('country', 0),
            'zip' => $request->input('zip', ''),
            'city' => $request->input('city', ''),
            'state' => $request->input('state', ''),
            'address' => $request->input('address', ''),
            'assigned' => (int) $request->input('assigned', 0),
            'dateadded' => now()->format('Y-m-d H:i:s'),
            'status' => (int) $request->input('status', 1),
            'source' => (int) $request->input('source', 1),
            'email' => $request->input('email', ''),
            'phonenumber' => $request->input('phonenumber', ''),
        ];

        $id = DB::connection($this->connection)->table('tblleads')->insertGetId($data);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.create_crm_lead_success'), 'data' => array_merge(['id' => $id], $data)], 201);
    }

    public function getLead(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $lead = DB::connection($this->connection)->table('tblleads')->where('id', $id)->first();
        if (!$lead) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_lead_not_found')], 404);
        }

        return response()->json(['error' => false, 'data' => $lead]);
    }

    public function updateLead(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $allowed = ['name', 'title', 'company', 'description', 'country', 'zip', 'city', 'state', 'address', 'assigned', 'status', 'source', 'email', 'phonenumber'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (!empty($update)) {
            DB::connection($this->connection)->table('tblleads')->where('id', $id)->update($update);
        }

        $lead = DB::connection($this->connection)->table('tblleads')->where('id', $id)->first();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.update_crm_lead_success'), 'data' => $lead]);
    }

    public function deleteLead(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        DB::connection($this->connection)->table('tblleads')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_crm_lead_success')]);
    }

    // ── 3. PROJECTS (DỰ ÁN CRM) ──────────────────────────────────────────────

    public function getProjects(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('tblprojects');

        if ($clientId = $request->input('client_id')) {
            $query->where('clientid', (int) $clientId);
        }

        if ($status = $request->input('status')) {
            $query->where('status', (int) $status);
        }

        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $projects = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $projects]);
    }

    public function createProject(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $request->validate(['name' => 'required|string|max:191']);

        $data = [
            'name' => $request->input('name'),
            'description' => $request->input('description', ''),
            'status' => (int) $request->input('status', 1),
            'clientid' => (int) $request->input('client_id', 0),
            'billing_type' => (int) $request->input('billing_type', 1),
            'start_date' => $request->input('start_date', now()->format('Y-m-d')),
            'deadline' => $request->input('deadline', null),
            'project_created' => now()->format('Y-m-d'),
            'progress' => (int) $request->input('progress', 0),
        ];

        $id = DB::connection($this->connection)->table('tblprojects')->insertGetId($data);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.create_crm_project_success'), 'data' => array_merge(['id' => $id], $data)], 201);
    }

    public function getProject(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $project = DB::connection($this->connection)->table('tblprojects')->where('id', $id)->first();
        if (!$project) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_project_not_found')], 404);
        }

        $tasks = DB::connection($this->connection)->table('tbltasks')->where('rel_type', 'project')->where('rel_id', $id)->get();

        return response()->json(['error' => false, 'data' => ['project' => $project, 'tasks' => $tasks]]);
    }

    public function updateProject(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $allowed = ['name', 'description', 'status', 'clientid', 'billing_type', 'start_date', 'deadline', 'progress'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (!empty($update)) {
            DB::connection($this->connection)->table('tblprojects')->where('id', $id)->update($update);
        }

        $project = DB::connection($this->connection)->table('tblprojects')->where('id', $id)->first();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.update_crm_project_success'), 'data' => $project]);
    }

    public function deleteProject(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        DB::connection($this->connection)->table('tblprojects')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_crm_project_success')]);
    }

    // ── 4. TASKS (CÔNG VIỆC) ─────────────────────────────────────────────────

    public function getTasks(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('tbltasks');

        if ($relType = $request->input('rel_type')) {
            $query->where('rel_type', $relType);
        }
        if ($relId = $request->input('rel_id')) {
            $query->where('rel_id', (int) $relId);
        }
        if ($priority = $request->input('priority')) {
            $query->where('priority', (int) $priority);
        }
        if ($status = $request->input('status')) {
            $query->where('status', (int) $status);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $tasks = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $tasks]);
    }

    public function createTask(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $request->validate(['name' => 'required|string|max:191']);

        $data = [
            'name' => $request->input('name'),
            'description' => $request->input('description', ''),
            'priority' => (int) $request->input('priority', 2),
            'dateadded' => now()->format('Y-m-d H:i:s'),
            'startdate' => $request->input('startdate', now()->format('Y-m-d')),
            'duedate' => $request->input('duedate', null),
            'status' => (int) $request->input('status', 1),
            'rel_id' => (int) $request->input('rel_id', 0),
            'rel_type' => $request->input('rel_type', 'project'),
        ];

        $id = DB::connection($this->connection)->table('tbltasks')->insertGetId($data);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.create_crm_task_success'), 'data' => array_merge(['id' => $id], $data)], 201);
    }

    public function getTask(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $task = DB::connection($this->connection)->table('tbltasks')->where('id', $id)->first();
        if (!$task) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_task_not_found')], 404);
        }

        return response()->json(['error' => false, 'data' => $task]);
    }

    public function updateTask(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $allowed = ['name', 'description', 'priority', 'startdate', 'duedate', 'status', 'rel_id', 'rel_type'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (!empty($update)) {
            DB::connection($this->connection)->table('tbltasks')->where('id', $id)->update($update);
        }

        $task = DB::connection($this->connection)->table('tbltasks')->where('id', $id)->first();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.update_crm_task_success'), 'data' => $task]);
    }

    public function deleteTask(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        DB::connection($this->connection)->table('tbltasks')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_crm_task_success')]);
    }

    // ── 5. TICKETS (HỖ TRỢ KỸ THUẬT) ─────────────────────────────────────────

    public function getTickets(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('tbltickets');

        if ($status = $request->input('status')) {
            $query->where('status', (int) $status);
        }
        if ($department = $request->input('department')) {
            $query->where('department', (int) $department);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $tickets = $query->orderByDesc('ticketid')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $tickets]);
    }

    public function createTicket(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $request->validate(['subject' => 'required|string|max:191']);

        $data = [
            'department' => (int) $request->input('department', 1),
            'priority' => (int) $request->input('priority', 1),
            'status' => (int) $request->input('status', 1),
            'service' => (int) $request->input('service', 0),
            'userid' => (int) $request->input('user_id', 0),
            'name' => $request->input('name', ''),
            'email' => $request->input('email', ''),
            'subject' => $request->input('subject'),
            'message' => $request->input('message', ''),
            'date' => now()->format('Y-m-d H:i:s'),
        ];

        $id = DB::connection($this->connection)->table('tbltickets')->insertGetId($data);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.create_crm_ticket_success'), 'data' => array_merge(['ticketid' => $id], $data)], 201);
    }

    public function getTicket(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $ticket = DB::connection($this->connection)->table('tbltickets')->where('ticketid', $id)->first();
        if (!$ticket) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_ticket_not_found')], 404);
        }

        $replies = DB::connection($this->connection)->table('tblticket_replies')->where('ticketid', $id)->orderBy('date')->get();

        return response()->json(['error' => false, 'data' => ['ticket' => $ticket, 'replies' => $replies]]);
    }

    public function updateTicket(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $allowed = ['status', 'priority', 'department', 'assigned'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (!empty($update)) {
            DB::connection($this->connection)->table('tbltickets')->where('ticketid', $id)->update($update);
        }

        $ticket = DB::connection($this->connection)->table('tbltickets')->where('ticketid', $id)->first();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.update_crm_ticket_success'), 'data' => $ticket]);
    }

    public function deleteTicket(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        DB::connection($this->connection)->table('tbltickets')->where('ticketid', $id)->delete();
        DB::connection($this->connection)->table('tblticket_replies')->where('ticketid', $id)->delete();

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_crm_ticket_success')]);
    }

    // ── 6. STAFF (NHÂN SỰ CRM) ───────────────────────────────────────────────

    public function getStaff(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('tblstaff')
            ->select('staffid', 'email', 'firstname', 'lastname', 'phonenumber', 'active', 'last_login', 'datecreated');

        if ($request->has('active')) {
            $query->where('active', (int) $request->input('active'));
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $staff = $query->orderByDesc('staffid')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $staff]);
    }

    // ── 7. KNOWLEDGE BASE (KHO TRI THỨC) ─────────────────────────────────────

    public function getKnowledgebaseGroups(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('tblknowledgebase_groups')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_knowledge_not_ready'), 'data' => []]);
        }

        $groups = DB::connection($this->connection)->table('tblknowledgebase_groups')->orderBy('group_order')->get();
        return response()->json(['error' => false, 'data' => $groups]);
    }

    public function getKnowledgebaseArticles(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('tblknowledgebase')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_articles_not_ready'), 'data' => []]);
        }

        $query = DB::connection($this->connection)->table('tblknowledgebase');
        if ($groupId = $request->input('group_id')) {
            $query->where('articlegroup', (int) $groupId);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $articles = $query->orderByDesc('articleid')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $articles]);
    }

    public function createKnowledgebaseArticle(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $request->validate(['subject' => 'required|string|max:191']);

        $slug = Str::slug($request->input('subject'));
        $data = [
            'articlegroup' => (int) $request->input('group_id', 1),
            'subject' => $request->input('subject'),
            'description' => $request->input('description', ''),
            'slug' => $slug,
            'active' => (int) $request->input('active', 1),
            'datecreated' => now()->format('Y-m-d H:i:s'),
        ];

        $id = DB::connection($this->connection)->table('tblknowledgebase')->insertGetId($data);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.create_crm_article_success'), 'data' => array_merge(['articleid' => $id], $data)], 201);
    }

    public function getKnowledgebaseArticle(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $article = DB::connection($this->connection)->table('tblknowledgebase')->where('articleid', $id)->first();
        if (!$article) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_article_not_found')], 404);
        }

        return response()->json(['error' => false, 'data' => $article]);
    }

    public function updateKnowledgebaseArticle(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        $allowed = ['articlegroup', 'subject', 'description', 'active'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (isset($update['subject'])) {
            $update['slug'] = Str::slug($update['subject']);
        }

        if (!empty($update)) {
            DB::connection($this->connection)->table('tblknowledgebase')->where('articleid', $id)->update($update);
        }

        $article = DB::connection($this->connection)->table('tblknowledgebase')->where('articleid', $id)->first();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.update_news_post_success'), 'data' => $article]);
    }

    public function deleteKnowledgebaseArticle(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_connection_error')], 500);
        }

        DB::connection($this->connection)->table('tblknowledgebase')->where('articleid', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_crm_article_success')]);
    }

    // ── 8. INVOICES & CONTRACTS CRM ──────────────────────────────────────────

    public function getInvoices(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('tblinvoices')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_invoices_not_ready'), 'data' => []]);
        }

        $query = DB::connection($this->connection)->table('tblinvoices');
        if ($clientId = $request->input('client_id')) {
            $query->where('clientid', (int) $clientId);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $invoices = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $invoices]);
    }

    public function getContracts(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('tblcontracts')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.crm_contracts_not_ready'), 'data' => []]);
        }

        $query = DB::connection($this->connection)->table('tblcontracts');
        if ($clientId = $request->input('client_id')) {
            $query->where('client', (int) $clientId);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $contracts = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $contracts]);
    }
}
