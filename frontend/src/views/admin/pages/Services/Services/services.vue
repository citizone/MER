<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit">
          <h5>All Services</h5>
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
                        <vue-select :options="Select" placeholder="A -> Z" />
                      </div>
                    </li>
                  </ul>
                </div>
              </li>
              <li>
                <router-link class="btn btn-primary" to="/admin/add-service"
                  ><i class="fa fa-plus me-2"></i>Create Services
                </router-link>
              </li>
            </ul>
          </div>
        </div>
        <servicestab></servicestab>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive table-div">
              <table class="table datatable">
                <a-table :columns="columns" :data-source="data">
                  <template #bodyCell="{ column, record }">
                    <template v-if="column.key === 'Service'">
                      <div class="table-imgname">
                        <img
                          :src="require(`@/assets/admin_img/services/${record.Image}`)"
                          class="me-2"
                          alt="img"
                        />
                        <span>{{ record.Service }}</span>
                      </div>
                    </template>
                    <template v-else-if="column.key === 'Status'">
                      <td>
                        <h6 :class="record.Class">{{ record.Status }}</h6>
                      </td>
                    </template>
                    <template v-else-if="column.key === 'Created_By'">
                      <a href="javascript:void(0);" class="table-profileimage">
                        <img
                          :src="require(`@/assets/admin_img/customer/${record.image}`)"
                          class="me-2"
                          alt="img"
                        />
                        <span>{{ record.Created_By }}</span>
                      </a></template
                    >
                    <template v-else-if="column.key === 'id'">
                      <div class="action-language">
                        <router-link class="table-edit" to="edit-service">
                          <i class="fa-regular fa-pen-to-square"></i><span>Edit</span>
                        </router-link>
                        <a
                          class="table-delete"
                          href="javascript:void(0);"
                          data-bs-toggle="modal"
                          data-bs-target="#delete"
                        >
                          <i class="fa-solid fa-trash-can"></i><span>Delete</span>
                        </a>
                      </div>
                    </template>
                  </template>
                </a-table>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <delete-model :delete_title="delete_title" :delete_text="delete_text" />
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
    title: "Category",
    dataIndex: "Category",
    key: "Category",
    sorter: {
      compare: (a, b) => {
        a = a.Category.toLowerCase();
        b = b.Category.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Sub Category",
    dataIndex: "Sub_Category",
    sorter: {
      compare: (a, b) => {
        a = a.Sub_Category.toLowerCase();
        b = b.Sub_Category.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Price",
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
    title: "Duration",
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
    title: "Created By",
    dataIndex: "Created_By",
    key: "Created_By",
    sorter: {
      compare: (a, b) => {
        a = a.Created_By.toLowerCase();
        b = b.Created_By.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Action",
    key: "id",
    sorter: true,
  },
];

const data = [
  {
    id: "1",
    Image: "service-04.jpg",
    Service: "Steam Car Wash",
    Category: "Car Wash",
    Sub_Category: "Other",
    Amount: "$14",
    Date: "10:00",
    Class: "badge-pending",
    Status: "pending",
    Created_By: "Amanda",
    Action: "",
    image: "user-01.jpg",
  },
  {
    id: "2",
    Image: "service-02.jpg",
    Service: "Car Repair Services",
    Category: "Automobile",
    Sub_Category: "Other",
    Amount: "$50",
    Date: "12:45",
    Class: "badge-active",
    Status: "Active",
    Created_By: "Sharon",
    Action: "",
    image: "user-02.jpg",
  },
  {
    id: "3",
    Image: "service-03.jpg",
    Service: "Computer Repair",
    Category: "Computer",
    Sub_Category: "Other",
    Amount: "$80",
    Date: "04:45",
    Class: "badge-inactive",
    Status: "Inactive",
    Created_By: "John Smith",
    Action: "",
    image: "user-03.jpg",
  },
  {
    id: "4",
    Image: "service-09.jpg",
    Service: "House Cleaning",
    Category: "Cleaning",
    Sub_Category: "Other",
    Amount: "$100",
    Date: "08:32",
    Class: "badge-delete",
    Status: "Delete",
    Created_By: "Sharonda",
    Action: "",
    image: "user-04.jpg",
  },
  {
    id: "5",
    Image: "service-08.jpg",
    Service: "Building Construction",
    Category: "Cleaning",
    Sub_Category: "Other",
    Amount: "$100",
    Date: "06:34",
    Class: "badge-delete",
    Status: "Delete",
    Created_By: "John Smith",
    Action: "",
    image: "user-01.jpg",
  },
  {
    id: "6",
    Image: "service-07.jpg",
    Service: "Interior Designing",
    Category: "Interior",
    Sub_Category: "Other",
    Amount: "$100",
    Date: "07:21",
    Class: "badge-pending",
    Status: "Pending",
    Created_By: "Amanda",
    Action: "",
    image: "user-03.jpg",
  },
  {
    id: "7",
    Image: "service-09.jpg",
    Service: "Commercial Painting",
    Category: "Painting",
    Sub_Category: "Other",
    Amount: "$500",
    Date: "05:33",
    Class: "badge-inactive",
    Status: "Inactive",
    Created_By: "Sharon",
    Action: "",
    image: "user-02.jpg",
  },
  {
    id: "8",
    Image: "service-12.jpg",
    Service: "Plumbing Services",
    Category: "Plumbing",
    Sub_Category: "Other",
    Amount: "$150",
    Date: "02:45",
    Class: "badge-delete",
    Status: "Delete",
    Created_By: "John Smith",
    Action: "",
    image: "user-01.jpg",
  },
];
export default {
  data() {
    return {
      delete_title: "Delete Services",
      delete_text: "Are you sure want to Delete?",
      columns,
      data,
      Select: ["A -> Z", "Z -> A"],
    };
  },
};
</script>
