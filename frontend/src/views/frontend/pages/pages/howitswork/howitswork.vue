<template>
  <layout-header></layout-header>
  <breadcrumb-index :title="title" :text="text" :text1="text1" />

  <div class="page-wrapper">
    <howitsworkcontent />

    <pages-footer></pages-footer>
  </div>
</template>

<script>
export default {
  data() {
    return {
      title: "How It Works",
      text: "Home",
      text1: "How It Works",
    };
  },
};
</script>
