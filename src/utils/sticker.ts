/** Image <-> sticker conversion using "sharp" (a fast image library). */
import sharp from 'sharp';

/** WhatsApp stickers are 512x512 WebP images; we keep the picture's shape and pad with transparency. */
export function imageToSticker(image: Buffer): Promise<Buffer> {
    return sharp(image)
        .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 80 })
        .toBuffer();
}

/** Turns a (non-animated) sticker back into a PNG. Animated ones give their first frame. */
export function stickerToPng(sticker: Buffer): Promise<Buffer> {
    return sharp(sticker).png().toBuffer();
}
