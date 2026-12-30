/** The offer on screen: the claim this session won, which a press must still match. */
export type FitloopOffer = { kind: 'offer'; countFrom: number; next: number };

/** A started exercise, counting down in the session that started it. */
export type FitloopCountdown = {
  kind: 'countdown';
  position: number;
  endsAt: number;
  totalMs: number;
  remainingMs: number;
};

export type FitloopRow = FitloopOffer | FitloopCountdown;

declare module 'claude-code' {
  interface PluginState {
    fitloop: { row: FitloopRow | null };
  }
}
