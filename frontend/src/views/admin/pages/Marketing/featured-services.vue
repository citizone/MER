<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit">
          <h5>Featured Services</h5>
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
                  class="btn btn-primary"
                  data-bs-toggle="modal"
                  data-bs-target="#add-features"
                  ><i class="fa fa-plus me-2"></i>Add Feature Service</a
                >
              </li>
            </ul>
          </div>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive">
              <a-table :columns="columns" :data-source="data">
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'Service'">
                    <a href="javascript:void(0);" class="table-imgname">
                      <img
                        :src="require(`@/assets/admin_img/services/${record.Service}`)"
                        class="me-2"
                        alt="img"
                      />
                      <span>{{ record.ServiceName }}</span>
                    </a>
                  </template>
                  <template v-else-if="column.key === 'ServiceStatus'">
                    <h6 class="badge-active">{{ record.ServiceStatus }}</h6>
                  </template>
                  <template v-else-if="column.key === 'ProviderName'">
                    <div>
                      <div class="table-namesplit">
                        <a href="javascript:void(0);" class="table-profileimage">
                          <img
                            :src="
                              require(`@/assets/admin_img/customer/${record.ProviderImg}`)
                            "
                            class="me-2"
                            alt="img"
                          />
                        </a>
                        <a href="javascript:void(0);" class="table-name">
                          <span>{{ record.ProviderName }}</span>
                          <p>{{ record.Email }}</p>
                        </a>
                      </div>
                    </div>
                  </template>
                  <template v-else-if="column.key === 'Status'">
                    <div>
                      <h6 class="badge-active">{{ record.Status }}</h6>
                    </div>
                  </template>
                  <template v-else-if="column.key === 'action'">
                    <div class="table-actions d-flex">
                      <a class="delete-table me-2" href="javascript:;">
                        <img src="@/assets/admin_img/icons/eye.svg" alt="svg" />
                      </a>
                      <a
                        class="delete-table me-2"
                        href="javascript:void(0);"
                        data-bs-toggle="modal"
                        data-bs-target="#edit-features"
                      >
                        <img src="@/assets/admin_img/icons/edit.svg" alt="svg" />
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
  <featured-service-model></featured-service-model>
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
    title: "Service",
    dataIndex: "Service",
    key: "Service",
    sorter: {
      compare: (a, b) => {
        a = a.Service.toLowerCase();
        b = b.Service.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },

  {
    title: "Service Status",
    dataIndex: "ServiceStatus",
    key: "ServiceStatus",
    sorter: {
      compare: (a, b) => {
        a = a.ServiceStatus.toLowerCase();
        b = b.ServiceStatus.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Category",
    dataIndex: "Category",
    sorter: {
      compare: (a, b) => {
        a = a.Category.toLowerCase();
        b = b.Category.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Amount",
    dataIndex: "Amount",
    sorter: {
      compare: (a, b) => {
        a = a.Amount.toLowerCase();
        b = b.Amount.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Provider Name",
    dataIndex: "ProviderName",
    key: "ProviderName",
    sorter: {
      compare: (a, b) => {
        a = a.ProviderName.toLowerCase();
        b = b.ProviderName.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Status",
    dataIndex: "Status",
    key: "Status",
    sorter: {
      compare: (a, b) => {
        a = a.Status.toLowerCase();
        b = b.Status.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Action",
    key: "action",
    sorter: true,
  },
];
const data = [
  {
    id: "1",
    Email: "johnsmith@example.com",
    ProviderImg: "user-01.jpg",
    ProviderName: "John Smith",
    LastActivity: "07 Nov 2023",
    SubcribedDate: "03 Sep 2023",
    Action: "",
    Service: "service-03.jpg",
    ServiceName: "Computer Repair",
    ServiceStatus: "Active",
    Status: "Active",
    Category: "Computer",
    Amount: "$80",
  },
  {
    id: "2",
    Email: "johnny@example.com",
    ProviderImg: "user-04.jpg",
    ProviderName: "Johnny",
    LastActivity: "07 Nov 2023",
    SubcribedDate: "03 Sep 2023",
    Action: "",
    Service: "service-02.jpg",
    ServiceName: "Car Repair Services",
    ServiceStatus: "Active",
    Status: "Active",
    Category: "Computer",
    Amount: "$80",
  },
  {
    id: "3",
    Email: "robert@example.com",
    ProviderImg: "user-06.jpg",
    ProviderName: "Robert",
    LastActivity: "07 Nov 2023",
    SubcribedDate: "03 Sep 2023",
    Action: "",
    Service: "service-04.jpg",
    ServiceName: "Steam Car Washr",
    ServiceStatus: "Active",
    Status: "Active",
    Category: "Computer",
    Amount: "$80",
  },
  {
    id: "4",
    Email: "sharonda@example.com",
    ProviderImg: "user-09.jpg",
    ProviderName: "Sharonda",
    LastActivity: "17 Nov 2023",
    SubcribedDate: "15 Sep 2023",
    Action: "",
    Service: "service-09.jpg",
    ServiceName: "House Cleaning",
    ServiceStatus: "Active",
    Status: "Active",
    Category: "Computer",
    Amount: "$80",
  },
  {
    id: "5",
    Email: "johnsmith@example.com",
    ProviderImg: "user-01.jpg",
    ProviderName: "John Smith",
    LastActivity: "27 Nov 2023",
    SubcribedDate: "23 Sep 2023",
    Action: "",
    Service: "service-03.jpg",
    ServiceName: "Computer Repair",
    ServiceStatus: "Active",
    Status: "Active",
    Category: "Computer",
    Amount: "$80",
  },
  {
    id: "6",
    Email: "johnsmith@example.com",
    ProviderImg: "user-01.jpg",
    ProviderName: "Johnny",
    LastActivity: "27 Nov 2023",
    SubcribedDate: "23 Sep 2023",
    Action: "",
    Service: "service-02.jpg",
    ServiceName: "Car Repair Services",
    ServiceStatus: "Active",
    Status: "Active",
    Category: "Computer",
    Amount: "$80",
  },
  {
    id: "7",
    Email: "johnsmith@example.com",
    ProviderImg: "user-01.jpg",
    ProviderName: "Robert",
    LastActivity: "27 Nov 2023",
    SubcribedDate: "23 Sep 2023",
    Action: "",
    Service: "service-04.jpg",
    ServiceName: "Steam Car Wash",
    ServiceStatus: "Active",
    Status: "Active",
    Category: "Computer",
    Amount: "$80",
  },
  {
    id: "8",
    Email: "johnsmith@example.com",
    ProviderImg: "user-01.jpg",
    ProviderName: "Sharonda",
    LastActivity: "27 Nov 2023",
    SubcribedDate: "23 Sep 2023",
    Action: "",
    Service: "service-09.jpg",
    ServiceName: "House Cleaning",
    ServiceStatus: "Active",
    Status: "Active",
    Category: "Computer",
    Amount: "$80",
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
