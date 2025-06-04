<template>
  <!-- Add Testimonial -->
  <div class="modal fade" id="add-testimonial">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Add Testimonial</h5>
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
            <div class="profile-upload mb-3">
              <div class="profile-upload-img">
                <img src="@/assets/admin_img/customer/user-01.jpg" alt="img" />
              </div>
              <div class="profile-upload-content">
                <div class="profile-upload-btn">
                  <div class="profile-upload-file">
                    <input type="file" id="imgInp1" />
                    <a href="javascript:void(0);" class="btn btn-upload">Upload</a>
                  </div>
                  <a href="javascript:void(0);" class="btn btn-remove">Remove</a>
                </div>
                <div class="profile-upload-para">
                  <p>
                    * Recommends a minimum size of 320 x 320 pixels. Allowed files .png
                    and .jpg.
                  </p>
                </div>
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label">Name</label>
              <input type="text" class="form-control" />
            </div>
            <div class="mb-3">
              <label class="form-label">Job Title</label>
              <input type="text" class="form-control" />
            </div>
            <div class="mb-3">
              <label class="form-label">Ratings</label>
              <div class="rating">
                <i class="fas fa-star filled me-1"></i>
                <i class="fas fa-star filled me-1"></i>
                <i class="fas fa-star filled me-1"></i>
                <i class="fas fa-star filled me-1"></i>
                <i class="fas fa-star"></i>
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label">Content</label>
              <textarea class="form-control"></textarea>
            </div>
            <div class="form-groupheads d-flex d-flex justify-content-between mb-4">
              <h2>Status</h2>
              <div class="active-switch">
                <label class="switch">
                  <input type="checkbox" checked="" />
                  <span class="sliders round"></span>
                </label>
              </div>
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
  <!-- /Add Testimonial -->

  <!-- Edit Testimonial -->
  <div class="modal fade" id="edit-testimonial">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Edit Testimonial</h5>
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
            <div class="profile-upload mb-3">
              <div class="profile-upload-img">
                <img src="@/assets/admin_img/customer/user-01.jpg" alt="img" />
              </div>
              <div class="profile-upload-content">
                <div class="profile-upload-btn">
                  <div class="profile-upload-file">
                    <input type="file" id="imgInp" />
                    <a href="javascript:void(0);" class="btn btn-upload">Upload</a>
                  </div>
                  <a href="javascript:void(0);" class="btn btn-remove">Remove</a>
                </div>
                <div class="profile-upload-para">
                  <p>
                    * Recommends a minimum size of 320 x 320 pixels. Allowed files .png
                    and .jpg.
                  </p>
                </div>
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label">Name</label>
              <input type="text" class="form-control" value="John Smith" />
            </div>
            <div class="mb-3">
              <label class="form-label">Job Title</label>
              <input type="text" class="form-control" value="CEO" />
            </div>
            <div class="mb-3">
              <label class="form-label">Ratings</label>
              <div class="rating">
                <i class="fas fa-star filled me-1"></i>
                <i class="fas fa-star filled me-1"></i>
                <i class="fas fa-star filled me-1"></i>
                <i class="fas fa-star filled me-1"></i>
                <i class="fas fa-star"></i>
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label">Content</label>
              <textarea class="form-control">Good Experience for technologies</textarea>
            </div>
            <div class="form-groupheads d-flex d-flex justify-content-between mb-4">
              <h2>Status</h2>
              <div class="active-switch">
                <label class="switch">
                  <input type="checkbox" checked="" />
                  <span class="sliders round"></span>
                </label>
              </div>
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
  <!-- /Edit Testimonial -->

  <!-- Delete Testimonial -->
  <div class="modal fade" id="delete-testimonial">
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
              <h4>Delete Testimonial?</h4>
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
  <!-- /Delete Testimonial -->
</template>
<script>
export default {
  data() {
    return {};
  },
};
</script>
