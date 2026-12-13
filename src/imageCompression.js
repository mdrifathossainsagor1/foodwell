const MAX_IMAGE_BYTES = 500 * 1024

export async function compressImageFile(file, maxBytes = MAX_IMAGE_BYTES) {
  if (!(file instanceof File) || file.size === 0) return file
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) return file
  if (file.size <= maxBytes) return file

  const bitmap = typeof createImageBitmap === 'function'
    ? await createImageBitmap(file).catch(() => null)
    : null
  const source = bitmap || await new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The selected image could not be processed.'))
    image.src = url
  })
  const sourceWidth = bitmap ? bitmap.width : source.naturalWidth
  const sourceHeight = bitmap ? bitmap.height : source.naturalHeight
  let scale = Math.min(1, 2400 / Math.max(sourceWidth, sourceHeight))

  for (let attempt = 0; attempt < 7; attempt += 1) {
    const width = Math.max(1, Math.round(sourceWidth * scale))
    const height = Math.max(1, Math.round(sourceHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { alpha: true })
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(source, 0, 0, width, height)
    const mime = file.type === 'image/png' ? 'image/webp' : 'image/jpeg'
    const quality = Math.max(0.58, 0.92 - attempt * 0.055)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, quality))
    if (blob?.size <= maxBytes) {
      if (bitmap) bitmap.close()
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + (mime === 'image/webp' ? '.webp' : '.jpg'), {
        type: mime,
        lastModified: Date.now(),
      })
    }
    scale *= 0.82
  }

  if (bitmap) bitmap.close()
  throw new Error('The image could not be compressed below 500 KB. Choose a smaller image.')
}
