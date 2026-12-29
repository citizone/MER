<script setup lang="ts">
const { items, setQty, total } = useCart();
useSeoMeta({ title: "Giỏ hàng — MER Team" });
</script>

<template>
  <h1>Giỏ hàng</h1>
  <div v-if="items.length" class="mer-card">
    <div v-for="i in items" :key="i.ma" class="mer-row">
      <span>{{ i.ten }}</span>
      <span>
        <button type="button" @click="setQty(i.ma, i.soLuong - 1)">-</button>
        {{ i.soLuong }}
        <button type="button" @click="setQty(i.ma, i.soLuong + 1)">+</button>
      </span>
      <strong>{{ formatVnd(i.gia * i.soLuong) }}</strong>
    </div>
    <p class="mer-row"><span>Tổng tiền</span><strong>{{ formatVnd(total) }}</strong></p>
    <p class="mer-muted">Đặt hàng COD/chuyển khoản VietQR sẽ nối API đơn hàng ở bước tiếp theo; giá và tồn kho luôn đối chiếu từ database.</p>
  </div>
  <div v-else class="mer-card"><p>Giỏ hàng dang trong.</p></div>
</template>
