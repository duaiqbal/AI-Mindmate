import { lazy } from "react";

/*
  Route-level code splitting. Every signed-in screen is its own chunk.
  Eager on purpose (see Gate.tsx): login, consent, declined and Help, because they are
  the first paint or must appear fast (crisis help is never behind a download).
*/
export const ChatScreen = lazy(() => import("../chat/ChatScreen").then((m) => ({ default: m.ChatScreen })));
export const CheckInScreen = lazy(() =>
  import("../mood/CheckInScreen").then((m) => ({ default: m.CheckInScreen })),
);
export const PatternsScreen = lazy(() =>
  import("../insights/PatternsScreen").then((m) => ({ default: m.PatternsScreen })),
);
export const TrendsScreen = lazy(() =>
  import("../dashboard/TrendsScreen").then((m) => ({ default: m.TrendsScreen })),
);
export const MemoryScreen = lazy(() =>
  import("../memory/MemoryScreen").then((m) => ({ default: m.MemoryScreen })),
);
export const SettingsScreen = lazy(() =>
  import("../settings/SettingsScreen").then((m) => ({ default: m.SettingsScreen })),
);
