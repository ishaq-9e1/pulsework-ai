import api from "../../config/api";
import { profileAuth } from "./profileService";

export async function generateText(prompt, messages = []) {
  const auth = profileAuth();
  if (!auth) throw new Error("Sign in to use AI.");
  const history = [];
  let bytes = 0;
  for (let i = messages.length - 2; i >= 0 && history.length < 6; i -= 2) {
    const pair = messages.slice(i, i + 2);
    const size = new TextEncoder().encode(JSON.stringify(pair)).length;
    if (bytes + size > 10000) break;
    history.unshift(...pair);
    bytes += size;
  }
  const { data } = await api.post("/ai/generate", { prompt, history }, { ...auth, timeout: 35000 });
  return data.text;
}
