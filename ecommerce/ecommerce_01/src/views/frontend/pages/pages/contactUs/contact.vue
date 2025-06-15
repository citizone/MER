<template>
  <layout-header></layout-header>
  <breadcrumb-index :title="title" :text="text" :text1="text1" />

  <div class="page-wrapper">
    <contactcontent />

    <contactmap />

    <pages-footer></pages-footer>
  </div>
</template>

<script>
export default {
  data() {
    return {
      title: "Contact Us",
      text: "Home",
      text1: "Contact Us",
    };
  },
};
</script>
