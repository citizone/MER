<template>
  <!-- Add Announcement -->
  <div class="modal fade" id="add-announcement">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Add Announcement</h5>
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
              <label class="form-label">Subject</label>
              <input type="text" class="form-control" />
            </div>
            <div class="mb-3">
              <label class="form-label">Message</label>
              <textarea class="form-control" rows="3"></textarea>
            </div>
            <div class="mb-4">
              <label class="form-label">Send To</label>
              <ul class="custom-radiosbtn">
                <li>
                  <label class="radiossets"
                    >Select All
                    <input type="radio" checked="checked" name="announcementSend" />
                    <span class="checkmark-radio"></span>
                  </label>
                </li>
                <li>
                  <label class="radiossets"
                    >User
                    <input type="radio" name="announcementSend" />
                    <span class="checkmark-radio"></span>
                  </label>
                </li>
                <li>
                  <label class="radiossets"
                    >Provider
                    <input type="radio" name="announcementSend" />
                    <span class="checkmark-radio"></span>
                  </label>
                </li>
              </ul>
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
  <!-- /Add Announcement -->

  <!-- Edit Announcement -->
  <div class="modal fade" id="edit-announcement">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Edit Announcement</h5>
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
              <label class="form-label">Subject</label>
              <input type="text" class="form-control" value="Offer" />
            </div>
            <div class="mb-3">
              <label class="form-label">Message</label>
              <textarea class="form-control" rows="3">
Special offers for service booking</textarea
              >
            </div>
            <div class="mb-4">
              <label class="form-label">Send To</label>
              <ul class="custom-radiosbtn">
                <li>
                  <label class="radiossets"
                    >Select All
                    <input type="radio" name="announcementSend" />
                    <span class="checkmark-radio"></span>
                  </label>
                </li>
                <li>
                  <label class="radiossets"
                    >User
                    <input type="radio" checked="checked" name="announcementSend" />
                    <span class="checkmark-radio"></span>
                  </label>
                </li>
                <li>
                  <label class="radiossets"
                    >Provider
                    <input type="radio" name="announcementSend" />
                    <span class="checkmark-radio"></span>
                  </label>
                </li>
              </ul>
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
  <!-- /Edit Announcement -->

  <!-- Delete Announcement -->
  <div class="modal fade" id="delete-announcement">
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
              <h4>Delete Announcement?</h4>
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
  <!-- /Delete Announcement -->
</template>
<script>
export default {
  data() {
    return {};
  },
};
</script>
