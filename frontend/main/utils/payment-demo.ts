// A deterministic design prototype. No banking calls or real payment instructions.
export type PaymentStatus =
  'idle' | 'waiting' | 'unknown' | 'paid' | 'expired' | 'exception'
export interface BankEvent {
  id: string
  amount: number
}
export interface PaymentDemo {
  status: PaymentStatus
  expected: number
  received: number
  posted: number
  events: BankEvent[]
  reason: string
  cancelled: boolean
  log: string[]
}
export function initialPayment(): PaymentDemo {
  return {
    status: 'idle',
    expected: 500000,
    received: 0,
    posted: 0,
    events: [],
    reason: '',
    cancelled: false,
    log: [],
  }
}
export function requestPayment(state: PaymentDemo): PaymentDemo {
  if (state.status !== 'idle') return state
  return {
    ...state,
    status: 'waiting',
    log: [...state.log, 'Đã tạo yêu cầu minh họa DEMO-001, cần thu 500.000 ₫.'],
  }
}
export function markUnknown(state: PaymentDemo): PaymentDemo {
  if (state.status !== 'waiting') return state
  return {
    ...state,
    status: 'unknown',
    reason: 'Chưa xác định kết quả. Tra cứu yêu cầu cũ trước khi thu tiếp.',
    log: [
      ...state.log,
      'Kết nối gián đoạn. Giữ nguyên yêu cầu, chuyển sang đang xác minh.',
    ],
  }
}
export function expirePayment(state: PaymentDemo): PaymentDemo {
  if (state.status !== 'waiting') return state
  return {
    ...state,
    status: 'expired',
    reason: 'Yêu cầu đã hết hạn. Khoản tiền đến sau phải được đối soát.',
    log: [...state.log, 'Yêu cầu hết hạn; không tự kết luận tiền chưa về.'],
  }
}
export function cancelOrder(state: PaymentDemo): PaymentDemo {
  if (state.status !== 'waiting') return state
  return {
    ...state,
    status: 'exception',
    cancelled: true,
    reason: 'Đơn đã hủy. Khoản chuyển đến cần xử lý riêng.',
    log: [...state.log, 'Đã hủy đơn minh họa; vẫn theo dõi giao dịch đến.'],
  }
}
export function receiveBankEvent(
  state: PaymentDemo,
  event: BankEvent,
): PaymentDemo {
  if (
    state.status === 'idle' ||
    !Number.isSafeInteger(event.amount) ||
    event.amount <= 0
  )
    return state
  if (state.events.some((item) => item.id === event.id)) {
    return {
      ...state,
      log: [
        ...state.log,
        'Bỏ qua webhook trùng ' + event.id + '. Không ghi nhận thêm tiền.',
      ],
    }
  }
  const received = state.received + event.amount
  const events = [...state.events, event]
  const late = state.status === 'expired' || state.cancelled || state.posted > 0
  const matched = received === state.expected && !late
  const reason = matched
    ? ''
    : late
      ? 'Giao dịch đến sau hết hạn, sau hủy hoặc sau khi đã khớp. Cần đối soát.'
      : received < state.expected
        ? 'Nhận thiếu tiền. Chưa xác nhận thanh toán đủ.'
        : 'Nhận thừa tiền. Phần chênh lệch cần được xử lý.'
  return {
    ...state,
    received,
    events,
    status: matched ? 'paid' : 'exception',
    posted: matched ? state.expected : state.posted,
    reason,
    log: [
      ...state.log,
      'Nhận giao dịch ' +
        event.id +
        ': ' +
        event.amount.toLocaleString('vi-VN') +
        ' ₫.',
      matched
        ? 'Khớp đúng đơn DEMO-001, ghi nhận một lần trong bản mẫu.'
        : reason,
    ],
  }
}
