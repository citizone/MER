<template>
    <layout-header></layout-header>

    <index-four-banner />

    <index-four-appointment />

    <index-four-service />

    <index-four-work />

    <index-four-latest />

    <index-four-footer />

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
      if (this.$route.path.includes("/home/index-4")) {
        document.body.classList.add("home-four");
      } else {
        document.body.classList.remove("home-four");
      }
    }
  }
};
</script>