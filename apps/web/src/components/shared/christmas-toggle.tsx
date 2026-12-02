import { isChristmasSeason, setChristmasOff, useChristmasOn } from "@/lib/christmas";

/** Nút 🎄 nhỏ trên thanh trên để bật/tắt tuyết. Ngoài dịp Giáng sinh thì không hiện. */
export function ChristmasToggle() {
  const on = useChristmasOn();
  if (!isChristmasSeason()) return null;

  return (
    <button
      type="button"
      onClick={() => setChristmasOff(on)}
      title={on ? "Tắt tuyết rơi" : "Bật tuyết rơi"}
      aria-label={on ? "Tắt tuyết rơi" : "Bật tuyết rơi"}
      aria-pressed={on}
      className={`flex h-9 w-9 items-center justify-center rounded-md text-lg transition-colors hover:bg-accent ${on ? "" : "opacity-40 grayscale"}`}
    >
      🎄
    </button>
  );
}
