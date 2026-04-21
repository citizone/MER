<template>
  <div class="product-form">
    <el-page-header @back="$router.back()" :title="isEdit ? 'Sửa sản phẩm' : 'Thêm sản phẩm'" />

    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-width="150px"
      label-position="left"
      class="form-container"
    >
      <el-card>
        <template #header>Thông tin cơ bản</template>
        
        <el-form-item label="Tên sản phẩm" prop="name">
          <el-input v-model="form.name" placeholder="Nhập tên sản phẩm" />
        </el-form-item>

        <el-form-item label="SKU" prop="sku">
          <el-input v-model="form.sku" placeholder="Mã SKU" />
        </el-form-item>

        <el-form-item label="Giá" prop="price">
          <el-input-number v-model="form.price" :min="0" :step="1000" />
        </el-form-item>

        <el-form-item label="Giá khuyến mãi" prop="sale_price">
          <el-input-number v-model="form.sale_price" :min="0" :step="1000" />
        </el-form-item>

        <el-form-item label="Tồn kho" prop="stock">
          <el-input-number v-model="form.stock" :min="0" />
        </el-form-item>

        <el-form-item label="Trạng thái" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio label="active">Đang bán</el-radio>
            <el-radio label="inactive">Ngừng bán</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-card>

      <el-form-item>
        <el-button type="primary" @click="handleSubmit" :loading="submitting">
          {{ isEdit ? 'Cập nhật' : 'Tạo mới' }}
        </el-button>
        <el-button @click="$router.back()">Hủy</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { productApi, Product } from '@/api/products'

const router = useRouter()
const route = useRoute()
const formRef = ref()
const submitting = ref(false)

const isEdit = computed(() => !!route.params.id)

const form = reactive<Partial<Product>>({
  name: '',
  sku: '',
  price: 0,
  sale_price: 0,
  stock: 0,
  status: 'active'
})

const rules = {
  name: [{ required: true, message: 'Vui lòng nhập tên sản phẩm', trigger: 'blur' }],
  sku: [{ required: true, message: 'Vui lòng nhập SKU', trigger: 'blur' }],
  price: [{ required: true, message: 'Vui lòng nhập giá', trigger: 'blur' }]
}

const loadProduct = async () => {
  if (!isEdit.value) return
  
  try {
    const product = await productApi.get(Number(route.params.id))
    Object.assign(form, product)
  } catch (error) {
    ElMessage.error('Không thể tải thông tin sản phẩm')
    router.back()
  }
}

const handleSubmit = async () => {
  try {
    await formRef.value.validate()
    submitting.value = true

    if (isEdit.value) {
      await productApi.update(Number(route.params.id), form)
      ElMessage.success('Cập nhật sản phẩm thành công')
    } else {
      await productApi.create(form)
      ElMessage.success('Tạo sản phẩm thành công')
    }

    router.push('/admin/mer/products')
  } catch (error) {
    if (error !== false) {
      ElMessage.error('Có lỗi xảy ra')
    }
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadProduct()
})
</script>

<style lang="scss" scoped>
.product-form {
  .form-container {
    max-width: 800px;
    margin-top: 20px;
  }
}
</style>
