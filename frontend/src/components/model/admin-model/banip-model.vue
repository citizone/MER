<template>
  <!-- Add Ban IP Address -->
  <div
    class="modal fade"
    id="add-tax"
    tabindex="-1"
    aria-labelledby="exampleModalLabel"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="exampleModalLabel">Add Ban IP Address</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <b-form @submit.prevent="submitForm">
          <div class="modal-body py-0">
            <div class="row">
              <div class="col-12">
                <div class="form-group">
                  <label>IP Address</label>
                  <b-form-input
                    type="text"
                    class="form-control"
                    placeholder="Enter IP Address"
                  />
                </div>
              </div>
              <div class="col-12">
                <div class="form-group">
                  <label>Reason for Ban</label>
                  <b-form-input
                    type="text"
                    class="form-control"
                    placeholder="Enter Reason"
                  />
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer pt-0">
            <b-button type="button" variant="secondary" data-bs-dismiss="modal"
              >Close</b-button
            >
            <b-button type="submit" variant="primary" data-bs-dismiss="modal"
              >Submit</b-button
            >
          </div>
        </b-form>
      </div>
    </div>
  </div>
  <!-- /Add Ban IP Address -->

  <!-- Edit Ban IP Address -->
  <div
    class="modal fade"
    id="edit-tax"
    tabindex="-1"
    aria-labelledby="exampleModalLabel"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="exampleModalLabel">Edit Ban IP Address</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <b-form @submit.prevent="submitForm">
          <div class="modal-body py-0">
            <div class="row">
              <div class="col-12">
                <div class="form-group">
                  <label>IP Address</label>
                  <b-form-input
                    type="text"
                    class="form-control"
                    placeholder="Enter IP Address"
                    value="210.10.444"
                  />
                </div>
              </div>
              <div class="col-12">
                <div class="form-group">
                  <label>Reason for Ban</label>
                  <b-form-input
                    type="text"
                    class="form-control"
                    placeholder="Enter Reason"
                    value="Lorem ipsum dolor sit amet"
                  />
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer pt-0">
            <b-button type="button" variant="secondary" data-bs-dismiss="modal"
              >Close</b-button
            >
            <b-button type="submit" variant="primary" data-bs-dismiss="modal"
              >Submit</b-button
            >
          </div>
        </b-form>
      </div>
    </div>
  </div>

  <!-- Delete -->
  <div
    class="modal fade"
    id="delete-item"
    tabindex="-1"
    aria-labelledby="exampleModalLabel"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="exampleModalLabel">Delete Ban Ip Address</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <b-form @submit.prevent="submitForm">
          <div class="modal-body py-0">
            <div class="del-modal">
              <p>Are you sure want to Delete?</p>
            </div>
          </div>
          <div class="modal-footer pt-0">
            <b-button type="button" class="secondary" data-bs-dismiss="modal"
              >Cancel</b-button
            >
            <b-button type="submit" variant="primary" data-bs-dismiss="modal"
              >Yes</b-button
            >
          </div>
        </b-form>
      </div>
    </div>
  </div>
  <!-- /Delete -->
</template>

<script>
export default {
  methods: {
    submitForm() {
      this.$router.push("/ban-ip-address");
    },
  },
};
</script>
