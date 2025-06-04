<template>

  <layout-header></layout-header>

  <index-ten-banner />

  <index-ten-popular />

  <index-ten-service />

  <index-ten-provider />

  <index-ten-testimonial />

  <index-ten-pricing />

  <index-ten-partner />

  <index-ten-footer />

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
      if (this.$route.path.includes("/home/index-10")) {
        document.body.classList.add("home-ten");
      } else {
        document.body.classList.remove("home-ten");
      }
    }
  }
};
</script>