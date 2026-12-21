// WS-D shared CRUD components (Velzon template_admin patterns).
// Import from "@/components/mer/shared/<File>" or this barrel.
// No-popup standard (2026-12-21): add/view/edit/delete/action are
// EntityPages; CrudFormModal/DeleteConfirmModal/MediaPicker/
// CatalogPicker keep their names/props but render pages, not modals.
export {
  CrudDataTable,
  CrudRowActions,
  StatusBadge,
  type CrudBadgeColor,
  type CrudColumn,
  type CrudDataTableProps,
  type CrudRowAction,
} from "./CrudDataTable";
export {
  CrudFormModal,
  CrudFormPage,
  type CrudField,
  type CrudFieldType,
  type CrudFormModalProps,
  type CrudFormPageProps,
  type CrudFormValues,
} from "./CrudFormModal";
export {
  DeleteConfirmModal,
  DeleteConfirmPage,
  type DeleteConfirmModalProps,
  type DeleteConfirmPageProps,
} from "./DeleteConfirmModal";
export { CrudToastContainer, notifyError, notifySuccess } from "./CrudToast";
export {
  EntityPage,
  entityPathFor,
  parseEntitySegments,
  readEntityIntent,
  type EntityPageIntent,
  type EntityPageMode,
  type EntityPageProps,
} from "./EntityPage";
export { default as MediaPicker, type MediaPickerProps } from "./MediaPicker";
export {
  default as CatalogPicker,
  type CatalogPickerMode,
  type CatalogPickerProps,
} from "./CatalogPicker";
export {
  KeyValueFieldsEditor,
  ReadableValue,
  emptyKeyValueRow,
  humanizeKey,
  keyValueRowsToObject,
  resultSummaryText,
  type KeyValueFieldType,
  type KeyValueRow,
} from "./KeyValue";
export {
  RelatedSection,
  DetailTabs,
  type RelatedSectionProps,
  type DetailTab,
} from "./RelatedData";
export { EntityHistory, type EntityHistoryProps } from "./EntityHistory";
export {
  BulkActionPage,
  type BulkActionDef,
  type BulkActionPageProps,
  type BulkItem,
} from "./BulkActionPage";
export {
  ExportPage,
  ImportPage,
  type ExportColumn,
  type ExportPageProps,
  type ImportColumn,
  type ImportPageProps,
} from "./ImportExportPage";
export { parseCsv, toCsv, normalizeCsvHeader, type ParsedCsv } from "./csv";
