<template>
  <!-- Additional Services -->
  <section class="additional-service-section">
    <div class="container">
      <div class="row">
        <div class="col-md-12 text-center">
          <div class="section-heading section-heading-nine aos" data-aos="fade-up">												
            <span class="title-badge">Additional Serrvices</span>
            <h2>Our Added <span>Services</span></h2>
          </div>
        </div>
      </div>
      <div class="row">
        <div class="col-md-12">
          <div class="owl-carousel additional-slider">
            <Carousel :wrap-around="true" :settings="settings" :breakpoints="breakpoints">
              <Slide v-for="item in indexnineadditional" :key="item.id">
                <div class="service-widget service-widget-nine service-widget-nine-two aos"
                  data-aos="fade-up">
                  <div class="service-img">
                    <router-link to="/details/service-details">
                      <img class="img-fluid serv-img" alt="Service Image"
                        :src="require(`@/assets/img/services/${item.image}`)">
                    </router-link>
                  </div>
                  <div class="service-content service-feature-nine">
                    <span>{{item.mechanics}}</span>
                    <h5 class="title"><router-link to="/details/service-details">{{item.sevice}}</router-link></h5>
                  </div>
                </div>
              </Slide>
              <template #addons>
                <Pagination />
              </template>
            </Carousel>
          </div>
        </div>
      </div>
      <div class="row align-items-center">
        <div class="col-sm-6">
          <div class="slidernav1 dots-bottom owl-dots text-center text-md-start"></div>
        </div>
        <div class="col-sm-6">
          <div class="btn-service-nine text-center text-md-end aos" data-aos="fade-up">
            <router-link to="/service/services-grid" class="btn btn-primary btn-view">View all 255 Services</router-link>
          </div>						
        </div>
      </div>
    </div>
  </section>
  <!-- /Additional Services -->
</template>

<script>
import {Carousel, Navigation, Pagination, Slide} from "vue3-carousel";
import indexnineadditional from "@/assets/json/indexnineadditional.json";
import "vue3-carousel/dist/carousel.css";

export default {
  data() {
    return {
      indexnineadditional: indexnineadditional,
      settings: {
        itemsToShow: 1,
        snapAlign: "center",
        loop: true,
        margin: 24,
      },

      breakpoints: {
        575: {
          itemsToShow: 1,
          snapAlign: "center",
        },
        // 700px and up
        767: {
          itemsToShow: 1,
          snapAlign: "center",
        },
        // 991px and up
        991: {
          itemsToShow: 4,
          snapAlign: "center",
        },
        // 1024 and up
        1024: {
          itemsToShow: 4,
          snapAlign: "start",
        },
      },
    };
  },
  components: {
    Carousel,
    Slide,
    Pagination,
    Navigation,
  },
};
</script>
