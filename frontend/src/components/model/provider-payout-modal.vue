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
  <!-- Set Payout -->
  <div
    class="modal fade wallet-modal"
    id="set-payout"
    data-bs-backdrop="static"
    data-bs-keyboard="false"
    tabindex="-1"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div
          class="modal-header d-flex align-items-center justify-content-between border-0"
        >
          <h5>Set Your Payouts</h5>
          <a href="javascript:void(0);" data-bs-dismiss="modal" aria-label="Close"
            ><i class="ti ti-circle-x-filled fs-20"></i
          ></a>
        </div>
        <div class="modal-body">
          <div class="row">
            <div class="col-md-4">
              <div class="bank-selection">
                <input
                  type="radio"
                  value="attach_link"
                  id="rolelink"
                  name="attachment"
                  checked
                />
                <label for="rolelink">
                  <img src="@/assets/img/icons/paypal.svg" alt="Paypal" />
                  <span class="role-check"><i class="fa-solid fa-circle-check"></i></span>
                </label>
              </div>
            </div>
            <div class="col-md-4">
              <div class="bank-selection">
                <input
                  type="radio"
                  value="attach_link"
                  id="rolelink1"
                  name="attachment"
                />
                <label for="rolelink1">
                  <img src="@/assets/img/icons/stripe.svg" alt="Stripe" />
                  <span class="role-check"><i class="fa-solid fa-circle-check"></i></span>
                </label>
              </div>
            </div>
            <div class="col-md-4">
              <div class="bank-selection">
                <input
                  type="radio"
                  value="attach_link"
                  id="rolelink2"
                  name="attachment"
                />
                <label for="rolelink2">
                  <img src="@/assets/img/icons/bank-transfer.svg" alt="image" />
                  <span class="role-check"><i class="fa-solid fa-circle-check"></i></span>
                </label>
              </div>
            </div>
          </div>
          <form>
            <div>
              <label for="amount" class="form-label">Card Number</label>
              <input type="text" id="amount" class="form-control" />
            </div>
          </form>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn bg-gray" data-bs-dismiss="modal">
            Cancel
          </button>
          <button type="button" class="btn btn-dark">Submit</button>
        </div>
      </div>
    </div>
  </div>
  <!-- /Set payout -->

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
            <button type="submit" class="btn btn-dark" data-bs-dismiss="modal">
              Delete Account
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
  <!-- /Delete Account -->

  <!-- Set Payout -->
  <div
    class="modal fade wallet-modal"
    id="withdraw"
    data-bs-keyboard="false"
    tabindex="-1"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div
          class="modal-header d-flex align-items-center justify-content-between border-0"
        >
          <h5>Withdraw</h5>
          <a href="javascript:void(0);" data-bs-dismiss="modal" aria-label="Close"
            ><i class="ti ti-circle-x-filled fs-20"></i
          ></a>
        </div>
        <div class="modal-body">
          <div class="bg-light border p-3 rounded mb-3">
            <div class="row g-3">
              <div class="col-lg-6">
                <div>
                  <p class="mb-1">Available Balance</p>
                  <span class="text-dark">$180</span>
                </div>
              </div>
              <div class="col-lg-6">
                <div>
                  <p class="mb-1">Payment Method</p>
                  <span class="text-dark">Paypal</span>
                </div>
              </div>
            </div>
          </div>
          <div>
            <label class="form-label">Enter Amount</label>
            <input type="text" class="form-control" />
          </div>
          <p class="d-flex align-items-center mt-2">
            <i class="feather-info me-2"></i>Minimum withdraw amount is $1.00
          </p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn bg-gray" data-bs-dismiss="modal">
            Cancel
          </button>
          <button type="button" class="btn btn-dark">Withdraw</button>
        </div>
      </div>
    </div>
  </div>
  <!-- /Set payout -->
</template>
