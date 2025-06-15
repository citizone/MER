<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit mb-0">
          <h5>Reviews</h5>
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
            <div class="table-resposnive table-div">
              <div class="table datatable">
                <a-table :columns="columns" :data-source="data">
                  <template #bodyCell="{ column, record }">
                    <template v-if="column.key === 'Provider'">
                      <a href="javascript:void(0);" class="table-profileimage">
                        <img
                          :src="
                            require(`@/assets/admin_img/customer/${record.Provider_Img}`)
                          "
                          class="me-2"
                          alt="img"
                        />
                        <span>{{ record.Provider }}</span>
                      </a>
                    </template>
                    <template v-else-if="column.key === 'User'">
                      <a href="javascript:void(0);" class="table-profileimage">
                        <img
                          :src="require(`@/assets/admin_img/customer/${record.User_Img}`)"
                          class="me-2"
                          alt="img"
                        />
                        <span>{{ record.User }}</span>
                      </a>
                    </template>
                    <template v-else-if="column.key === 'Service'">
                      <a href="javascript:void(0);" class="table-imgname">
                        <img
                          :src="
                            require(`@/assets/admin_img/services/${record.Service_Img}`)
                          "
                          class="me-2"
                          alt="img"
                        />
                        <span>{{ record.Service }}</span>
                      </a>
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
    title: "Provider",
    dataIndex: "Provider",
    key: "Provider",
    sorter: {
      compare: (a, b) => {
        a = a.Provider.toLowerCase();
        b = b.Provider.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "User",
    dataIndex: "User",
    key: "User",
    sorter: {
      compare: (a, b) => {
        a = a.User.toLowerCase();
        b = b.User.toLowerCase();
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
    title: "Type Amount",
    dataIndex: "Type",
    sorter: {
      compare: (a, b) => {
        a = a.Type.toLowerCase();
        b = b.Type.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "Ratings",
    dataIndex: "Ratings",
    sorter: true,
  },
  {
    title: "Comments",
    dataIndex: "Comments",
    sorter: {
      compare: (a, b) => {
        a = a.Comments.toLowerCase();
        b = b.Comments.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
];
const data = [
  {
    id: "1",
    Date: "28 Sep 2023",
    Provider_Img: "user-01.jpg",
    Provider: "John Smith",
    User_Img: "user-03.jpg",
    User: "Sharon",
    Service_Img: "service-03.jpg",
    Service: "Computer Repair",
    Type: "Normal",
    Ratings: 5,
    Comments: "New test",
  },
  {
    id: "2",
    Date: "10 Sep 2023",
    Provider_Img: "user-04.jpg",
    Provider: "Johnny",
    User_Img: "user-05.jpg",
    User: "Pricilla",
    Service_Img: "service-02.jpg",
    Service: "Car Repair Services",
    Type: "Normal",
    Ratings: 4.5,
    Comments: "Review testing",
  },
  {
    id: "3",
    Date: "25 Sep 2023",
    Provider_Img: "user-06.jpg",
    Provider: "Robert",
    User_Img: "user-02.jpg",
    User: "Amanda",
    Service_Img: "service-04.jpg",
    Service: "Steam Car Wash",
    Type: "High",
    Ratings: 4.9,
    Comments: "New test",
  },
  {
    id: "4",
    Date: "08 Sep 2023",
    Provider_Img: "user-09.jpg",
    Provider: "Sharonda",
    User_Img: "user-09.jpg",
    User: "James",
    Service_Img: "service-09.jpg",
    Service: "House Cleaning",
    Type: "Excellent",
    Ratings: 5,
    Comments: "Review testing",
  },
  {
    id: "5",
    Date: "28 Sep 2023",
    Provider_Img: "user-01.jpg",
    Provider: "John Smith",
    User_Img: "user-03.jpg",
    User: "Sharon",
    Service_Img: "service-03.jpg",
    Service: "Computer Repair",
    Type: "Normal",
    Ratings: 5,
    Comments: "New test",
  },
  {
    id: "6",
    Date: "10 Sep 2023",
    Provider_Img: "user-04.jpg",
    Provider: "Johnny",
    User_Img: "user-05.jpg",
    User: "Pricilla",
    Service_Img: "service-02.jpg",
    Service: "Car Repair Services",
    Type: "Normal",
    Ratings: 4.5,
    Comments: "Review testing",
  },
  {
    id: "7",
    Date: "25 Sep 2023",
    Provider_Img: "user-06.jpg",
    Provider: "Robert",
    User_Img: "user-02.jpg",
    User: "Amanda",
    Service_Img: "service-04.jpg",
    Service: "Steam Car Wash",
    Type: "High",
    Ratings: 4.9,
    Comments: "New test",
  },
  {
    id: "8",
    Date: "08 Sep 2023",
    Provider_Img: "user-09.jpg",
    Provider: "Sharonda",
    User_Img: "user-09.jpg",
    User: "James",
    Service_Img: "service-09.jpg",
    Service: "House Cleaning",
    Type: "Excellent",
    Ratings: 5,
    Comments: "Review testing",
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
