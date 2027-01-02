export const messages = {
    vi: {
        title: "MER ERP",
        online: "API đang hoạt động",
        offline: "Chưa kết nối được API",
        loading: "Đang tải",
        retry: "Thử lại",
        notFound: "Không tìm thấy dữ liệu",
        requestFailed: "Yêu cầu thất bại, vui lòng thử lại",
        traceNotFound: "Không tìm thấy dấu vết giao dịch",
        permissionDenied: "Bạn không có quyền thực hiện thao tác này",
    },
    en: {
        title: "MER ERP",
        online: "API online",
        offline: "API unavailable",
        loading: "Loading",
        retry: "Retry",
        notFound: "Data not found",
        requestFailed: "Request failed, please try again",
        traceNotFound: "Transaction trace not found",
        permissionDenied: "You do not have permission to perform this action",
    },
} as const;

export type Locale = keyof typeof messages;
export type MessageKey = keyof (typeof messages)["en"];

export function translate(locale: Locale, key: MessageKey): string {
    return messages[locale][key];
}

export * from "./core";
