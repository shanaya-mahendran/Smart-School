declare module "next/cache" {
  export function revalidatePath(originalPath: string, type?: "layout" | "page"): void;
  export function revalidateTag(tag: string): void;
}
