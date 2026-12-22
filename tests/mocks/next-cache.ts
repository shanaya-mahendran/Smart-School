// Mock for next/cache used only by tests.
export const revalidateCalls: string[] = [];

export function revalidatePath(path: string) {
  revalidateCalls.push(path);
}

export function revalidateTag() {}
