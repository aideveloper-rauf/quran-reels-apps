import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Plus, Search, Shield, UserCheck, Users } from 'lucide-react';
import { api } from '../../../services/api.ts';
import { StudioSelect } from '../StudioSelect.tsx';

const PRIVILEGE_CATALOG: Array<{ id: string; label: string; desc: string }> = [
  { id: 'manage_settings', label: 'Manage System Settings', desc: 'Configure LLMs, SMTP, Storage & General' },
  { id: 'manage_users', label: 'Manage Users & Roles', desc: 'Assign roles, create privileges, suspend accounts' },
  { id: 'manage_quran_data', label: 'Manage Quran & Qari Data', desc: 'Import editions & upload official Qari audio' },
  { id: 'manage_training', label: 'Manage AI Model Training', desc: 'Import datasets & run model training jobs' },
  { id: 'use_ai_alignment', label: 'Use AI Auto-Sync', desc: 'Run AI forced alignment & LLM verse mapping' },
  { id: 'export_4k', label: '4K / 60fps Video Export', desc: 'Render high-resolution MP4 reels' },
  { id: 'upload_custom_audio', label: 'Upload Custom Audio/Video', desc: 'Upload personal recitation or extract audio' },
  { id: 'moderate_content', label: 'Moderate Projects', desc: 'Review and approve user-submitted content' },
];

interface UsersAccessSettingsTabProps {
  accessToken: string;
  currentUserId: string;
  usersAccess: Record<string, unknown>;
  onUpdateUsersAccess: (patch: Record<string, unknown>) => void;
  onNotify: (msg: string | null, err?: string | null) => void;
}

