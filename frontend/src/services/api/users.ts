import type { Locale } from "@/types/locale.types";
import type { Paginated } from "@/types/pagination.types";
import type {
  ChangePasswordPayload,
  UpdateMePayload,
  User,
  UserListQuery,
} from "@/types/user.types";

import { apiClient } from "..";

export async function updateMe(payload: UpdateMePayload): Promise<User> {
  const { data } = await apiClient.put<User>("/users/me", payload);
  return data;
}

export async function updateMyLocale(locale: Locale): Promise<User> {
  const { data } = await apiClient.patch<User>("/users/me/locale", { locale });
  return data;
}

export async function uploadMyAvatar(image: File): Promise<User> {
  const body = new FormData();
  body.append("image", image);
  const { data } = await apiClient.patch<User>("/users/me/image", body);
  return data;
}

export async function removeMyAvatar(): Promise<User> {
  const { data } = await apiClient.delete<User>("/users/me/image");
  return data;
}

export async function changePassword(payload: ChangePasswordPayload): Promise<void> {
  await apiClient.patch("/users/me/password", payload);
}

export async function deleteMe(): Promise<void> {
  await apiClient.delete("/users/me");
}

export async function listUsers(query: UserListQuery = {}): Promise<Paginated<User>> {
  const search = query.search?.trim();
  const { data } = await apiClient.get<Paginated<User>>("/users", {
    params: { ...query, search: search === "" ? undefined : search },
  });
  return data;
}

export async function getUser(id: string): Promise<User> {
  const { data } = await apiClient.get<User>(`/users/${id}`);
  return data;
}
