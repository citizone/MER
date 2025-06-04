<template>
  <!-- Paypal -->
  <div class="modal fade" id="paypal-config">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Paypal Configuration</h5>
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
              <label class="form-label">Api Client ID</label>
              <input type="text" class="form-control" placeholder="Enter Your Id" />
            </div>
            <div class="mb-4">
              <label class="form-label">Api Client Secret</label>
              <input
                type="text"
                class="form-control"
                placeholder="Enter Api Client Secret"
              />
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
  <!-- /Paypal -->
</template>
