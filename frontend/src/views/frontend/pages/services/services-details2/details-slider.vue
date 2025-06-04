<template>
  <div class="service-wrap vertical-slider">
    <div class="slider-for nav-center" id="large-img">
      <Carousel
        class="slider detail-bigimg"
        id="gallery"
        :items-to-show="1"
        :wrap-around="false"
        v-model="currentSlide"
        :vertical="true"
      >
        <Slide v-for="(image, index) in images" :key="index" class="service-img">
          <div class="service-img">
            <img
              :src="require(`@/assets/img/services/${image.src}`)"
              class="img-fluid"
              alt="Slider Img"
            />
          </div>
        </Slide>
        <template #addons>
          <Navigation />
        </template>
      </Carousel>
    </div>
    <div class="slider-nav nav-center" id="small-img">
      <Carousel
        id="thumbnails"
        :items-to-show="5"
        :wrap-around="true"
        v-model="currentSlide"
        ref="carousel"
        :vertical="true"
      >
        <Slide v-for="(image, index) in imagesOne" :key="index">
          <div>
            <img
              :src="require(`@/assets/img/services/${image.src}`)"
              class="img-fluid"
              alt="Slider Img"
            />
          </div>
        </Slide>
      </Carousel>
    </div>
  </div>
</template>

<script>
import {defineComponent} from "vue";
import {Carousel, Navigation, Slide} from "vue3-carousel";
import "vue3-carousel/dist/carousel.css";

export default defineComponent({
  components: {
    Carousel,
    Slide,
    Navigation,
  },
  data() {
    return {
      visible: false,
      index: 0,
      currentSlide: 0,
      images: [
        { src: "service-slider-01.jpg", alt: "Slider Img 1" },
        { src: "service-slider-02.jpg", alt: "Slider Img 2" },
        { src: "service-slider-03.jpg", alt: "Slider Img 3" },
        { src: "service-slider-04.jpg", alt: "Slider Img 4" },
        { src: "service-slider-05.jpg", alt: "Slider Img 5" },
        { src: "service-slider-06.jpg", alt: "Slider Img 6" },
      ],
      imagesOne: [
        { src: "service-thumb-01.jpg", alt: "Thumbnail Img 1" },
        { src: "service-thumb-02.jpg", alt: "Thumbnail Img 2" },
        { src: "service-thumb-03.jpg", alt: "Thumbnail Img 3" },
        { src: "service-thumb-04.jpg", alt: "Thumbnail Img 4" },
        { src: "service-thumb-05.jpg", alt: "Thumbnail Img 5" },
        { src: "service-thumb-06.jpg", alt: "Thumbnail Img 6" },
      ],
    };
  },
  methods: {
    openLightbox(index) {
      this.index = index; // Set current index
      this.visible = true; // Show lightbox
    },
    openLightboxGallery() {
      this.index = 0; // Start from the first image
      this.visible = true; // Show lightbox
    },
    slideTo(index) {
      this.currentSlide = index; // Change main slider to the thumbnail clicked
    },
  },
});
</script>
