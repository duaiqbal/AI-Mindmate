import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { ApiError } from "../api/client";
import { useSendChat } from "../api/hooks";
import type { ChatReply, HistoryTurnOut } from "../api/types";
import { AuthContext } from "../auth/context";

export const MAX_CHARS = 4000;
const HISTORY_TURNS = 10;

export interface Turn {
  id: number;
  role: "user" | "assistant";
  text: string;
  act: string | null;
  /** When the turn was added (ms since epoch). */
  at: number;
  /** The full reply, for assistant turns that came from the server. */
  reply: ChatReply | null;
}

export interface FailedSend {
  message: string;
  rateLimited: boolean;
  retryAfter?: number;
}

/** "corrected" keys are sent to the server as dismissed insights. */
export type CorrectionState = "pending" | "corrected" | "failed";

export interface ChatSession {
  turns: Turn[];
  draft: string;
  setDraft: (value: string) => void;
  conversationId: string | null;
  /** Opener text kept once the conversation starts. */
  frozenOpener: string | null;
  corrections: Record<string, CorrectionState>;
  setCorrection: (key: string, state: CorrectionState | null) => void;
  sending: boolean;
  failed: FailedSend | null;
  /** Sends `message`; `opener` is the opener on screen (used while no turn exists yet). */
  sendMessage: (message: string, opener: string | null) => void;
  /** Sends the message of the last failed send again. */
  retry: (opener: string | null) => void;
  /** Drops everything. Called on sign-out and account deletion. */
  clear: () => void;
}

const ChatSessionContext = createContext<ChatSession | null>(null);

function toHistory(turns: Turn[]): HistoryTurnOut[] {
  return turns.slice(-HISTORY_TURNS).map((t) => {
    const text = t.text.slice(0, MAX_CHARS);
    return t.role === "assistant"
      ? { text, role: "assistant", act: t.act }
      : { text, role: "user" };
  });
}

/**
 * Conversation state for the whole app. Memory only (nothing is written to storage),
 * so it survives route changes but not a reload, and it is cleared on sign-out.
 */
export function ChatSessionProvider({ children }: { children: ReactNode }) {
  const authStatus = useContext(AuthContext)?.status;
  const mutation = useSendChat();
  const { mutate, reset: resetMutation } = mutation;

  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [frozenOpener, setFrozenOpener] = useState<string | null>(null);
  const [corrections, setCorrections] = useState<Record<string, CorrectionState>>({});
  const [failed, setFailed] = useState<FailedSend | null>(null);
  const nextId = useRef(1);
  // Bumped by clear(); a reply that arrives after a clear is ignored.
  const generation = useRef(0);

  const clear = useCallback(() => {
    generation.current += 1;
    nextId.current = 1;
    setTurns([]);
    setDraft("");
    setConversationId(null);
    setFrozenOpener(null);
    setCorrections({});
    setFailed(null);
    resetMutation();
  }, [resetMutation]);

  useEffect(() => {
    if (authStatus === "signed-out") clear();
  }, [authStatus, clear]);

  const setCorrection = useCallback((key: string, state: CorrectionState | null) => {
    setCorrections((c) => {
      const next = { ...c };
      if (state === null) delete next[key];
      else next[key] = state;
      return next;
    });
  }, []);

  const sendMessage = (message: string, opener: string | null) => {
    const text = message.trim().slice(0, MAX_CHARS);
    if (!text || mutation.isPending) return;
    const started = turns.length > 0;
    const head = started ? frozenOpener : opener;
    const openerTurn: Turn[] = head ? [{ id: 0, role: "assistant", text: head, act: null, at: 0, reply: null }] : [];
    const history = toHistory([...openerTurn, ...turns]);
    const gen = generation.current;
    const id = nextId.current++;

    if (!started) setFrozenOpener(opener);
    setFailed(null);
    setTurns((l) => [...l, { id, role: "user", text, act: null, at: Date.now(), reply: null }]);
    setDraft("");

    mutate(
      {
        message: text,
        history,
        conversation_id: conversationId,
        dismissedInsights: Object.keys(corrections).filter((k) => corrections[k] === "corrected"),
      },
      {
        onSuccess: (reply) => {
          if (gen !== generation.current) return;
          if (reply.conversation_id) setConversationId(reply.conversation_id);
          setTurns((l) => [
            ...l,
            {
              id: nextId.current++,
              role: "assistant",
              text: reply.reply,
              act: reply.dialogue_act ?? null,
              at: Date.now(),
              reply,
            },
          ]);
        },
        onError: (err) => {
          if (gen !== generation.current) return;
          // The unsent turn goes back into the box, so nothing is lost.
          setTurns((l) => l.filter((x) => x.id !== id));
          setDraft(text);
          setFailed({
            message: text,
            rateLimited: err instanceof ApiError && err.status === 429,
            retryAfter: err instanceof ApiError ? err.retryAfter : undefined,
          });
        },
      },
    );
  };

  const retry = (opener: string | null) => {
    if (failed) sendMessage(failed.message, opener);
  };

  const value: ChatSession = useMemo(
    () => ({
      turns,
      draft,
      setDraft,
      conversationId,
      frozenOpener,
      corrections,
      setCorrection,
      sending: mutation.isPending,
      failed,
      sendMessage,
      retry,
      clear,
    }),
    // sendMessage and retry close over the state listed here.
    [turns, draft, conversationId, frozenOpener, corrections, failed, mutation.isPending, setCorrection, clear],
  );

  return <ChatSessionContext.Provider value={value}>{children}</ChatSessionContext.Provider>;
}

export function useChatSession(): ChatSession {
  const value = useContext(ChatSessionContext);
  if (!value) throw new Error("useChatSession must be used inside <ChatSessionProvider>");
  return value;
}
