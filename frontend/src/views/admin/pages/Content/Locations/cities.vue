<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit">
          <h5>City</h5>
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
              <li>
                <button
                  class="btn btn-primary"
                  type="button"
                  data-bs-toggle="modal"
                  data-bs-target="#add-city"
                >
                  <i class="fa fa-plus me-2"></i>Add City
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive">
              <div class="table datatable">
                <a-table :columns="columns" :data-source="data">
                  <template #bodyCell="{ column, record }">
                    <template v-if="column.key === 'Country_Name'">
                      <a href="javascript:void(0);" class="table-imgname flag-image">
                        <img
                          :src="require(`@/assets/admin_img/flags/${record.Flage_img}`)"
                          class="me-2"
                          alt="img"
                        />
                        <span>{{ record.Country_Name }}</span>
                      </a>
                    </template>

                    <template v-else-if="column.key === 'action'">
                      <div class="table-actions d-flex">
                        <button
                          class="btn delete-table me-2"
                          type="button"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-city"
                        >
                          <i class="feather feather-edit"></i>
                        </button>
                        <button
                          class="btn delete-table"
                          type="button"
                          data-bs-toggle="modal"
                          data-bs-target="#delete-city"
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
  <cities-model></cities-model>
</template>

<script>
const columns = [
  {
    title: "ID",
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
    title: "Country Name",
    dataIndex: "Country_Name",
    key: "Country_Name",
    sorter: {
      compare: (a, b) => {
        a = a.Country_Name.toLowerCase();
        b = b.Country_Name.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "State Name",
    dataIndex: "State_Name",
    sorter: {
      compare: (a, b) => {
        a = a.State_Name.toLowerCase();
        b = b.State_Name.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: "City Name",
    dataIndex: "City_Name",
    sorter: {
      compare: (a, b) => {
        a = a.City_Name.toLowerCase();
        b = b.City_Name.toLowerCase();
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
    Flage_img: "us.png",
    Country_Name: "American Samoa(+684)",
    State_Name: "Swains Island",
    City_Name: "Gandzasar",
    Action: "",
  },
  {
    id: "2",
    Flage_img: "ad.png",
    Country_Name: "Andorra (+376)",
    State_Name: "Swains Island",
    City_Name: "Escaldes-Engordany",
    Action: "",
  },
  {
    id: "3",
    Flage_img: "ao.png",
    Country_Name: "Angola (+244)",
    State_Name: "Benguela",
    City_Name: "Chissamba",
    Action: "",
  },
  {
    id: "4",
    Flage_img: "ai.png",
    Country_Name: "Anguilla (+1264)",
    State_Name: "The Valley",
    City_Name: "Illinois",
    Action: "",
  },
  {
    id: "5",
    Flage_img: "qa.png",
    Country_Name: "Antarctica(+672)",
    State_Name: "Victoria Land",
    City_Name: "Melbourne",
    Action: "",
  },
  {
    id: "6",
    Flage_img: "ag.png",
    Country_Name: "Antigua & Barbuda (+1268)",
    State_Name: "Saint Paul",
    City_Name: "Maplewood",
    Action: "",
  },
  {
    id: "7",
    Flage_img: "ar.png",
    Country_Name: "Argentina (+54)",
    State_Name: "Santa Fe",
    City_Name: "Rosario",
    Action: "",
  },
  {
    id: "8",
    Flage_img: "au.png",
    Country_Name: "Australia (+61)",
    State_Name: "Queensland",
    City_Name: "Atherton",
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
