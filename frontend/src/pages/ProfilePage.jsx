import { useState } from 'react';
import { Lock, Save, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { extractErrorMessage } from '../utils/formatters';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY'];

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    default_currency: user?.profile?.default_currency || 'USD',
    monthly_income_goal: user?.profile?.monthly_income_goal || '0.00',
    phone_number: user?.profile?.phone_number || '',
    timezone: user?.profile?.timezone || 'UTC',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    new_password_confirm: '',
  });
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUser({
        first_name: profileForm.first_name.trim(),
        last_name: profileForm.last_name.trim(),
        profile: {
          default_currency: profileForm.default_currency,
          monthly_income_goal: profileForm.monthly_income_goal || '0.00',
          phone_number: profileForm.phone_number.trim(),
          timezone: profileForm.timezone.trim() || 'UTC',
        },
      });
      toast.success('Profile updated successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update profile.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwForm.new_password !== pwForm.new_password_confirm) {
      toast.error('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await authService.changePassword(pwForm);
      setPwForm({ current_password: '', new_password: '', new_password_confirm: '' });
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not change password.'));
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-navy-900">Profile &amp; Security</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your personal details, currency preference, and account password.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <form onSubmit={handleProfileSave} className="card-surface p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-2 border-b border-cream-200">
            <User className="w-5 h-5 text-coral-500" />
            <h2 className="text-base font-bold text-navy-900">Personal Information</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Email
            </label>
            <input type="email" value={user?.email || ''} disabled className="input-field bg-cream-100 text-slate-500" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                First Name
              </label>
              <input
                type="text"
                value={profileForm.first_name}
                onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Last Name
              </label>
              <input
                type="text"
                value={profileForm.last_name}
                onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Currency
              </label>
              <select
                value={profileForm.default_currency}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, default_currency: e.target.value })
                }
                className="input-field"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Monthly Income Goal
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={profileForm.monthly_income_goal}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, monthly_income_goal: e.target.value })
                }
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={profileForm.phone_number}
                onChange={(e) => setProfileForm({ ...profileForm, phone_number: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Timezone
              </label>
              <input
                type="text"
                value={profileForm.timezone}
                onChange={(e) => setProfileForm({ ...profileForm, timezone: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" disabled={savingProfile} className="btn-primary w-full">
            <Save className="w-4 h-4" />
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form onSubmit={handlePasswordChange} className="card-surface p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2.5 pb-2 border-b border-cream-200">
            <Lock className="w-5 h-5 text-coral-500" />
            <h2 className="text-base font-bold text-navy-900">Change Password</h2>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Current Password
            </label>
            <input
              type="password"
              value={pwForm.current_password}
              onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              New Password
            </label>
            <input
              type="password"
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
              value={pwForm.new_password_confirm}
              onChange={(e) => setPwForm({ ...pwForm, new_password_confirm: e.target.value })}
              className="input-field"
              required
            />
          </div>

          <button type="submit" disabled={savingPw} className="btn-secondary w-full">
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
