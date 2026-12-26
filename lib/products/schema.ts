import { z } from 'zod'
import { CATEGORIES } from '@/utils/constants'

export const PRICING_TYPES = ['fixed', 'pay_what_you_want', 'free'] as const
export type PricingType = (typeof PRICING_TYPES)[number]

export const PRODUCT_STATUSES = ['published', 'draft'] as const
export type ProductStatus = (typeof PRODUCT_STATUSES)[number]

export const MAX_TITLE_LENGTH = 60
export const MAX_DESCRIPTION_LENGTH = 5000
export const MAX_IMAGES = 6
export const MAX_PROPERTIES = 20

const optionalMoneyField = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === null || val === undefined || val === '') return null
    const num = Number(val)
    return Number.isFinite(num) ? Math.round(num * 100) / 100 : Number.NaN
  })

export const productFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Title must be at least 3 characters.')
      .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`),
    description: z
      .string()
      .trim()
      .min(1, 'Add a short description for your product.')
      .max(MAX_DESCRIPTION_LENGTH, `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`),
    category: z.string().refine((val) => CATEGORIES.includes(val), {
      message: 'Pick a valid category.',
    }),
    pricing_type: z.enum(PRICING_TYPES).default('fixed'),
    price: z.coerce
      .number()
      .refine((n) => Number.isFinite(n), 'Enter a valid price.')
      .transform((n) => Math.round(n * 100) / 100),
    suggested_price: optionalMoneyField,
    discount_percent: z.coerce
      .number()
      .refine((n) => Number.isFinite(n), 'Enter a valid discount.')
      .transform((n) => Math.trunc(n))
      .default(0),
    status: z.enum(PRODUCT_STATUSES).default('published'),
  })
  .superRefine((data, ctx) => {
    if (data.pricing_type === 'fixed') {
      if (data.price < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['price'],
          message: 'Fixed price must be at least ₹1.',
        })
      }
      if (data.price > 100000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['price'],
          message: 'Price cannot exceed ₹1,00,000.',
        })
      }
      if (data.discount_percent < 0 || data.discount_percent > 99) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['discount_percent'],
          message: 'Discount must be between 0% and 99%.',
        })
      }
    }

    if (data.pricing_type === 'pay_what_you_want') {
      if (data.price < 0 || data.price > 100000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['price'],
          message: 'Minimum price must be between ₹0 and ₹1,00,000.',
        })
      }
      if (data.suggested_price !== null) {
        if (Number.isNaN(data.suggested_price) || data.suggested_price < 0 || data.suggested_price > 100000) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['suggested_price'],
            message: 'Enter a valid suggested price.',
          })
        } else if (data.suggested_price < data.price) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['suggested_price'],
            message: 'Suggested price must be equal to or higher than the minimum price.',
          })
        }
      }
    }
  })
  .transform((data) => {
    if (data.pricing_type === 'free') {
      return {
        ...data,
        price: 0,
        suggested_price: null,
        discount_percent: 0,
      }
    }
    if (data.pricing_type === 'pay_what_you_want') {
      return {
        ...data,
        discount_percent: 0,
      }
    }
    return {
      ...data,
      suggested_price: null,
    }
  })

export type NormalizedProductFields = z.output<typeof productFormSchema>

export interface ProductEditorInitialData {
  id: string
  title: string
  description: string
  category: string
  pricing_type?: PricingType | null
  price: number
  suggested_price?: number | null
  discount_percent?: number | null
  discount?: number | null
  status?: ProductStatus | null
  is_live?: boolean | null
  asset_url?: string | null
  image_urls?: string[] | string | null
  properties?: Record<string, string> | null
}
