import type { CurrentUser, LoginInput } from "@smartpos/shared";
import { apiClient, AUTH_URL } from "@/lib/api-client";

export interface LoginResponse {
  accessToken: string;
  user: CurrentUser;
}

export async function loginRequest(input: LoginInput): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>(`${AUTH_URL}/login`, input);
  return data;
}

export async function logoutRequest(): Promise<void> {
  await apiClient.post(`${AUTH_URL}/logout`);
}

export async function fetchCurrentUser(): Promise<CurrentUser> {
  const { data } = await apiClient.get<CurrentUser>("/auth/me");
  return data;
}
