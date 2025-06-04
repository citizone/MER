<template>

  <layout-header></layout-header>

  <index-five-banner />

  <index-five-catering />

  <index-five-categories />

  <index-five-work />

  <index-five-services />

  <index-five-blog />

  <index-five-footer />

</template>

<script>
export default {
  mounted() {
    this.updateBodyClass();
  },
  watch: {
    // Watch for route changes
    $route() {
      this.updateBodyClass();
    }
  },
  methods: {
    updateBodyClass() {
      if (this.$route.path.includes("/home/index-5")) {
        document.body.classList.add("home-page-four");
      } else {
        document.body.classList.remove("home-page-four");
      }
    }
  }
};
</script>