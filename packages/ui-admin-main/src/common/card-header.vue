<template>
  <div class="card-header align-items-center d-flex">
    <h4 class="card-title mb-0 flex-grow-1">
      <slot name="title">{{ title }}</slot>
    </h4>
    <div class="flex-shrink-0">
      <slot name="action"></slot>
    </div>
  </div>
</template>

<script>
export default {
  name: 'CardHeader',
  props: {
    title: {
      type: String,
      default: ''
    }
  }
}
</script>
