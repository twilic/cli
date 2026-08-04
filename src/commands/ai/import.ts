export type TwilicAiModule = typeof import("@twilic/ai");

export async function loadTwilicAi(): Promise<TwilicAiModule> {
  try {
    return await import("@twilic/ai");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      message.includes("Cannot find package") ||
      message.includes("Cannot find module")
    ) {
      throw new Error(
        "@twilic/ai is not installed. Install it with: pnpm add @twilic/ai",
      );
    }
    throw error;
  }
}
