import { z } from 'zod'

export const TRIGGER_MODES = ['keywords', 'any_comment'] as const
export type TriggerMode = (typeof TRIGGER_MODES)[number]

export const automationCreateSchema = z
  .object({
    media_id: z.string().trim().min(1, 'Select a Reel first.').max(120),
    media_thumbnail_url: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .nullable()
      .transform((v) => (v && v.startsWith('https://') ? v : null)),
    media_caption: z
      .string()
      .trim()
      .max(500)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    trigger_mode: z.enum(TRIGGER_MODES).default('keywords'),
    trigger_keywords: z
      .array(z.string().trim().min(1).max(40))
      .max(15, 'Maximum 15 keywords allowed.')
      .optional()
      .default([]),
    product_id: z.string().trim().min(1, 'Pick a MetricMart product.').max(80),
    welcome_message: z
      .string()
      .trim()
      .min(5, 'Welcome message must be at least 5 characters.')
      .max(600, 'Welcome message must be 600 characters or fewer.'),
    cta_button_label: z
      .string()
      .trim()
      .min(1, 'Button text is required.')
      .max(20, 'Instagram limits button text to 20 characters.')
      .default('Get Link'),
    public_reply_variants: z
      .array(z.string().trim().min(1).max(300))
      .max(10)
      .optional()
      .default([]),
    is_active: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.trigger_mode === 'keywords' && data.trigger_keywords.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['trigger_keywords'],
        message: 'Add at least one trigger word, or switch to Every comment.',
      })
    }
  })

export const automationUpdateSchema = z
  .object({
    media_id: z.string().trim().min(1).max(120).optional(),
    media_thumbnail_url: z
      .string()
      .trim()
      .max(2000)
      .optional()
      .nullable()
      .transform((v) => (v && v.startsWith('https://') ? v : null)),
    media_caption: z
      .string()
      .trim()
      .max(500)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    trigger_mode: z.enum(TRIGGER_MODES).optional(),
    trigger_keywords: z.array(z.string().trim().min(1).max(40)).max(15).optional(),
    product_id: z.string().trim().min(1).max(80).optional(),
    welcome_message: z.string().trim().min(5).max(600).optional(),
    cta_button_label: z.string().trim().min(1).max(20).optional(),
    public_reply_variants: z.array(z.string().trim().min(1).max(300)).max(10).optional(),
    is_active: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Provide at least one field to update.',
  })
  .superRefine((data, ctx) => {
    if (
      data.trigger_mode === 'keywords' &&
      data.trigger_keywords !== undefined &&
      data.trigger_keywords.length === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['trigger_keywords'],
        message: 'Add at least one trigger word, or switch to Every comment.',
      })
    }
  })

export interface SellerAutomationItem {
  id: string
  ig_account_id: string
  media_id: string
  media_thumbnail_url: string | null
  media_caption: string | null
  trigger_mode: TriggerMode
  trigger_keywords: string[]
  product_id: string
  product_title: string
  product_price: number
  product_image_url: string | null
  welcome_message: string
  cta_button_label: string
  public_reply_variants: string[]
  is_active: boolean
  trigger_count: number
  links_sent_count: number
  paid_conversions_count: number
  revenue: number
  created_at: string
}
