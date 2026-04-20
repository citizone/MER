export const DEFAULT_PER_PAGE_OPTIONS = [10, 20, 30, 50, 100, "all"];

export function moduleDefinition(definition) {
  return {
    perPageOptions: DEFAULT_PER_PAGE_OPTIONS,
    pageTitle: "Admin Data Center",
    canView: true,
    canCreate: true,
    canEdit: true,
    canDelete: true,
    canBulkUpdate: true,
    canBulkDelete: true,
    logsApiPath: "",
    ...definition,
  };
}
