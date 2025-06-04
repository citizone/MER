<template>
  <layout-header></layout-header>
  <page-breadcrumb :title="title" :text="text" :text1="text1" />

  <div class="page-wrapper">
    <faqcontent />
  </div>
  <pages-footer></pages-footer>
</template>

<script>
export default {
  data() {
    return {
      title: "Frequently Asked Questions",
      text: "Home",
      text1: "Frequently Asked Questions",
    };
  },
};
</script>
