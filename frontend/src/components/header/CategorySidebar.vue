<script setup lang="ts">
// Basic props and emits for a category sidebar
interface Category {
  id: string | number;
  name: string;
  iconUrl: string;
  subCategories: Array<{ id: string | number; name: string; href: string; stockInfo?: string }>;
  isOpen?: boolean; // For toggling subcategories
}
interface BestSellerProduct {
  id: string | number;
  name: string;
  imageUrl: string;
  rating: number;
  oldPrice?: number;
  newPrice: number;
  productUrl: string;
}

const props = withDefaults(defineProps<{
  isOpen: boolean;
  categories?: Category[];
  bestSellers?: BestSellerProduct[];
}>(), {
  categories: () => [
    { id: 'c1', name: 'Clothes', iconUrl: '/assets/images/icons/dress-8.png', isOpen: true, subCategories: [
        {id: 's1', name: 'Shirt', href: '#', stockInfo: '- 25'},
        {id: 's2', name: 'shorts & jeans', href: '#', stockInfo: '- 52'},
      ]},
    { id: 'c2', name: 'Footwear', iconUrl: '/assets/images/icons/shoes-8.png', subCategories: [ /* ... */ ]},
    // ... more categories
  ],
  bestSellers: () => [
    {id: 'bs1', name: 'baby fabric shoes', imageUrl: '/assets/images/product-image/1.jpg', rating: 5, oldPrice: 5, newPrice: 4, productUrl: '#'},
    // ... more best sellers
  ]
});

const emit = defineEmits(['close', 'navigate-category', 'navigate-product']);

const toggleSubcategory = (category: Category) => {
  category.isOpen = !category.isOpen;
};
</script>

<template>
  <div class="ec-side-cat-overlay" :class="{ 'ec-open': isOpen }" @click="emit('close')"></div>
  <div class="col-lg-3 category-sidebar" :class="{ 'ec-open': isOpen }" data-animation="fadeIn">
    <div class="cat-sidebar">
      <div class="cat-sidebar-box">
        <div class="ec-sidebar-wrap">
          <div class="ec-sidebar-block">
            <div class="ec-sb-title">
              <h3 class="ec-sidebar-title">
                Category
                <button class="ec-close" @click="emit('close')">×</button>
              </h3>
            </div>
            <div v-for="category in categories" :key="category.id" class="ec-sb-block-content">
              <ul>
                <li>
                  <div class="ec-sidebar-block-item" @click="toggleSubcategory(category)">
                    <img :src="category.iconUrl" class="svg_img" :alt="category.name" />
                    {{ category.name }}
                    <span v-if="category.subCategories && category.subCategories.length" class="float-end">
                        {{ category.isOpen ? '-' : '+' }}
                    </span>
                  </div>
                  <ul v-if="category.subCategories && category.subCategories.length" :style="{ display: category.isOpen ? 'block' : 'none' }">
                    <li v-for="sub in category.subCategories" :key="sub.id">
                      <div class="ec-sidebar-sub-item">
                        <a :href="sub.href" @click.prevent="emit('navigate-category', sub.href)">
                          {{ sub.name }} <span v-if="sub.stockInfo" :title="sub.stockInfo.includes('-') ? 'Available Stock' : ''">{{ sub.stockInfo }}</span>
                        </a>
                      </div>
                    </li>
                  </ul>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
      <div v-if="bestSellers && bestSellers.length" class="ec-sidebar-slider-cat">
        <div class="ec-sb-slider-title">Best Sellers</div>
        <div class="ec-sb-pro-sl">
          <div v-for="product in bestSellers" :key="product.id">
            <div class="ec-sb-pro-sl-item">
              <a :href="product.productUrl" @click.prevent="emit('navigate-product', product.productUrl)" class="sidekka_pro_img">
                <img :src="product.imageUrl" :alt="product.name" />
              </a>
              <div class="ec-pro-content">
                <h5 class="ec-pro-title">
                  <a :href="product.productUrl" @click.prevent="emit('navigate-product', product.productUrl)">{{ product.name }}</a>
                </h5>
                <div class="ec-pro-rating">
                  <i v-for="s in Math.floor(product.rating)" :key="s" class="ecicon eci-star fill"></i>
                  <i v-for="s_e in (5 - Math.floor(product.rating))" :key="s_e + '_e'" class="ecicon eci-star"></i>
                </div>
                <span class="ec-price">
                  <span v-if="product.oldPrice" class="old-price">${{ product.oldPrice.toFixed(2) }}</span>
                  <span class="new-price">${{ product.newPrice.toFixed(2) }}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.category-sidebar {
  position: fixed;
  top: 0;
  left: -320px; /* Adjust based on actual width */
  width: 320px;   /* Adjust based on actual width */
  height: 100vh;
  background-color: #fff;
  z-index: 10002; /* Higher than mobile menu overlay */
  transition: left 0.3s ease-in-out;
  overflow-y: auto;
  box-shadow: 2px 0 5px rgba(0,0,0,0.1);
}
.category-sidebar.ec-open {
  left: 0;
}
.ec-side-cat-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0,0,0,0.5);
  z-index: 10000; /* Lower than category sidebar but can be same as mobile menu overlay */
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s ease-in-out, visibility 0s 0.3s;
}
.ec-side-cat-overlay.ec-open {
  opacity: 1;
  visibility: visible;
  transition-delay: 0s;
}
.ec-sidebar-block-item {
  cursor: pointer;
}
.float-end { /* Basic float right for toggle icon */
  float: right;
}
</style>