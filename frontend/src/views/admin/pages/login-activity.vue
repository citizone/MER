<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>
    <div class="page-wrapper page-settings">
      <sidelinkheading />
      <div class="content w-100">
        <div class="content-page-header">
          <h5>Login Activity</h5>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive table-bottom">
              <a-table :columns="columns" :data-source="data" >
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'Status'">
                    <td>
                      <h6 class="success-labels">{{ record.Status }}</h6>
                    </td>
                  </template>
                </template>
              </a-table>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
const columns = [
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
    title: "Device",
    dataIndex: "Device",
    sorter: {
      compare: (a, b) => {
        a = a.Device.toLowerCase();
        b = b.Device.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "IP Address",
    dataIndex: "IPAddress",
    sorter: {
      compare: (a, b) => {
        a = a.IPAddress.toLowerCase();
        b = b.IPAddress.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Location",
    dataIndex: "Location",
    sorter: {
      compare: (a, b) => {
        a = a.Location.toLowerCase();
        b = b.Location.toLowerCase();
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
];
const data = [
  {
    Date: "22 Sep 2023, 11:40:30",
    Device: "Chrome - Windows",
    IPAddress: "232.222.12.72",
    Location: "Chennai / India",
    Status: "Connect",
  },
  {
    Date: "21 Sep 2023, 10:20:20",
    Device: "Safari Macos",
    IPAddress: "224.111.12.75",
    Location: "Newyork / USA",
    Status: "Connect",
  },
  {
    Date: "20 Sep 2023, 14:16:10",
    Device: "Firefox Windows",
    IPAddress: "232.222.12.72",
    Location: "Newyork / USA",
    Status: "Connect",
  },
  {
    Date: "19 Sep 2023, 13:10:50",
    Device: "Safari Macos",
    IPAddress: "333.555.10.54",
    Location: "Newyork / USA",
    Status: "Connect",
  },
];
export default {
  data() {
    return {
      Sort: ["A -> Z", "Most helful"],
      columns,
      data,
    };
  },
  name: "adminlogin-activity",
};
</script>
