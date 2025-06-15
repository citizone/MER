<template>
    <header-top />
    <layout-header></layout-header>

    <index-three-hero />

    <index-three-featuredservice />

    <index-three-popular />

    <index-three-pricing />

    <index-three-client />

    <index-three-partners />

    <index-three-footer />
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
      if (this.$route.path.includes("/home/index-3")) {
        document.body.classList.add("body-one");
      } else {
        document.body.classList.remove("body-one");
      }
    }
  }
};
</script>