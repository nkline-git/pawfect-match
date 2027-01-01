// Browser-only: shrink a photo before upload. Re-encoding through a canvas
// also drops EXIF metadata, which on phone photos usually includes the GPS
// location where the picture was taken. Community photos are public, so
// that matters.

export const MAX_PHOTO_BYTES = 12 * 1024 * 1024 // refuse anything bigger before decoding

export async function resizePhoto(file: File, maxSide = 1600, quality = 0.82): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.')
  if (file.size > MAX_PHOTO_BYTES) throw new Error('That photo is too large. Please pick one under 12 MB.')

  let bitmap: ImageBitmap | HTMLImageElement
  try {
    // imageOrientation applies the EXIF rotation before it's discarded
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    bitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      const src = URL.createObjectURL(file)
      img.onload = () => { URL.revokeObjectURL(src); resolve(img) }
      img.onerror = () => { URL.revokeObjectURL(src); reject(new Error("Couldn't read that photo. Try a JPEG or PNG.")) }
      img.src = src
    })
  }

  const w = 'naturalWidth' in bitmap ? bitmap.naturalWidth : bitmap.width
  const h = 'naturalHeight' in bitmap ? bitmap.naturalHeight : bitmap.height
  const scale = Math.min(1, maxSide / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error("Couldn't process that photo.")
  ctx.fillStyle = '#ffffff' // transparent PNGs become white, not black
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  if ('close' in bitmap) bitmap.close()

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) throw new Error("Couldn't process that photo.")
  return blob
}
