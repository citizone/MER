<template>
  <!--change email-no -->
  <div
    class="modal fade"
    id="send-email"
    tabindex="-1"
    aria-labelledby="exampleModalLabel"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Send Newsletter</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <form @submit.prevent="submitForm">
          <div class="modal-body py-0">
            <div class="row">
              <div class="col-md-12">
                <div class="form-group">
                  <label>Email</label>
                  <input
                    type="text"
                    class="form-control"
                    placeholder="Enter Email Address"
                  />
                </div>
              </div>
              <div class="col-md-12">
                <div class="form-group">
                  <label>Subject</label>
                  <input type="text" class="form-control" placeholder="Enter Subject" />
                </div>
              </div>
              <div class="col-md-12">
                <div class="form-group">
                  <label>Content</label>
                  <SummernoteEditor
                    v-model="myValue"
                    @update:modelValue="summernoteChange($event)"
                    @summernoteImageLinkInsert="summernoteImageLinkInsert"
                    id="editor"
                  />
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer pt-0">
            <button type="submit" class="btn btn-primary">Save</button>
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">
              Close
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!--change email-no -->
  <div
    class="modal fade"
    id="add-subscriber"
    tabindex="-1"
    aria-labelledby="exampleModalLabel"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title">Add New Subscriber</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <form @submit.prevent="submitForm">
          <div class="modal-body py-0">
            <div class="row">
              <div class="col-md-12">
                <div class="form-group">
                  <label>Email</label>
                  <input
                    type="text"
                    class="form-control"
                    placeholder="Enter Email Address"
                  />
                </div>
              </div>
            </div>
          </div>
          <div class="modal-footer pt-0">
            <button type="submit" class="btn btn-primary">Submit</button>
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">
              Close
            </button>
          </div>
        </form>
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
          <h5 class="modal-title" id="exampleModalLabel">Delete Email Newsletter</h5>
          <button
            type="button"
            class="btn-close close-modal"
            data-bs-dismiss="modal"
            aria-label="Close"
          >
            <i class="feather feather-x"></i>
          </button>
        </div>
        <form @submit.prevent="submitForm">
          <div class="modal-body py-0">
            <div class="del-modal">
              <p>Are you sure want to Delete?</p>
            </div>
          </div>
          <div class="modal-footer pt-0">
            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">
              Cancel
            </button>
            <button type="submit" class="btn btn-primary">Yes</button>
          </div>
        </form>
      </div>
    </div>
  </div>
  <!-- /Delete -->
</template>
<script>
import {Content} from "ant-design-vue/lib/layout/layout";
import SummernoteEditor from "vue3-summernote-editor";

export default {
  components: {
    SummernoteEditor,
  },
  data() {
    return {
      myValue: Content,
    };
  },
  methods: {
    summernoteChange(newValue) {
      console.log("summernoteChange", newValue);
    },
    summernoteImageLinkInsert(...args) {
      console.log("summernoteImageLinkInsert()", args);
    },
    submitForm() {
      this.$router.push("/email-newsletter");
    },
  },
};
</script>
