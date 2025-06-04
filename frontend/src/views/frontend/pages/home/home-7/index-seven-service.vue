<template>
  <!-- Our Services -->
  <section class="service-nine-section section">
    <div class="container">
      <div class="row">
        <div class="col-md-12 text-center">
          <div class="section-heading section-heading-nine aos" data-aos="fade-up">
            <span class="title-badge">Trusted & Quality Services</span>
            <h2>Our <span>Services</span></h2>
          </div>
        </div>
      </div>
      <div class="row">
        <div class="col-md-12">
          <div class="owl-carousel service-nine-slider">
            <Carousel :wrap-around="true" :settings="settings" :breakpoints="breakpoints">
              <Slide v-for="item in indexnineservice" :key="item.id">
                <div class="service-widget service-widget-nine aos" data-aos="fade-up">
                  <div class="service-img">
                    <router-link to="/details/service-details">
                      <img class="img-fluid serv-img" alt="Service Image"
                      :src="require(`@/assets/img/services/${item.image}`)">
                    </router-link>
                  </div>
                  <div class="service-content service-feature-nine">
                    <div class="shop-content-logo">
                      <img :src="require(`@/assets/img/icons/${item.icon}`)" alt="image">
                    </div>
                    <span>{{ item.Mechanics }}</span>
                    <h5><router-link to="/details/service-details">{{ item.title }}</router-link></h5>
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
          <div class="slidernav dots-bottom owl-dots text-center text-md-start"></div>
        </div>
        <div class="col-sm-6">
          <div class="btn-service-nine text-center text-md-end aos" data-aos="fade-up">
            <router-link to="/service/services-grid" class="btn btn-primary btn-view">View all 255 Services</router-link>
          </div>						
        </div>
      </div>
    </div>
  </section>
  <!-- /Our Services -->

  <!-- Featured Services -->
  <section class="feature-service-nine section">
    <div class="container">
      <div class="row">
        <div class="col-md-12 text-center">
          <div class="section-heading section-heading-nine aos" data-aos="fade-up">
            <p>TRUSTED & QUALITY SERVICE</p>
            <h2>Featured Services</h2>
          </div>
        </div>
      </div>
      <div class="row">
        <div
          class="col-lg-4 col-md-6 col-sm-6 col-12"
          v-for="item in IndexNineFeatured"
          :key="item.id"
        >
          <div class="service-widget service-widget-nine">
            <div class="service-img">
              <router-link to="/details/service-details" class="service-image">
                <img class="img-fluid serv-img" alt="Service Image"
                :src="require(`@/assets/img/services/${item.imageSrc}`)">
              </router-link>
              <div class="item-info items-nine justify-content-between">
                <img :src="require(`@/assets/img/profiles/${item.profileImageSrc}`)" alt="user">
                <div class="rating">
                  <i class="fa-solid fa-star filled me-1"></i>
                  <i class="fa-solid fa-star filled me-1"></i>
                  <i class="fa-solid fa-star filled me-1"></i>
                  <i class="fa-solid fa-star filled me-1"></i>
                  <i class="fa-solid fa-star filled me-1"></i>
                  <span>({{ item.numRatings }})</span>
                </div>
              </div>
            </div>
            <div class="service-content service-content-nine">
              <span class="sub-title">{{ item.serviceType }}</span>
              <h3 class="title">
                <router-link to="/details/service-details">{{ item.serviceName }}</router-link>
              </h3>
              <div class="feature-content d-flex align-items-center justify-content-between">
                <div class="feature-address">
                  <p><i class="feather-clock me-2"></i>{{ item.openingHours }}</p>
                  <p><i class="feather-map-pin me-2"></i>{{ item.location }}</p>
                </div>
                <h5 class="text-primary">{{ item.price }}</h5>
              </div>
              <div class="service-link">
                <router-link to="/booking/booking" class="btn btn-light w-100">Book Appointment</router-link>
              </div>
            </div>
          </div>
        </div>
        <div class="btn-service-nine text-center aos" data-aos="fade-up">
          <router-link to="/service/search" class="btn btn-primary btn-view">View all 255 Services</router-link>
        </div>
      </div>
    </div>
  </section>
  <!-- /Featured Services -->
</template>

<script>
import {Carousel, Navigation, Pagination, Slide} from "vue3-carousel";
import indexnineservice from "@/assets/json/indexnineservice.json";
import IndexNineFeatured from "@/assets/json/indexninefeatured.json";
import "vue3-carousel/dist/carousel.css";

export default {
  data() {
    return {
      indexnineservice: indexnineservice,
      IndexNineFeatured: IndexNineFeatured,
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
          itemsToShow: 3,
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
