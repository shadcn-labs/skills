/**
 * One picture of one brand: params are { brand, picture, out, samples, thin, percentage, device }. Files that the brand
 * names are read below the root of the run.
 */
import { PICTURES } from "./pictures.js";
import { complete } from "./brand.js";

const brand = complete(params.brand), began = Date.now();
const measured = await PICTURES[params.picture](brand, { light: brand.light, out: params.out, samples: params.samples ?? 96, thin: params.thin ?? 1, percentage: params.percentage, device: params.device });
return { ...measured, ms: Date.now() - began };
