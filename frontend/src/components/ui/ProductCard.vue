<script setup lang="ts">
import { computed } from 'vue';

interface ProductColor {
  code: string;
  dataSrc: string;
  dataSrcHover: string;
  tooltip: string;
  active?: boolean;
}

interface ProductSize {
  name: string;
  oldPrice?: string;
  newPrice: string;
  tooltip: string;
  active?: boolean;
}
export interface Product {
  id: string | number;
  name: string;
  imageUrl: string;
  hoverImageUrl?: string;
  percentageDiscount?: string; // e.g., "20%"
  isSale?: boolean;
  isNew?: boolean;
  rating: number; // 0-5
  oldPrice?: number;
  newPrice: number;
  colors?: ProductColor[];
  sizes?: ProductSize[];
  productUrl?: string; // for detail page
}

const props = defineProps<{
  product: Product;
}>();

const emit = defineEmits(['quick-view', 'add-to-cart', 'add-to-wishlist', 'compare']);

const productLink = computed(() => props.product.productUrl || `product-details/${props.product.id}`);

// Simplified rating display
const fullStars = computed(() => Math.floor(props.product.rating));
const hasHalfStar = computed(() => props.product.rating % 1 !== 0);
const emptyStars = computed(() => 5 - Math.ceil(props.product.rating));

</script>

<template>
  <div class="ec-product-inner">
    <div class="ec-pro-image-outer">
      <div class="ec-pro-image">
        <a :href="productLink" class="image">
          <img class="main-image" :src="product.imageUrl" :alt="product.name" />
          <img v-if="product.hoverImageUrl" class="hover-image" :src="product.hoverImageUrl" :alt="product.name" />
        </a>
        <span v-if="product.percentageDiscount" class="percentage">{{ product.percentageDiscount }}</span>
        <span v-if="product.isSale || product.isNew" class="flags">
          <span v-if="product.isSale" class="sale">Sale</span>
          <span v-if="product.isNew" class="new">New</span>
        </span>
        <a href="#" @click.prevent="emit('quick-view', product)" class="quickview" title="Quick view">
          <i class="fi-rr-eye"></i>
        </a>
        <div class="ec-pro-actions">
          <a href="compare.html" @click.prevent="emit('compare', product)" class="ec-btn-group compare" title="Compare">
            <i class="fi fi-rr-arrows-repeat"></i>
          </a>
          <button title="Add To Cart" class="add-to-cart" @click="emit('add-to-cart', product)">
            <i class="fi-rr-shopping-basket"></i> Add To Cart
          </button>
          <a class="ec-btn-group wishlist" title="Wishlist" @click.prevent="emit('add-to-wishlist', product)">
            <i class="fi-rr-heart"></i>
          </a>
        </div>
      </div>
    </div>
    <div class="ec-pro-content">
      <h5 class="ec-pro-title"><a :href="productLink">{{ product.name }}</a></h5>
      <div class="ec-pro-rating">
        <i v-for="i in fullStars" :key="`full-${i}`" class="ecicon eci-star fill"></i>
        <i v-if="hasHalfStar" class="ecicon eci-star-half-alt-o fill"></i> <i v-for="i in emptyStars" :key="`empty-${i}`" class="ecicon eci-star"></i>
      </div>
      <span class="ec-price">
        <span v-if="product.oldPrice" class="old-price">${{ product.oldPrice.toFixed(2) }}</span>
        <span class="new-price">${{ product.newPrice.toFixed(2) }}</span>
      </span>
      <div class="ec-pro-option" v-if="product.colors?.length || product.sizes?.length">
        <div v-if="product.colors && product.colors.length > 0" class="ec-pro-color">
          <span class="ec-pro-opt-label">Color</span>
          <ul class="ec-opt-swatch ec-change-img">
            <li v-for="(color, index) in product.colors" :key="index" :class="{ active: color.active }">
              <a href="#" class="ec-opt-clr-img"
                 :data-src="color.dataSrc"
                 :data-src-hover="color.dataSrcHover"
                 :data-tooltip="color.tooltip">
                <span :style="{ backgroundColor: color.code }"></span>
              </a>
            </li>
          </ul>
        </div>
        <div v-if="product.sizes && product.sizes.length > 0" class="ec-pro-size">
          <span class="ec-pro-opt-label">Size</span>
          <ul class="ec-opt-size">
            <li v-for="(size, index) in product.sizes" :key="index" :class="{ active: size.active }">
              <a href="#" class="ec-opt-sz"
                 :data-old="size.oldPrice"
                 :data-new="size.newPrice"
                 :data-tooltip="size.tooltip">{{ size.name }}</a>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Scoped styles if needed, but mostly relies on global 'ekka' theme CSS */
</style>