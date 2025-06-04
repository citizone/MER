<template>
  <layout-header></layout-header>
  <!-- Breadcrumb -->
  <div class="breadcrumb-bar text-center">
    <div class="container">
      <div class="row">
        <div class="col-md-12 col-12">
          <h2 class="breadcrumb-title mb-2">Categories</h2>
          <nav aria-label="breadcrumb">
            <ol class="breadcrumb justify-content-center mb-0">
              <li class="breadcrumb-item">
                <router-link to="/home/"><i class="ti ti-home-2"></i></router-link>
              </li>
              <li class="breadcrumb-item active" aria-current="page">Categories</li>
            </ol>
          </nav>
        </div>
      </div>
      <div class="breadcrumb-bg">
        <img
          src="@/assets/img/bg/breadcrumb-bg-01.png"
          class="breadcrumb-bg-1"
          alt="Img"
        />
        <img
          src="@/assets/img/bg/breadcrumb-bg-02.png"
          class="breadcrumb-bg-2"
          alt="Img"
        />
      </div>
    </div>
  </div>
  <!-- /Breadcrumb -->

  <div class="page-wrapper">
    <categoriescontent />

    <pages-footer></pages-footer>
  </div>
</template>

<script>
export default {
  data() {
    return {};
  },
};
</script>
