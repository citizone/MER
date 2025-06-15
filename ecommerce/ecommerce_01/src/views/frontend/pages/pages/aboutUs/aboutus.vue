<template>
  <layout-header></layout-header>
  <breadcrumb-index :title="title" :text="text" :text1="text1" />

  <div class="page-wrapper">
    <about-us />

    <about-provider />

    <aboutclient />

    <pages-footer></pages-footer>
  </div>
</template>

<script>
export default {
  data() {
    return {
      title: "About Us",
      text: "Home",
      text1: "About Us",
    };
  },
};
</script>
