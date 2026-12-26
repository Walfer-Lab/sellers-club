'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ArrowLeft01Icon,
  CheckmarkCircle02Icon,
  CloudUploadIcon,
  Delete02Icon,
  File02Icon,
  Image02Icon,
  InformationCircleIcon,
  Loading03Icon,
  PackageIcon,
  PlusSignIcon,
  RupeeIcon,
  Tag01Icon,
} from '@hugeicons/core-free-icons'
import { createProduct, updateProduct } from '@/app/actions/Products'
import Select from '@/components/UI/Select'
import { useToast } from '@/components/UI/MacUIProvider'
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_IMAGES,
  MAX_PROPERTIES,
  MAX_TITLE_LENGTH,
  productFormSchema,
  type PricingType,
  type ProductEditorInitialData,
  type ProductStatus,
} from '@/lib/products/schema'
import {
  trackSellerProductCreated,
  trackSellerProductPublished,
} from '@/lib/analytics'
import { CATEGORIES } from '@/utils/constants'
import { createClient } from '@/utils/SupabaseClient'
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  PRODUCT_ASSETS_BUCKET,
  PRODUCT_IMAGES_BUCKET,
  extractAssetDisplayName,
  uploadProductImageToSupabase,
  uploadProductZipToSupabase,
  validateZipFile,
} from '@/utils/storageUpload'

const supabase = createClient()

type ImageItem = {
  id: string
  file?: File
  preview: string
  existingKey?: string
}

type PropertyRow = {
  id: string
  key: string
  value: string
}

const PRICING_TABS: Array<{ key: PricingType; label: string }> = [
  { key: 'fixed', label: 'Fixed Price' },
  { key: 'pay_what_you_want', label: 'Pay What You Want' },
  { key: 'free', label: 'Free' },
]

function resolveImageUrl(path: string) {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('blob:')) {
    return path
  }
  const { data } = supabase.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path)
  return data?.publicUrl || path
}

function parseImageUrls(imageUrls: string[] | string | null | undefined): string[] {
  if (!imageUrls) return []
  if (Array.isArray(imageUrls)) return imageUrls
  if (typeof imageUrls === 'string') {
    try {
      const parsed = JSON.parse(imageUrls)
      if (Array.isArray(parsed)) return parsed
    } catch {
      return [imageUrls]
    }
  }
  return []
}

function formatMoneyClean(amount: number) {
  const rounded = Math.round(amount * 100) / 100
  const hasDecimals = Math.abs(rounded % 1) > 0.001
  return `₹${rounded.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`
}

function deriveInitialPricingType(initial?: ProductEditorInitialData): PricingType {
  if (
    initial?.pricing_type === 'fixed' ||
    initial?.pricing_type === 'pay_what_you_want' ||
    initial?.pricing_type === 'free'
  ) {
    return initial.pricing_type
  }
  if (initial && Number(initial.price ?? 0) === 0) {
    return 'free'
  }
  return 'fixed'
}

