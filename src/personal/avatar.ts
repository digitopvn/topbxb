// The browser crops and encodes the image before uploading. Bound both the encoded
// bytes and the dimensions reported by the JPEG frame before storing the data URL.
export function validAvatar(value: string) {
  if (!value) return true
  const prefix = 'data:image/jpeg;base64,'
  const limit = 128 * 1024
  if (!value.startsWith(prefix) || value.length > prefix.length + Math.ceil(limit / 3) * 4) return false
  const data = value.slice(prefix.length)
  if (data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false
  const jpeg = atob(data)
  if (jpeg.length > limit || !jpeg.startsWith('\xff\xd8') || !jpeg.endsWith('\xff\xd9')) return false
  const word = (at: number) => jpeg.charCodeAt(at) * 256 + jpeg.charCodeAt(at + 1)
  let frame = false
  for (let at = 2; at + 4 < jpeg.length;) {
    if (jpeg.charCodeAt(at++) !== 0xff) return false
    const tag = jpeg.charCodeAt(at++)
    const length = word(at)
    if (length < 2 || at + length > jpeg.length - 2) return false
    if (tag === 0xc0 || tag === 0xc2) {
      const height = word(at + 3),
        width = word(at + 5)
      if (frame || length < 11 || !height || !width || height > 512 || width > 512) return false
      frame = true
    }
    if (tag === 0xda) return frame && length >= 8 && at + length < jpeg.length - 2
    at += length
  }
  return false
}
