<script>
import FullCalendar from "@fullcalendar/vue3";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import {ref} from "vue";

const currentDate = ref(new Date());
export default {
  data() {
    return {
      startdate: currentDate,
      events: [],
      calendarOptions: {
        plugins: [
          dayGridPlugin,
          timeGridPlugin,
          interactionPlugin, // needed for dateClick
        ],
        headerToolbar: {
          left: "title, prev,today next",
          right: "dayGridMonth,timeGridWeek,timeGridDay,listMonth",
        },
        events: [
          {
            title: "12:30am Laptop serv...",
            start: currentDate,
            textColor: "#242B3A",
            className: "fc-event-title",
          },
          {
            title: "10:00am House Clean..",
            start: "2024-09-04",
            end: "2024-09-04",
            textColor: "#242B3A",
          },
          {
            title: "11:00am Washing ...",
            start: "2024-09-05",
            end: "2024-09-05",
            textColor: "#242B3A",
          },
          {
            title: "02:00pm Toughened...",
            start: "2024-09-10",
            end: "2024-09-10",
            textColor: "#242B3A",
          },
          {
            title: "05:00pm Interior ...",
            start: "2024-09-16",
            end: "2024-09-16",
            textColor: "#242B3A",
          },
          {
            title: "01:00pm Building....",
            start: "2024-09-18",
            end: "2024-09-18",
            textColor: "#242B3A",
          },
        ],

        initialView: "dayGridMonth",
        editable: true,
        selectable: true,
        selectMirror: true,
        dayMaxEvents: true,
        weekends: true,
      },
    };
  },
  props: {
    msg: String,
  },
  components: {
    FullCalendar,
  },
};
</script>
<template>
  <div class="provider-page">
    <provider-sidebar></provider-sidebar>
    <provider-header></provider-header>
    <div class="page-wrapper">
      <div class="content container-fluid">
        <div class="d-flex justify-content-between align-items-center flex-wrap mb-4">
          <h5>Holiday & Leave</h5>
          <div class="d-flex align-items-center">
            <router-link to="/provider/provider-leave-history" class="btn btn-light me-2"
              ><i class="feather-file-text"></i> Leave History</router-link
            >
            <a
              href="javascript:void(0);"
              class="btn btn-light me-2"
              data-bs-toggle="modal"
              data-bs-target="#add-holiday"
              ><i class="feather-plus"></i> Add Holiday</a
            >
            <a
              href="javascript:void(0);"
              class="btn btn-dark add-set"
              data-bs-toggle="modal"
              data-bs-target="#add-leave"
              ><i class="feather-plus"></i> Add Leave</a
            >
          </div>
        </div>

        <!-- calendar -->
        <div class="row">
          <div class="col-md-12">
            <div id="calendar-book">
              <FullCalendar :options="calendarOptions" :events="events"></FullCalendar>
            </div>
          </div>
        </div>
        <!-- /calendar -->
      </div>
    </div>
    <provider-holiday-modal></provider-holiday-modal>
  </div>
</template>
