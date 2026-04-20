export interface AffiliateCustomerRef {
  id: number
  email: string
  full_name: string
  affiliate_status?: string
  commission_balance?: number
}

export interface AffiliateLinkItem {
  id: number
  customer_id: number
  customer: AffiliateCustomerRef | null
  name: string
  short_code: string
  referral_code: string
  destination_url: string | null
  coupon_code: string | null
  is_active: boolean
  clicks: number
  conversions: number
  created_at: string | null
  updated_at: string | null
}

export interface AffiliateCommissionItem {
  id: number
  order: {
    id: number
    order_code: string
    total: number
    status: string
    payment_status: string
    referral_code: string
    effective_referral_code: string
    affiliate_referrer_id: number | null
  } | null
  buyer: AffiliateCustomerRef | null
  beneficiary: AffiliateCustomerRef | null
  affiliate_link: {
    id: number
    name: string
    short_code: string
  } | null
  level_distance: number
  commission_type: string
  percentage: number
  base_amount: number
  commission_amount: number
  status: string
  notes: string | null
  created_at: string | null
  updated_at: string | null
}

export interface AffiliatePayoutItem {
  id: number
  customer: AffiliateCustomerRef | null
  amount: number
  payment_method: string | null
  status: string
  note: string | null
  reviewed_by: number | null
  reviewed_at: string | null
  paid_at: string | null
  created_at: string | null
  updated_at: string | null
}
