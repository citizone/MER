<template>
  <div class="breadcrumb-bar text-center">
    <div class="container">
      <div class="row">
        <div class="col-md-12 col-12">
          <h2 class="breadcrumb-title mb-2">{{ title }}</h2>
          <nav aria-label="breadcrumb">
            <ol class="breadcrumb justify-content-center mb-0">
              <li class="breadcrumb-item">
                <router-link to="/home/"><i class="ti ti-home-2"></i></router-link>
              </li>
              <li class="breadcrumb-item">{{ text }}</li>
              <li class="breadcrumb-item active" aria-current="page">
                {{ text1 }}
              </li>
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
</template>
<script>
export default {
  component: {},
  props: {
    title: {
      type: String,
      default: "",
    },
    text: {
      type: String,
      default: "",
    },
    text1: {
      type: String,
      default: "",
    },
  },
};
</script>
