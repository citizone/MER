<template>
  <div id="ec-overlay">
    <div class="ec-ellipsis">
      <div></div>
      <div></div>
      <div></div>
      <div></div>
    </div>
  </div>
</template>

<script setup lang="ts">
// No script needed for this simple component
</script>

<style scoped>
/* Assuming global styles for ec-overlay and ec-ellipsis are available.
   If not, you'd copy them here from the original CSS. */
#ec-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 9999;
  display: flex;
  justify-content: center;
  align-items: center;
}

.ec-ellipsis {
  display: inline-block;
  position: relative;
  width: 80px;
  height: 80px;
}
.ec-ellipsis div {
  position: absolute;
  top: 33px;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: #fff; /* Or your theme color */
  animation-timing-function: cubic-bezier(0, 1, 1, 0);
}
.ec-ellipsis div:nth-child(1) {
  left: 8px;
  animation: ec-ellipsis1 0.6s infinite;
}
.ec-ellipsis div:nth-child(2) {
  left: 8px;
  animation: ec-ellipsis2 0.6s infinite;
}
.ec-ellipsis div:nth-child(3) {
  left: 32px;
  animation: ec-ellipsis2 0.6s infinite;
}
.ec-ellipsis div:nth-child(4) {
  left: 56px;
  animation: ec-ellipsis3 0.6s infinite;
}
@keyframes ec-ellipsis1 {
  0% {
    transform: scale(0);
  }
  100% {
    transform: scale(1);
  }
}
@keyframes ec-ellipsis3 {
  0% {
    transform: scale(1);
  }
  100% {
    transform: scale(0);
  }
}
@keyframes ec-ellipsis2 {
  0% {
    transform: translate(0, 0);
  }
  100% {
    transform: translate(24px, 0);
  }
}
</style>