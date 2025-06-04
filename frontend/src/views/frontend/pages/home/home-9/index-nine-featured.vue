<template>
  <!-- Featured Services -->
  <section class="feature-category-section">
    <div class="container">
      <div class="row">
        <div class="col-md-12 text-center">
          <div class="section-heading car-wash-heading aos" data-aos="fade-up">
            <div class="car-wash-img-five">
              <div class="car-wash-img-five">
                <img
                  src="@/assets/img/icons/car-wash-header-1.svg"
                  alt="image"
                  class="car-wash-header-one"
                />
                <h2>Featured Services</h2>
                <img
                  src="@/assets/img/icons/car-wash-header-2.svg"
                  alt="image"
                  class="car-wash-header-two"
                />
              </div>
            </div>
            <p>Explore the greates our services. You won’t be disappointed</p>
          </div>
        </div>
      </div>
      <div class="row feature-category-nine">
        <div
          class="col-lg-4 col-md-6 col-12 d-flex"
          v-for="item in indexfivefeaturedGrid"
          :key="item.id"
        >
          <div class="service-widget flex-fill w-100 aos" data-aos="fade-up">
            <div class="service-img">
              <router-link to="/details/service-details">
                <img
                  class="img-fluid serv-img"
                  alt="Service Image"
                  :src="require(`@/assets/img/car-wash/${item.image}`)"
                />
              </router-link>
              <div class="fav-item">
                <div class="features-service-five">
                  <div class="features-service-rating">
                    <i class="fas fa-star filled me-1"></i><span>{{ item.rating }}</span>
                  </div>
                </div>
                <a href="javascript:void(0)" class="fav-icon fav-icon-five">
                  <i class="feather-heart"></i>
                </a>
              </div>
            </div>
            <div class="service-content service-feature-five">
              <h3 class="title">
                <router-link to="/details/service-details">{{ item.title }}</router-link>
              </h3>
              <p><i class="feather-map-pin me-2"></i>{{ item.location }}</p>
              <div class="feature-services-five">
                <h6>{{ item.originalPrice }}</h6>
                <span>{{ item.discountedPrice }}</span>
              </div>
              <div class="feature-service-botton">
                <div class="d-flex align-items-center">
                  <img
                    :src="require(`@/assets/img/profiles/${item.profileImage}`)"
                    alt="User"
                  />
                  <p class="fs-14 mb-0 ms-2">{{ item.name }}</p>
                </div>
                <div>
                  <router-link to="/details/service-details" class="btn btn-dark"
                    >Book Now</router-link
                  >
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="btn-sec btn-sec-five aos" data-aos="fade-up">
        <router-link to="/service/search" class="btn btn-primary">View all Services</router-link>
      </div>
    </div>
  </section>
  <!-- /Featured Services -->

  <!-- Providers Section -->
  <section class="providers-section-five">
    <div class="providers-five-bg-car d-none d-md-block">
      <img src="@/assets/img/car-provider-bg.png" alt="image" />
    </div>
    <div class="container">
      <div class="row">
        <div class="col-md-12 text-center">
          <div class="section-heading car-wash-heading aos" data-aos="fade-up">
            <div class="car-wash-img-five">
              <img
                src="@/assets/img/icons/car-wash-header-1.svg"
                alt="image"
                class="car-wash-header-one"
              />
              <h2>Top Providers</h2>
              <img
                src="@/assets/img/icons/car-wash-header-2.svg"
                alt="image"
                class="car-wash-header-two"
              />
            </div>
            <p>Meet Our Experts</p>
          </div>
        </div>
      </div>
      <div class="row">
        <div class="col-md-12">
          <div class="owl-carousel top-providers-five">
            <Carousel :wrap-around="true" :settings="settings" :breakpoints="breakpoints">
              <Slide v-for="item in indexfivefeatured" :key="item.id">
                <div class="providerset">
                  <div class="providerset-img">
                    <router-link to="/service-provider/provider-details">
                      <img :src="require(`@/assets/img/user/${item.image}`)" alt="img" />
                    </router-link>
                  </div>
                  <div class="providerset-content">
                    <h4>
                      <router-link to="/service-provider/provider-details">{{ item.name }}</router-link
                      ><i class="fa fa-check-circle" aria-hidden="true"></i>
                    </h4>
                    <h5>Technician</h5>

                    <div class="provider-rating">
                      <div class="rating">
                        <i class="fas fa-star filled me-1"></i>
                        <i class="fas fa-star filled me-1"></i>
                        <i class="fas fa-star filled me-1"></i>
                        <i class="fas fa-star filled me-1"></i>
                        <i class="fa-solid fa-star-half-stroke filled"></i
                        ><span>(452)</span>
                      </div>
                      <div class="provider-cash">
                        <h5>$25.00</h5>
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
  <!-- Providers Section -->
</template>

<script>
import {Carousel, Navigation, Pagination, Slide} from "vue3-carousel";
import indexfivefeatured from "@/assets/json/indexfivefeatured.json";
import indexfivefeaturedGrid from "@/assets/json/indexfivefeaturedgrid.json";
import "vue3-carousel/dist/carousel.css";

export default {
  data() {
    return {
      indexfivefeatured: indexfivefeatured,
      indexfivefeaturedGrid: indexfivefeaturedGrid,
      isFavourite: false,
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
  methods: {
    toggleSelected(event) {
      const element = event.target;
      element.classList.toggle("selected");
    },
  },
};
</script>

<style>
.top-providers-five .providerset {
  margin-right: 24px;
}
</style>
