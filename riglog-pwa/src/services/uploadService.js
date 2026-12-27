import { apiClient } from '../config/api'

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]
const MAX_SIZE_BYTES = 15 * 1024 * 1024 // 15 MB

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })

/**
 * Kompres & resize gambar raster secara proporsional sebelum dikirim ke backend -> Google Drive
 * agar upload dari jaringan lapangan cepat namun foto tetap tajam (maks 1600px).
 */
const compressImageToDataUrl = async (file, maxDimension = 1600, quality = 0.85) => {
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return fileToDataUrl(file)
  }

  try {
    const rawDataUrl = await fileToDataUrl(file)
    const img = await new Promise((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = rawDataUrl
    })

    let { width, height } = img
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width)
        width = maxDimension
      } else {
        width = Math.round((width * maxDimension) / height)
        height = maxDimension
      }
    }

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return rawDataUrl

    ctx.drawImage(img, 0, 0, width, height)

    const jpegUrl = canvas.toDataURL('image/jpeg', quality)
    return jpegUrl.length < rawDataUrl.length ? jpegUrl : rawDataUrl
  } catch {
    return fileToDataUrl(file)
  }
}

class UploadService {
  async listDriveFiles(limit = 100) {
    return apiClient.get('/api/media/list', {
      params: { limit },
      timeout: 25000,
    })
  }

  async updateDriveFile(fileId, payload) {
    return apiClient.patch(`/api/media/${fileId}`, payload, {
      timeout: 25000,
    })
  }

  async deleteDriveFile(fileId, extraIds = []) {
    const query =
      Array.isArray(extraIds) && extraIds.length > 0
        ? `?ids=${encodeURIComponent(extraIds.join(','))}`
        : ''
    return apiClient.delete(`/api/media/${fileId}${query}`, {
      timeout: 25000,
    })
  }

  async uploadImage(
    file,
    {
      folderPath,
      description,
      workDate,
      endDate,
      workTime,
      location,
      duration,
      equipmentCategory,
      groupId,
      status,
    } = {},
  ) {
    if (!file) {
      throw new Error('Pilih file gambar terlebih dahulu.')
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new Error('Format file harus .jpg, .jpeg, .png, .webp, .gif, atau .svg')
    }
    if (file.size > MAX_SIZE_BYTES) {
      throw new Error('Ukuran gambar maksimal 15 MB.')
    }

    const dataUrl = await compressImageToDataUrl(file)

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        success: true,
        offline: true,
        data: { url: dataUrl, filename: file.name },
      }
    }

    try {
      const res = await apiClient.post(
        '/api/upload',
        {
          dataUrl,
          filename: file.name,
          ...(folderPath ? { folderPath } : {}),
          ...(description ? { description } : {}),
          ...(workDate ? { workDate } : {}),
          ...(endDate ? { endDate } : {}),
          ...(workTime ? { workTime } : {}),
          ...(location ? { location } : {}),
          ...(duration ? { duration } : {}),
          ...(equipmentCategory ? { equipmentCategory } : {}),
          ...(groupId ? { groupId } : {}),
          ...(status ? { status } : {}),
        },
        { timeout: 60000 },
      )
      if (res?.success && res?.data?.url) {
        return res
      }
      throw new Error('Gagal mengunggah gambar ke server.')
    } catch (err) {
      if (err?.isNetworkError) {
        return {
          success: true,
          offline: true,
          data: { url: dataUrl, filename: file.name },
        }
      }
      throw err
    }
  }
}

export default new UploadService()
