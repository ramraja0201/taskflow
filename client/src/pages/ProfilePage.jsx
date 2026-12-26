import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { authService } from "../services/authService";
import { getApiError } from "../services/api";
import { formatDate } from "../utils/formatUtils";
import { Avatar } from "../components/common/Avatar";
import { Button } from "../components/common/Button";
import { Input } from "../components/common/Input";

export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    jobTitle: user?.jobTitle || "",
    avatarUrl: user?.avatarUrl || "",
  });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileAlert, setProfileAlert] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordAlert, setPasswordAlert] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setSavingProfile(true);
    setProfileErrors({});
    setProfileAlert("");

    try {
      const updated = await authService.updateProfile({
        name: profileForm.name.trim(),
        jobTitle: profileForm.jobTitle.trim() || null,
        avatarUrl: profileForm.avatarUrl.trim() || null,
      });
      updateUser(updated);
      toast.success("Profile updated");
    } catch (error) {
      const parsed = getApiError(error, "Could not update profile.");
      setProfileErrors(parsed.fieldErrors);
      setProfileAlert(parsed.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPasswordErrors({});
    setPasswordAlert("");

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordErrors({ confirmPassword: "Passwords do not match" });
      return;
    }

    setSavingPassword(true);
    try {
      await authService.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Password updated successfully");
    } catch (error) {
      const parsed = getApiError(error, "Could not change password.");
      setPasswordErrors(parsed.fieldErrors);
      setPasswordAlert(parsed.message);
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-header-meta">
          <h1>Profile & Security</h1>
          <p>Manage your personal information and account password.</p>
        </div>
      </div>

      <div className="profile-grid">
        <section className="card">
          <div className="card-header">
            <h2>Personal Information</h2>
          </div>
          <div className="card-body">
            <div className="profile-summary">
              <Avatar name={user?.name} src={user?.avatarUrl} size="lg" />
              <div>
                <div className="font-semibold" style={{ fontSize: 15 }}>
                  {user?.name}
                </div>
                <div className="text-secondary text-sm">{user?.email}</div>
                <div className="text-muted text-xs" style={{ marginTop: 2 }}>
                  Member since {formatDate(user?.createdAt)}
                </div>
              </div>
            </div>

            <form className="form-stack" onSubmit={handleProfileSubmit} noValidate>
              {profileAlert && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{profileAlert}</span>
                </div>
              )}

              <Input
                label="Full name"
                name="name"
                value={profileForm.name}
                onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                error={profileErrors.name}
                required
              />

              <Input
                label="Job title"
                name="jobTitle"
                placeholder="e.g., Full-Stack Developer"
                value={profileForm.jobTitle}
                onChange={(e) => setProfileForm((p) => ({ ...p, jobTitle: e.target.value }))}
                error={profileErrors.jobTitle}
              />

              <Input
                label="Avatar URL (optional)"
                name="avatarUrl"
                type="url"
                placeholder="https://example.com/avatar.png"
                hint="Only http:// or https:// image URLs are allowed."
                value={profileForm.avatarUrl}
                onChange={(e) => setProfileForm((p) => ({ ...p, avatarUrl: e.target.value }))}
                error={profileErrors.avatarUrl}
              />

              <div className="form-actions">
                <Button type="submit" loading={savingProfile}>
                  Save changes
                </Button>
              </div>
            </form>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Change Password</h2>
          </div>
          <div className="card-body">
            <form className="form-stack" onSubmit={handlePasswordSubmit} noValidate>
              {passwordAlert && (
                <div className="alert alert-error" role="alert">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{passwordAlert}</span>
                </div>
              )}

              <Input
                label="Current password"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                }
                error={passwordErrors.currentPassword}
                required
              />

              <Input
                label="New password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                hint="Minimum 8 characters with at least one letter and one number."
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                error={passwordErrors.newPassword}
                required
              />

              <Input
                label="Confirm new password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                }
                error={passwordErrors.confirmPassword}
                required
              />

              <div className="form-actions">
                <Button type="submit" variant="secondary" loading={savingPassword}>
                  Update password
                </Button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
