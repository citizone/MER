<template>
    <layout-header></layout-header>

    <index-professional /> 

    <index-featureservice />

    <index-offering />

    <index-planing />

    <index-blog />

    <layout-footer />

    <index-two-modal></index-two-modal>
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
      if (this.$route.path.includes("/home/index-2")) {
        document.body.classList.add("body-two");
      } else {
        document.body.classList.remove("body-two");
      }
    }
  }
};
</script>