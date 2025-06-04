<template>
  <layout-header></layout-header>
  <page-breadcrumb :title="title" :text="text" :text1="text1" />

  <div class="page-wrapper">
    <privacypolicycontent />

    <pages-footer></pages-footer>
  </div>
</template>

<script>
export default {
  data() {
    return {
      title: "Privacy Policy",
      text: "Home",
      text1: "Privacy Policy",
    };
  },
};
</script>
