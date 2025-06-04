<template>
  <!-- Services Section -->
  <section class="services-section stylists-section">
    <div class="container">
      <div class="services-header aos" data-aos="fade-up">
        <div class="row">
          <div class="col-md-12">
            <div class="section-content">
              <h2>Featured Stylists</h2>
              <div class="our-img-all-1">
                <img src="@/assets/img/icons/cuttor-small.svg" alt="Scissor">
              </div>
              <p>Our Barbershop & Tattoo Salon provides classic services combined with innovative
                techniques.</p>
            </div>
          </div>
        </div>
      </div>
      <div class="row">
        <div class="col-md-12">
          <div class="owl-carousel stylists-slider aos" data-aos="fade-up">
            <Carousel :wrap-around="true" :settings="settings" :breakpoints="breakpoints">
              <Slide v-for="item in indexthreestylists" :key="item.id">
                <div class="stylists-all card">
                  <div class="card-body">
                    <div class="stylists-main-img">
                      <router-link to="/details/service-details">
                        <img class="img-fluid serv-image" alt="Service Image"
                        :src="require(`@/assets/img/profiles/${item.image}`)">
                      </router-link>
                    </div>
                    <div class="stylists-bottom">
                      <div class="stylists-rating mb-1">
                        <div class="rating mb-0">
                          <i class="fas fa-star filled me-1"></i>
                          <i class="fas fa-star filled me-1"></i>
                          <i class="fas fa-star filled me-1"></i>
                          <i class="fas fa-star filled me-1"></i>
                          <i class="fas fa-star filled me-1"></i>
                        </div>
                      </div>
                      <div class="stylists-foot">							
                        <h4 class="mb-2"><router-link to="/details/service-details">{{ item.name }}</router-link></h4>
                        <h6 class="mb-1">{{ item.booking }}</h6>
                      </div>
                    </div>
                  </div>

                </div>
              </Slide>
              <template #addons>
                <Navigation />
              </template>
            </Carousel>
          </div>
        </div>
      </div>
    </div>
  </section>
  <!-- /service Section -->

  <!-- Service Section -->
  <section class="service-section populars-section">
    <div class="container">
      <div class="services-header aos" data-aos="fade-up">
        <div class="row">
          <div class="col-md-12">
            <div class="section-content">
              <h2>Popular Locations</h2>
              <div class="our-img-all-1">
                <img src="@/assets/img/icons/cuttor-small.svg" alt="Scissor">
              </div>
              <p>Our Barbershop & Tattoo Salon provides classic services combined with innovative
                techniques.</p>
            </div>
          </div>
        </div>
      </div>
      <div class="row aos" data-aos="fade-up">
        <div class="col-lg-3 col-md-4 col-sm-6 col-12">
          <div>
            <div class="service-widget">
              <div class="service-img">
                <router-link to="/details/service-details">
                  <img class="img-fluid serv-img" alt="Service Image"
                    src="@/assets/img/services/service-105.jpg">
                </router-link>
              </div>
              <div class="service-content popular-content">									
                <h3 class="mb-2"><router-link to="/details/service-details">USA</router-link></h3>
                <h6>49 Saloons</h6>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-3 col-md-4 col-sm-6 col-12">
          <div>
            <div class="service-widget">
              <div class="service-img">
                <router-link to="/details/service-details">
                  <img class="img-fluid serv-img" alt="Service Image"
                    src="@/assets/img/services/service-92.jpg">
                </router-link>
              </div>
              <div class="service-content popular-content">									
                <h3 class="mb-2"><router-link to="/details/service-details">UK</router-link></h3>
                <h6>49 Saloons</h6>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-3 col-md-4 col-sm-6 col-12">
          <div>
            <div class="service-widget">
              <div class="service-img">
                <router-link to="/details/service-details">
                  <img class="img-fluid serv-img" alt="Service Image"
                    src="@/assets/img/services/service-93.jpg">
                </router-link>
              </div>
              <div class="service-content popular-content">									
                <h3 class="mb-2"><router-link to="/details/service-details">Mexico</router-link></h3>
                <h6>49 Saloons</h6>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-3 col-md-4 col-sm-6 col-12">
          <div>
            <div class="service-widget">
              <div class="service-img">
                <router-link to="/details/service-details">
                  <img class="img-fluid serv-img" alt="Service Image"
                    src="@/assets/img/services/service-94.jpg">
                </router-link>
              </div>
              <div class="service-content popular-content">									
                  <h3 class="mb-2"><router-link to="/details/service-details">UAE</router-link></h3>
                <h6>49 Saloons</h6>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-3 col-md-4 col-sm-6 col-12">
          <div>
            <div class="service-widget">
              <div class="service-img">
                <router-link to="/details/service-details">
                  <img class="img-fluid serv-img" alt="Service Image"
                    src="@/assets/img/services/service-95.jpg">
                </router-link>
              </div>
              <div class="service-content popular-content">
                  <h3 class="mb-2"><router-link to="/details/service-details">France</router-link></h3>
                <h6>49 Saloons</h6>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-3 col-md-4 col-sm-6 col-12">
          <div>
            <div class="service-widget">
              <div class="service-img">
                <router-link to="/details/service-details">
                  <img class="img-fluid serv-img" alt="Service Image"
                    src="@/assets/img/services/service-96.jpg">
                </router-link>
              </div>
              <div class="service-content popular-content">
                <h3 class="mb-2"><router-link to="/details/service-details">Germany</router-link></h3>
                <h6>49 Saloons</h6>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-3 col-md-4 col-sm-6 col-12">
          <div>
            <div class="service-widget">
              <div class="service-img">
                <router-link to="/details/service-details">
                  <img class="img-fluid serv-img" alt="Service Image"
                    src="@/assets/img/services/service-97.jpg">
                </router-link>
              </div>
              <div class="service-content popular-content">
                  <h3 class="mb-2"><router-link to="/details/service-details">Italy</router-link></h3>
                <h6>49 Saloons</h6>
              </div>
            </div>
          </div>
        </div>
        <div class="col-lg-3 col-md-4 col-sm-6 col-12">
          <div>
            <div class="service-widget">
              <div class="service-img">
                <router-link to="/details/service-details">
                  <img class="img-fluid serv-img" alt="Service Image"
                    src="@/assets/img/services/service-98.jpg">
                </router-link>
              </div>
              <div class="service-content popular-content">
                  <h3 class="mb-2"><router-link to="/details/service-details">Argentina</router-link></h3>
                <h6>49 Saloons</h6>
              </div>
            </div>
          </div>
        </div>
        <div class="btn-sec btn-saloons aos" data-aos="fade-up">
          <router-link to="/service/search" class="btn btn-primary btn-view">VIEW ALL 590 LOCATION</router-link>
        </div>
      </div>
    </div>
  </section>
	<!-- /Service Section -->
</template>

<script>
import {Carousel, Navigation, Pagination, Slide} from "vue3-carousel";
import indexthreestylists from "@/assets/json/indexthreestylists.json";
import "vue3-carousel/dist/carousel.css";

export default {
  data() {
    return {
      indexthreestylists: indexthreestylists,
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
