<template>
    <index-seven-headertop />

    <layout-header></layout-header>

    <index-seven-banner />

    <index-seven-service />

    <index-seven-mechanics />

    <index-seven-customer />

    <index-seven-additional />

    <index-seven-blog />

    <index-seven-partner />

    <index-seven-footer />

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
      if (this.$route.path.includes("/home/index-7")) {
        document.body.classList.add("home-7");
      } else {
        document.body.classList.remove("home-7");
      }
    }
  }
};
</script>