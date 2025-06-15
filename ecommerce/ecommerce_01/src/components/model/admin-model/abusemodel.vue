<template>
  <div
    class="modal fade"
    id="add-abuse"
    tabindex="-1"
    aria-labelledby="exampleModalLabel"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="exampleModalLabel">Abuse Details</h5>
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
                <ul class="abuse-list">
                  <li>
                    <h6>Provider Name</h6>
                    <div class="table-profileimage">
                      <img
                        src="@/assets/admin_img/customer/user-01.jpg"
                        class="me-2"
                        alt="img"
                      />
                      <span>John Smith</span>
                    </div>
                  </li>
                  <li>
                    <h6>Username</h6>
                    <div class="table-profileimage">
                      <img
                        src="@/assets/admin_img/customer/user-02.jpg"
                        class="me-2"
                        alt="img"
                      />
                      <span>William</span>
                    </div>
                  </li>
                  <li>
                    <h6>Descriptions</h6>
                    <p>Lorem ipsum dolor sit</p>
                  </li>
                </ul>
              </div>
            </div>
          </div>
          <div class="modal-footer pt-0">
            <b-button type="button" variant="secondary" data-bs-dismiss="modal"
              >Close</b-button
            >
            <b-button type="submit" variant="primary">Save Changes</b-button>
          </div>
        </b-form>
      </div>
    </div>
  </div>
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
          <h5 class="modal-title" id="exampleModalLabel">Delete Abuse Reports</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <b-form @submit.prevent="submitFormOne">
          <div class="modal-body py-0">
            <div class="del-modal">
              <p>Are you sure want to Delete?</p>
            </div>
          </div>
          <div class="modal-footer pt-0">
            <b-button type="button" variant="secondary" data-bs-dismiss="modal"
              >Cancel</b-button
            >
            <b-button type="submit" variant="primary">Yes</b-button>
          </div>
        </b-form>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  methods: {
    submitForm() {
      this.$router.push("/admin/abuse-reports");
    },
    submitFormOne() {
      this.$router.push("/admin/abuse-reports");
    },
  },
};
</script>
