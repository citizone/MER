// WS-D shared CRUD components (Velzon template_admin patterns).
// Import from "@/components/mer/shared/<File>" or this barrel.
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
  type CrudField,
  type CrudFieldType,
  type CrudFormModalProps,
  type CrudFormValues,
} from "./CrudFormModal";
export {
  DeleteConfirmModal,
  type DeleteConfirmModalProps,
} from "./DeleteConfirmModal";
export { CrudToastContainer, notifyError, notifySuccess } from "./CrudToast";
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
