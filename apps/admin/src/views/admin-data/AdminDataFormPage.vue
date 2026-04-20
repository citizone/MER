<script setup>
import axios from "axios";
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { MainLayout as Layout } from "@senci/ui-admin-main";
import { PageHeader } from "@senci/ui-admin-main";
import { Ckeditor } from "@ckeditor/ckeditor5-vue";
import ClassicEditor from "@ckeditor/ckeditor5-build-classic";
import { toast } from "vue-sonner";
import { getAdminDataModule } from "@/constants/admin-data.modules.js";
import {
  buildApiUrl,
  buildBackendUrl,
  createModuleRecord,
  fetchFieldOptions,
  fetchModuleDetail,
  getErrorMessage,
  getRequestHeaders,
  getValueByPath,
  parseBooleanLike,
  updateModuleRecord,
} from "@/composables/useAdminDataApi.js";
import { localizeAdminText, localizeStatusText } from "@/utils/adminViText.js";

const MEDIA_SINGLE_FIELD_TYPES = new Set(["media-single"]);
const MEDIA_MULTI_FIELD_TYPES = new Set(["media-multi"]);

const props = defineProps({
  moduleKey: {
    type: String,
    required: true,
  },
  id: {
    type: String,
    default: "",
  },
  editMode: {
    type: Boolean,
    default: false,
  },
});

const router = useRouter();
const moduleConfig = computed(() => getAdminDataModule(props.moduleKey));

const loading = ref(false);
const saving = ref(false);
const alertMessage = ref("");
const alertVariant = ref("success");
const formValues = reactive({});
const fieldOptions = reactive({});
const fieldOptionsLoading = reactive({});
const autoFieldManualOverrides = reactive({});
const detailRecord = ref(null);

const mediaModalVisible = ref(false);
const mediaModalFieldKey = ref("");
const mediaModalAllowMultiple = ref(false);
const mediaSearch = ref("");
const mediaAlbumId = ref("");
const mediaAlbums = ref([]);
const mediaLibraryFiles = ref([]);
const mediaLibraryLoading = ref(false);
const mediaLibraryUploading = ref(false);
const mediaLibraryCreatingAlbum = ref(false);
const mediaSelectedIds = ref([]);
const mediaUploadFiles = ref([]);
const mediaUploadInputRef = ref(null);
const mediaNewAlbumName = ref("");
const editorInstance = ClassicEditor;
const editorConfig = {
  toolbar: [
    "heading",
    "|",
    "bold",
    "italic",
    "underline",
    "link",
    "|",
    "bulletedList",
    "numberedList",
    "|",
    "blockQuote",
    "insertTable",
    "|",
    "undo",
    "redo",
  ],
};

const mediaModalCurrentField = computed(() => formFields.value.find((field) => field.key === mediaModalFieldKey.value) || null);
const mediaModalSelectedItems = computed(() => {
  const selectedFromLibrary = mediaSelectedIds.value
    .map((selectionKey) =>
      mediaLibraryFiles.value.find((item) => resolveMediaSelectionKey(item) === selectionKey)
    )
    .filter(Boolean);

  if (selectedFromLibrary.length) {
    return dedupeMediaItems(selectedFromLibrary);
  }

  const targetField = mediaModalCurrentField.value;

  if (!targetField) {
    return [];
  }

  if (mediaModalAllowMultiple.value) {
    return getMediaMultiValue(targetField.key);
  }

  const singleValue = getMediaSingleValue(targetField.key);
  return singleValue ? [singleValue] : [];
});
const mediaModalSinglePreviewItem = computed(() => mediaModalSelectedItems.value[0] || null);

const pageTitle = computed(() => {
  if (!moduleConfig.value) {
    return localizeAdminText("Data Form");
  }

  return props.editMode
    ? `${localizeAdminText(moduleConfig.value.title)} - ${localizeAdminText("Edit")} ${props.id}`
    : `${localizeAdminText(moduleConfig.value.title)} - Thêm mới`;
});

const formFields = computed(() =>
  (moduleConfig.value?.formFields || []).map((field) => ({
    ...field,
    label: localizeAdminText(field.label),
    options: Array.isArray(field.options)
      ? field.options.map((option) => ({
          ...option,
          text: localizeStatusText(localizeAdminText(option.text)),
        }))
      : field.options,
  }))
);
const visibleFormFields = computed(() =>
  formFields.value.filter((field) => !isFieldHiddenInCurrentMode(field))
);

function isFieldHiddenInCurrentMode(field) {
  if (!field) {
    return false;
  }

  if (!props.editMode && field.hiddenOnCreate === true) {
    return true;
  }

  if (props.editMode && field.hiddenOnEdit === true) {
    return true;
  }

  return false;
}

function supportsAutoField(field) {
  return (
    field &&
    typeof field.autoFrom === "string" &&
    field.autoFrom.trim() !== "" &&
    field.autoTransform === "slug"
  );
}

