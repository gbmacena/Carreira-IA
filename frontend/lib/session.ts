import { User } from "@/types";

/** Só diz que há uma sessão. O token fica num cookie que o JavaScript não lê. */
const MARK = "sessao";
/** De quando os tokens ficavam ao alcance do JavaScript. */
const OLD_TOKENS = ["accessToken", "refreshToken"];

type Listener = (user: User | null) => void;
const listeners = new Set<Listener>();
const tell = (user: User | null) =>
  listeners.forEach((listener) => listener(user));

export const hasSession = () => localStorage.getItem(MARK) !== null;

export function startSession(user: User) {
  localStorage.setItem(MARK, "1");
  tell(user);
}

export function endSession() {
  localStorage.removeItem(MARK);
  tell(null);
}

/** Avisa quem entrou, e `null` quando a sessão acaba, nesta aba ou em outra. */
export function onSession(listener: Listener) {
  const fromOtherTab = (event: StorageEvent) => {
    if (event.key === MARK && event.newValue === null) listener(null);
  };
  listeners.add(listener);
  window.addEventListener("storage", fromOtherTab);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", fromOtherTab);
  };
}

export function removeOldTokens() {
  for (const name of OLD_TOKENS) {
    localStorage.removeItem(name);
    document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
}
