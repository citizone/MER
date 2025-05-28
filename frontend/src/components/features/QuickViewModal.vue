<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Product } from '../ui/ProductCard.vue'; // Re-use interface

const props = defineProps<{
  product: Product | null;
  isOpen: boolean;
}>();

const emit = defineEmits(['close', 'add-to-cart']);

const quantity = ref(1);

watch(() => props.isOpen, (newVal) => {
  if (newVal) {
    quantity.value = 1; // Reset quantity when modal opens
  }
});

function closeModal() {
  emit('close');
}

function increment() {
  quantity.value++;
}

function decrement() {
  if (quantity.value > 1) {
    quantity.value--;
  }
}
function handleAddToCart() {
  if(props.product) {
    emit('add-to-cart', { product: props.product, quantity: quantity.value });
    closeModal();
  }
}
</script>

<template>
  <div v-if="isOpen && product" class="modal fade show" style="display: block;" id="ec_quickview_modal" tabindex="-1" role="dialog">
    <div class="modal-dialog modal-dialog-centered" role="document">
      <div class="modal-content">
        <button type="button" class="btn-close qty_close" @click="closeModal" aria-label="Close"></button>
        <div class="modal-body">
          <div class="row">
            <div class="col-md-5 col-sm-12 col-xs-12">
              <div class="qty-product-cover">
                <div class="qty-slide">
                  <img class="img-responsive" :src="product.imageUrl" :alt="product.name">
                </div>
              </div>
            </div>
            <div class="col-md-7 col-sm-12 col-xs-12">
              <div class="quickview-pro-content">
                <h5 class="ec-quick-title"><a :href="`product-left-sidebar.html?id=${product.id}`">{{ product.name }}</a></h5>
                <div class="ec-quickview-rating">
                  <i v-for="i in Math.floor(product.rating)" :key="`full-${i}`" class="ecicon eci-star fill"></i>
                  <i v-if="product.rating % 1 !== 0" class="ecicon eci-star-half-alt-o fill"></i>
                  <i v-for="i in Math.floor(5 - product.rating)" :key="`empty-${i}`" class="ecicon eci-star"></i>
                </div>
                <div class="ec-quickview-desc">Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industry's standard dummy text ever since the 1500s.</div>
                <div class="ec-quickview-price">
                  <span v-if="product.oldPrice" class="old-price">${{ product.oldPrice.toFixed(2) }}</span>
                  <span class="new-price">${{ product.newPrice.toFixed(2) }}</span>
                </div>
                <div class="ec-pro-variation">
                  <div v-if="product.colors && product.colors.length" class="ec-pro-variation-inner ec-pro-variation-color">
                    <span>Color</span>
                    <div class="ec-pro-color">
                      <ul class="ec-opt-swatch">
                        <li v-for="(color, index) in product.colors" :key="index">
                          <span :style="{ backgroundColor: color.code }"></span>
                        </li>
                      </ul>
                    </div>
                  </div>
                  <div  v-if="product.sizes && product.sizes.length" class="ec-pro-variation-inner ec-pro-variation-size ec-pro-size">
                    <span>Size</span>
                    <div class="ec-pro-variation-content">
                      <ul class="ec-opt-size">
                        <li v-for="(size, index) in product.sizes" :key="index" :class="{ active: size.active }">
                          <a href="#" class="ec-opt-sz" :data-tooltip="size.tooltip">{{ size.name }}</a>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
                <div class="ec-quickview-qty">
                  <div class="qty-plus-minus">
                    <button type="button" class="minus" @click="decrement">-</button>
                    <input class="qty-input" type="text" name="ec_qtybtn" :value="quantity" readonly />
                    <button type="button" class="plus" @click="increment">+</button>
                  </div>
                  <div class="ec-quickview-cart">
                    <button class="btn btn-primary" @click="handleAddToCart">
                      <i class="fi-rr-shopping-basket"></i> Add To Cart
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div v-if="isOpen" class="modal-backdrop fade show"></div>
</template>

<style scoped>
.modal.show {
  display: block;
}
/* Ensure qty-plus-minus buttons are clickable */
.qty-plus-minus button {
  border: 1px solid #eee;
  padding: 5px 10px;
  cursor: pointer;
  background-color: #f8f8f8;
}
.qty-plus-minus .qty-input {
  border: 1px solid #eee;
  text-align: center;
  width: 40px;
  padding: 5px;
}
</style>