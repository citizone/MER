<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit">
          <h5>Users</h5>
          <div class="list-btn">
            <ul>
              <li>
                <button
                  class="btn btn-primary"
                  type="button"
                  data-bs-toggle="modal"
                  data-bs-target="#add-user"
                >
                  <i class="fa fa-plus me-2"></i>Add User
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive">
              <table class="table datatable">
                <a-table :columns="columns" :data-source="data">
                  <template #bodyCell="{ column, record }">
                    <template v-if="column.key === 'Name'">
                      <td class="table-namesplit">
                        <a href="javascript:void(0);" class="table-profileimage">
                          <img
                            :src="require(`@/assets/admin_img/customer/${record.Image}`)"
                            class="me-2"
                            alt="img"
                          />
                        </a>
                        <a href="javascript:void(0);" class="table-name">
                          <span>{{ record.Name }}</span>
                          <p>{{ record.Email }}</p>
                        </a>
                      </td>
                    </template>
                    <template v-else-if="column.key === 'Last_Activity'">
                      <div :class="record.Class1">
                        <span :class="record.Class"></span>
                        <h6>{{ record.Last_Activity }}</h6>
                      </div>
                    </template>
                    <template v-else-if="column.key === 'Status'">
                      <h6 class="badge-active">{{ record.Status }}</h6>
                    </template>
                    <template v-else-if="column.key === 'id'">
                      <div class="table-actions d-flex">
                        <button
                          class="btn delete-table me-2"
                          type="button"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-user"
                        >
                          <i class="feather feather-edit"></i>
                        </button>
                        <button
                          class="btn delete-table"
                          type="button"
                          data-bs-toggle="modal"
                          data-bs-target="#delete-user"
                        >
                          <i class="feather feather-trash-2"></i>
                        </button>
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
  <users-model></users-model>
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
    title: "Name",
    dataIndex: "Name",
    key: "Name",
    sorter: {
      compare: (a, b) => {
        a = a.Name.toLowerCase();
        b = b.Name.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Mobile",
    dataIndex: "Mobile",
    sorter: {
      compare: (a, b) => {
        a = a.Mobile.toLowerCase();
        b = b.Mobile.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Role",
    dataIndex: "Role",
    sorter: {
      compare: (a, b) => {
        a = a.Role.toLowerCase();
        b = b.Role.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Last Activity",
    dataIndex: "Last_Activity",
    key: "Last_Activity",
    sorter: {
      compare: (a, b) => {
        a = a.Last_Activity.toLowerCase();
        b = b.Last_Activity.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Created",
    dataIndex: "Created",
    sorter: {
      compare: (a, b) => {
        a = a.Created.toLowerCase();
        b = b.Created.toLowerCase();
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
    key: "id",
    sorter: true,
  },
];
const data = [
  {
    id: "1",
    Image: "user-01.jpg",
    Name: "Admin",
    Email: "admin@gmail.com",
    Mobile: "+1 888 888 8888",
    Role: "Administrator",
    Last_Activity: "2 mins ago",
    Created: "30 Sep 2023",
    Status: "Active",
    Class: "",
    Class1: "",
  },
  {
    id: "2",
    Image: "user-03.jpg",
    Name: "John Smith",
    Email: "johnsmith@gmail.com",
    Mobile: "518-837-9258",
    Role: "Manager",
    Last_Activity: "10 mins ago",
    Created: "27 Sep 2023",
    Status: "Active",
    Class: "",
    Class1: "",
  },
  {
    id: "3",
    Image: "user-09.jpg",
    Name: "Robert",
    Email: "robert@gmail.com",
    Mobile: "302-372-7812",
    Role: "Accountant",
    Last_Activity: "Online",
    Created: "25 Sep 2023",
    Status: "Active",
    Class: "online-path",
    Class1: "online-set",
  },
];
export default {
  data() {
    return {
      columns,
      data,
    };
  },
};
</script>