function slugifyInputValue(value = "") {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

function transformAutoFieldValue(field, sourceValue) {
  if (field.autoTransform === "slug") {
    return slugifyInputValue(sourceValue);
  }

  return String(sourceValue ?? "");
}

function isEmptyFieldValue(value) {
  return value === undefined || value === null || String(value).trim() === "";
}

function evaluateAutoFieldManualOverride(field) {
  if (!supportsAutoField(field)) {
    return;
  }

  const currentValue = formValues[field.key];
  const generatedValue = transformAutoFieldValue(field, formValues[field.autoFrom]);

  autoFieldManualOverrides[field.key] =
    !isEmptyFieldValue(currentValue) && String(currentValue) !== String(generatedValue);
}

function refreshAutoFieldManualOverrides() {
  for (const field of formFields.value) {
    evaluateAutoFieldManualOverride(field);
  }
}

function applyAutoFieldFromSourceKey(sourceKey, sourceValue = undefined) {
  for (const field of formFields.value) {
    if (!supportsAutoField(field) || field.autoFrom !== sourceKey) {
      continue;
    }

    const resolvedSourceValue = sourceValue !== undefined ? sourceValue : formValues[field.autoFrom];
    const generatedValue = transformAutoFieldValue(field, resolvedSourceValue);
    const currentValue = formValues[field.key];
    const hasManualOverride = autoFieldManualOverrides[field.key] === true;

    if (hasManualOverride && !isEmptyFieldValue(currentValue)) {
      continue;
    }

    formValues[field.key] = generatedValue;
    autoFieldManualOverrides[field.key] = false;
  }
}

function ensureAutoFieldsSynced() {
  for (const field of formFields.value) {
    if (!supportsAutoField(field)) {
      continue;
    }

    applyAutoFieldFromSourceKey(field.autoFrom);
  }
}

function resolveInputValue(event, fallbackValue) {
  if (event && typeof event === "object" && "target" in event) {
    return event.target?.value ?? fallbackValue;
  }

  return event ?? fallbackValue;
}

function onFieldInput(field, event) {
  const value = resolveInputValue(event, formValues[field.key]);

  if (supportsAutoField(field)) {
    const generatedValue = transformAutoFieldValue(field, formValues[field.autoFrom]);

    if (isEmptyFieldValue(value)) {
      autoFieldManualOverrides[field.key] = false;
      formValues[field.key] = generatedValue;
    } else {
      autoFieldManualOverrides[field.key] = String(value) !== String(generatedValue);
    }
  }

  applyAutoFieldFromSourceKey(field.key, value);
}

function notify(message, variant = "success") {
  alertMessage.value = message;
  alertVariant.value = variant;

  const normalizedMessage = String(message || "");

  if (variant === "danger") {
    toast.error(normalizedMessage);
    return;
  }

  if (variant === "warning") {
    toast.warning(normalizedMessage);
    return;
  }

  toast.success(normalizedMessage);
}

function hasFormPermission() {
  if (!moduleConfig.value) {
    return false;
  }

  if (props.editMode) {
    return moduleConfig.value.canEdit !== false;
  }

  return moduleConfig.value.canCreate !== false;
}

function isMediaSingleField(field) {
  return MEDIA_SINGLE_FIELD_TYPES.has(field?.type);
}

function isMediaMultiField(field) {
  return MEDIA_MULTI_FIELD_TYPES.has(field?.type);
}

function isMediaField(field) {
  return isMediaSingleField(field) || isMediaMultiField(field);
}

function parseSourcePathOptions(pathExpression = "") {
  return String(pathExpression)
    .split("|")
    .map((item) => item.trim())
    .filter(Boolean);
}

function readRawPathValue(target, pathExpression) {
  if (!pathExpression) {
    return undefined;
  }

  const segments = String(pathExpression)
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .filter(Boolean);

  let current = target;

  for (const segment of segments) {
    if (current === null || current === undefined) {
      return undefined;
    }

    if (typeof current === "string") {
      const trimmed = current.trim();

      if (
        (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
        (trimmed.startsWith("[") && trimmed.endsWith("]"))
      ) {
        try {
          current = JSON.parse(trimmed);
        } catch {
          // Keep string value when JSON parse fails.
        }
      }
    }

    if (Array.isArray(current) && /^\d+$/.test(segment)) {
      current = current[Number(segment)];
      continue;
    }

    current = current[segment];
  }

  return current;
}

function getRawValueByPath(record, pathExpression, fallbackValue = null) {
  const options = parseSourcePathOptions(pathExpression);

  for (const pathOption of options) {
    const value = readRawPathValue(record, pathOption);

    if (value === undefined || value === null || value === "") {
      continue;
    }

    return value;
  }

  return fallbackValue;
}

function normalizeMediaPath(pathValue = "") {
  const value = String(pathValue || "").trim();

  if (!value) {
    return "";
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsedUrl = new URL(value);
      const backendBaseUrl = buildBackendUrl("/");
      const backendHost = backendBaseUrl ? new URL(backendBaseUrl, "http://localhost").host : "";

      if (backendHost && parsedUrl.host === backendHost) {
        const parsedPath = decodeURIComponent(parsedUrl.pathname || "").replace(/^\/+/, "");

        if (parsedPath.startsWith("public/storage/")) {
          return parsedPath.replace(/^public\/storage\//, "");
        }

        if (parsedPath.startsWith("storage/")) {
          return parsedPath.replace(/^storage\//, "");
        }

        return parsedPath;
      }
    } catch {
      // Keep original absolute URL when parsing fails.
    }

    return value;
  }

  const normalized = value.replace(/^\/+/, "");

  if (normalized.startsWith("public/storage/")) {
    return normalized.replace(/^public\/storage\//, "");
  }

  if (normalized.startsWith("storage/")) {
    return normalized.replace(/^storage\//, "");
  }

  return normalized;
}

function normalizeMediaPublicPath(pathValue = "") {
  const normalized = String(pathValue || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+/, "");

  if (!normalized) {
    return "";
  }

  if (normalized.startsWith("public/storage/")) {
    return normalized.replace(/^public\/storage\//, "storage/");
  }

  if (normalized.startsWith("storage/")) {
    return normalized;
  }

  if (normalized.startsWith("senci-media/")) {
    return `storage/${normalized}`;
  }

  return normalized;
}

function resolveMediaPreviewUrl(pathValue = "") {
  const normalized = normalizeMediaPath(pathValue);

  if (!normalized) {
    return "";
  }

  if (/^https?:\/\//i.test(normalized)) {
    return normalized;
  }

  const publicPath = normalizeMediaPublicPath(normalized);

  return publicPath ? buildBackendUrl(`/${publicPath}`) : "";
}

function normalizeMediaItem(rawValue) {
  if (rawValue === undefined || rawValue === null || rawValue === "" || rawValue === "-") {
    return null;
  }

  if (typeof rawValue === "string") {
    const normalizedPath = normalizeMediaPath(rawValue);
    if (!normalizedPath) {
      return null;
    }

    return {
      item_id: null,
      media_file_id: null,
      path: normalizedPath,
      url: resolveMediaPreviewUrl(normalizedPath),
      thumb: "",
      name: "",
    };
  }

  if (typeof rawValue === "object") {
    const mediaFileIdRaw =
      rawValue.media_file_id ??
      rawValue.mediaFileId ??
      rawValue.media_id ??
      null;
    const mediaFileIdNumeric = Number(mediaFileIdRaw);
    const mediaFileId =
      Number.isFinite(mediaFileIdNumeric) && mediaFileIdNumeric > 0 ? mediaFileIdNumeric : null;
    const itemIdRaw = rawValue.item_id ?? rawValue.itemId ?? rawValue.id ?? null;
    const itemIdNumeric = Number(itemIdRaw);
    const itemId = Number.isFinite(itemIdNumeric) && itemIdNumeric > 0 ? itemIdNumeric : null;

    const pathCandidate = rawValue.path ?? rawValue.url ?? rawValue.full_url ?? rawValue.src ?? "";
    const normalizedPath = normalizeMediaPath(pathCandidate);

    const absoluteUrl = typeof rawValue.url === "string" && /^https?:\/\//i.test(rawValue.url)
      ? rawValue.url.trim()
      : "";
    const url = absoluteUrl || (normalizedPath ? resolveMediaPreviewUrl(normalizedPath) : "");

    const thumbCandidate = rawValue.thumb ?? rawValue.preview_url ?? "";
    const thumb = typeof thumbCandidate === "string" && thumbCandidate.trim()
      ? resolveMediaPreviewUrl(thumbCandidate)
      : "";

    const name = String(rawValue.name || rawValue.basename || "");

    if (!mediaFileId && !normalizedPath && !url) {
      return null;
    }

    return {
      item_id: itemId,
      media_file_id: mediaFileId,
      path: normalizedPath,
      url,
      thumb,
      name,
    };
  }

  return null;
}

function resolveMediaSelectionKey(item) {
  const mediaFileId = Number(item?.media_file_id || 0);

  if (mediaFileId > 0) {
    return `media:${mediaFileId}`;
  }

  const itemId = Number(item?.item_id || item?.id || 0);
  if (itemId > 0) {
    return `item:${itemId}`;
  }

  const normalizedPath = normalizeMediaPath(item?.path || item?.url || "");
  if (normalizedPath) {
    return `path:${normalizedPath}`;
  }

  return "";
}

function dedupeMediaItems(rawItems) {
  const seen = new Set();
  const output = [];

  for (const rawItem of rawItems || []) {
    const item = normalizeMediaItem(rawItem);
    if (!item) {
      continue;
    }

    const key = item.media_file_id
      ? `id:${item.media_file_id}`
      : `path:${item.path || item.url}`;

    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    output.push(item);
  }

  return output;
}

function normalizeMediaCollection(rawValue) {
  if (rawValue === undefined || rawValue === null || rawValue === "" || rawValue === "-") {
    return [];
  }

  if (Array.isArray(rawValue)) {
    return dedupeMediaItems(rawValue);
  }

  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();

    if (!trimmed) {
      return [];
    }

    if ((trimmed.startsWith("[") && trimmed.endsWith("]")) || (trimmed.startsWith("{") && trimmed.endsWith("}"))) {
      try {
        const decoded = JSON.parse(trimmed);
        return normalizeMediaCollection(decoded);
      } catch {
        // Treat as a plain media path/url when JSON parse fails.
      }
    }

    const singleItem = normalizeMediaItem(trimmed);
    return singleItem ? [singleItem] : [];
  }

  if (typeof rawValue === "object") {
    if (Array.isArray(rawValue.items)) {
      return normalizeMediaCollection(rawValue.items);
    }

    const singleItem = normalizeMediaItem(rawValue);
    return singleItem ? [singleItem] : [];
  }

  return [];
}

function getMediaSingleValue(fieldKey) {
  return normalizeMediaItem(formValues[fieldKey]);
}

function getMediaMultiValue(fieldKey) {
  return normalizeMediaCollection(formValues[fieldKey]);
}

function resolveMediaItemPreview(item) {
  if (!item) {
    return "";
  }

  if (item.thumb) {
    return item.thumb;
  }

  if (item.url) {
    return item.url;
  }

  return resolveMediaPreviewUrl(item.path);
}

function getMediaItemDisplayPath(item) {
  if (!item) {
    return "";
  }

  return item.path || item.url || "";
}

function mediaApiHeaders(isMultipart = false) {
  const headers = { ...getRequestHeaders() };

  if (isMultipart) {
    delete headers["Content-Type"];
  }

  return headers;
}

function extractItemsFromApiResponse(payload) {
  const candidates = [
    payload?.data?.items,
    payload?.data,
    payload?.items,
    payload,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate;
    }
  }

  return [];
}

function castIncomingValue(field, value) {
  if (field.type === "editor") {
    if (value === "-" || value === undefined || value === null) {
      return "";
    }

    if (typeof value === "string") {
      return value;
    }

    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  if (isMediaSingleField(field)) {
    return normalizeMediaItem(value);
  }

  if (isMediaMultiField(field)) {
    return normalizeMediaCollection(value);
  }

  if (value === "-" || value === undefined || value === null) {
    if (
      (field.cast === "number" || field.type === "number") &&
      Object.prototype.hasOwnProperty.call(field, "emptyValue")
    ) {
      return field.emptyValue;
    }

    return "";
  }

  if (field.cast === "json") {
    if (typeof value === "string") {
      const trimmed = value.trim();

      if (!trimmed) {
        return "";
      }

      try {
        return JSON.stringify(JSON.parse(trimmed), null, 2);
      } catch {
        return value;
      }
    }

    if (typeof value === "object") {
      try {
        return JSON.stringify(value, null, 2);
      } catch {
        return "";
      }
    }
  }

  if (field.cast === "number" || field.type === "number") {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : "";
  }

  if (field.cast === "boolean") {
    const booleanValue = parseBooleanLike(value);
    return booleanValue === null ? "" : booleanValue;
  }

  return value;
}

function initializeFormValues(sourceRecord = null) {
  const fields = formFields.value;

  for (const field of fields) {
    const sourcePath = field.sourceKey || field.key;
    const defaultValue = isMediaMultiField(field) ? [] : isMediaSingleField(field) ? null : "";
    const createDefaultValue =
      !sourceRecord &&
      !props.editMode &&
      Object.prototype.hasOwnProperty.call(field, "defaultOnCreate")
        ? field.defaultOnCreate
        : defaultValue;
    const rawValue = sourceRecord
      ? isMediaField(field)
        ? getRawValueByPath(sourceRecord, sourcePath, defaultValue)
        : getValueByPath(sourceRecord, sourcePath, defaultValue)
      : createDefaultValue;

    formValues[field.key] = castIncomingValue(field, rawValue);
  }

  refreshAutoFieldManualOverrides();
  ensureAutoFieldsSynced();
}

function getFieldOptions(field) {
  const dynamicOptions = fieldOptions[field.key];
  const applyFieldOptionRules = (options) => {
    if (!Array.isArray(options)) {
      return [];
    }

    if (!field.excludeCurrentId || !props.editMode || !props.id) {
      return options;
    }

    const currentId = String(props.id);
    return options.filter((option) => String(option?.value ?? "") !== currentId);
  };

  if (Array.isArray(dynamicOptions) && dynamicOptions.length) {
    const normalizedOptions = applyFieldOptionRules(dynamicOptions);
    return normalizedOptions;
  }

  const fallbackOptions = applyFieldOptionRules(Array.isArray(field.options) ? field.options : []);
  return fallbackOptions;
}

function appendMissingCurrentOption(field) {
  const currentValue = formValues[field.key];

  if (currentValue === "" || currentValue === null || currentValue === undefined) {
    return;
  }

  if (field.excludeCurrentId && props.editMode && props.id && String(currentValue) === String(props.id)) {
    return;
  }

  const currentOptions = getFieldOptions(field);
  const hasCurrent = currentOptions.some((option) => String(option.value) === String(currentValue));

  if (hasCurrent) {
    return;
  }

  const labelPath = field.optionLabelPath || field.sourceKey || field.key;
  const fallbackText = detailRecord.value
    ? String(getValueByPath(detailRecord.value, labelPath, currentValue))
    : String(currentValue);

  fieldOptions[field.key] = [...currentOptions, { value: currentValue, text: fallbackText }];
}

async function loadFieldSelectOptions(field) {
  if (field.type !== "select") {
    return;
  }

  if (!field.optionSource?.apiPath) {
    fieldOptions[field.key] = Array.isArray(field.options) ? field.options : [];
    appendMissingCurrentOption(field);
    return;
  }

  fieldOptionsLoading[field.key] = true;

  try {
    const options = await fetchFieldOptions(field.optionSource);

    fieldOptions[field.key] = options.map((option) => ({
      value: castIncomingValue(field, option.value),
      text: option.text,
    }));
  } catch (error) {
    fieldOptions[field.key] = Array.isArray(field.options) ? field.options : [];
    notify(getErrorMessage(error, `Không tải được option cho ${localizeAdminText(field.label)}`), "warning");
  } finally {
    fieldOptionsLoading[field.key] = false;
    appendMissingCurrentOption(field);
  }
}

async function loadAllSelectOptions() {
  const selectFields = formFields.value.filter(
    (field) => field.type === "select" && !isFieldHiddenInCurrentMode(field)
  );
  await Promise.all(selectFields.map((field) => loadFieldSelectOptions(field)));
}

function validateRequiredFields() {
  for (const field of formFields.value) {
    if (isFieldHiddenInCurrentMode(field)) {
      continue;
    }

    const requiredInCurrentMode = props.editMode
      ? field.required === true || field.requiredOnEdit === true
      : field.required === true || field.requiredOnCreate === true;

    if (!requiredInCurrentMode) {
      continue;
    }

    const value = formValues[field.key];

    if (isMediaSingleField(field)) {
      if (!normalizeMediaItem(value)) {
        notify(`Thiếu trường bắt buộc: ${field.label}`, "danger");
        return false;
      }

      continue;
    }

    if (isMediaMultiField(field)) {
      if (!normalizeMediaCollection(value).length) {
        notify(`Thiếu trường bắt buộc: ${field.label}`, "danger");
        return false;
      }

      continue;
    }

    if (value === undefined || value === null || String(value).trim() === "") {
      notify(`Thiếu trường bắt buộc: ${field.label}`, "danger");
      return false;
    }

    if (field.type === "editor") {
      const plainText = String(value)
        .replace(/<[^>]*>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .trim();

      if (!plainText) {
        notify(`Thiếu trường bắt buộc: ${field.label}`, "danger");
        return false;
      }
    }
  }

  return true;
}

function parsePayloadKeySegments(payloadKey = "") {
  return String(payloadKey || "")
    .replace(/\[(\d+)\]/g, ".$1")
    .split(".")
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function setPayloadValue(target, payloadKey, value) {
  const segments = parsePayloadKeySegments(payloadKey);

  if (!segments.length) {
    return;
  }

  let current = target;

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const isLast = index === segments.length - 1;
    const nextSegment = segments[index + 1];
    const nextIsArrayIndex = /^\d+$/.test(String(nextSegment || ""));

    if (isLast) {
      current[segment] = value;
      return;
    }

    const currentValue = current[segment];

    if (
      currentValue === null ||
      currentValue === undefined ||
      typeof currentValue !== "object"
    ) {
      current[segment] = nextIsArrayIndex ? [] : {};
    }

    current = current[segment];
  }
}

function clonePayloadBranch(value) {
  if (value === null || value === undefined) {
    return value;
  }

  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    if (Array.isArray(value)) {
      return [...value];
    }

    if (typeof value === "object") {
      return { ...value };
    }

    return value;
  }
}

function seedPayloadRootFromDetail(accumulator, payloadKey) {
  const segments = parsePayloadKeySegments(payloadKey);

  if (segments.length < 2 || !detailRecord.value) {
    return;
  }

  const rootSegment = segments[0];

  if (Object.prototype.hasOwnProperty.call(accumulator, rootSegment)) {
    return;
  }

  const existingRootValue = getRawValueByPath(detailRecord.value, rootSegment, undefined);

  if (existingRootValue === undefined || existingRootValue === null || typeof existingRootValue !== "object") {
    return;
  }

  accumulator[rootSegment] = clonePayloadBranch(existingRootValue);
}

function assignPayloadValue(accumulator, payloadKey, value) {
  seedPayloadRootFromDetail(accumulator, payloadKey);
  setPayloadValue(accumulator, payloadKey, value);
}

function normalizePayload() {
  return formFields.value.reduce((accumulator, field) => {
    if (field.skipSubmit) {
      return accumulator;
    }

    const payloadKey = String(field.payloadKey || field.key || "").trim();

    if (!payloadKey) {
      return accumulator;
    }

    let value = formValues[field.key];

    if (isMediaSingleField(field)) {
      const mediaItem = normalizeMediaItem(value);
      assignPayloadValue(accumulator, payloadKey, mediaItem?.path || mediaItem?.url || "");

      if (field.mediaIdPayloadKey) {
        const mediaFileId = Number(mediaItem?.media_file_id || 0);
        assignPayloadValue(
          accumulator,
          field.mediaIdPayloadKey,
          Number.isFinite(mediaFileId) && mediaFileId > 0
          ? mediaFileId
          : null
        );
      }

      return accumulator;
    }

    if (isMediaMultiField(field)) {
      const mediaItems = normalizeMediaCollection(value);

      assignPayloadValue(
        accumulator,
        payloadKey,
        mediaItems
        .map((item) => item.path || item.url)
        .filter((item) => item !== "")
      );

      if (field.mediaIdsPayloadKey) {
        assignPayloadValue(
          accumulator,
          field.mediaIdsPayloadKey,
          mediaItems
          .map((item) => Number(item?.media_file_id || 0))
          .filter((item) => Number.isFinite(item) && Number(item) > 0)
        );
      }

      return accumulator;
    }

    if (field.skipIfEmpty && (value === undefined || value === null || String(value).trim() === "")) {
      return accumulator;
    }

    if (value === undefined || value === null) {
      return accumulator;
    }

    if (field.cast === "number" || field.type === "number") {
      if (value === "") {
        if (Object.prototype.hasOwnProperty.call(field, "emptyValue")) {
          assignPayloadValue(accumulator, payloadKey, field.emptyValue);
          return accumulator;
        }

        assignPayloadValue(accumulator, payloadKey, null);
        return accumulator;
      }

      const numericValue = Number(value);
      assignPayloadValue(accumulator, payloadKey, Number.isFinite(numericValue) ? numericValue : value);
      return accumulator;
    }

    if (field.cast === "json") {
      if (value === "") {
        assignPayloadValue(accumulator, payloadKey, []);
        return accumulator;
      }

      if (typeof value === "string") {
        const trimmedValue = value.trim();

        if (!trimmedValue) {
          assignPayloadValue(accumulator, payloadKey, []);
          return accumulator;
        }

        try {
          assignPayloadValue(accumulator, payloadKey, JSON.parse(trimmedValue));
          return accumulator;
        } catch {
          assignPayloadValue(accumulator, payloadKey, value);
          return accumulator;
        }
      }

      assignPayloadValue(accumulator, payloadKey, value);
      return accumulator;
    }

    if (field.cast === "boolean") {
      if (value === "") {
        assignPayloadValue(accumulator, payloadKey, null);
        return accumulator;
      }

      const booleanValue = parseBooleanLike(value);
      assignPayloadValue(accumulator, payloadKey, booleanValue === null ? value : booleanValue);
      return accumulator;
    }

    if (typeof value === "string") {
      const trimmedValue = value.trim();
      if (!trimmedValue) {
        assignPayloadValue(accumulator, payloadKey, "");
        return accumulator;
      }

      if (field.type === "editor") {
        assignPayloadValue(accumulator, payloadKey, value);
        return accumulator;
      }

      if (payloadKey.toLowerCase().includes("content") || payloadKey.toLowerCase().includes("json")) {
        try {
          assignPayloadValue(accumulator, payloadKey, JSON.parse(trimmedValue));
          return accumulator;
        } catch {
          assignPayloadValue(accumulator, payloadKey, value);
          return accumulator;
        }
      }

      assignPayloadValue(accumulator, payloadKey, value);
      return accumulator;
    }

    assignPayloadValue(accumulator, payloadKey, value);
    return accumulator;
  }, {});
}

function clearMediaSingle(fieldKey) {
  formValues[fieldKey] = null;
}

function removeMediaMultiItem(fieldKey, index) {
  const items = getMediaMultiValue(fieldKey);
  items.splice(index, 1);
  formValues[fieldKey] = items;
}

function moveMediaMultiItem(fieldKey, index, delta) {
  const items = getMediaMultiValue(fieldKey);
  const targetIndex = index + delta;

  if (targetIndex < 0 || targetIndex >= items.length) {
    return;
  }

  const [item] = items.splice(index, 1);
  items.splice(targetIndex, 0, item);
  formValues[fieldKey] = items;
}

async function fetchMediaAlbums() {
  try {
    const response = await axios.get(buildApiUrl("/senci/media/albums"), {
      headers: mediaApiHeaders(),
      params: {
        per_page: 100,
      },
    });

    const items = extractItemsFromApiResponse(response?.data);
    mediaAlbums.value = items
      .map((item) => ({
        id: Number(item?.id || 0),
        name: String(item?.name || ""),
        slug: String(item?.slug || ""),
      }))
      .filter((item) => item.id > 0 && item.name !== "");
  } catch (error) {
    mediaAlbums.value = [];
    notify(getErrorMessage(error, "Không tải được album media."), "warning");
  }
}

async function fetchMediaLibrary() {
  if (!mediaModalVisible.value) {
    return;
  }

  mediaLibraryLoading.value = true;

  try {
    const response = await axios.get(buildApiUrl("/senci/media/files"), {
      headers: mediaApiHeaders(),
      params: {
        per_page: 60,
        q: mediaSearch.value || undefined,
        album_id: mediaAlbumId.value || undefined,
      },
    });

    const items = extractItemsFromApiResponse(response?.data);
    mediaLibraryFiles.value = dedupeMediaItems(items);
  } catch (error) {
    mediaLibraryFiles.value = [];
    notify(getErrorMessage(error, "Không tải được thư viện ảnh."), "warning");
  } finally {
    mediaLibraryLoading.value = false;
  }
}

async function openMediaPicker(field) {
  if (field.readonly === true || field.disabled === true) {
    return;
  }

  mediaModalFieldKey.value = field.key;
  mediaModalAllowMultiple.value = isMediaMultiField(field);
  mediaModalVisible.value = true;
  mediaSearch.value = "";
  mediaUploadFiles.value = [];

  await Promise.all([fetchMediaAlbums(), fetchMediaLibrary()]);

  const currentItems = mediaModalAllowMultiple.value
    ? getMediaMultiValue(field.key)
    : [getMediaSingleValue(field.key)].filter(Boolean);

  mediaSelectedIds.value = Array.from(new Set(
    currentItems
      .map((item) => resolveMediaSelectionKey(item))
      .filter((key) => key !== "")
  ));
}

function closeMediaPicker() {
  mediaModalVisible.value = false;
}

function isMediaSelected(item) {
  const selectionKey = resolveMediaSelectionKey(item);
  return selectionKey !== "" && mediaSelectedIds.value.includes(selectionKey);
}

function toggleMediaSelection(item) {
  const selectionKey = resolveMediaSelectionKey(item);
  if (!selectionKey) {
    return;
  }

  if (!mediaModalAllowMultiple.value) {
    mediaSelectedIds.value = [selectionKey];

    const targetField = mediaModalCurrentField.value;
    if (targetField) {
      formValues[targetField.key] = normalizeMediaItem(item);
    }

    return;
  }

  if (mediaSelectedIds.value.includes(selectionKey)) {
    mediaSelectedIds.value = mediaSelectedIds.value.filter((key) => key !== selectionKey);
    return;
  }

  mediaSelectedIds.value = [...mediaSelectedIds.value, selectionKey];
}

async function attachSelectedMediaToAlbum(selectedItems = []) {
  if (!mediaAlbumId.value || !selectedItems.length) {
    return;
  }

  const paths = selectedItems
    .map((item) => normalizeMediaPath(item?.path || item?.url || ""))
    .filter((path) => path !== "");

  if (!paths.length) {
    return;
  }

  try {
    await axios.post(
      buildApiUrl(`/senci/media/albums/${encodeURIComponent(String(mediaAlbumId.value))}/items`),
      {
        paths,
      },
      {
        headers: mediaApiHeaders(),
      }
    );
  } catch (error) {
    notify(getErrorMessage(error, "Không thể gắn ảnh vào album đã chọn."), "warning");
  }
}

async function applyMediaSelection() {
  const targetField = mediaModalCurrentField.value;

  if (!targetField) {
    closeMediaPicker();
    return;
  }

  const selectedItems = mediaModalSelectedItems.value;

  if (selectedItems.length && mediaAlbumId.value) {
    await attachSelectedMediaToAlbum(selectedItems);
  }

  if (mediaModalAllowMultiple.value) {
    const currentItems = getMediaMultiValue(targetField.key);
    formValues[targetField.key] = dedupeMediaItems([...currentItems, ...selectedItems]);
  } else if (selectedItems.length) {
    formValues[targetField.key] = selectedItems[0] || null;
  }

  closeMediaPicker();
}

function handleMediaUploadChange(event) {
  mediaUploadFiles.value = Array.from(event?.target?.files || []);
}

function assignUploadedItemsToCurrentField(uploadedItems = []) {
  if (!uploadedItems.length) {
    return;
  }

  const targetField = mediaModalCurrentField.value;

  if (!targetField) {
    return;
  }

  if (mediaModalAllowMultiple.value) {
    const currentItems = getMediaMultiValue(targetField.key);
    formValues[targetField.key] = dedupeMediaItems([...currentItems, ...uploadedItems]);
    return;
  }

  formValues[targetField.key] = uploadedItems[0] || null;
}

async function uploadMediaFiles() {
  if (!mediaUploadFiles.value.length) {
    notify("Vui lòng chọn ít nhất một ảnh để tải lên.", "warning");
    return;
  }

  mediaLibraryUploading.value = true;

  try {
    const formData = new FormData();

    if (mediaAlbumId.value) {
      formData.append("album_id", String(mediaAlbumId.value));
    }

    for (const file of mediaUploadFiles.value) {
      formData.append("files[]", file);
    }

    const response = await axios.post(buildApiUrl("/senci/media/files/upload"), formData, {
      headers: mediaApiHeaders(true),
    });

    const uploadedItems = dedupeMediaItems(extractItemsFromApiResponse(response?.data));
    await fetchMediaLibrary();

    if (uploadedItems.length) {
      mediaLibraryFiles.value = dedupeMediaItems([...uploadedItems, ...mediaLibraryFiles.value]);
    }

    if (uploadedItems.length) {
      const uploadedSelectionKeys = uploadedItems
        .map((item) => resolveMediaSelectionKey(item))
        .filter((key) => key !== "");

      if (!mediaModalAllowMultiple.value && uploadedSelectionKeys.length) {
        mediaSelectedIds.value = [uploadedSelectionKeys[0]];
      } else if (mediaModalAllowMultiple.value && uploadedSelectionKeys.length) {
        mediaSelectedIds.value = Array.from(new Set([...mediaSelectedIds.value, ...uploadedSelectionKeys]));
      }

      assignUploadedItemsToCurrentField(uploadedItems);
    }

    mediaUploadFiles.value = [];
    if (mediaUploadInputRef.value) {
      mediaUploadInputRef.value.value = "";
    }

    notify("Tải ảnh lên thành công.", "success");
  } catch (error) {
    notify(getErrorMessage(error, "Tải ảnh lên thất bại."), "danger");
  } finally {
    mediaLibraryUploading.value = false;
  }
}

async function createMediaAlbum() {
  const name = mediaNewAlbumName.value.trim();

  if (!name) {
    notify("Vui lòng nhập tên album.", "warning");
    return;
  }

  mediaLibraryCreatingAlbum.value = true;

  try {
    const response = await axios.post(
      buildApiUrl("/senci/media/albums"),
      { name },
      { headers: mediaApiHeaders() }
    );

    const createdAlbum = response?.data?.data;
    const createdAlbumId = Number(createdAlbum?.id || 0);

    mediaNewAlbumName.value = "";
    await fetchMediaAlbums();

    if (createdAlbumId > 0) {
      mediaAlbumId.value = String(createdAlbumId);
      await fetchMediaLibrary();
    }

    notify("Tạo album thành công.", "success");
  } catch (error) {
    notify(getErrorMessage(error, "Tạo album thất bại."), "danger");
  } finally {
    mediaLibraryCreatingAlbum.value = false;
  }
}

async function onMediaAlbumChanged() {
  await fetchMediaLibrary();
}

async function onMediaSearch() {
  await fetchMediaLibrary();
}

async function loadEditData() {
  if (!props.editMode || !props.id || !moduleConfig.value) {
    return;
  }

  loading.value = true;

  try {
    const detail = await fetchModuleDetail(moduleConfig.value, props.id);

    if (!detail) {
      detailRecord.value = null;
      initializeFormValues();
      notify("Hiện tại chưa có dữ liệu để hiển thị chi tiết bản ghi này.", "warning");
      await loadAllSelectOptions();
      return;
    }

    detailRecord.value = detail;
    initializeFormValues(detail);
    await loadAllSelectOptions();
  } catch (error) {
    notify(getErrorMessage(error, "Không tải được dữ liệu để chỉnh sửa."), "danger");
  } finally {
    loading.value = false;
  }
}

async function submitForm() {
  if (!moduleConfig.value || !hasFormPermission()) {
    notify("Chức năng này chưa được bật cho module hiện tại.", "warning");
    return;
  }

  if (!validateRequiredFields()) {
    return;
  }

  saving.value = true;

  try {
    const payload = normalizePayload();

    if (props.editMode) {
      await updateModuleRecord(moduleConfig.value, props.id, payload);
      notify("Cập nhật dữ liệu thành công.", "success");
      await loadEditData();
      return;
    }

    await createModuleRecord(moduleConfig.value, payload);
    notify("Tạo mới dữ liệu thành công.", "success");
    await router.push(moduleConfig.value.basePath);
  } catch (error) {
    notify(getErrorMessage(error, "Lưu dữ liệu thất bại."), "danger");
  } finally {
    saving.value = false;
  }
}

function backToList() {
  if (!moduleConfig.value) {
    return;
  }

  router.push(moduleConfig.value.basePath);
}

function openDetail() {
  if (!moduleConfig.value || !props.id) {
    return;
  }

  router.push(`${moduleConfig.value.basePath}/view/${encodeURIComponent(props.id)}`);
}

onMounted(() => {
  initializeFormValues();

  if (!hasFormPermission()) {
    notify("Chức năng tạo/chỉnh sửa chưa được hỗ trợ cho module này.", "warning");
    setTimeout(() => {
      backToList();
    }, 500);
    return;
  }

  if (props.editMode) {
    loadEditData();
    return;
  }

  loadAllSelectOptions();
});
</script>

<template>
  <Layout>
    <PageHeader :title="pageTitle" :pageTitle="localizeAdminText(moduleConfig?.pageTitle || 'Admin Data Center')" />

    <BAlert v-if="alertMessage" :variant="alertVariant" show dismissible @dismissed="alertMessage = ''">
      {{ alertMessage }}
    </BAlert>

    <BCard no-body>
      <BCardHeader class="border-0 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <h5 class="card-title mb-1">{{ localizeAdminText(moduleConfig?.title || '') }}</h5>
          <p class="text-muted mb-0">{{ props.editMode ? 'Chỉnh sửa bản ghi hiện có' : 'Tạo bản ghi mới' }}</p>
        </div>
        <div class="d-flex gap-2">
          <BButton type="button" variant="light" @click="backToList">Quay lại danh sách</BButton>
          <BButton v-if="props.editMode" type="button" variant="soft-info" @click="openDetail">Xem chi tiết</BButton>
        </div>
      </BCardHeader>

      <BCardBody>
        <BTabs nav-class="nav-tabs-custom nav-success mb-3" content-class="pt-2">
          <BTab title="Biểu mẫu" active>
            <BRow class="g-3">
              <BCol
                v-for="field in visibleFormFields"
                :key="field.key"
                :md="field.type === 'textarea' || field.type === 'editor' || field.type === 'media-multi' ? 12 : 6"
              >
                <label class="form-label">
                  {{ field.label }}
                  <span v-if="field.required" class="text-danger">*</span>
                </label>

                <BFormTextarea
                  v-if="field.type === 'textarea'"
                  v-model="formValues[field.key]"
                  rows="5"
                  :placeholder="field.label"
                  :readonly="field.readonly === true"
                  :disabled="field.disabled === true"
                />

                <div
                  v-else-if="field.type === 'editor'"
                  class="rich-editor-wrapper"
                  :class="{ 'is-disabled': field.readonly === true || field.disabled === true }"
                >
                  <Ckeditor
                    v-model="formValues[field.key]"
                    :editor="editorInstance"
                    :config="editorConfig"
                    :disabled="field.readonly === true || field.disabled === true"
                  />
                </div>

                <div v-else-if="field.type === 'media-single'" class="media-field-block">
                  <div class="media-preview-single border rounded p-3">
                    <img
                      v-if="getMediaSingleValue(field.key)"
                      :src="resolveMediaItemPreview(getMediaSingleValue(field.key))"
                      class="media-preview-image"
                      alt="Main media"
                    />
                    <div v-else class="text-muted small">Chưa chọn ảnh chính.</div>
                  </div>
                  <div class="small text-muted mt-2 text-break">
                    {{ getMediaItemDisplayPath(getMediaSingleValue(field.key)) || "Chưa có đường dẫn ảnh." }}
                  </div>
                  <div class="d-flex gap-2 mt-2 flex-wrap">
                    <BButton
                      type="button"
                      variant="soft-primary"
                      size="sm"
                      :disabled="field.readonly === true || field.disabled === true"
                      @click="openMediaPicker(field)"
                    >
                      Chọn ảnh
                    </BButton>
                    <BButton
                      type="button"
                      variant="soft-danger"
                      size="sm"
                      :disabled="field.readonly === true || field.disabled === true"
                      @click="clearMediaSingle(field.key)"
                    >
                      Xóa ảnh
                    </BButton>
                  </div>
                </div>

                <div v-else-if="field.type === 'media-multi'" class="media-field-block">
                  <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                    <span class="small text-muted">Số ảnh: {{ getMediaMultiValue(field.key).length }}</span>
                    <BButton
                      type="button"
                      variant="soft-primary"
                      size="sm"
                      :disabled="field.readonly === true || field.disabled === true"
                      @click="openMediaPicker(field)"
                    >
                      Thêm ảnh từ thư viện
                    </BButton>
                  </div>

                  <div v-if="getMediaMultiValue(field.key).length === 0" class="border rounded p-3 text-muted small">
                    Chưa có ảnh trong gallery.
                  </div>

                  <BRow v-else class="g-2">
                    <BCol
                      v-for="(item, index) in getMediaMultiValue(field.key)"
                      :key="`${field.key}-${item.media_file_id || item.path || index}`"
                      md="3"
                      sm="4"
                      cols="6"
                    >
                      <div class="border rounded p-2 h-100">
                        <img
                          :src="resolveMediaItemPreview(item)"
                          class="media-preview-thumb"
                          alt="Gallery media"
                        />
                        <div class="small text-muted mt-2 text-break">
                          {{ getMediaItemDisplayPath(item) || "(không có path)" }}
                        </div>
                        <div class="d-flex gap-1 mt-2">
                          <BButton
                            type="button"
                            variant="light"
                            size="sm"
                            class="px-2"
                            :disabled="index === 0 || field.readonly === true || field.disabled === true"
                            @click="moveMediaMultiItem(field.key, index, -1)"
                          >
                            ↑
                          </BButton>
                          <BButton
                            type="button"
                            variant="light"
                            size="sm"
                            class="px-2"
                            :disabled="index === getMediaMultiValue(field.key).length - 1 || field.readonly === true || field.disabled === true"
                            @click="moveMediaMultiItem(field.key, index, 1)"
                          >
                            ↓
                          </BButton>
                          <BButton
                            type="button"
                            variant="soft-danger"
                            size="sm"
                            class="ms-auto"
                            :disabled="field.readonly === true || field.disabled === true"
                            @click="removeMediaMultiItem(field.key, index)"
                          >
                            Xóa
                          </BButton>
                        </div>
                      </div>
                    </BCol>
                  </BRow>
                </div>

                <template v-else-if="field.type === 'select'">
                  <BFormSelect
                    v-model="formValues[field.key]"
                    :disabled="
                      fieldOptionsLoading[field.key] ||
                      field.readonly === true ||
                      field.disabled === true
                    "
                  >
                    <option :value="Object.prototype.hasOwnProperty.call(field, 'emptyValue') ? field.emptyValue : ''">
                      {{ field.emptyText || `Chọn ${field.label}` }}
                    </option>
                    <option
                      v-for="option in getFieldOptions(field)"
                      :key="`${field.key}-${option.value}`"
                      :value="option.value"
                    >
                      {{ localizeStatusText(localizeAdminText(option.text)) }}
                    </option>
                  </BFormSelect>
                </template>

                <BFormInput
                  v-else
                  v-model="formValues[field.key]"
                  :type="field.type || 'text'"
                  :placeholder="field.label"
                  :readonly="field.readonly === true"
                  :disabled="field.disabled === true"
                  @input="onFieldInput(field, $event)"
                />
              </BCol>
            </BRow>

            <div class="d-flex gap-2 mt-4">
              <BButton type="button" variant="primary" :disabled="saving || loading" @click="submitForm">
                <BSpinner v-if="saving" small class="me-2" />
                {{ props.editMode ? 'Lưu cập nhật' : 'Tạo mới' }}
              </BButton>
              <BButton type="button" variant="light" :disabled="saving" @click="backToList">Hủy</BButton>
            </div>
          </BTab>

        </BTabs>
      </BCardBody>

      <BCardFooter class="bg-light-subtle d-flex justify-content-between align-items-center flex-wrap gap-2">
        <span class="text-muted">Khóa module: <code>{{ props.moduleKey }}</code></span>
        <span class="text-muted">Mã bản ghi: <code>{{ props.id || '(mới)' }}</code></span>
      </BCardFooter>
    </BCard>

    <BModal
      v-model="mediaModalVisible"
      size="xl"
      title="Senci Media Picker"
      body-class="p-3"
      header-class="p-3"
      hide-footer
      no-close-on-backdrop
    >
      <div class="d-flex flex-wrap gap-2 mb-3">
        <BFormInput
          v-model="mediaSearch"
          placeholder="Tìm theo tên hoặc đường dẫn..."
          class="flex-grow-1"
          @keyup.enter.prevent="onMediaSearch"
        />
        <BButton type="button" variant="light" @click="onMediaSearch">Tìm</BButton>
      </div>

      <div v-if="!mediaModalAllowMultiple" class="media-modal-selected-preview border rounded p-3 mb-3">
        <div v-if="mediaModalSinglePreviewItem">
          <div class="small fw-semibold mb-2">Ảnh chính đang chọn</div>
          <img :src="resolveMediaItemPreview(mediaModalSinglePreviewItem)" class="media-preview-thumb" alt="Selected main media" />
          <div class="small text-muted mt-2 text-break">
            {{ getMediaItemDisplayPath(mediaModalSinglePreviewItem) }}
          </div>
        </div>
        <div v-else class="small text-muted">
          Chưa chọn ảnh chính.
        </div>
      </div>

      <div class="d-flex flex-wrap gap-2 mb-3">
        <BFormSelect v-model="mediaAlbumId" class="media-album-select" @change="onMediaAlbumChanged">
          <option value="">Tất cả album</option>
          <option
            v-for="album in mediaAlbums"
            :key="`media-album-${album.id}`"
            :value="String(album.id)"
          >
            {{ album.name }}
          </option>
        </BFormSelect>
        <BFormInput
          v-model="mediaNewAlbumName"
          placeholder="Tên album mới"
          class="flex-grow-1"
          @keyup.enter.prevent="createMediaAlbum"
        />
        <BButton
          type="button"
          variant="soft-success"
          :disabled="mediaLibraryCreatingAlbum"
          @click="createMediaAlbum"
        >
          <BSpinner v-if="mediaLibraryCreatingAlbum" small class="me-2" />
          Tạo album
        </BButton>
      </div>

      <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
        <input
          ref="mediaUploadInputRef"
          type="file"
          class="form-control"
          :multiple="mediaModalAllowMultiple"
          accept="image/*"
          @change="handleMediaUploadChange"
        />
        <BButton
          type="button"
          variant="soft-primary"
          :disabled="mediaLibraryUploading"
          @click="uploadMediaFiles"
        >
          <BSpinner v-if="mediaLibraryUploading" small class="me-2" />
          Upload
        </BButton>
      </div>

      <div v-if="mediaLibraryLoading" class="text-center py-4">
        <BSpinner variant="primary" />
        <p class="text-muted mt-2 mb-0">Đang tải thư viện ảnh...</p>
      </div>

      <div v-else-if="mediaLibraryFiles.length === 0" class="border rounded p-4 text-center text-muted">
        Chưa có ảnh phù hợp với bộ lọc hiện tại.
      </div>

      <BRow v-else class="g-2">
        <BCol
          v-for="item in mediaLibraryFiles"
          :key="`media-file-${item.media_file_id || item.path}`"
          md="3"
          sm="4"
          cols="6"
        >
          <div
            class="media-library-item border rounded p-2 h-100"
            :class="{ 'is-selected': isMediaSelected(item) }"
            @click="toggleMediaSelection(item)"
          >
            <img :src="resolveMediaItemPreview(item)" class="media-preview-thumb" alt="Library media" />
            <div class="small fw-semibold mt-2 text-truncate">
              {{ item.name || "Media" }}
            </div>
            <div class="small text-muted text-truncate">
              {{ getMediaItemDisplayPath(item) }}
            </div>
          </div>
        </BCol>
      </BRow>

      <div class="d-flex justify-content-end gap-2 mt-3">
        <BButton type="button" variant="light" @click="closeMediaPicker">Đóng</BButton>
        <BButton type="button" variant="primary" @click="applyMediaSelection">Áp dụng</BButton>
      </div>
    </BModal>
  </Layout>
</template>

<style scoped>
.media-field-block {
  border: 1px solid var(--vz-border-color, #e9ebec);
  border-radius: 0.5rem;
  padding: 0.75rem;
  background: #fff;
}

.media-preview-single {
  min-height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f8f9fa;
}

.media-preview-image {
  max-height: 180px;
  width: auto;
  max-width: 100%;
  object-fit: contain;
}

.media-preview-thumb {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  border-radius: 0.375rem;
  background: #f1f3f5;
}

.media-library-item {
  cursor: pointer;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.media-modal-selected-preview {
  background: #f8f9fa;
}

.media-library-item.is-selected {
  border-color: #0d6efd !important;
  box-shadow: 0 0 0 1px rgba(13, 110, 253, 0.25);
}

.media-album-select {
  max-width: 260px;
}

.rich-editor-wrapper {
  border: 1px solid var(--vz-border-color, #e9ebec);
  border-radius: 0.375rem;
  background: #fff;
  overflow: hidden;
}

.rich-editor-wrapper :deep(.ck-editor__editable_inline) {
  min-height: 320px;
}

.rich-editor-wrapper.is-disabled :deep(.ck-editor__editable_inline) {
  background: #f8f9fa;
}
</style>
