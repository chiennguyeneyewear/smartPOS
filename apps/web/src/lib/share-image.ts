// Phones and tablets can hand a picture to the system share sheet: save to Photos, send by Zalo, print.
// On a computer the existing download and print buttons are the better way, so this stays off there.
export function canShareImages(): boolean {
  if (!window.matchMedia("(pointer: coarse)").matches || !navigator.canShare) return false;
  return navigator.canShare({ files: [new File([], "a.png", { type: "image/png" })] });
}

// "blocked" means the browser wants a fresh tap, because making the picture took too long.
export async function shareImages(files: File[]): Promise<"done" | "blocked" | "failed"> {
  try {
    await navigator.share({ files });
    return "done";
  } catch (error) {
    const name = (error as Error).name;
    if (name === "AbortError") return "done"; // the person closed the sheet
    return name === "NotAllowedError" ? "blocked" : "failed";
  }
}
