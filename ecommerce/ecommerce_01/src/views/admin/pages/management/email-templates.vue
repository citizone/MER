<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit">
          <h5>Email Templates</h5>
          <div class="list-btn">
            <ul>
              <li>
                <router-link class="btn-filters" to="/admin/email-settings"
                  ><i class="feather feather-settings"></i>
                </router-link>
              </li>
              <li>
                <div class="filter-sorting">
                  <ul>
                    <li>
                      <a href="javascript:void(0);" class="filter-sets"
                        ><img
                          src="@/assets/admin_img/icons/filter1.svg"
                          class="me-2"
                          alt="img"
                        />Filter</a
                      >
                    </li>
                    <li>
                      <span
                        ><img
                          src="@/assets/admin_img/icons/sort.svg"
                          class="me-2"
                          alt="img"
                      /></span>
                      <div class="review-sort">
                        <vue-select :options="Select" placeholder="A - Z" />
                      </div>
                    </li>
                  </ul>
                </div>
              </li>
            </ul>
          </div>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive">
              <div class="table datatable">
                <a-table :columns="columns" :data-source="data">
                  <template #bodyCell="{ column }">
                    <template v-if="column.key === 'key'">
                      <div class="table-actions d-flex">
                        <button
                          class="btn delete-table me-2"
                          type="button"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-email-template"
                        >
                          <i class="feather feather-edit"></i>
                        </button>
                        <button
                          class="btn delete-table"
                          type="button"
                          data-bs-toggle="modal"
                          data-bs-target="#delete-email-template"
                        >
                          <i class="feather feather-trash-2"></i>
                        </button>
                      </div>
                    </template>
                  </template>
                </a-table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <email-template-model></email-template-model>
</template>

<script>
const columns = [
  {
    title: "Reference ID",
    dataIndex: "id",
    sorter: {
      compare: (a, b) => {
        a = a.id.toLowerCase();
        b = b.id.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Email Title",
    dataIndex: "Email_Title",
    sorter: {
      compare: (a, b) => {
        a = a.Email_Title.toLowerCase();
        b = b.Email_Title.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Date",
    dataIndex: "Date",
    sorter: {
      compare: (a, b) => {
        a = a.Date.toLowerCase();
        b = b.Date.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Action",
    key: "key",
    sorter: true,
  },
];
const data = [
  {
    id: "1",
    Email_Title: "E-Mail Registration Confirmation",
    Date: "28 Sep 2023 16:43:20",
    Action: "",
  },
  {
    id: "2",
    Email_Title: "Email User Booked Confirmation",
    Date: "27 Sep 2023 10:43:20",
    Action: "",
  },
  {
    id: "3",
    Email_Title: "Email Provider Booked Confirmation",
    Date: "23 Sep 2023 10:43:20",
    Action: "",
  },
  {
    id: "4",
    Email_Title: "Email Booking Status",
    Date: "23 Sep 2023 10:43:20",
    Action: "",
  },
  {
    id: "5",
    Email_Title: "Email Admin Refund",
    Date: "28 Sep 2023 16:43:20",
    Action: "",
  },
  {
    id: "6",
    Email_Title: "Service Approval By Admin",
    Date: "27 Sep 2023 10:43:20",
    Action: "",
  },
  {
    id: "7",
    Email_Title: "Subscription Expires Mail",
    Date: "23 Sep 2023 10:43:20",
    Action: "",
  },
  {
    id: "8",
    Email_Title: "Email Provider Booked Confirmation",
    Date: "23 Sep 2023 10:43:20",
    Action: "",
  },
];
export default {
  data() {
    return {
      Select: ["A - Z", "Z - A"],
      columns,
      data,
    };
  },
};
</script>
