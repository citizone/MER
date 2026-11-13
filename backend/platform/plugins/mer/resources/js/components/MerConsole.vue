<template>
    <div v-if="visible" class="card mb-3">
        <div class="card-header bg-dark text-white d-flex justify-content-between align-items-center py-2">
            <div class="d-flex align-items-center">
                <div v-if="running" class="spinner-border spinner-border-sm text-warning me-2" role="status"></div>
                <h4 class="card-title text-white mb-0 fs-5 font-monospace">
                    <i class="ti ti-terminal me-1"></i>
                    <span>{{ title }}</span>
                </h4>
            </div>
            <div>
                <button type="button" class="btn btn-sm btn-outline-light me-1" @click="copyLog">
                    <i class="ti ti-copy me-1"></i> {{ t('copy_log', 'Sao chép Log') }}
                </button>
                <button type="button" class="btn btn-sm btn-outline-danger" @click="close">
                    <i class="ti ti-x"></i> {{ t('close', 'Đóng') }}
                </button>
            </div>
        </div>
        <div class="card-body bg-black p-3">
            <pre
                ref="logEl"
                class="text-warning mb-0 font-monospace"
                style="max-height: 450px; overflow-y: auto; white-space: pre-wrap; font-size: 13px; line-height: 1.5;"
            >{{ content }}</pre>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, nextTick } from 'vue';
import { copyToClipboard } from '../services/merAdminClient';
import { notifySuccess } from '../services/notify';
import { t } from '../services/i18n';

const visible = ref(false);
const running = ref(false);
const title = ref(t('console_output', 'Console Output'));
const content = ref('');
const logEl = ref<HTMLPreElement | null>(null);

function open(newTitle: string): void {
    title.value = newTitle;
    content.value = '';
    visible.value = true;
    running.value = true;
    void nextTick(() => logEl.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
}

function append(text: string): void {
    content.value += (content.value ? '\n' : '') + text;
}

function setContent(text: string): void {
    content.value = text;
    scrollBottom();
}

function scrollBottom(): void {
    void nextTick(() => {
        if (logEl.value) {
            logEl.value.scrollTop = logEl.value.scrollHeight;
        }
    });
}

function stop(): void {
    running.value = false;
}

function close(): void {
    visible.value = false;
    running.value = false;
}

function copyLog(): void {
    copyToClipboard(content.value);
    notifySuccess(t('copied', 'Đã sao chép log vào clipboard!'));
}

defineExpose({ open, append, setContent, stop, close, scrollBottom });
</script>
