<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit">
          <h5>Email Newsletter</h5>
          <div class="list-btn">
            <ul>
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
                        <vue-select
                          :options="Emailletter"
                          id="emailletter"
                          placeholder="A - Z"
                        />
                      </div>
                    </li>
                  </ul>
                </div>
              </li>
              <li>
                <a
                  class="btn btn-primaryline"
                  data-bs-toggle="modal"
                  data-bs-target="#send-email"
                  ><i class="fa fa-envelope me-2" aria-hidden="true"></i>Send Email</a
                >
              </li>
              <li>
                <a
                  class="btn btn-primary"
                  data-bs-toggle="modal"
                  data-bs-target="#add-subscriber"
                  ><i class="fa fa-plus me-2"></i>Add Subscriber</a
                >
              </li>
            </ul>
          </div>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive">
              <div class="table datatable">
                <a-table :columns="columns" :data-source="data" >
                  <template #bodyCell="{ column, record }">
                    <template v-if="column.key === 'Email'">
                      <div class="table-namesplit">
                        <a href="javascript:void(0);" class="table-profileimage">
                          <img
                            :src="
                              require(`@/assets/admin_img/customer/${record.EmailImg}`)
                            "
                            class="me-2"
                            alt="img"
                          />
                        </a>
                        <a href="javascript:void(0);" class="table-name">
                          <span>John Smith</span>
                          <p>johnsmith@example.com</p>
                        </a>
                      </div>
                    </template>
                    <template v-if="column.key === 'key'">
                      <div class="table-actions d-flex">
                        <a
                          class="delete-table me-2"
                          href="javascript:void(0);"
                          data-bs-toggle="modal"
                          data-bs-target="#send-email"
                        >
                          <img src="@/assets/admin_img/icons/sms.svg" alt="svg" />
                        </a>
                        <a
                          class="delete-table"
                          href="javascript:void(0);"
                          data-bs-toggle="modal"
                          data-bs-target="#delete-item"
                        >
                          <img src="@/assets/admin_img/icons/delete.svg" alt="svg" />
                        </a>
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
  <email-newsletter-model></email-newsletter-model>
</template>

<script>
const columns = [
  {
    title: "#",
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
    title: "Email",
    dataIndex: "Email",
    key: "Email",
    sorter: {
      compare: (a, b) => {
        a = a.Email.toLowerCase();
        b = b.Email.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Subcribed Date",
    dataIndex: "SubcribedDate",
    sorter: {
      compare: (a, b) => {
        a = a.SubcribedDate.toLowerCase();
        b = b.SubcribedDate.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Last Activity",
    dataIndex: "LastActivity",
    sorter: {
      compare: (a, b) => {
        a = a.LastActivity.toLowerCase();
        b = b.LastActivity.toLowerCase();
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
    Email: "johnsmith@example.com",
    EmailImg: "user-01.jpg",
    Avatar: "John Smith",
    LastActivity: "07 Nov 2023",
    SubcribedDate: "03 Sep 2023",
    Action: "",
  },
  {
    id: "2",
    Email: "johnny@example.com",
    EmailImg: "user-04.jpg",
    Avatar: "Johnny",
    LastActivity: "07 Nov 2023",
    SubcribedDate: "03 Sep 2023",
    Action: "",
  },
  {
    id: "3",
    Email: "robert@example.com",
    EmailImg: "user-06.jpg",
    Avatar: "Robert",
    LastActivity: "07 Nov 2023",
    SubcribedDate: "03 Sep 2023",
    Action: "",
  },
  {
    id: "4",
    Email: "sharonda@example.com",
    EmailImg: "user-09.jpg",
    Avatar: "Sharonda",
    LastActivity: "17 Nov 2023",
    SubcribedDate: "15 Sep 2023",
    Action: "",
  },
  {
    id: "5",
    Email: "johnsmith@example.com",
    EmailImg: "user-01.jpg",
    Avatar: "John Smith",
    LastActivity: "27 Nov 2023",
    SubcribedDate: "23 Sep 2023",
    Action: "",
  },
];
export default {
  data() {
    return {
      Emailletter: ["A - Z", "Z - A"],
      columns,
      data,
    };
  },
};
</script>
