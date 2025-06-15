<template>
  <!-- Reschedule -->
  <div class="modal fade custom-modal reshchedule-modal" id="reschedule">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content doctor-profile">
        <div class="modal-body">
          <div class="hide-show" id="show-first">
            <booking-select-date></booking-select-date>
          </div>
          <div class="hide-show">
            <booking-information></booking-information>
          </div>
          <div class="hide-show">
            <booking-payment></booking-payment>
          </div>
          <div class="hide-show">
            <booking-gateway></booking-gateway>
          </div>
          <div class="hide-show">
            <booking-confirmation></booking-confirmation>
          </div>
        </div>
      </div>
    </div>
  </div>
  <!-- /Reschedule -->
</template>
<script>
export default {
  data() {
    return {};
  },
};
</script>