export default function ProductForm({
  mode,
  initialProduct,
}: {
  mode: 'create' | 'edit'
  initialProduct?: ProductEditorInitialData
}) {
  const router = useRouter()
  const toast = useToast()
  const idCounterRef = useRef(100)
  const dragIndexRef = useRef<number | null>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const assetInputRef = useRef<HTMLInputElement>(null)

  const initialPricingType = deriveInitialPricingType(initialProduct)
  const initialDiscount =
    initialProduct?.discount_percent ?? initialProduct?.discount ?? 0
  const initialStatus: ProductStatus =
    initialProduct?.status ?? (initialProduct?.is_live ? 'published' : 'draft')

  const [title, setTitle] = useState(initialProduct?.title ?? '')
  const [description, setDescription] = useState(initialProduct?.description ?? '')
  const [category, setCategory] = useState(initialProduct?.category || CATEGORIES[0])

  const [pricingType, setPricingType] = useState<PricingType>(initialPricingType)
  const [price, setPrice] = useState(() => {
    if (!initialProduct) return ''
    if (initialPricingType === 'free') return ''
    return String(initialProduct.price ?? '')
  })
  const [suggestedPrice, setSuggestedPrice] = useState(() => {
    if (!initialProduct || initialProduct.suggested_price == null) return ''
    return String(initialProduct.suggested_price)
  })
  const [discountPercent, setDiscountPercent] = useState(() =>
    initialDiscount > 0 && initialPricingType === 'fixed' ? String(initialDiscount) : ''
  )

  const [images, setImages] = useState<ImageItem[]>(() =>
    parseImageUrls(initialProduct?.image_urls).map((key, idx) => ({
      id: `existing-img-${idx}`,
      existingKey: key,
      preview: resolveImageUrl(key),
    }))
  )

  const [properties, setProperties] = useState<PropertyRow[]>(() => {
    if (initialProduct?.properties && typeof initialProduct.properties === 'object') {
      const entries = Object.entries(initialProduct.properties)
      if (entries.length > 0) {
        return entries.map(([key, value], idx) => ({
          id: `existing-prop-${idx}`,
          key,
          value: String(value),
        }))
      }
    }
    return [{ id: 'prop-initial-0', key: '', value: '' }]
  })

  const [newAsset, setNewAsset] = useState<File | null>(null)
  const existingAsset = extractAssetDisplayName(initialProduct?.asset_url)

  const [submittingStatus, setSubmittingStatus] = useState<ProductStatus | null>(null)
  const [stepText, setStepText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const isSubmitting = submittingStatus !== null
  const isAlreadyPublished = mode === 'edit' && initialStatus === 'published'

  useEffect(() => {
    return () => {
      images.forEach((img) => {
        if (img.file) URL.revokeObjectURL(img.preview)
      })
    }
  }, [images])

  const nextId = (prefix: string) => {
    idCounterRef.current += 1
    return `${prefix}-${idCounterRef.current}`
  }

  const clearError = (field?: string) => {
    if (error) setError(null)
    if (field) {
      setFieldErrors((prev) => {
        if (!prev[field]) return prev
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const handleImagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (imageInputRef.current) imageInputRef.current.value = ''
    if (!files.length) return
    clearError('images')

    const remaining = MAX_IMAGES - images.length
    if (remaining <= 0) {
      setError(`You can upload up to ${MAX_IMAGES} preview images.`)
      return
    }

    const valid: ImageItem[] = []
    for (const file of files.slice(0, remaining)) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setError('Preview images must be JPG, PNG, or WebP.')
        continue
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError('Each preview image must be under 5 MB.')
        continue
      }
      valid.push({
        id: nextId('img'),
        file,
        preview: URL.createObjectURL(file),
      })
    }
    if (valid.length > 0) setImages((prev) => [...prev, ...valid])
  }

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id)
      if (target?.file) URL.revokeObjectURL(target.preview)
      return prev.filter((img) => img.id !== id)
    })
  }

  const handleDragStart = (index: number) => {
    dragIndexRef.current = index
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    const from = dragIndexRef.current
    if (from === null || from === index) return
    setImages((prev) => {
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(index, 0, moved)
      return next
    })
    dragIndexRef.current = index
  }

  const handleDragEnd = () => {
    dragIndexRef.current = null
  }

  const handleAssetChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (assetInputRef.current) assetInputRef.current.value = ''
    if (!file) return

    clearError('asset')
    const zipError = await validateZipFile(file)
    if (zipError) {
      setError(zipError)
      return
    }
    setNewAsset(file)
  }

  const addPropertyRow = () => {
    if (properties.length >= MAX_PROPERTIES) return
    setProperties((prev) => [...prev, { id: nextId('prop'), key: '', value: '' }])
  }

  const updatePropertyRow = (id: string, field: 'key' | 'value', value: string) => {
    setProperties((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    )
  }

  const removePropertyRow = (id: string) => {
    setProperties((prev) =>
      prev.length > 1
        ? prev.filter((row) => row.id !== id)
        : [{ id: nextId('prop'), key: '', value: '' }]
    )
  }

  const buildPropertiesObject = () => {
    const obj: Record<string, string> = {}
    for (const row of properties) {
      const key = row.key.trim()
      const value = row.value.trim()
      if (key && value) obj[key] = value
    }
    return obj
  }

  const handleSave = async (targetStatus: ProductStatus) => {
    if (isSubmitting) return
    setError(null)
    setFieldErrors({})

    const rawPrice = pricingType === 'free' ? 0 : price === '' ? (pricingType === 'pay_what_you_want' ? 0 : Number.NaN) : Number(price)
    const rawDiscount = pricingType === 'fixed' && discountPercent !== '' ? Number(discountPercent) : 0
    const rawSuggested =
      pricingType === 'pay_what_you_want' && suggestedPrice !== ''
        ? suggestedPrice
        : null

    const parsed = productFormSchema.safeParse({
      title,
      description,
      category,
      pricing_type: pricingType,
      price: rawPrice,
      suggested_price: rawSuggested,
      discount_percent: rawDiscount,
      status: targetStatus,
    })

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        if (!nextErrors[key]) nextErrors[key] = issue.message
      }
      setFieldErrors(nextErrors)
      setError(parsed.error.issues[0]?.message ?? 'Please check the highlighted fields.')
      return
    }

    if (images.length === 0) {
      setFieldErrors({ images: 'Add at least 1 preview image.' })
      setError('Add at least 1 preview image.')
      return
    }

    if (mode === 'create' && !newAsset) {
      setFieldErrors({ asset: 'Upload your .zip product file.' })
      setError('Upload your .zip product file.')
      return
    }

    const filledKeys = new Set<string>()
    for (const row of properties) {
      const k = row.key.trim()
      const v = row.value.trim()
      if (!k && !v) continue
      if (!k || !v) {
        setError('Each extra detail needs both a label and a value.')
        return
      }
      if (filledKeys.has(k.toLowerCase())) {
        setError(`Duplicate detail label: "${k}".`)
        return
      }
      filledKeys.add(k.toLowerCase())
    }

    if (newAsset) {
      const zipErr = await validateZipFile(newAsset)
      if (zipErr) {
        setError(zipErr)
        return
      }
    }

    setSubmittingStatus(targetStatus)

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setError('Please sign in again.')
        setSubmittingStatus(null)
        return
      }

      const finalImageKeys: string[] = []
      const newImageCount = images.filter((i) => i.file).length
      if (newImageCount > 0) {
        setStepText(`Uploading images (${newImageCount})…`)
      }

      for (const img of images) {
        if (img.file) {
          const publicUrl = await uploadProductImageToSupabase(
            supabase,
            img.file,
            parsed.data.title,
            user.id
          )
          finalImageKeys.push(publicUrl)
        } else if (img.existingKey) {
          finalImageKeys.push(img.existingKey)
        }
      }

      let uploadedZip: { path: string; reference: string } | null = null
      if (newAsset) {
        setStepText('Uploading ZIP file…')
        uploadedZip = await uploadProductZipToSupabase(
          supabase,
          newAsset,
          parsed.data.title,
          user.id
        )
      }

      setStepText(targetStatus === 'published' ? 'Publishing…' : 'Saving draft…')

      if (mode === 'create') {
        const res = await createProduct({
          title: parsed.data.title,
          description: parsed.data.description,
          category: parsed.data.category,
          pricing_type: parsed.data.pricing_type,
          price: parsed.data.price,
          suggested_price: parsed.data.suggested_price,
          discount_percent: parsed.data.discount_percent,
          status: targetStatus,
          assetKey: uploadedZip!.reference,
          imageKeys: finalImageKeys,
          properties: buildPropertiesObject(),
        })

        if (res.error || !res.id) {
          if (uploadedZip) {
            await supabase.storage
              .from(PRODUCT_ASSETS_BUCKET)
              .remove([uploadedZip.path])
              .catch(() => undefined)
          }
          setError(res.error || 'Could not save product.')
          setSubmittingStatus(null)
          setStepText(null)
          return
        }

        trackSellerProductCreated({
          productId: res.id,
          category: parsed.data.category,
          price: parsed.data.price,
        })
        if (targetStatus === 'published') {
          trackSellerProductPublished({
            productId: res.id,
            isLive: true,
            category: parsed.data.category,
          })
        }

        if (res.warning) {
          toast.info(res.warning)
        } else {
          toast.success(
            targetStatus === 'published' ? 'Product published.' : 'Saved as draft.'
          )
        }
        router.push('/dashboard/products')
        router.refresh()
        return
      }

      // Edit mode
      const res = await updateProduct({
        id: initialProduct!.id,
        title: parsed.data.title,
        description: parsed.data.description,
        category: parsed.data.category,
        pricing_type: parsed.data.pricing_type,
        price: parsed.data.price,
        suggested_price: parsed.data.suggested_price,
        discount_percent: parsed.data.discount_percent,
        status: targetStatus,
        ...(uploadedZip ? { assetKey: uploadedZip.reference } : {}),
        imageKeys: finalImageKeys,
        properties: buildPropertiesObject(),
      })

      if (res.error) {
        if (uploadedZip) {
          await supabase.storage
            .from(PRODUCT_ASSETS_BUCKET)
            .remove([uploadedZip.path])
            .catch(() => undefined)
        }
        setError(res.error)
        setSubmittingStatus(null)
        setStepText(null)
        return
      }

      if (res.warning) {
        toast.info(res.warning)
      } else {
        toast.success(
          targetStatus === 'draft' ? 'Saved as draft.' : 'Product updated.'
        )
      }
      router.push('/dashboard/products')
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while saving.')
      setSubmittingStatus(null)
      setStepText(null)
    }
  }

  // Derived values for live pricing calculation & preview
  const numericPrice = price !== '' && Number.isFinite(Number(price)) ? Math.max(0, Number(price)) : 0
  const numericDiscount =
    pricingType === 'fixed' && discountPercent !== '' && Number.isFinite(Number(discountPercent))
      ? Math.min(99, Math.max(0, Math.trunc(Number(discountPercent))))
      : 0
  const finalFixedPrice =
    numericPrice > 0 ? Math.max(0, numericPrice * (1 - numericDiscount / 100)) : 0
  const numericSuggested =
    pricingType === 'pay_what_you_want' && suggestedPrice !== '' && Number.isFinite(Number(suggestedPrice))
      ? Math.max(0, Number(suggestedPrice))
      : null

  const coverImage = images[0]?.preview ?? null
  const hasFile = Boolean(newAsset || existingAsset.isSupabaseZip || initialProduct?.asset_url)
  const titleReady = title.trim().length >= 3
  const pricingReady =
    pricingType === 'free' ||
    (pricingType === 'fixed' && numericPrice >= 1) ||
    (pricingType === 'pay_what_you_want' && (price === '' || numericPrice >= 0))
  const imagesReady = images.length > 0

  return (
    <div className="max-w-[1080px] space-y-6 pb-20 lg:pb-6 w-full min-w-0">
      {/* Top Header Bar */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1 min-w-0">
          <Link
            href="/dashboard/products"
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071E3] hover:underline"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={14} strokeWidth={2} />
            <span>Products</span>
          </Link>
          <h1 className="text-[20px] font-semibold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
            {mode === 'create' ? 'Add Product' : 'Edit Product'}
          </h1>
          <p className="hidden sm:block text-[13px] text-[#6E6E73] mt-1 leading-snug truncate">
            Set up your product details, pricing, and files
          </p>
        </div>

        {/* Desktop Header Actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleSave('draft')}
            className="ui-btn-secondary"
          >
            {submittingStatus === 'draft' && (
              <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
            )}
            <span>Save as Draft</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void handleSave('published')}
            className="ui-btn-primary"
          >
            {submittingStatus === 'published' && (
              <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
            )}
            <span>
              {submittingStatus === 'published' && stepText
                ? stepText
                : isAlreadyPublished
                  ? 'Save Changes'
                  : 'Publish Product'}
            </span>
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-[10px] bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700"
        >
          {error}
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
        {/* Left Column — 4 Clean Cards */}
        <div className="space-y-4 min-w-0">
          {/* Card 1 — Basic Details */}
          <section className="ui-card p-5 space-y-4">
            <div className="flex items-center gap-1.5 text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">
              <HugeiconsIcon icon={PackageIcon} size={15} strokeWidth={1.75} className="text-[#6E6E73]" />
              <h2>Basic Details</h2>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="prod-title" className="text-[12.5px] font-medium text-[#1D1D1F]">
                  Product Title
                </label>
                <span className="text-[11px] text-[#86868B] tabular-nums">
                  {title.length}/{MAX_TITLE_LENGTH}
                </span>
              </div>
              <input
                id="prod-title"
                type="text"
                maxLength={MAX_TITLE_LENGTH}
                value={title}
                disabled={isSubmitting}
                onChange={(e) => {
                  setTitle(e.target.value)
                  clearError('title')
                }}
                placeholder="e.g., Notion Content Planner Template"
                className="ui-input h-9 px-3"
              />
              {fieldErrors.title && (
                <p className="text-[12px] text-red-600">{fieldErrors.title}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-category" className="text-[12.5px] font-medium text-[#1D1D1F]">
                Category
              </label>
              <Select
                id="prod-category"
                ariaLabel="Category"
                value={category}
                onChange={(val) => {
                  setCategory(val)
                  clearError('category')
                }}
                options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                disabled={isSubmitting}
                size="md"
                className="w-full"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="prod-description" className="text-[12.5px] font-medium text-[#1D1D1F]">
                  Description
                </label>
                <span className="text-[11px] text-[#86868B] tabular-nums">
                  {description.length}/{MAX_DESCRIPTION_LENGTH}
                </span>
              </div>
              <textarea
                id="prod-description"
                rows={4}
                maxLength={MAX_DESCRIPTION_LENGTH}
                value={description}
                disabled={isSubmitting}
                onChange={(e) => {
                  setDescription(e.target.value)
                  clearError('description')
                }}
                placeholder="Explain what is included, who it is for, and how it helps buyers."
                className="ui-input p-3 text-[13px] leading-relaxed resize-y"
              />
              {fieldErrors.description && (
                <p className="text-[12px] text-red-600">{fieldErrors.description}</p>
              )}
            </div>
          </section>

          {/* Card 2 — Pricing */}
          <section className="ui-card p-5 space-y-4">
            <div className="flex items-center gap-1.5 text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">
              <HugeiconsIcon icon={Tag01Icon} size={15} strokeWidth={1.75} className="text-[#6E6E73]" />
              <h2>Pricing</h2>
            </div>

            {/* 3-Option Segmented Selector */}
            <div
              role="tablist"
              aria-label="Pricing mode"
              className="grid grid-cols-3 p-0.5 rounded-[10px] bg-[#F2F2F7]"
            >
              {PRICING_TABS.map((tab) => {
                const active = pricingType === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    disabled={isSubmitting}
                    onClick={() => {
                      setPricingType(tab.key)
                      clearError('price')
                      clearError('suggested_price')
                      clearError('discount_percent')
                    }}
                    className={`h-8 px-2 rounded-[8px] text-[12px] sm:text-[12.5px] font-medium border-0 outline-none focus-visible:outline-2 focus-visible:outline-[#0071E3] focus-visible:outline-offset-1 transition-colors cursor-pointer whitespace-nowrap truncate ${
                      active
                        ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            {pricingType === 'fixed' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="prod-price" className="text-[12.5px] font-medium text-[#1D1D1F]">
                      Price (₹)
                    </label>
                    <div className="relative">
                      <HugeiconsIcon
                        icon={RupeeIcon}
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none"
                      />
                      <input
                        id="prod-price"
                        type="number"
                        min={1}
                        max={100000}
                        step="0.01"
                        value={price}
                        disabled={isSubmitting}
                        onChange={(e) => {
                          setPrice(e.target.value)
                          clearError('price')
                        }}
                        placeholder="499"
                        className="ui-input h-9 pl-8 pr-3 tabular-nums"
                      />
                    </div>
                    {fieldErrors.price && (
                      <p className="text-[12px] text-red-600">{fieldErrors.price}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="prod-discount" className="text-[12.5px] font-medium text-[#1D1D1F]">
                      Discount (%) <span className="text-[#86868B] font-normal">Optional</span>
                    </label>
                    <input
                      id="prod-discount"
                      type="number"
                      min={0}
                      max={99}
                      step={1}
                      value={discountPercent}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setDiscountPercent(e.target.value)
                        clearError('discount_percent')
                      }}
                      placeholder="0"
                      className="ui-input h-9 px-3 tabular-nums"
                    />
                    {fieldErrors.discount_percent && (
                      <p className="text-[12px] text-red-600">{fieldErrors.discount_percent}</p>
                    )}
                  </div>
                </div>

                {numericPrice >= 1 && (
                  <p className="text-[12.5px] text-[#6E6E73] tabular-nums">
                    {numericDiscount > 0 ? (
                      <>
                        Buyers pay{' '}
                        <span className="font-semibold text-[#1D1D1F]">
                          {formatMoneyClean(finalFixedPrice)}
                        </span>{' '}
                        ({numericDiscount}% off)
                      </>
                    ) : (
                      <>
                        Buyers pay{' '}
                        <span className="font-semibold text-[#1D1D1F]">
                          {formatMoneyClean(numericPrice)}
                        </span>
                      </>
                    )}
                  </p>
                )}
              </div>
            )}

            {pricingType === 'pay_what_you_want' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="prod-min-price" className="text-[12.5px] font-medium text-[#1D1D1F]">
                    Minimum Price (₹)
                  </label>
                  <div className="relative">
                    <HugeiconsIcon
                      icon={RupeeIcon}
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none"
                    />
                    <input
                      id="prod-min-price"
                      type="number"
                      min={0}
                      max={100000}
                      step="0.01"
                      value={price}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setPrice(e.target.value)
                        clearError('price')
                      }}
                      placeholder="0"
                      className="ui-input h-9 pl-8 pr-3 tabular-nums"
                    />
                  </div>
                  <p className="text-[11.5px] text-[#86868B]">
                    Set 0 to let buyers pay any amount, or set a minimum.
                  </p>
                  {fieldErrors.price && (
                    <p className="text-[12px] text-red-600">{fieldErrors.price}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="prod-suggested-price" className="text-[12.5px] font-medium text-[#1D1D1F]">
                    Suggested Price (₹) <span className="text-[#86868B] font-normal">Optional</span>
                  </label>
                  <div className="relative">
                    <HugeiconsIcon
                      icon={RupeeIcon}
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none"
                    />
                    <input
                      id="prod-suggested-price"
                      type="number"
                      min={0}
                      max={100000}
                      step="0.01"
                      value={suggestedPrice}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setSuggestedPrice(e.target.value)
                        clearError('suggested_price')
                      }}
                      placeholder="199"
                      className="ui-input h-9 pl-8 pr-3 tabular-nums"
                    />
                  </div>
                  <p className="text-[11.5px] text-[#86868B]">
                    Shown as a recommended amount at checkout.
                  </p>
                  {fieldErrors.suggested_price && (
                    <p className="text-[12px] text-red-600">{fieldErrors.suggested_price}</p>
                  )}
                </div>
              </div>
            )}

            {pricingType === 'free' && (
              <div className="flex items-start gap-2 rounded-[10px] bg-[#F5F5F7] px-3.5 py-2.5 text-[12.5px] text-[#515154]">
                <HugeiconsIcon
                  icon={InformationCircleIcon}
                  size={15}
                  className="text-[#6E6E73] shrink-0 mt-0.5"
                />
                <span>
                  Buyers can download this product for ₹0 without payment—great for lead magnets and Instagram DM freebies.
                </span>
              </div>
            )}
          </section>

          {/* Card 3 — Media & Files */}
          <section className="ui-card p-5 space-y-5">
            <div className="flex items-center gap-1.5 text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F]">
              <HugeiconsIcon icon={Image02Icon} size={15} strokeWidth={1.75} className="text-[#6E6E73]" />
              <h2>Media &amp; Files</h2>
            </div>

            {/* Preview Images */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[12.5px] font-medium text-[#1D1D1F]">
                  Preview Images <span className="text-[#86868B] font-normal tabular-nums">({images.length}/{MAX_IMAGES})</span>
                </p>
                <span className="text-[11.5px] text-[#86868B]">Drag to reorder</span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {images.map((img, index) => (
                  <div
                    key={img.id}
                    draggable={!isSubmitting}
                    onDragStart={() => handleDragStart(index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDragEnd={handleDragEnd}
                    className="group relative aspect-square rounded-[9px] bg-[#F5F5F7] overflow-hidden border border-[#E5E5EA] cursor-grab active:cursor-grabbing"
                  >
                    <Image
                      src={img.preview}
                      alt={`Preview ${index + 1}`}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    {index === 0 && (
                      <span className="absolute left-1 bottom-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-medium">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(img.id)}
                      aria-label={`Remove image ${index + 1}`}
                      className="absolute right-1 top-1 h-6 w-6 rounded-full bg-black/65 text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center border-0 transition-opacity cursor-pointer"
                    >
                      <HugeiconsIcon icon={Delete02Icon} size={12} />
                    </button>
                  </div>
                ))}

                {images.length < MAX_IMAGES && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => imageInputRef.current?.click()}
                    className="aspect-square rounded-[9px] bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] hover:text-[#1D1D1F] border-0 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <HugeiconsIcon icon={PlusSignIcon} size={16} />
                    <span className="text-[11px] font-medium">Add</span>
                  </button>
                )}
              </div>

              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleImagesChange}
                className="hidden"
              />
              {fieldErrors.images && (
                <p className="text-[12px] text-red-600">{fieldErrors.images}</p>
              )}
            </div>

            {/* Product File */}
            <div className="space-y-2 pt-3 border-t border-[#E5E5EA]">
              <p className="text-[12.5px] font-medium text-[#1D1D1F]">Product File</p>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => assetInputRef.current?.click()}
                className="w-full rounded-[10px] bg-[#F5F5F7] hover:bg-[#ECECF1] p-4 flex items-center justify-between gap-3 text-left border-0 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <HugeiconsIcon
                    icon={hasFile ? File02Icon : CloudUploadIcon}
                    size={18}
                    strokeWidth={1.75}
                    className="text-[#6E6E73] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#1D1D1F] truncate">
                      {newAsset
                        ? newAsset.name
                        : existingAsset.isSupabaseZip
                          ? existingAsset.fileName
                          : 'Click to upload your .zip file'}
                    </p>
                    <p className="text-[12px] text-[#6E6E73]">
                      ZIP archive up to 50 MB · Delivered automatically to buyers.
                    </p>
                  </div>
                </div>
                <span className="text-[12.5px] font-medium text-[#0071E3] shrink-0">
                  {hasFile ? 'Replace' : 'Browse'}
                </span>
              </button>

              <input
                ref={assetInputRef}
                type="file"
                accept=".zip,application/zip,application/x-zip-compressed"
                onChange={handleAssetChange}
                className="hidden"
              />
              {fieldErrors.asset && (
                <p className="text-[12px] text-red-600">{fieldErrors.asset}</p>
              )}
            </div>
          </section>

          {/* Card 4 — Extra Details (Optional) */}
          <section className="ui-card p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1D1D1F] truncate">
                  Extra Details <span className="text-[#86868B] font-normal">(Optional)</span>
                </h2>
                <p className="hidden sm:block text-[12px] text-[#6E6E73] mt-1 leading-snug">
                  Add helpful specs like Format, Pages, or File Size
                </p>
              </div>
              {properties.length < MAX_PROPERTIES && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={addPropertyRow}
                  className="ui-btn-secondary shrink-0"
                >
                  <HugeiconsIcon icon={PlusSignIcon} size={13} className="text-[#6E6E73]" />
                  <span>Add detail</span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              {properties.map((row) => (
                <div key={row.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={60}
                    value={row.key}
                    disabled={isSubmitting}
                    onChange={(e) => updatePropertyRow(row.id, 'key', e.target.value)}
                    placeholder="Format"
                    aria-label="Detail label"
                    className="ui-input h-8 px-2.5 flex-1 min-w-0"
                  />
                  <input
                    type="text"
                    maxLength={120}
                    value={row.value}
                    disabled={isSubmitting}
                    onChange={(e) => updatePropertyRow(row.id, 'value', e.target.value)}
                    placeholder="PDF + Notion template"
                    aria-label="Detail value"
                    className="ui-input h-8 px-2.5 flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => removePropertyRow(row.id)}
                    aria-label="Remove detail"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-[#6E6E73] hover:bg-[#F2F2F7] hover:text-[#D70015] border-0 shrink-0 cursor-pointer"
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column — Sticky Live Storefront Preview */}
        <aside className="lg:sticky lg:top-6 space-y-4">
          <section className="ui-card p-4 space-y-3.5">
            <h2 className="text-[13px] font-semibold text-[#6E6E73]">
              Storefront Preview
            </h2>

            <div className="rounded-[10px] border border-[#E5E5EA] overflow-hidden bg-white">
              <div className="relative aspect-[4/3] w-full bg-[#F5F5F7] flex items-center justify-center">
                {coverImage ? (
                  <Image
                    src={coverImage}
                    alt={title || 'Product cover preview'}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <HugeiconsIcon icon={Image02Icon} size={24} className="text-[#AEAEB2]" />
                )}
              </div>

              <div className="p-3.5 space-y-1.5">
                <p className="text-[11px] font-medium text-[#6E6E73] truncate">
                  {category || 'Digital Product'}
                </p>
                <p className="text-[13.5px] font-semibold text-[#1D1D1F] leading-snug line-clamp-2">
                  {title.trim() || 'Untitled product'}
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-1.5">
                  {pricingType === 'free' && (
                    <span className="ui-badge ui-badge-success">Free</span>
                  )}

                  {pricingType === 'fixed' && (
                    <>
                      <span className="text-[14px] font-semibold text-[#1D1D1F] tabular-nums">
                        {numericPrice > 0 ? formatMoneyClean(finalFixedPrice) : '₹0'}
                      </span>
                      {numericPrice > 0 && numericDiscount > 0 && (
                        <>
                          <span className="text-[12px] text-[#86868B] line-through tabular-nums">
                            {formatMoneyClean(numericPrice)}
                          </span>
                          <span className="ui-badge ui-badge-success">
                            {numericDiscount}% off
                          </span>
                        </>
                      )}
                    </>
                  )}

                  {pricingType === 'pay_what_you_want' && (
                    <span className="text-[14px] font-semibold text-[#1D1D1F] tabular-nums">
                      {numericPrice > 0 ? `${formatMoneyClean(numericPrice)}+` : 'Pay what you want'}
                    </span>
                  )}
                </div>

                {pricingType === 'pay_what_you_want' &&
                  numericSuggested !== null &&
                  numericSuggested >= numericPrice && (
                    <p className="text-[11px] text-[#86868B] tabular-nums">
                      Suggested: {formatMoneyClean(numericSuggested)}
                    </p>
                  )}
              </div>
            </div>

            {/* Readiness Checklist */}
            <div className="pt-2 border-t border-[#E5E5EA] space-y-2">
              {[
                { label: 'Title added', done: titleReady },
                { label: 'Pricing set', done: pricingReady },
                { label: 'Preview image added', done: imagesReady },
                { label: 'File uploaded', done: hasFile },
              ].map((check) => (
                <div key={check.label} className="flex items-center gap-2 text-[12.5px]">
                  <HugeiconsIcon
                    icon={CheckmarkCircle02Icon}
                    size={14}
                    strokeWidth={1.9}
                    className={check.done ? 'text-emerald-600 shrink-0' : 'text-[#C7C7CC] shrink-0'}
                  />
                  <span className={check.done ? 'text-[#1D1D1F]' : 'text-[#86868B]'}>
                    {check.label}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {/* Mobile Sticky Action Bar (sits cleanly above the mobile bottom nav) */}
      <div className="lg:hidden fixed z-30 left-0 right-0 bottom-[calc(52px+env(safe-area-inset-bottom))] bg-white border-t border-[#E5E5EA] px-4 py-2.5 flex items-center gap-2">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void handleSave('draft')}
          className="ui-btn-secondary flex-1 h-9"
        >
          {submittingStatus === 'draft' && (
            <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
          )}
          <span>Save as Draft</span>
        </button>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void handleSave('published')}
          className="ui-btn-primary flex-1 h-9"
        >
          {submittingStatus === 'published' && (
            <HugeiconsIcon icon={Loading03Icon} size={14} className="animate-spin" />
          )}
          <span>
            {submittingStatus === 'published' && stepText
              ? stepText
              : isAlreadyPublished
                ? 'Save Changes'
                : 'Publish Product'}
          </span>
        </button>
      </div>
    </div>
  )
}
