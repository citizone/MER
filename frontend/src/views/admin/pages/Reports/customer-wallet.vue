<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>
    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit">
          <h5>Customer Wallet</h5>
          <div class="list-btn">
            <ul>
              <li>
                <a class="btn-downloads down-pdf" href="javascript:;"
                  ><img src="@/assets/admin_img/icons/pdf-icon.svg" alt="img" /> Download
                  as PDF</a
                >
              </li>
              <li>
                <a class="btn-downloads down-excel" href="javascript:;"
                  ><img src="@/assets/admin_img/icons/excel-icon.svg" alt="img" />Download
                  as Excel
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div class="row">
          <div class="col-md-12 col-lg-12">
            <!-- Chart -->
            <div class="card card-chart-blk">
              <div class="card-head-blk">
                <div class="row align-items-center">
                  <div class="col-xl-6 col-md-6">
                    <div class="card-table-head">
                      <h4>Customer Wallet report</h4>
                      <ul>
                        <li><span class="earning-black"></span>Deposit</li>
                        <li><span class="earning-pink"></span>Paid</li>
                      </ul>
                    </div>
                  </div>
                  <div class="col-xl-6 col-md-6">
                    <div class="earning-group">
                      <div class="sortby-section invoice-sort">
                        <div class="sorting-info">
                          <div class="sortby-filter-group court-sortby">
                            <div class="sortbyset week-bg me-0">
                              <div class="sorting-select">
                                <vue-select
                                  :options="ServiceDate"
                                  id="servicedate"
                                  placeholder="Date"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div class="sortby-section invoice-sort">
                        <div class="sorting-info">
                          <div class="sortby-filter-group court-sortby">
                            <div class="sortbyset week-bg me-0">
                              <div class="sorting-select">
                                <vue-select
                                  :options="ServiceMonth"
                                  id="servicemonth"
                                  placeholder="July"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div class="sortby-section invoice-sort">
                        <div class="sorting-info">
                          <div class="sortby-filter-group court-sortby">
                            <div class="sortbyset week-bg me-0">
                              <div class="sorting-select">
                                <vue-select
                                  :options="ServiceYear"
                                  id="serviceYear"
                                  placeholder="2023"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="card-body">
                <apexchart
                  type="bar"
                  height="350"
                  :options="Customerbar.chart"
                  :series="Customerbar.series"
                >
                </apexchart>
              </div>
            </div>
            <!-- /Chart -->
          </div>
        </div>
        <div class="card card-status">
          <div class="card-head-blk border-bottom-0">
            <div class="row align-items-center">
              <div class="col-xl-12 col-md-12">
                <div class="earning-group">
                  <div class="sortby-section status-provider">
                    <div class="sorting-info">
                      <div class="sortby-filter-group court-sortby">
                        <div class="sortbyset week-bg me-0">
                          <div class="sorting-select">
                            <vue-select
                              :options="ServiceProvider"
                              id="serviceprovider"
                              placeholder="Select Provider"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="sortby-section status-provider">
                    <div class="sorting-info">
                      <div class="sortby-filter-group court-sortby">
                        <div class="sortbyset week-bg me-0">
                          <div class="sorting-select">
                            <vue-select
                              :options="ServiceStatus"
                              id="servicestatus"
                              placeholder="Select Status"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="sortby-section status-provider">
                    <div class="sorting-info">
                      <div class="sortby-filter-group court-sortby">
                        <div class="sortbyset week-bg me-0">
                          <div class="sorting-select">
                            <vue-select
                              :options="ServiceReason"
                              id="serviceReason"
                              placeholder="Select Reason"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="chart-date-group">
                    <div class="cal-icon">
                      <datepicker
                        v-model="startdate"
                        :input-format="dateFormat"
                        class="form-control datetimepicker"
                        :editable="true"
                        :clearable="false"
                        placeholder="Add Date"
                      />
                    </div>
                  </div>
                  <div class="chart-date-group">
                    <div class="cal-icon">
                      <datepicker
                        v-model="startdate1"
                        :input-format="dateFormat"
                        class="form-control datetimepicker"
                        :editable="true"
                        :clearable="false"
                        placeholder="Add Date"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive table-div">
              <a-table class="table datatable" :columns="columns" :data-source="data">
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'Status'"
                    ><h6 class="badge-active completed-active-badge">
                      {{ record.Status }}
                    </h6></template
                  >
                  <template v-if="column.key === 'Action'">
                    <div class="text-center">
                      <div class="table-actions">
                        <a
                          class="badge-delete action-delete"
                          href="javascript:void(0);"
                          data-bs-toggle="modal"
                          data-bs-target="#delete-item"
                        >
                          <img src="@/assets/img/icons/trash-alt.svg" alt="svg" />
                          {{ record.Action }}
                        </a>
                      </div>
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
  <report-delete-model></report-delete-model>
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
    title: "Provider",
    dataIndex: "Provider",
    sorter: {
      compare: (a, b) => {
        a = a.Provider.toLowerCase();
        b = b.Provider.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Customer",
    dataIndex: "Customer",
    sorter: {
      compare: (a, b) => {
        a = a.Customer.toLowerCase();
        b = b.Customer.toLowerCase();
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
    title: "Reason",
    dataIndex: "Reason",
    sorter: {
      compare: (a, b) => {
        a = a.Reason.toLowerCase();
        b = b.Reason.toLowerCase();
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
    key: "Action",
    sorter: true,
  },
];
const data = [
  {
    id: "1",
    Provider: "John Smith",
    Customer: "Ruban",
    Amount: "$7.5",
    Reason: "Deposit",
    Status: "Completed",
    Date: "07 Oct 2023",
    Action: "Delete",
  },
  {
    id: "2",
    Provider: "Amanda",
    Customer: "Adrian",
    Amount: "$0",
    Reason: "Withdrawn",
    Status: "Completed",
    Date: "07 Oct 2023",
    Action: "Delete",
  },
  {
    id: "3",
    Provider: "Zela",
    Customer: "Amanda",
    Amount: "$6.5",
    Reason: "Deposit",
    Status: "Completed",
    Date: "17 Oct 2023",
    Action: "Delete",
  },
  {
    id: "4",
    Provider: "Aaron",
    Customer: "James",
    Amount: "$0.00",
    Reason: "Withdrawn",
    Status: "Completed",
    Date: "17 Oct 2023",
    Action: "Delete",
  },
  {
    id: "5",
    Provider: "Mark",
    Customer: "John Smith",
    Amount: "$7.5",
    Reason: "Deposit",
    Status: "Completed",
    Date: "07 Oct 2023",
    Action: "Delete",
  },
  {
    id: "6",
    Provider: "	Andrew",
    Customer: "Johnny",
    Amount: "$0",
    Reason: "Withdrawn",
    Status: "Completed",
    Date: "07 Oct 2023",
    Action: "Delete",
  },
  {
    id: "7",
    Provider: "Amanda",
    Customer: "Amanda",
    Amount: "$6.5",
    Reason: "Deposit",
    Status: "Completed",
    Date: "17 Oct 2023",
    Action: "Delete",
  },
  {
    id: "8",
    Provider: "James",
    Customer: "Mandrid",
    Amount: "$0.00",
    Reason: "Withdrawn",
    Status: "Completed",
    Date: "17 Oct 2023",
    Action: "Delete",
  },
];
import {ref} from "vue";
import {Customerbar} from "./data";

const currentDate = ref(new Date());
const currentDate1 = ref(new Date());
export default {
  data() {
    return {
      ServiceDate: ["Date", "01", "02", "03"],
      ServiceMonth: ["July", "Aug", "Sep"],
      ServiceYear: ["2023", "2022", "2021"],
      ServiceSelect: ["Select Status", "Completed", "UnCompleted"],
      ServiceProvider: ["Jerry", "Pauline", "Robert"],
      ServiceReason: ["Select Reason", "Deposit", "Withdrawn"],
      ServiceStatus: ["Select Status", "Completed", "UnCompleted"],
      startdate: currentDate,
      startdate1: currentDate1,
      columns,
      data,
      Customerbar: Customerbar,
      title: "Charts",
      dateFormat: "dd-MM-yyyy",
    };
  },
};
</script>
