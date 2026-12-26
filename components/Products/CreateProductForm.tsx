'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  ChevronDownIcon,
  CloudUploadIcon,
  Delete02Icon,
  DragDropVerticalIcon,
  File02Icon,
  Image02Icon,
  Loading03Icon,
  PercentSquareIcon,
  PlusSignIcon,
  RupeeIcon,
} from '@hugeicons/core-free-icons'
import { createProduct, markProductLive } from '@/app/actions/Products'
import { createClient } from '@/utils/SupabaseClient'
import { CATEGORIES } from '@/utils/constants'
import {
  trackSellerProductCreated,
  trackSellerProductPublished,
} from '@/lib/analytics'
import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  PRODUCT_ASSETS_BUCKET,
  uploadProductImageToSupabase,
  uploadProductZipToSupabase,
  validateZipFile,
} from '@/utils/storageUpload'

const supabase = createClient()

const MAX_IMAGES = 6
const MAX_PROPERTIES = 20

type ImageItem = { id: string; file: File; preview: string }
type Step = 'idle' | 'uploading-images' | 'uploading-asset' | 'saving-db'

export default function CreateProductForm() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [price, setPrice] = useState('')
  const [discount, setDiscount] = useState('')
  const [properties, setProperties] = useState<{ id: string; key: string; value: string }[]>(() => [
    { id: 'prop-0', key: '', value: '' },
  ])
  const [asset, setAsset] = useState<File | null>(null)
  const [images, setImages] = useState<ImageItem[]>([])
  const dragIndexRef = useRef<number | null>(null)

  const [step, setStep] = useState<Step>('idle')
  const [imageProgress, setImageProgress] = useState({ done: 0, total: 0 })
  const [error, setError] = useState<string | null>(null)

  const assetInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const isSubmitting = step !== 'idle'

  useEffect(() => {
    return () => images.forEach((img) => URL.revokeObjectURL(img.preview))
  }, [images])

  const handleAssetChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (assetInputRef.current) assetInputRef.current.value = ''
    if (!file) return

    setError(null)
    const zipError = await validateZipFile(file)
    if (zipError) {
      setError(zipError)
      return
    }
    setAsset(file)
  }

  const handleImagesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    setError(null)

    const remainingSlots = MAX_IMAGES - images.length
    if (remainingSlots <= 0) return setError('You can upload up to 6 images.')

    const valid: ImageItem[] = []
    for (const file of files.slice(0, remainingSlots)) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setError('Images must be JPG, PNG or WEBP.')
        continue
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setError('Each image must be under 5MB.')
        continue
      }
      valid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: URL.createObjectURL(file),
      })
    }
    setImages((prev) => [...prev, ...valid])
    if (imageInputRef.current) imageInputRef.current.value = ''
  }

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id)
      if (target) URL.revokeObjectURL(target.preview)
      return prev.filter((img) => img.id !== id)
    })
  }

  const addPropertyRow = () => {
    if (properties.length >= MAX_PROPERTIES) return
    setProperties((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, key: '', value: '' },
    ])
  }

  const updatePropertyRow = (id: string, field: 'key' | 'value', value: string) => {
    setProperties((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    )
  }

  const removePropertyRow = (id: string) =>
    setProperties((prev) =>
      prev.length > 1 ? prev.filter((row) => row.id !== id) : prev
    )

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

  const validate = () => {
    if (title.trim().length < 3) return 'Title must be at least 3 characters.'
    if (!description.trim()) return 'Add a short description.'
    const priceNum = Number(price)
    if (!price || Number.isNaN(priceNum) || priceNum < 0) return 'Enter a valid price.'
    if (discount) {
      const d = Number(discount)
      if (Number.isNaN(d) || d < 0 || d > 100) return 'Discount must be between 0 and 100.'
    }
    if (!asset) return 'Upload your product .zip file.'
    if (images.length === 0) return 'Upload at least 1 image.'

    const filledKeys = new Set<string>()
    for (const row of properties) {
      const key = row.key.trim()
      const value = row.value.trim()
      if (!key && !value) continue
      if (!key || !value) return 'Each property needs both a name and a value.'
      if (filledKeys.has(key.toLowerCase())) return `Duplicate property name: "${key}".`
      filledKeys.add(key.toLowerCase())
    }
    return null
  }

  const buildPropertiesObject = () => {
    const result: Record<string, string> = {}
    for (const row of properties) {
      const key = row.key.trim()
      const value = row.value.trim()
      if (key && value) result[key] = value
    }
    return result
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const validationError = validate()
    if (validationError) return setError(validationError)

    const zipError = await validateZipFile(asset!)
    if (zipError) return setError(zipError)

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        setError('Your session has expired.')
        setStep('idle')
        return
      }

      setStep('uploading-images')
      setImageProgress({ done: 0, total: images.length })
      const imageKeys: string[] = []
      for (const img of images) {
        const publicUrl = await uploadProductImageToSupabase(
          supabase,
          img.file,
          title,
          user.id
        )
        imageKeys.push(publicUrl)
        setImageProgress((p) => ({ ...p, done: p.done + 1 }))
      }

      setStep('uploading-asset')
      const uploadedZip = await uploadProductZipToSupabase(
        supabase,
        asset!,
        title,
        user.id
      )

      setStep('saving-db')
      const createRes = await createProduct({
        title,
        description,
        category,
        price: Number(price),
        discount: discount ? Number(discount) : 0,
        assetKey: uploadedZip.reference,
        imageKeys,
        properties: buildPropertiesObject(),
      })

      if (createRes.error || !createRes.id) {
        await supabase.storage
          .from(PRODUCT_ASSETS_BUCKET)
          .remove([uploadedZip.path])
          .catch(() => undefined)
        throw new Error(
          createRes.error || 'Failed to create product. Please try again later.'
        )
      }

      trackSellerProductCreated({
        productId: createRes.id,
        category,
        price: Number(price),
      })

      const publishRes = await markProductLive(createRes.id)
      if (publishRes.error) {
        throw new Error(publishRes.error)
      }

      trackSellerProductPublished({
        productId: createRes.id,
        isLive: true,
        category,
      })

      router.push('/dashboard/products')
      router.refresh()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong. Please try again.'
      )
      setStep('idle')
    }
  }

  const submitLabel = () => {
    if (step === 'uploading-images')
      return `Uploading images (${imageProgress.done}/${imageProgress.total})`
    if (step === 'uploading-asset') return 'Uploading ZIP…'
    if (step === 'saving-db') return 'Publishing…'
    return 'Publish Product'
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl font-general">
      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-gray-200/80 bg-white p-5 sm:p-6 space-y-5">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-neutral-700">Title</label>
            <span className="text-[11px] font-medium text-neutral-400">
              {title.length}/60
            </span>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={60}
            disabled={isSubmitting}
            placeholder="Give a name to your product"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white outline-none text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 transition-colors"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-neutral-700">
              Description
            </label>
            <span className="text-[11px] font-medium text-neutral-400">
              {description.length}/5000
            </span>
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={5000}
            disabled={isSubmitting}
            rows={4}
            placeholder="What's included, who it's for, and why it's worth buying."
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white outline-none text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 resize-none transition-colors"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="relative">
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={isSubmitting}
              className="w-full px-3.5 py-2.5 pr-8 rounded-xl border border-gray-200 bg-white outline-none text-sm truncate text-neutral-950 focus:border-neutral-900 transition-colors cursor-pointer appearance-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <HugeiconsIcon
              icon={ChevronDownIcon}
              size={15}
              className="absolute bottom-3 right-3 text-neutral-500 pointer-events-none"
            />
          </div>

          <div className="relative">
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              Price (INR)
            </label>
            <input
              type="number"
              min={0}
              max={100000}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={isSubmitting}
              placeholder="99.00"
              className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-gray-200 bg-white outline-none text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 transition-colors [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <HugeiconsIcon
              icon={RupeeIcon}
              size={14}
              className="absolute bottom-3.5 left-3 text-neutral-500 pointer-events-none"
            />
          </div>

          <div className="relative">
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              Discount (%)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              disabled={isSubmitting}
              placeholder="0"
              className="w-full pl-8 pr-3.5 py-2.5 rounded-xl border border-gray-200 bg-white outline-none text-sm text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 transition-colors [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <HugeiconsIcon
              icon={PercentSquareIcon}
              size={15}
              className="absolute bottom-3.5 left-3 text-neutral-500 pointer-events-none"
            />
          </div>
        </div>
      </div>

      {/* Properties */}
      <div className="rounded-2xl border border-gray-200/80 bg-white p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-xs font-semibold text-neutral-700">
              Properties <span className="text-neutral-400 font-normal">(optional)</span>
            </label>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Extra details shown on the product page
            </p>
          </div>
          {properties.length < MAX_PROPERTIES && (
            <button
              type="button"
              onClick={addPropertyRow}
              disabled={isSubmitting}
              className="text-xs font-semibold text-neutral-900 hover:bg-neutral-100 px-3 py-1.5 rounded-full border border-gray-200 transition-colors inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
            >
              <HugeiconsIcon icon={PlusSignIcon} size={13} strokeWidth={2} />
              <span>Add</span>
            </button>
          )}
        </div>

        <div className="space-y-2">
          {properties.map((row) => (
            <div key={row.id} className="flex items-center gap-2">
              <input
                type="text"
                value={row.key}
                onChange={(e) => updatePropertyRow(row.id, 'key', e.target.value)}
                disabled={isSubmitting}
                maxLength={60}
                placeholder="Format"
                className="w-1/3 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm text-neutral-950 outline-none focus:border-neutral-900"
              />
              <input
                type="text"
                value={row.value}
                onChange={(e) => updatePropertyRow(row.id, 'value', e.target.value)}
                disabled={isSubmitting}
                maxLength={120}
                placeholder="ZIP Archive"
                className="flex-1 px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm text-neutral-950 outline-none focus:border-neutral-900"
              />
              <button
                type="button"
                onClick={() => removePropertyRow(row.id)}
                disabled={isSubmitting || properties.length === 1}
                aria-label="Remove property"
                className="p-2 text-neutral-400 hover:text-red-600 transition-colors disabled:opacity-40 rounded-lg cursor-pointer"
              >
                <HugeiconsIcon icon={Delete02Icon} size={16} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Images */}
      <div className="rounded-2xl border border-gray-200/80 bg-white p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-neutral-700">
            Preview Images ({images.length}/{MAX_IMAGES})
          </label>
          {images.length > 1 && (
            <span className="text-[11px] text-neutral-400">
              Drag to reorder · first image is cover
            </span>
          )}
        </div>

        <input
          ref={imageInputRef}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join(',')}
          multiple
          onChange={handleImagesChange}
          disabled={isSubmitting}
          className="hidden"
        />

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {images.map((img, index) => (
            <div
              key={img.id}
              draggable={!isSubmitting}
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              className="relative aspect-square rounded-xl overflow-hidden border border-gray-200 group cursor-grab active:cursor-grabbing"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.preview}
                alt=""
                className="w-full h-full object-cover pointer-events-none"
              />
              {index === 0 && (
                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-neutral-950/80 text-white text-[10px] font-semibold">
                  Cover
                </span>
              )}
              <span className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                <HugeiconsIcon icon={DragDropVerticalIcon} size={13} />
              </span>
              {!isSubmitting && (
                <button
                  type="button"
                  onClick={() => removeImage(img.id)}
                  aria-label="Remove image"
                  className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                >
                  <HugeiconsIcon icon={Delete02Icon} size={13} />
                </button>
              )}
            </div>
          ))}
          {images.length < MAX_IMAGES && (
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={isSubmitting}
              className="aspect-square rounded-xl border-2 border-dashed border-gray-200 bg-[#FAFAFA] hover:border-neutral-400 hover:bg-neutral-100 transition-colors flex flex-col items-center justify-center gap-1.5 text-neutral-500 disabled:opacity-50 cursor-pointer"
            >
              <HugeiconsIcon icon={Image02Icon} size={18} />
              <span className="text-xs font-semibold">Add image</span>
            </button>
          )}
        </div>
      </div>

      {/* Product ZIP Upload */}
      <div className="rounded-2xl border border-gray-200/80 bg-white p-5 sm:p-6 space-y-3">
        <label className="block text-xs font-semibold text-neutral-700">
          Product File (.zip under 50 MB)
        </label>
        <input
          ref={assetInputRef}
          type="file"
          accept=".zip,application/zip,application/x-zip-compressed"
          onChange={handleAssetChange}
          disabled={isSubmitting}
          className="hidden"
        />
        {asset ? (
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-gray-200 bg-[#FAFAFA]">
            <div className="flex items-center gap-3 min-w-0">
              <HugeiconsIcon
                icon={File02Icon}
                size={19}
                className="text-neutral-800 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-neutral-950 truncate">
                  {asset.name}
                </p>
                <p className="text-[11px] text-neutral-500">
                  {(asset.size / (1024 * 1024)).toFixed(2)} MB · ZIP Archive
                </p>
              </div>
            </div>
            {!isSubmitting && (
              <button
                type="button"
                onClick={() => setAsset(null)}
                aria-label="Remove ZIP file"
                className="text-neutral-400 hover:text-red-600 transition-colors cursor-pointer"
              >
                <HugeiconsIcon icon={Delete02Icon} size={17} />
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => assetInputRef.current?.click()}
            disabled={isSubmitting}
            className="w-full flex flex-col items-center justify-center gap-1.5 px-4 py-8 rounded-xl border-2 border-dashed border-gray-200 bg-[#FAFAFA] hover:border-neutral-400 hover:bg-neutral-100 transition-colors text-neutral-600 cursor-pointer disabled:opacity-50"
          >
            <HugeiconsIcon icon={CloudUploadIcon} size={22} />
            <span className="text-sm font-semibold text-neutral-900">
              Click to upload your ZIP archive
            </span>
            <span className="text-xs text-neutral-400">
              Stored privately in Supabase Storage · under 50 MB
            </span>
          </button>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Link
          href="/dashboard/products"
          className="px-4 py-2.5 rounded-full border border-gray-200 text-neutral-700 font-semibold text-xs hover:bg-neutral-50 transition-colors"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-neutral-950 text-white font-semibold text-xs hover:bg-neutral-800 transition-colors disabled:opacity-60 justify-center cursor-pointer"
        >
          {isSubmitting && (
            <HugeiconsIcon icon={Loading03Icon} size={15} className="animate-spin" />
          )}
          <span>{submitLabel()}</span>
        </button>
      </div>
    </form>
  )
}
