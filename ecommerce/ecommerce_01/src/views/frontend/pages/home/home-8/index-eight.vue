<template>

  <layout-header></layout-header>
  
  <index-eight-banner />

  <index-eight-popular />

  <index-eight-meet />

  <index-eight-customer />

  <index-eight-blog />

  <index-eight-footer />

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
      if (this.$route.path.includes("/home/index-8")) {
        document.body.classList.add("home-eight");
      } else {
        document.body.classList.remove("home-eight");
      }
    }
  }
};
</script>