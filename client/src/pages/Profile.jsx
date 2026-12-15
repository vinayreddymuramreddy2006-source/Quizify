import { useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, Mail, Save, User } from 'lucide-react';
import Badge from '../components/Badge.jsx';
import Button from '../components/Button.jsx';
import Card from '../components/Card.jsx';
import Input from '../components/Input.jsx';
import Textarea from '../components/Textarea.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import api, { getApiErrorMessage } from '../services/api.js';

export default function Profile() {
  const { user, updateUser } = useAuth();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    institution: user?.profile?.institution || '',
    department: user?.profile?.department || '',
    bio: user?.profile?.bio || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.put('/auth/profile', {
        name: formData.name.trim(),
        profile: {
          institution: formData.institution.trim(),
          department: formData.department.trim(),
          bio: formData.bio.trim(),
        },
      });
      if (data?.user) {
        updateUser(data.user);
      }
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="My Profile"
      subtitle="Manage your personal information and academic details."
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4" padding="md">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-xl font-bold text-white shadow-sm">
              {(user?.name || 'U').slice(0, 2).toUpperCase()}
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-900">{user?.name}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              {user?.email}
            </p>
            <div className="mt-4 flex items-center gap-2">
              <Badge variant="primary" className="capitalize">
                {user?.role}
              </Badge>
              <Badge
                variant={user?.accountStatus === 'active' ? 'success' : 'default'}
                dot
                className="capitalize"
              >
                {user?.accountStatus || 'active'}
              </Badge>
            </div>
          </div>
        </Card>

        <Card
          className="lg:col-span-8"
          title="Profile Information"
          subtitle="Keep your account details up to date"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-700"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{success}</span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                leftIcon={User}
                value={formData.name}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, name: e.target.value }))
                }
                required
              />

              <Input
                label="Email Address"
                leftIcon={Mail}
                value={user?.email || ''}
                onChange={() => {}}
                disabled
              />

              <Input
                label="Institution"
                placeholder="e.g., State University"
                leftIcon={Building2}
                value={formData.institution}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, institution: e.target.value }))
                }
              />

              <Input
                label="Department"
                placeholder="e.g., Computer Science"
                value={formData.department}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, department: e.target.value }))
                }
              />
            </div>

            <Textarea
              label="Bio"
              placeholder="Tell others a bit about your learning or teaching interests..."
              rows={3}
              maxLength={500}
              showCount
              value={formData.bio}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, bio: e.target.value }))
              }
            />

            <div className="flex justify-end pt-2">
              <Button type="submit" leftIcon={Save} loading={saving}>
                Save Changes
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
}
