import { useContext } from "react";
import { AuthContext } from "./authContext";
import { getProfile } from "./profileService";
export function useProfile() {
  const auth = useContext(AuthContext);
  return auth ? (auth.user || {}) : getProfile();
}
