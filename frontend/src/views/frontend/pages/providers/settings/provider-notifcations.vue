<script>
export default {
  data() {
    return {
      isPasswordVisible: false,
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
          <div class="d-flex justify-content-between align-items-center flex-wrap mb-4">
            <h5>Notifications</h5>
          </div>
        </div>
        <div class="row justify-content-center">
          <div class="col-xl-12 col-lg-12">
            <!-- General Notification -->
            <div class="custom-datatable-filter table-responsive notification">
              <table class="table datatable">
                <thead class="thead-light">
                  <tr>
                    <th>General Notifications</th>
                    <th>Push</th>
                    <th>Email</th>
                    <th>SMS</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <p>General Notifications Newsletter</p>
                      <span class="fs-12 text-gray"
                        >Manage notification settings for timely newsletter updates.</span
                      >
                    </td>

                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-1"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-2"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-3"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <p>Daily Updates</p>
                      <span class="fs-12 text-gray"
                        >Set your notification preferences for daily updates.</span
                      >
                    </td>

                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-4"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-5"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input type="checkbox" id="status-6" class="form-check-input" />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <!-- /General Notification -->

            <!-- Booking Notification -->
            <div class="custom-datatable-filter table-responsive notification">
              <table class="table datatable">
                <thead class="thead-light">
                  <tr>
                    <th>Booking</th>
                    <th>Push</th>
                    <th>Email</th>
                    <th>SMS</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <p>Booking Request</p>
                      <span class="fs-12 text-gray"
                        >Enable notifications to stay updated on your booking
                        requests.</span
                      >
                    </td>

                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input type="checkbox" id="status-7" class="form-check-input" />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-8"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-9"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <p>Booking Status</p>
                      <span class="fs-12 text-gray"
                        >Get instant notifications on your booking status.</span
                      >
                    </td>

                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-10"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-11"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input type="checkbox" id="status-12" class="form-check-input" />
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <p>Refund Request</p>
                      <span class="fs-12 text-gray"
                        >Receive updates on your refund request status instantly.</span
                      >
                    </td>

                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input type="checkbox" id="status-13" class="form-check-input" />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-14"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input type="checkbox" id="status-15" class="form-check-input" />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <!-- /Booking Notification -->

            <!-- Subscription  Notification -->
            <div class="custom-datatable-filter table-responsive notification">
              <table class="table datatable">
                <thead class="thead-light">
                  <tr>
                    <th>Subscription</th>
                    <th>Push</th>
                    <th>Email</th>
                    <th>SMS</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <p>Subscription Notification</p>
                      <span class="fs-12 text-gray"
                        >Stay updated with notifications about your subscription.</span
                      >
                    </td>

                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input type="checkbox" id="status-16" class="form-check-input" />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-17"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-18"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <!-- /Subscription  Notification -->

            <!-- Wallet  Notification -->
            <div class="custom-datatable-filter table-responsive notification">
              <table class="table datatable">
                <thead class="thead-light">
                  <tr>
                    <th>Wallet</th>
                    <th>Push</th>
                    <th>Email</th>
                    <th>SMS</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>
                      <p>Wallet Notification</p>
                      <span class="fs-12 text-gray"
                        >Get notifications for all wallet transactions and updates.</span
                      >
                    </td>

                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input type="checkbox" id="status-19" class="form-check-input" />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-20"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                    <td>
                      <div class="d-flex align-items-center form-check form-switch">
                        <input
                          type="checkbox"
                          id="status-21"
                          class="form-check-input"
                          checked
                        />
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <!-- /Wallet  Notification -->
          </div>
        </div>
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
          <form action="#">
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
