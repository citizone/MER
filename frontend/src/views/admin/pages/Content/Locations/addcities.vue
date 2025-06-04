<template>
  <div class="main-wrapper">
    <layout></layout>
    <adminsidebar></adminsidebar>

    <div class="page-wrapper">
      <div class="content">
        <b-form @submit.prevent="submitForm">
          <div class="row">
            <div class="col-lg-7 col-sm-12 m-auto">
              <div class="content-page-header">
                <h5>Add City</h5>
              </div>
              <div class="row">
                <div class="col-lg-12">
                  <div class="form-group">
                    <label>Country</label>
                    <vue-select :options="Country" placeholder="Select Country" />
                  </div>
                </div>
                <div class="col-lg-12">
                  <div class="form-group">
                    <label>State</label>
                    <vue-select :options="State" placeholder="Select State" />
                  </div>
                </div>
                <div class="col-lg-12">
                  <div class="form-group">
                    <label>City Name</label>
                    <b-form-input
                      type="text"
                      class="form-control"
                      placeholder="Enter City Name"
                    />
                  </div>
                </div>
                <div class="col-lg-12">
                  <div class="btn-path">
                    <a href="javascript:void(0);" class="btn btn-cancel me-3">Cancel</a>
                    <b-button type="submit" variant="primary"> Add City </b-button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </b-form>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  data() {
    return {
      Country: ["Select Country", "United State", "India"],
      State: ["Select State", "Swains Island", "Andorra la Vella"],
    };
  },
  methods: {
    submitForm() {
      this.$router.push("cities");
    },
  },
};
</script>
