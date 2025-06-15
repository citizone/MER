<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit">
          <h5>Offers</h5>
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
            </ul>
          </div>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive">
              <a-table :columns="columns" :data-source="data" >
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
                      <button
                        class="btn delete-table me-2"
                        type="button"
                        data-bs-toggle="modal"
                        data-bs-target="#edit-offer"
                      >
                        <i class="feather feather-edit"></i>
                      </button>
                      <button
                        class="btn delete-table"
                        type="button"
                        data-bs-toggle="modal"
                        data-bs-target="#delete-offer"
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
  <service-offers-model></service-offers-model>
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
    title: "Offer",
    dataIndex: "Offer",
    sorter: {
      compare: (a, b) => {
        a = a.Offer.toLowerCase();
        b = b.Offer.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Offer Price",
    dataIndex: "OfferPrice",
    key: "OfferPrice",
    sorter: {
      compare: (a, b) => {
        a = a.OfferPrice.toLowerCase();
        b = b.OfferPrice.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Date",
    dataIndex: "Date",
    key: "Date",
    sorter: {
      compare: (a, b) => {
        a = a.Date.toLowerCase();
        b = b.Date.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "End Date",
    dataIndex: "EndDate",
    key: "EndDate",
    sorter: {
      compare: (a, b) => {
        a = a.EndDate.toLowerCase();
        b = b.EndDate.toLowerCase();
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
    OfferPrice: "$20",
    Offer: "25%",
    Date: "28 Sep 2023",
    EndDate: "28 Sep 2023",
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
    OfferPrice: "$5",
    Offer: "10%",
    Date: "28 Sep 2023",
    EndDate: "28 Sep 2023",
    Amount: "$50",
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
    OfferPrice: "$5",
    Offer: "10%",
    Date: "28 Sep 2023",
    EndDate: "28 Sep 2023",
    Amount: "$50",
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
    OfferPrice: "$15",
    Offer: "20%",
    Date: "28 Sep 2023",
    EndDate: "28 Sep 2023",
    Amount: "$150",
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
    OfferPrice: "$15",
    Offer: "50%",
    Date: "28 Sep 2023",
    EndDate: "28 Sep 2023",
    Amount: "$250",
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
    OfferPrice: "$5",
    Offer: "10%",
    Date: "28 Sep 2023",
    EndDate: "28 Sep 2023",
    Amount: "$50",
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
    OfferPrice: "$5",
    Offer: "10%",
    Date: "28 Sep 2023",
    EndDate: "28 Sep 2023",
    Amount: "$50",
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
    OfferPrice: "$15",
    Offer: "20%",
    Date: "28 Sep 2023",
    EndDate: "28 Sep 2023",
    Amount: "$150",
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