export function UsersAccessSettingsTab({
  accessToken,
  currentUserId,
  usersAccess,
  onUpdateUsersAccess,
  onNotify,
}: UsersAccessSettingsTabProps) {
  const [users, setUsers] = useState<
    Array<{
      id: string;
      email: string;
      displayName: string;
      isActive: boolean;
      emailVerified: boolean;
      createdAt: string;
      roles: string[];
    }>
  >([]);
  const [roles, setRoles] = useState<
    Array<{ id: number; name: string; description: string; permissions: string[] }>
  >([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = async () => {
    try {
      const [uRes, rRes] = await Promise.all([
        api.getAdminUsers(accessToken),
        api.getAdminRoles(accessToken),
      ]);
      setUsers(uRes.users);
      setRoles(rRes.roles);
      if (selectedRoleId === null && rRes.roles[0]) {
        setSelectedRoleId(rRes.roles[0].id);
      }
    } catch {
      // handled
    }
  };

  useEffect(() => {
    void loadData();
  }, [accessToken]);

  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  const handleTogglePrivilege = async (permId: string) => {
    if (!activeRole) return;
    const has = activeRole.permissions.includes(permId);
    const nextPerms = has
      ? activeRole.permissions.filter((p) => p !== permId)
      : [...activeRole.permissions, permId];
    setRoles((prev) => prev.map((r) => (r.id === activeRole.id ? { ...r, permissions: nextPerms } : r)));
    try {
      await api.updateAdminRolePermissions(accessToken, activeRole.id, nextPerms);
      onNotify(`Updated privileges for role "${activeRole.name}".`);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Failed to update role privileges.');
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    try {
      const created = await api.createAdminRole(accessToken, {
        name: newRoleName.trim(),
        description: newRoleDesc.trim(),
        permissions: ['use_ai_alignment', 'upload_custom_audio'],
      });
      setRoles((prev) => [...prev, created]);
      setSelectedRoleId(created.id);
      setNewRoleName('');
      setNewRoleDesc('');
      onNotify(`Created custom role "${created.name}".`);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Failed to create role.');
    }
  };

  const handleToggleUserRole = async (userId: string, roleName: string, currentRoles: string[]) => {
    setBusyId(userId);
    const nextRoles = currentRoles.includes(roleName)
      ? currentRoles.filter((r) => r !== roleName)
      : [...currentRoles, roleName];
    try {
      await api.updateAdminUserRoles(accessToken, userId, nextRoles);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, roles: nextRoles } : u)));
      onNotify(`Updated roles for user.`);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Failed to update user roles.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleStatus = async (userId: string, nextActive: boolean) => {
    setBusyId(userId);
    try {
      await api.updateAdminUserStatus(accessToken, userId, nextActive);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, isActive: nextActive } : u)));
      onNotify(nextActive ? 'User activated.' : 'User suspended.');
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Failed to update user status.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return u.email.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-4">
      {/* Access Policy Settings */}
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
        <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5">
          <Users className="h-4 w-4 text-[#D4AF6A]" />
          <div>
            <h3 className="text-sm font-semibold text-[#F5F1E8]">Registration & Access Policies</h3>
            <p className="text-[11px] text-[#AAB5C3]">
              Configure default role assignment, self-registration, and session limits.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Default New User Role</label>
            <StudioSelect
              value={String(usersAccess.defaultRole ?? 'creator')}
              onChange={(v) => onUpdateUsersAccess({ defaultRole: v })}
              options={
                roles.length > 0
                  ? roles.map((r) => ({ value: r.name, label: r.name }))
                  : [
                      { value: 'creator', label: 'creator' },
                      { value: 'user', label: 'user' },
                    ]
              }
              ariaLabel="Default New User Role"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Max Projects / User</label>
            <input
              type="number"
              value={Number(usersAccess.maxProjectsPerUser ?? 50)}
              onChange={(e) =>
                onUpdateUsersAccess({ maxProjectsPerUser: Math.max(1, Number(e.target.value) || 50) })
              }
              className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Session Timeout (Hours)</label>
            <input
              type="number"
              value={Number(usersAccess.sessionTimeoutHours ?? 24)}
              onChange={(e) =>
                onUpdateUsersAccess({ sessionTimeoutHours: Math.max(1, Number(e.target.value) || 24) })
              }
              className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#07111F] px-3.5 py-2">
            <span className="text-xs text-[#F5F1E8]">Allow Self-Registration</span>
            <input
              type="checkbox"
              checked={Boolean(usersAccess.allowSelfRegistration ?? true)}
              onChange={(e) => onUpdateUsersAccess({ allowSelfRegistration: e.target.checked })}
              className="h-4 w-4 accent-[#0D806A]"
            />
          </div>
        </div>
      </div>

      {/* Role & Privilege Matrix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-4">
          <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#D4AF6A]">
            <Shield className="h-3.5 w-3.5" /> Roles ({roles.length})
          </h3>
          <div className="space-y-1.5">
            {roles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleId(r.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ${
                  activeRole?.id === r.id
                    ? 'border border-[#0D806A] bg-[#0D806A]/20 font-semibold text-[#F5F1E8]'
                    : 'border border-white/5 bg-[#07111F] text-[#AAB5C3] hover:text-[#F5F1E8]'
                }`}
              >
                <span className="capitalize">{r.name}</span>
                <span className="text-[10px] text-[#D4AF6A]">{r.permissions.length} perms</span>
              </button>
            ))}
          </div>

          <form onSubmit={(e) => void handleCreateRole(e)} className="mt-4 space-y-2 border-t border-white/10 pt-3">
            <p className="text-[11px] font-medium text-[#AAB5C3]">Create Custom Role</p>
            <input
              type="text"
              placeholder="Role name (e.g. reviewer)"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#07111F] px-2.5 py-1.5 text-xs text-[#F5F1E8]"
            />
            <input
              type="text"
              placeholder="Description"
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#07111F] px-2.5 py-1.5 text-xs text-[#F5F1E8]"
            />
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#0D806A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0f967c]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Role
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5">
            <div>
              <h3 className="text-sm font-semibold capitalize text-[#F5F1E8]">
                {activeRole ? `${activeRole.name} Privileges` : 'Select a Role'}
              </h3>
              <p className="text-[11px] text-[#AAB5C3]">{activeRole?.description || 'Toggle granular permissions for this role.'}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PRIVILEGE_CATALOG.map((priv) => {
              const enabled = activeRole?.permissions.includes(priv.id) ?? false;
              return (
                <button
                  key={priv.id}
                  type="button"
                  onClick={() => void handleTogglePrivilege(priv.id)}
                  className={`flex items-start justify-between gap-2 rounded-lg border p-3 text-left transition ${
                    enabled
                      ? 'border-[#0D806A]/60 bg-[#0D806A]/15'
                      : 'border-white/10 bg-[#07111F] hover:border-white/25'
                  }`}
                >
                  <div>
                    <p className="text-xs font-medium text-[#F5F1E8]">{priv.label}</p>
                    <p className="text-[10px] text-[#AAB5C3]">{priv.desc}</p>
                  </div>
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${enabled ? 'text-[#0D806A]' : 'text-white/15'}`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* User Directory & Role Assignment */}
      <div className="rounded-xl border border-white/10 bg-[#0A1626] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#D4AF6A]" />
            <h3 className="text-sm font-semibold text-[#F5F1E8]">User Directory & Role Assignment ({users.length})</h3>
          </div>
          <div className="relative w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#AAB5C3]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full rounded-lg border border-white/15 bg-[#07111F] py-1.5 pl-8 pr-3 text-xs text-[#F5F1E8]"
            />
          </div>
        </div>

        <div className="max-h-72 space-y-2 overflow-y-auto">
          {filteredUsers.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#07111F] px-3.5 py-2.5 text-xs"
            >
              <div>
                <p className="font-medium text-[#F5F1E8]">
                  {u.displayName}{' '}
                  {u.id === currentUserId && (
                    <span className="ml-1 rounded bg-[#D4AF6A]/20 px-1.5 py-0.5 text-[10px] text-[#D4AF6A]">You</span>
                  )}
                </p>
                <p className="text-[11px] text-[#AAB5C3]">{u.email}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {roles.map((r) => {
                  const has = u.roles.includes(r.name);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      disabled={busyId === u.id}
                      onClick={() => void handleToggleUserRole(u.id, r.name, u.roles)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold capitalize transition ${
                        has
                          ? 'bg-[#0D806A] text-white'
                          : 'border border-white/15 bg-white/5 text-[#AAB5C3] hover:text-[#F5F1E8]'
                      }`}
                    >
                      {r.name}
                    </button>
                  );
                })}

                <button
                  type="button"
                  disabled={busyId === u.id || u.id === currentUserId}
                  onClick={() => void handleToggleStatus(u.id, !u.isActive)}
                  className={`ml-2 rounded-lg border px-2.5 py-1 text-[10px] font-semibold disabled:opacity-40 ${
                    u.isActive
                      ? 'border-emerald-400/30 text-emerald-300 hover:bg-red-500/10'
                      : 'border-red-400/30 text-red-300 hover:bg-emerald-500/10'
                  }`}
                >
                  {busyId === u.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : u.isActive ? (
                    'Active'
                  ) : (
                    'Suspended'
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
