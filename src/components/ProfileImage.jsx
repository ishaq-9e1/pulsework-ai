import { useProfile } from "../services/useProfile";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../config/api";
import { profileAuth } from "../services/profileService";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Input } from "./ui/Input";
import { Label } from "./ui/Label";

export default function ProfileImage() {
  const [profile, setProfile] = useState(null);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [expired, setExpired] = useState(false);
  const signedIn = Boolean(useProfile()._id) && !expired;
  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    api.get("/auth/me", { ...profileAuth(), signal: controller.signal })
      .then(({ data }) => setProfile(data))
      .catch(err => {
        if (controller.signal.aborted) return;
        if (err.response?.status === 401) setExpired(true);
        else setError("Could not load your profile. Refresh to retry.");
      });
    return () => controller.abort();
  }, [signedIn]);
  async function change(remove) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (remove) {
        await api.delete("/users/me/profile-image", profileAuth());
        setProfile({ ...profile, profileImageUrl: null, profileImagePublicId: null });
        setNotice("Profile image deleted.");
      } else {
        const body = new FormData();
        body.append("image", file);
        const { data } = await api.post("/users/me/profile-image", body, { ...profileAuth(), timeout: 60000 });
        setProfile(data);
        setFile(null);
        setNotice("Profile image saved.");
      }
    } catch (err) {
      if (err.response?.status === 401) setExpired(true);
      setError(err.response?.data?.error || "The request failed. Refresh to check your profile.");
    } finally {
      setBusy(false);
    }
  }
  return <Card className="gap-3 p-6 detail-card settings-profile">
    <h2>Profile image</h2>
    {!signedIn ? <p><Link to="/login">Sign in</Link> or <Link to="/register">create an account</Link> to upload your photo.</p> :
      <>
        {profile?.profileImageUrl && <div>
          <img src={profile.profileImageUrl} alt="Your profile" width="100" height="100" />
          <a href={profile.profileImageUrl} target="_blank" rel="noreferrer">Open Cloudinary image</a>
          <p>Public ID: {profile.profileImagePublicId}</p>
        </div>}
        <Label htmlFor="profile-image">Choose a JPG, PNG or WEBP image up to 2 MB</Label>
        <Input key={profile?.profileImagePublicId || "empty"} id="profile-image" type="file" accept=".jpg,.jpeg,.png,.webp" disabled={busy} onChange={event => {
          const selected = event.target.files[0];
          setNotice("");
          const oversized = selected?.size > 2 * 1024 * 1024;
          setError(oversized ? "Maximum image size is 2 MB." : "");
          setFile(oversized ? null : selected);
        }} />
        <div className="row-actions">
          <Button disabled={!profile || !file || busy} onClick={() => change(false)}>{profile?.profileImageUrl ? "Replace image" : "Upload image"}</Button>
          {profile?.profileImageUrl && <Button variant="outline" disabled={busy} onClick={() => change(true)}>Delete image</Button>}
        </div>
      </>}
    {error && <p role="alert" className="field-error">{error}</p>}
    {notice && <p role="status" className="success-message">{notice}</p>}
  </Card>;
}
