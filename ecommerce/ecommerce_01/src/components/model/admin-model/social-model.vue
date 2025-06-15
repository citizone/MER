<template>
  <!-- Facebook Auth -->
  <div class="modal fade" id="facebook-auth">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Facebook API Crediential</h5>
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
              <label class="form-label">API Client ID</label>
              <input type="text" class="form-control" placeholder="Enter API Client ID" />
            </div>
            <div class="mb-4">
              <label class="form-label">API Client Secret Key </label>
              <input
                type="text"
                class="form-control"
                placeholder="Enter API Client Secret Key"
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
  <!-- /Facebook Auth -->

  <!-- Google Auth -->
  <div class="modal fade" id="google-auth">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Google API Crediential</h5>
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
              <label class="form-label">API Client ID</label>
              <input type="text" class="form-control" placeholder="Enter API Client ID" />
            </div>
            <div class="mb-4">
              <label class="form-label">API Client Secret Key </label>
              <input
                type="text"
                class="form-control"
                placeholder="Enter API Client Secret Key"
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
  <!-- /Google Auth -->
</template>
