import "server-only";

import { randomUUID } from "crypto";
import sharp from "sharp";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const MAX_RECIPE_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024; // 4MB
export const ALLOWED_RECIPE_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"];
// Bigger than the avatar's 400 - recipe images are shown larger (the
// detail page's hero image, the home page's grid cards).
export const RECIPE_IMAGE_OUTPUT_SIZE = 800;

const BUCKET = "recipe-images";

export function formatMaxRecipeImageSize(): string {
  return `${MAX_RECIPE_IMAGE_UPLOAD_BYTES / (1024 * 1024)}MB`;
}

export class InvalidImageError extends Error {}

// Resizes to a square (every place this image is shown treats it as one -
// aspect-square cards, a fixed-size hero image) and converts to webp,
// same treatment as avatars, then uploads under a random name (a user
// recipe doesn't have a recipe_id yet at upload time) and returns its
// public URL.
export async function uploadRecipeImage(file: File): Promise<string> {
  const inputBuffer = Buffer.from(await file.arrayBuffer());

  let outputBuffer: Buffer;
  try {
    outputBuffer = await sharp(inputBuffer)
      .resize(RECIPE_IMAGE_OUTPUT_SIZE, RECIPE_IMAGE_OUTPUT_SIZE, { fit: "cover" })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new InvalidImageError("That file isn't a valid image.");
  }

  const path = `${randomUUID()}.webp`;
  const { error: uploadError } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, outputBuffer, { contentType: "image/webp" });

  if (uploadError) {
    throw new Error(`Failed to upload recipe image: ${uploadError.message}`);
  }

  const {
    data: { publicUrl },
  } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);

  return publicUrl;
}
