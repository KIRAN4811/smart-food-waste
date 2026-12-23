import { useState } from 'react';
import { Building2, Lock, Settings, User } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { AccountInformation } from '../components/profile/AccountInformation';
import { AccountSettings } from '../components/profile/AccountSettings';
import { ChangePasswordForm } from '../components/profile/ChangePasswordForm';
import { EditProfileForm } from '../components/profile/EditProfileForm';
import { OrganizationInformation } from '../components/profile/OrganizationInformation';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { ProfileInformation } from '../components/profile/ProfileInformation';
import { useAuth } from '../hooks/useAuth';

type ProfileTab = 'profile' | 'organization' | 'account' | 'security';

const TABS: Array<{ id: ProfileTab; label: string; icon: typeof User }> = [
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'organization', label: 'Organization Details', icon: Building2 },
  { id: 'account', label: 'Account Settings', icon: Settings },
  { id: 'security', label: 'Security', icon: Lock },
];

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');
  const [editing, setEditing] = useState(false);

  if (!user) return null;

  return (
    <div>
      <PageHeader
        title="User Profile & Account"
        subtitle="Manage your personal information, organization details, avatar, and account security."
      />

      <ProfileHeader
        user={user}
        onUserChange={setUser}
        onEditClick={() => setEditing(true)}
        editing={editing}
      />

      {editing ? (
        <EditProfileForm
          user={user}
          onSaved={(updated) => {
            setUser(updated);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-2 mb-5">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer border ${
                  activeTab === id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'profile' && (
            <div className="space-y-6">
              <ProfileInformation user={user} />
              <AccountInformation user={user} />
            </div>
          )}
          {activeTab === 'organization' && <OrganizationInformation user={user} />}
          {activeTab === 'account' && <AccountSettings user={user} />}
          {activeTab === 'security' && <ChangePasswordForm />}
        </>
      )}
    </div>
  );
}
