<template>
  <!-- Add State -->
  <div class="modal fade" id="add-state">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Add State</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <div class="modal-body pt-0">
          <form>
            <div class="mb-3">
              <label class="form-label">Country</label>

              <vue-select
                :options="Counties"
                id="counties"
                placeholder="Select Country"
              />
            </div>
            <div class="mb-4">
              <label class="form-label">State Name</label>
              <input type="text" class="form-control" />
            </div>
            <div class="text-end">
              <button
                type="button"
                class="btn btn-secondary me-2"
                data-bs-dismiss="modal"
              >
                Cancel
              </button>
              <button type="submit" class="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
  <!-- /Add State -->

  <!-- Edit State -->
  <div class="modal fade" id="edit-state">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Edit State</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <div class="modal-body pt-0">
          <form>
            <div class="mb-3">
              <label class="form-label">Country</label>
              <vue-select
                :options="Counties1"
                id="counties1"
                placeholder="Select Country"
              />
            </div>
            <div class="mb-4">
              <label class="form-label">State Name</label>
              <input type="text" class="form-control" value="Swains Island" />
            </div>
            <div class="text-end">
              <button
                type="button"
                class="btn btn-secondary me-2"
                data-bs-dismiss="modal"
              >
                Cancel
              </button>
              <button type="submit" class="btn btn-primary">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </div>
  <!-- /Edit State -->

  <!-- Delete State -->
  <div class="modal fade" id="delete-state">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <button
            type="button"
            class="btn-close"
            data-bs-dismiss="modal"
            aria-label="Close"
          ></button>
        </div>
        <div class="modal-body pt-0">
          <div class="text-center">
            <i class="feather feather-trash-2 text-danger fs-1"></i>
            <div class="mt-4">
              <h4>Delete State?</h4>
              <p class="text-muted mb-0">Are you sure want to delete this?</p>
            </div>
          </div>
          <div class="d-flex gap-2 justify-content-center mt-4">
            <button type="button" class="btn w-sm btn-secondary" data-bs-dismiss="modal">
              Close
            </button>
            <button type="button" class="btn w-sm btn-danger">Yes, Delete It!</button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <!-- /Delete State -->
</template>
<script>
export default {
  data() {
    return {
      Counties: ["Select Country", "United State", "India"],
      Counties1: ["Select Country", "United State", "India"],
    };
  },
};
</script>
