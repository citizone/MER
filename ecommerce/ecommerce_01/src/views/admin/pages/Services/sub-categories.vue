<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper page-settings">
      <div class="content">
        <div class="content-page-header content-page-headersplit mb-0">
          <h5>Sub Categories</h5>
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
                <button
                  class="btn btn-primary"
                  type="button"
                  data-bs-toggle="modal"
                  data-bs-target="#add-subcategory"
                >
                  <i class="fa fa-plus me-2"></i>Add Sub Category
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div class="row">
          <div class="col-12">
            <div class="table-resposnive table-div">
              <table class="table datatable">
                <a-table :columns="columns" :data-source="data">
                  <template #bodyCell="{ column, record }">
                    <template v-if="column.key === 'Sub_Category'">
                      <div class="table-imgname">
                        <img
                          :src="require(`@/assets/admin_img/services/${record.Image}`)"
                          class="me-2"
                          alt="img"
                        />
                        <span>{{ record.Sub_Category }}</span>
                      </div>
                    </template>
                    <template v-else-if="column.key === 'id'">
                      <div class="table-actions d-flex">
                        <button
                          class="btn delete-table me-2"
                          type="button"
                          data-bs-toggle="modal"
                          data-bs-target="#edit-subcategory"
                        >
                          <i class="feather feather-edit"></i>
                        </button>
                        <button
                          class="btn delete-table"
                          type="button"
                          data-bs-toggle="modal"
                          data-bs-target="#delete-subcategory"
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
  <sub-categories-model></sub-categories-model>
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
    title: "Sub Category",
    dataIndex: "Sub_Category",
    key: "Sub_Category",
    sorter: {
      compare: (a, b) => {
        a = a.Sub_Category.toLowerCase();
        b = b.Sub_Category.toLowerCase();
        return a > b ? -1 : b > a ? 1 : 0;
      },
    },
  },
  {
    title: " Sub Category Slug",
    dataIndex: "Sub_Category_Slug",
    sorter: {
      compare: (a, b) => {
        a = a.Sub_Category_Slug.toLowerCase();
        b = b.Sub_Category_Slug.toLowerCase();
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
    key: "id",
    sorter: true,
  },
];

const data = [
  {
    id: "1",
    Image: "service-03.jpg",
    Sub_Category: "Service",
    Sub_Category_Slug: "service",
    Category: "Computer",
    Date: "28 Sep 2023",
  },
  {
    id: "2",
    Image: "service-02.jpg",
    Sub_Category: "Car",
    Sub_Category_Slug: "car",
    Category: "Automobile",
    Date: "7 Sep 2023",
    Action: "",
  },
  {
    id: "3",
    Image: "service-04.jpg",
    Sub_Category: "Polish",
    Sub_Category_Slug: "polish",
    Category: "Car Wash",
    Date: "17 Sep 2023",
    Action: "",
  },
  {
    id: "4",
    Image: "service-09.jpg",
    Sub_Category: "Sofa",
    Sub_Category_Slug: "sofa",
    Category: "Cleaning",
    Date: "23 Sep 2023",
    Action: "",
  },
  {
    id: "5",
    Image: "service-08.jpg",
    Sub_Category: "Building",
    Sub_Category_Slug: "building",
    Category: "Construction",
    Date: "23 Sep 2023",
    Action: "",
  },
  {
    id: "6",
    Image: "service-07.jpg",
    Sub_Category: "Decoration",
    Sub_Category_Slug: "decoration",
    Category: "Interior",
    Date: "1 Sep 2023",
    Action: "",
  },
  {
    id: "7",
    Image: "service-09.jpg",
    Sub_Category: "Wall",
    Sub_Category_Slug: "wall",
    Category: "Painting",
    Date: "10 Sep 2023",
    Action: "",
  },
  {
    id: "8",
    Image: "service-12.jpg",
    Sub_Category: "Fitting",
    Sub_Category_Slug: "fitting",
    Category: "Plumbing",
    Date: "10 Sep 2023",
    Action: "",
  },
];

export default {
  data() {
    return {
      Select: ["A -> Z", "Z -> A"],
      columns,
      data,
    };
  },
};
</script>
