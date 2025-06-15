<template>
  <section class="meet-eight-section">
    <div class="container">
      <div class="row">
        <div class="col-md-12 text-center">
          <div class="section-heading section-heading-eight aos" data-aos="fade-up">
            <img src="@/assets/img/icons/dog.svg" alt="image" />
            <h2>Meet Our Professionals</h2>
            <p>Browse the trending professionals from the List</p>
          </div>
        </div>
      </div>
      <div class="row">
        <div class="col-md-12">
          <div class="owl-carousel professional-eight-slider">
            <Carousel :wrap-around="true" :settings="settings" :breakpoints="breakpoints">
              <Slide v-for="item in indexeightmeet" :key="item.id">
                <div class="professional-eight-main">
                  <div class="professional-eight-img-ryt">
                    <img
                      :src="require(`@/assets/img/providers/${item.image}`)"
                      alt="image"
                    />
                  </div>
                  <div class="professional-eight-img-inside">
                    <router-link to="/service-provider/provider-details">
                      <img src="@/assets/img/icons/dog-feet.svg" alt="image" />
                      Read more
                    </router-link>
                  </div>
                  <router-link to="/details/service-details"
                    ><h6>{{ item.name }}</h6></router-link
                  >
                  <span class="act">{{ item.experience }}</span>
                  <div class="rating">
                    <i class="fas fa-star filled me-1"></i>
                    <i class="fas fa-star filled me-1"></i>
                    <i class="fas fa-star filled me-1"></i>
                    <i class="fas fa-star filled me-1"></i>
                    <i class="fas fa-star filled me-1"></i>
                    <span>(10)</span>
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
</template>

<script>
import {Carousel, Navigation, Pagination, Slide} from "vue3-carousel";
import indexeightmeet from "@/assets/json/indexeightmeet.json";
import "vue3-carousel/dist/carousel.css";

export default {
  data() {
    return {
      indexeightmeet: indexeightmeet,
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

<style>
.professional-eight-main {
  margin-right: 24px;
}
</style>
