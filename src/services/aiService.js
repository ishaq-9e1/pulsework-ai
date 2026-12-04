import api from "../../config/api";
import { profileAuth } from "./profileService";

export async function generateText(prompt) {
  const auth = profileAuth();
  if (!auth) throw new Error("Sign in to use AI.");
  const { data } = await api.post("/ai/generate", { prompt }, { ...auth, timeout: 35000 });
  return data.text;
}
