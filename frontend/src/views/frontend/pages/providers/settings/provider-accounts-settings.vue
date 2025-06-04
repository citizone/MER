<script>
import {ref} from "vue";

const value = ref();
const currentDate = ref(new Date());
export default {
  data() {
    return {
      isPasswordVisible: false,
      startdate: currentDate,
      dateFormat: "dd-MM-yyyy",
      tags: ["English", "Spanish"],
      GendSele: ["Select", "Male", "Female"],
      CurrenCode: ["Choose Currency", "Dollar", "Euro", "Rupee"],
    };
  },
  methods: {
    togglePasswordVisibility() {
      this.isPasswordVisible = !this.isPasswordVisible;
    },
  },
};
</script>
<template>
  <div class="provider-page">
    <provider-sidebar></provider-sidebar>
    <provider-header></provider-header>
    <!-- Page Wrapper -->
    <div class="page-wrapper">
      <div class="content container-fluid">
        <div class="row">
          <div class="col-md-10 mx-auto">
            <div class="d-flex justify-content-between align-items-center flex-wrap mb-4">
              <h5>Account Settings</h5>
            </div>
          </div>
        </div>
        <!-- Profile settings -->
        <div class="row">
          <div class="col-md-10 mx-auto">
            <!-- Account Settings -->
            <div class="card">
              <div class="card-body">
                <h6 class="user-title">Profile Picture</h6>
                <div class="pro-picture">
                  <div class="pro-img avatar avatar-xl">
                    <img
                      src="@/assets/img/user/user-02.jpg"
                      alt="user"
                      class="img-fluid rounded-circle"
                    />
                  </div>
                  <div class="pro-info">
                    <div class="d-flex mb-2">
                      <a
                        href="javascript:void(0);"
                        class="btn btn-dark btn-sm d-flex align-items-center me-3"
                        ><i class="ti ti-cloud-upload me-1"></i>Upload</a
                      >
                      <a
                        href="javascript:void(0);"
                        class="btn btn-light btn-sm d-flex align-items-center"
                        >Remove</a
                      >
                    </div>
                    <p class="fs-14">
                      *image size should be at least 320px big,and less then 500kb.
                      Allowed files .png and .jpg.
                    </p>
                  </div>
                </div>
                <h6 class="user-title">General Information</h6>
                <div class="general-info">
                  <div class="row">
                    <div class="col-md-6">
                      <div class="mb-3">
                        <label class="form-label">Name</label>
                        <input type="text" class="form-control" />
                      </div>
                    </div>
                    <div class="col-md-6">
                      <div class="mb-3">
                        <label class="form-label">User Name</label>
                        <input type="text" class="form-control" />
                      </div>
                    </div>
                    <div class="col-md-6">
                      <div class="mb-3">
                        <label class="form-label">Email</label>
                        <input type="email" class="form-control" />
                      </div>
                    </div>
                    <div class="col-md-6">
                      <div class="mb-3">
                        <label class="form-label">Mobile Number</label>
                        <input type="text" class="form-control" />
                      </div>
                    </div>
                    <div class="col-md-6">
                      <div class="mb-3">
                        <label class="form-label">Gender</label>
                        <vue-select
                          :options="GendSele"
                          id="gendsele"
                          placeholder="Select"
                        />
                      </div>
                    </div>
                    <div class="col-md-6">
                      <div class="mb-3">
                        <label class="form-label">Date of birth</label>
                        <div class="input-icon position-relative">
                          <date-picker
                            v-model="startdate"
                            placeholder=""
                            class="datetimepicker form-control"
                            :editable="true"
                            :clearable="false"
                            :input-format="dateFormat"
                          />
                          <span class="input-icon-addon"
                            ><i class="ti ti-calendar"></i
                          ></span>
                        </div>
                      </div>
                    </div>
                    <div class="col-md-12">
                      <div>
                        <label class="form-label">Your Bio</label>
                        <textarea class="form-control"></textarea>
                      </div>
                    </div>
                  </div>
                </div>
                <h6 class="user-title">Address</h6>
                <div class="row address-info">
                  <div class="col-md-12">
                    <div class="mb-3">
                      <label class="form-label">Address</label>
                      <input type="text" class="form-control" />
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label">Country</label>
                      <input type="text" class="form-control" />
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label">State</label>
                      <input type="text" class="form-control" />
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label">City</label>
                      <input type="text" class="form-control" />
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label">Postal Code</label>
                      <input type="text" class="form-control" />
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label">Currency Code</label>
                      <vue-select
                        :options="CurrenCode"
                        id="currencode"
                        placeholder="Choose Currency"
                      />
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label">Language</label>
                      <vue3-tags-input
                        class="input-tags form-control"
                        type="text"
                        id="specialist"
                        data-role="tagsinput"
                        name="specialist"
                        value="English,French,spanish"
                        :tags="tags"
                      />
                    </div>
                  </div>
                </div>
                <div class="acc-submit d-flex justify-content-end">
                  <a href="javascript:void(0);" class="btn btn-light me-3">Cancel</a>
                  <a href="javascript:void(0);" class="btn btn-dark">Save Changes</a>
                </div>
              </div>
            </div>
          </div>
          <!-- /Account Settings -->
        </div>
        <!-- /profile-settings -->
      </div>
    </div>
    <!-- /Page Wrapper -->
    <!-- Delete Account -->
    <div class="modal fade custom-modal" id="del-account">
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div
            class="modal-header d-flex align-items-center justify-content-between border-bottom"
          >
            <h5 class="modal-title">Delete Account</h5>
            <a href="javascript:void(0);" data-bs-dismiss="modal" aria-label="Close"
              ><i class="ti ti-circle-x-filled fs-20"></i
            ></a>
          </div>
          <form action="javascript:void(0);">
            <div class="modal-body">
              <p class="mb-3">
                Are you sure you want to delete This Account? To delete your account, Type
                your password.
              </p>
              <div class="mb-0">
                <label class="form-label">Password</label>
                <div class="pass-group">
                  <input
                    :type="isPasswordVisible ? 'text' : 'password'"
                    class="form-control pass-input"
                    placeholder="*************"
                  />
                  <span
                    @click="togglePasswordVisibility"
                    :class="
                      isPasswordVisible
                        ? 'toggle-password feather-eye'
                        : 'toggle-password feather-eye-off'
                    "
                  ></span>
                </div>
              </div>
            </div>
            <div class="modal-footer">
              <a
                href="javascript:void(0);"
                class="btn btn-light me-2"
                data-bs-dismiss="modal"
                >Cancel</a
              >
              <button type="submit" class="btn btn-dark" data-bs-dismiss="modal">Delete Account</button>
            </div>
          </form>
        </div>
      </div>
    </div>
    <!-- /Delete Account -->
  </div>
</template>
