<template>

  <index-six-banner />
  
  <index-six-company />

  <index-six-work />

  <index-six-team />

  <index-six-pricing />

  <index-six-footer />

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
      if (this.$route.path.includes("/home/index-6")) {
        document.body.classList.add("home-page-three");
      } else {
        document.body.classList.remove("home-page-three");
      }
    }
  }
};
</script>