import { api } from "./api";

export async function isAuthenticated(): Promise<boolean> {
  try {
    const res = await api<{ authenticated: boolean }>("/auth/session");
    return !!res?.authenticated;
  } catch {
    return false;
  }
}

export async function login(username: string, password: string): Promise<void> {
  await api("/auth/login", { method: "POST", body: { username, password } });
}

export async function logout(): Promise<void> {
  await api("/auth/logout", { method: "POST" });
}
