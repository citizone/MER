<script>
import {ref} from "vue";

const value = ref();
const currentDate = ref(new Date());
export default {
  data() {
    return {
      startdate: currentDate,
      dateFormat: "dd-MM-yyyy",
      showFilterInputs: false,
      CustomSelec: ["Customer ID", "CU0263", "CU3695"],
      RaySelect: ["Customer", "Anthony Lewis", "Linda Ray"],
      CustomActive: ["Status", "Active", "Inative"],
    };
  },
  methods: {
    toggleFilterInputs() {
      this.showFilterInputs = !this.showFilterInputs;
    },
  },
};
</script>
<template>
  <div class="provider-page">
    <provider-sidebar></provider-sidebar>
    <provider-header></provider-header>
    <!-- Page Wrapper -->
    <div class="page-wrapper">
      <div class="content">
        <div
          class="d-flex align-items-center justify-content-between flex-wrap row-gap-3 mb-4"
        >
          <h4>Customers</h4>
          <div class="d-flex align-items-center flex-wrap row-gap-3">
            <span class="fs-14 me-2">Sort</span>
            <div class="dropdown me-2">
              <a
                href="javascript:void(0);"
                class="dropdown-toggle"
                data-bs-toggle="dropdown"
              >
                Newly Added
              </a>
              <div class="dropdown-menu">
                <a href="javascript:void(0);" class="dropdown-item active">Ascending</a>
                <a href="javascript:void(0);" class="dropdown-item">Descending</a>
              </div>
            </div>
            <div class="dropdown me-2">
              <a
                href="javascript:void(0);"
                class="dropdown-toggle"
                data-bs-toggle="dropdown"
              >
                Export
              </a>
              <div class="dropdown-menu">
                <a href="javascript:void(0);" class="dropdown-item active"
                  >Export as PDF</a
                >
                <a href="javascript:void(0);" class="dropdown-item">Export as Excel</a>
              </div>
            </div>
            <a
              href="javascript:void(0);"
              class="tags d-flex justify-content-center align-items-center border rounded me-2"
              ><i class="ti ti-printer"></i
            ></a>
            <a
              href="javascript:void(0);"
              class="tags d-flex justify-content-center align-items-center border rounded me-2"
              id="filter_search"
              @click="toggleFilterInputs"
              ><i class="ti ti-sort-descending"></i
            ></a>
            <router-link
              to="/provider/customer-grid"
              class="tags d-flex justify-content-center align-items-center border rounded me-2"
              ><i class="ti ti-layout-grid"></i
            ></router-link>
            <router-link
              to="/provider/customer-list"
              class="tags active d-flex justify-content-center align-items-center border rounded me-2"
              ><i class="ti ti-list"></i
            ></router-link>
            <a
              href="javascript:void(0);"
              class="btn btn-dark d-flex align-items-center"
              data-bs-toggle="modal"
              data-bs-target="#add-user"
              ><i class="ti ti-circle-plus me-2"></i>Add Customer</a
            >
          </div>
        </div>
        <div
          id="filter_inputs"
          v-bind:style="{ display: showFilterInputs ? 'block' : 'none' }"
        >
          <div class="row">
            <div class="col-lg-3 col-md-6 col-xl">
              <div class="mb-3">
                <div class="sel-cal Calendar-icon">
                  <span><i class="ti ti-calendar-month"></i></span>
                  <date-picker
                    v-model="startdate"
                    placeholder=""
                    class="datetimepicker form-control"
                    :editable="true"
                    :clearable="false"
                    :input-format="dateFormat"
                  />
                </div>
              </div>
            </div>
            <div class="col-lg-3 col-md-6 col-xl">
              <div class="mb-3">
                <vue-select
                  :options="CustomSelec"
                  id="customselc"
                  placeholder="Customer ID"
                />
              </div>
            </div>
            <div class="col-lg-3 col-md-6 col-xl">
              <div class="mb-3">
                <vue-select :options="RaySelect" id="rayselect" placeholder="Customer" />
              </div>
            </div>
            <div class="col-lg-3 col-md-6 col-xl">
              <div class="mb-3">
                <vue-select
                  :options="CustomActive"
                  id="customactive"
                  placeholder="Status"
                />
              </div>
            </div>
          </div>
        </div>
        <div class="row">
          <div class="provide-table manage-table">
            <div class="table-responsive">
              <table class="table datatable">
                <thead class="thead-light">
                  <tr>
                    <th>Customer ID</th>
                    <th>Customer Name</th>
                    <th>Phone</th>
                    <th>Created On</th>
                    <th>Payments</th>
                    <th>Total Bookings</th>
                    <th>Last Booking</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>ST0263</td>
                    <td>
                      <div class="d-flex align-items-center">
                        <router-link to="/provider/customer-details" class="avatar avatar-lg me-2">
                          <img
                            src="@/assets/img/profiles/avatar-02.jpg"
                            class="rounded-circle"
                            alt="user"
                          />
                        </router-link>
                        <div>
                          <h6 class="fs-14">
                            <router-link to="/provider/customer-details"
                              >Anthony Lewis</router-link
                            >
                          </h6>
                          <span class="fs-12">anthony@example.com</span>
                        </div>
                      </div>
                    </td>
                    <td>+1 634 967 2145</td>
                    <td>14/01/2024</td>
                    <td>$2000</td>
                    <td>60</td>
                    <td>16/04/2024</td>
                    <td>
                      <div class="d-flex justify-content-center align-items-center">
                        <span class="badge badge-success-100 d-flex align-items-center">
                          <i class="ti ti-point-filled"></i>
                          Active
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="user-icon d-inline-flex">
                        <a
                          href="#"
                          class="me-2"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                          ><i class="ti ti-edit"></i
                        ></a>
                        <a
                          href="#"
                          class=""
                          data-bs-toggle="modal"
                          data-bs-target="#delete-user"
                          ><i class="ti ti-trash"></i
                        ></a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>ST5246</td>
                    <td>
                      <div class="d-flex align-items-center">
                        <router-link to="/provider/customer-details" class="avatar avatar-lg me-2">
                          <img
                            src="@/assets/img/profiles/avatar-35.jpg"
                            class="rounded-circle"
                            alt="user"
                          />
                        </router-link>
                        <div>
                          <h6 class="fs-14">
                            <router-link to="/provider/customer-details"
                              >Brian Villalobos</router-link
                            >
                          </h6>
                          <span class="fs-12">brian@example.com</span>
                        </div>
                      </div>
                    </td>
                    <td>+1 314 367 2146</td>
                    <td>21/01/2024</td>
                    <td>$1800</td>
                    <td>50</td>
                    <td>03/05/2024</td>
                    <td>
                      <div class="d-flex justify-content-center align-items-center">
                        <span class="badge badge-success-100 d-flex align-items-center">
                          <i class="ti ti-point-filled"></i>
                          Active
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="user-icon d-inline-flex">
                        <a
                          href="#"
                          class="me-2"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                          ><i class="ti ti-edit"></i
                        ></a>
                        <a
                          href="#"
                          class=""
                          data-bs-toggle="modal"
                          data-bs-target="#delete-user"
                          ><i class="ti ti-trash"></i
                        ></a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>ST7645</td>
                    <td>
                      <div class="d-flex align-items-center">
                        <router-link to="/provider/customer-details" class="avatar avatar-lg me-2">
                          <img
                            src="@/assets/img/profiles/avatar-36.jpg"
                            class="rounded-circle"
                            alt="user"
                          />
                        </router-link>
                        <div>
                          <h6 class="fs-14">
                            <router-link to="/provider/customer-details">Harvey Smith</router-link>
                          </h6>
                          <span class="fs-12">harvey@example.com</span>
                        </div>
                      </div>
                    </td>
                    <td>+1 964 648 5497</td>
                    <td>20/02/2024</td>
                    <td>$1200</td>
                    <td>30</td>
                    <td>22/06/2024</td>
                    <td>
                      <div class="d-flex justify-content-center align-items-center">
                        <span class="badge badge-success-100 d-flex align-items-center">
                          <i class="ti ti-point-filled"></i>
                          Active
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="user-icon d-inline-flex">
                        <a
                          href="#"
                          class="me-2"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                          ><i class="ti ti-edit"></i
                        ></a>
                        <a
                          href="#"
                          class=""
                          data-bs-toggle="modal"
                          data-bs-target="#delete-user"
                          ><i class="ti ti-trash"></i
                        ></a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>ST1269</td>
                    <td>
                      <div class="d-flex align-items-center">
                        <router-link to="/provider/customer-details" class="avatar avatar-lg me-2">
                          <img
                            src="@/assets/img/profiles/avatar-52.jpg"
                            class="rounded-circle"
                            alt="user"
                          />
                        </router-link>
                        <div>
                          <h6 class="fs-14">
                            <router-link to="/provider/customer-details"
                              >Stephan Peralt</router-link
                            >
                          </h6>
                          <span class="fs-12">peral@example.com</span>
                        </div>
                      </div>
                    </td>
                    <td>+1 654 749 6488</td>
                    <td>15/03/2024</td>
                    <td>$1700</td>
                    <td>45</td>
                    <td>14/06/2024</td>
                    <td>
                      <div class="d-flex justify-content-center align-items-center">
                        <span class="badge badge-success-100 d-flex align-items-center">
                          <i class="ti ti-point-filled"></i>
                          Active
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="user-icon d-inline-flex">
                        <a
                          href="#"
                          class="me-2"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                          ><i class="ti ti-edit"></i
                        ></a>
                        <a
                          href="#"
                          class=""
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                          ><i class="ti ti-trash"></i
                        ></a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>ST7436</td>
                    <td>
                      <div class="d-flex align-items-center">
                        <router-link to="/provider/customer-details" class="avatar avatar-lg me-2">
                          <img
                            src="@/assets/img/profiles/avatar-53.jpg"
                            class="rounded-circle"
                            alt="user"
                          />
                        </router-link>
                        <div>
                          <h6 class="fs-14">
                            <router-link to="/provider/customer-details"
                              >Doglas Martini</router-link
                            >
                          </h6>
                          <span class="fs-12">martniwr@example.com</span>
                        </div>
                      </div>
                    </td>
                    <td>+1 968 648 6964</td>
                    <td>12/04/2024</td>
                    <td>$1100</td>
                    <td>25</td>
                    <td>08/07/2024</td>
                    <td>
                      <div class="d-flex justify-content-center align-items-center">
                        <span
                          class="badge badge-danger-transparent d-flex align-items-center"
                        >
                          <i class="ti ti-point-filled"></i>
                          Inactive
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="user-icon d-inline-flex">
                        <a
                          href="#"
                          class="me-2"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                          ><i class="ti ti-edit"></i
                        ></a>
                        <a
                          href="#"
                          class=""
                          data-bs-toggle="modal"
                          data-bs-target="#delete-user"
                          ><i class="ti ti-trash"></i
                        ></a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>ST3695</td>
                    <td>
                      <div class="d-flex align-items-center">
                        <router-link to="/provider/customer-details" class="avatar avatar-lg me-2">
                          <img
                            src="@/assets/img/profiles/avatar-54.jpg"
                            class="rounded-circle"
                            alt="user"
                          />
                        </router-link>
                        <div>
                          <h6 class="fs-14">
                            <router-link to="/provider/customer-details">Linda Ray</router-link>
                          </h6>
                          <span class="fs-12">ray456@example.com</span>
                        </div>
                      </div>
                    </td>
                    <td>+1 315 249 3478</td>
                    <td>20/05/2024</td>
                    <td>$800</td>
                    <td>10</td>
                    <td>17/08/2024</td>
                    <td>
                      <div class="d-flex justify-content-center align-items-center">
                        <span
                          class="badge badge-danger-transparent d-flex align-items-center"
                        >
                          <i class="ti ti-point-filled"></i>
                          Inactive
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="user-icon d-inline-flex">
                        <a
                          href="#"
                          class="me-2"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                          ><i class="ti ti-edit"></i
                        ></a>
                        <a
                          href="#"
                          class=""
                          data-bs-toggle="modal"
                          data-bs-target="#delete-user"
                          ><i class="ti ti-trash"></i
                        ></a>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>ST5348</td>
                    <td>
                      <div class="d-flex align-items-center">
                        <router-link to="/provider/customer-details" class="avatar avatar-lg me-2">
                          <img
                            src="@/assets/img/profiles/avatar-55.jpg"
                            class="rounded-circle"
                            alt="user"
                          />
                        </router-link>
                        <div>
                          <h6 class="fs-14">
                            <router-link to="/provider/customer-details"
                              >Elliot Murray</router-link
                            >
                          </h6>
                          <span class="fs-12">murray@example.com</span>
                        </div>
                      </div>
                    </td>
                    <td>+1 314 987 3145</td>
                    <td>06/07/2024</td>
                    <td>$1000</td>
                    <td>20</td>
                    <td>22/10/2024</td>
                    <td>
                      <div class="d-flex justify-content-center align-items-center">
                        <span
                          class="badge badge-danger-transparent d-flex align-items-center"
                        >
                          <i class="ti ti-point-filled"></i>
                          Inactive
                        </span>
                      </div>
                    </td>
                    <td>
                      <div class="user-icon d-inline-flex">
                        <a
                          href="#"
                          class="me-2"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                          ><i class="ti ti-edit"></i
                        ></a>
                        <a
                          href="#"
                          class=""
                          data-bs-toggle="modal"
                          data-bs-target="#delete-user"
                          ><i class="ti ti-trash"></i
                        ></a>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div
            class="table-paginate d-flex justify-content-between align-items-center flex-wrap row-gap-3"
          >
            <div class="value d-flex align-items-center">
              <span>Show</span>
              <select>
                <option>7</option>
              </select>
              <span>entries</span>
            </div>
            <div class="d-flex align-items-center justify-content-center">
              <span class="me-2 text-gray-9">1 - 07 of 10</span>
              <nav aria-label="Page navigation">
                <ul class="paginations d-flex justify-content-center align-items-center">
                  <li class="page-item me-2">
                    <a
                      class="page-link-1 active d-flex justify-content-center align-items-center"
                      href="javascript:void(0);"
                      >1</a
                    >
                  </li>
                  <li class="page-item me-2">
                    <a
                      class="page-link-1 d-flex justify-content-center align-items-center"
                      href="javascript:void(0);"
                      >2</a
                    >
                  </li>
                  <li class="page-item">
                    <a
                      class="page-link-1 d-flex justify-content-center align-items-center"
                      href="javascript:void(0);"
                      >3</a
                    >
                  </li>
                </ul>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </div>
    <!-- /Page Wrapper -->
    <customer-list-modal></customer-list-modal>
  </div>
</template>
