import { useState, useCallback } from "react";
import { Message, Mode, ConversationState } from "@/types/chat";
import { aiApi, demoResponse } from "@/services/api";

const API_BASE = import.meta.env.VITE_API_BASE_URL;

const createEmptyConversation = () => ({
  messages: [] as Message[],
  systemPrompt: "",
  isLoading: false,
});

const initialState: ConversationState = {
  chat: createEmptyConversation(),
  text: createEmptyConversation(),
  image: createEmptyConversation(),
  file: createEmptyConversation(),
};

function makeId() {
  return crypto.randomUUID();
}

export function useChat() {
  const [state, setState] = useState<ConversationState>(initialState);
  const [activeMode, setActiveMode] = useState<Mode>("chat");

  const conversation = state[activeMode];

  const setSystemPrompt = useCallback((prompt: string) => {
    setState((prev) => ({
      ...prev,
      [activeMode]: { ...prev[activeMode], systemPrompt: prompt },
    }));
  }, [activeMode]);

  const sendMessage = useCallback(async (content: string, imageUrl?: string, fileName?: string) => {
    const userMsg: Message = {
      id: makeId(),
      role: "user",
      content,
      timestamp: new Date(),
      imageUrl,
      fileName,
    };

    setState((prev) => ({
      ...prev,
      [activeMode]: {
        ...prev[activeMode],
        messages: [...prev[activeMode].messages, userMsg],
        isLoading: true,
      },
    }));

    try {
      let reply: string;

      if (!API_BASE) {
        // Demo mode — no backend connected
        reply = await demoResponse(content);
      } else if (activeMode === "chat") {
        // Chat mode: send full conversation history
        const currentMessages = state[activeMode].messages;
        const chatMessages = [...currentMessages, userMsg].map((m) => ({
          role: m.role,
          content: m.content,
        }));
        const res = await aiApi.chat(chatMessages, state[activeMode].systemPrompt || undefined);
        reply = res.message;
      } else {
        // Text generation mode: send single prompt
        const res = await aiApi.ask(content, state[activeMode].systemPrompt || undefined);
        reply = res.message;
      }

      const assistantMsg: Message = {
        id: makeId(),
        role: "assistant",
        content: reply,
        timestamp: new Date(),
      };
      setState((prev) => ({
        ...prev,
        [activeMode]: {
          ...prev[activeMode],
          messages: [...prev[activeMode].messages, assistantMsg],
          isLoading: false,
        },
      }));
    } catch {
      const errorMsg: Message = {
        id: makeId(),
        role: "assistant",
        content: "Sorry, something went wrong. Please check your API connection.",
        timestamp: new Date(),
      };
      setState((prev) => ({
        ...prev,
        [activeMode]: {
          ...prev[activeMode],
          messages: [...prev[activeMode].messages, errorMsg],
          isLoading: false,
        },
      }));
    }
  }, [activeMode, state]);

  const clearChat = useCallback(() => {
    setState((prev) => ({
      ...prev,
      [activeMode]: createEmptyConversation(),
    }));
  }, [activeMode]);

  const exportChat = useCallback(() => {
    const data = JSON.stringify(conversation.messages, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-${activeMode}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [conversation.messages, activeMode]);

  return {
    state,
    activeMode,
    setActiveMode,
    conversation,
    setSystemPrompt,
    sendMessage,
    clearChat,
    exportChat,
  };
}
