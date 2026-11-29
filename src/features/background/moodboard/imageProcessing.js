import { downscaleImageFile } from "@/lib/images";
import { MAX_IMAGE_DIMENSION } from "./constants";

export const downscaleToDataUrl = (file) =>
  downscaleImageFile(file, MAX_IMAGE_DIMENSION);
