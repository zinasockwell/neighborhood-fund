import { z } from "zod";

// One page of an uploaded PDF, after the browser has read it.
// "ocr" means the page was a picture and the words were recognized from it,
// which can misread characters (a decimal point, for example).
export const PageSchema = z.object({
  text: z.string().max(40_000),
  method: z.enum(["text", "ocr"]),
  confidence: z.number().min(0).max(100).nullable(),
});
export type DealPage = z.infer<typeof PageSchema>;

export const DocumentSchema = z.object({
  name: z.string().trim().min(1).max(200),
  pages: z.array(PageSchema).min(1).max(300),
});
export type DealDocument = z.infer<typeof DocumentSchema>;

// A page with almost no selectable text is a picture of a page.
export const needsOcr = (text: string) => text.replace(/\s/g, "").length < 40;
