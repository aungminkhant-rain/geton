'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  Globe2,
  Plus,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  createBranch,
  switchActiveBranch,
  updateBranch,
  updatePreferredLanguage,
  updateUserSettings,
} from '@/actions/settings.actions';
import type { SettingsData, SettingsUser } from '@/lib/settings-data';
import { t, type Locale } from '@/lib/dictionary';

type Props = { data: SettingsData; locale: Locale };
type Tab = 'store' | 'team' | 'preferences';

function Badge({
  children,
  tone = 'gray',
}: {
  children: React.ReactNode;
  tone?: 'gray' | 'mint' | 'peach' | 'sky' | 'cream';
}) {
  const tones: Record<string, string> = {
    gray: 'border border-hairline bg-tint-gray text-charcoal',
    mint: 'badge-safe',
    peach: 'badge-warn',
    sky: 'border border-info/25 bg-tint-sky text-[#004b8d]',
    cream: 'border border-hairline bg-tint-cream text-charcoal',
  };
  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export default function SettingsClient({ data, locale }: Props) {
  const router = useRouter();
  const label = (key: string) => t(locale, 'settings', key);
  const [tab, setTab] = useState<Tab>('store');
  const [branchName, setBranchName] = useState(data.branch.name);
  const [branchAddress, setBranchAddress] = useState(data.branch.address);
  const [branchPhone, setBranchPhone] = useState(data.branch.phone);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<SettingsUser | null>(null);
  const [language, setLanguage] = useState<'en' | 'mm'>(
    data.users.find((user) => user.isSelf)?.preferredLang ?? 'en',
  );
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setBranchName(data.branch.name);
    setBranchAddress(data.branch.address);
    setBranchPhone(data.branch.phone);
  }, [data.branch.id, data.branch.name, data.branch.address, data.branch.phone]);

  useEffect(() => {
    const self = data.users.find((user) => user.isSelf);
    if (self) setLanguage(self.preferredLang);
  }, [data.users]);

  const clearMessages = () => {
    setError('');
    setSuccess('');
  };

  const fail = (reason: unknown) => {
    setError(reason instanceof Error ? reason.message : label('errorFallback'));
  };

  const saveBranch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    clearMessages();
    startTransition(() => {
      updateBranch({
        name: branchName,
        address: branchAddress,
        phone: branchPhone,
      })
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setSuccess(label('branchUpdated'));
          router.refresh();
        })
        .catch(fail);
    });
  };

  const saveNewBranch = (formData: FormData) => {
    clearMessages();
    startTransition(() => {
      createBranch({
        code: String(formData.get('code') ?? ''),
        name: String(formData.get('name') ?? ''),
        address: String(formData.get('address') ?? ''),
        phone: String(formData.get('phone') ?? ''),
      })
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setCreateOpen(false);
          setSuccess(label('branchCreated'));
          router.refresh();
        })
        .catch(fail);
    });
  };

  const changeBranch = (branchId: string) => {
    clearMessages();
    startTransition(() => {
      switchActiveBranch({ branchId })
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setSuccess(label('branchSwitched'));
          router.refresh();
        })
        .catch(fail);
    });
  };

  const saveUser = (formData: FormData) => {
    if (!editing) return;
    clearMessages();
    const activeValue = formData.get('isActive');
    startTransition(() => {
      updateUserSettings({
        userId: editing.id,
        fullName: String(formData.get('fullName') ?? ''),
        role: String(formData.get('role')) === 'STAFF' ? 'STAFF' : 'OWNER',
        branchId: String(formData.get('branchId') ?? ''),
        preferredLang:
          String(formData.get('preferredLang')) === 'en' ? 'en' : 'mm',
        isActive: activeValue === 'true' || activeValue === 'on',
      })
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setEditing(null);
          setSuccess(label('userUpdated'));
          router.refresh();
        })
        .catch(fail);
    });
  };

  const saveLanguage = () => {
    clearMessages();
    startTransition(() => {
      updatePreferredLanguage({ preferredLang: language })
        .then((res) => {
          if (!res.ok) {
            setError(res.error);
            return;
          }
          setSuccess(label('languageSaved'));
          router.refresh();
        })
        .catch(fail);
    });
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-steel">{label('eyebrow')}</p>
          <h1 className="font-display mt-1 text-2xl font-bold leading-relaxed text-primary sm:text-3xl">
            {label('title')}
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-steel">
            {label('subtitle')}
          </p>
        </div>
        <Badge tone="cream">
          {label('activeBranch')}: {data.branch.name}
        </Badge>
      </header>

      {error ? (
        <p className="rounded-md border border-hairline bg-tint-rose px-3 py-2 text-sm text-error">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="flex items-center gap-2 rounded-md border border-hairline bg-tint-mint px-3 py-2 text-sm text-[#0e6b22]">
          <CheckCircle2 size={16} />
          {success}
        </p>
      ) : null}

      <div className="flex w-fit max-w-full overflow-x-auto rounded-md border border-hairline bg-canvas p-1">
        {[
          { key: 'tabStore', value: 'store', icon: Building2 },
          { key: 'tabTeam', value: 'team', icon: Users },
          { key: 'tabPreferences', value: 'preferences', icon: Settings2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => setTab(item.value as Tab)}
              className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-md px-4 text-sm font-medium ${
                tab === item.value
                  ? 'bg-primary text-white'
                  : 'text-steel hover:bg-surface'
              }`}
            >
              <Icon size={16} />
              {label(item.key)}
            </button>
          );
        })}
      </div>

      {tab === 'store' ? (
        <div className="space-y-4">
          <section className="rounded-lg border border-hairline bg-canvas p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-ink">
                  {label('branchProfile')}
                </h2>
                <p className="mt-1 text-sm text-steel">
                  {label('branchProfileHint')}
                </p>
              </div>
              <Badge tone={data.branch.isActive ? 'mint' : 'gray'}>
                {data.branch.isActive ? label('active') : label('inactive')}
              </Badge>
            </div>
            <form onSubmit={saveBranch} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-steel">
                {label('branchCode')}
                <input
                  value={data.branch.code}
                  readOnly
                  className="mt-1 h-11 w-full rounded-md border border-hairline bg-surface px-3 font-mono text-sm text-steel"
                />
              </label>
              <label className="text-xs font-medium text-steel">
                {label('branchName')}
                <input
                  value={branchName}
                  onChange={(event) => setBranchName(event.target.value)}
                  required
                  maxLength={120}
                  className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-medium text-steel">
                {label('address')}
                <input
                  value={branchAddress}
                  onChange={(event) => setBranchAddress(event.target.value)}
                  maxLength={500}
                  className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
                />
              </label>
              <label className="text-xs font-medium text-steel">
                {label('phone')}
                <input
                  value={branchPhone}
                  onChange={(event) => setBranchPhone(event.target.value)}
                  maxLength={40}
                  className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
                />
              </label>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={pending}
                  className="min-h-11 rounded-md bg-primary px-4 text-sm font-medium text-white disabled:bg-hairline disabled:text-steel"
                >
                  {label('saveBranch')}
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-lg border border-hairline bg-canvas">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink">{label('branches')}</h2>
                <p className="mt-1 text-sm text-steel">
                  {label('branchesHint')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setCreateOpen(true);
                }}
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hairline-strong bg-canvas px-4 text-sm font-medium text-charcoal hover:bg-surface"
              >
                <Plus size={16} />
                {label('newBranch')}
              </button>
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-surface text-left text-xs font-semibold text-steel">
                    <th className="px-3 py-2">{label('branchCode')}</th>
                    <th className="px-3 py-2">{label('branchName')}</th>
                    <th className="px-3 py-2">{label('address')}</th>
                    <th className="px-3 py-2">{label('phone')}</th>
                    <th className="px-3 py-2 text-right">{label('team')}</th>
                    <th className="px-3 py-2">{label('status')}</th>
                    <th className="px-3 py-2 text-right">{label('actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.branches.map((branch) => {
                    const active = branch.id === data.currentBranchId;
                    return (
                      <tr
                        key={branch.id}
                        className="border-t border-hairline-soft"
                      >
                        <td className="px-3 py-2 font-mono text-xs">
                          {branch.code}
                        </td>
                        <td className="px-3 py-2 font-medium">
                          {branch.name}
                          {active ? (
                            <span className="ml-2 rounded-md bg-tint-cream px-2 py-0.5 text-xs text-charcoal">
                              {label('current')}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 text-steel">
                          {branch.address || '—'}
                        </td>
                        <td className="px-3 py-2 text-steel">
                          {branch.phone || '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {branch.userCount}
                        </td>
                        <td className="px-3 py-2">
                          <Badge tone={branch.isActive ? 'mint' : 'gray'}>
                            {branch.isActive
                              ? label('active')
                              : label('inactive')}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-right">
                          {active ? (
                            <span className="text-xs text-steel">
                              {label('current')}
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={pending || !branch.isActive}
                              onClick={() => changeBranch(branch.id)}
                              className="min-h-10 rounded-md border border-hairline-strong px-3 text-xs font-medium text-charcoal hover:bg-surface disabled:border-hairline disabled:text-steel"
                            >
                              {label('switchTo')}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-hairline-soft md:hidden">
              {data.branches.map((branch) => {
                const active = branch.id === data.currentBranchId;
                return (
                  <div key={branch.id} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{branch.name}</p>
                        <p className="font-mono text-xs text-steel">
                          {branch.code} · {branch.userCount} {label('users')}
                        </p>
                      </div>
                      <Badge tone={branch.isActive ? 'mint' : 'gray'}>
                        {branch.isActive ? label('active') : label('inactive')}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs text-steel">
                      {branch.address || '—'} · {branch.phone || '—'}
                    </p>
                    <div className="mt-3">
                      {active ? (
                        <span className="text-xs text-steel">
                          {label('current')}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={pending || !branch.isActive}
                          onClick={() => changeBranch(branch.id)}
                          className="min-h-10 rounded-md border border-hairline-strong px-3 text-xs font-medium text-charcoal hover:bg-surface disabled:border-hairline disabled:text-steel"
                        >
                          {label('switchTo')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'team' ? (
        <div className="space-y-4">
          <section className="rounded-lg border border-hairline bg-tint-cream p-5">
            <h2 className="flex items-center gap-2 font-semibold text-charcoal">
              <ShieldCheck size={18} />
              {label('addStaffInfoTitle')}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal">
              {label('addStaffInfoBody')}
            </p>
          </section>

          <section className="rounded-lg border border-hairline bg-canvas">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-4">
              <div>
                <h2 className="font-semibold text-ink">{label('team')}</h2>
                <p className="mt-1 text-sm text-steel">{label('teamHint')}</p>
              </div>
              <Badge tone="sky">
                {data.activeOwnerCount} {label('activeOwners')}
              </Badge>
            </div>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-surface text-left text-xs font-semibold text-steel">
                    <th className="px-3 py-2">{label('fullName')}</th>
                    <th className="px-3 py-2">{label('email')}</th>
                    <th className="px-3 py-2">{label('role')}</th>
                    <th className="px-3 py-2">{label('assignedBranch')}</th>
                    <th className="px-3 py-2">{label('preferredLang')}</th>
                    <th className="px-3 py-2">{label('status')}</th>
                    <th className="px-3 py-2 text-right">{label('actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((user) => (
                    <tr key={user.id} className="border-t border-hairline-soft">
                      <td className="px-3 py-2">
                        <span className="font-medium">{user.fullName}</span>
                        {user.isSelf ? (
                          <span className="ml-2 rounded-md bg-tint-cream px-2 py-0.5 text-xs text-charcoal">
                            {label('you')}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-steel">{user.email}</td>
                      <td className="px-3 py-2">
                        <Badge tone={user.role === 'OWNER' ? 'sky' : 'gray'}>
                          {user.role === 'OWNER' ? label('owner') : label('staff')}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-steel">{user.branchName}</td>
                      <td className="px-3 py-2 text-steel">
                        {user.preferredLang === 'mm'
                          ? label('myanmar')
                          : label('english')}
                      </td>
                      <td className="px-3 py-2">
                        <Badge tone={user.isActive ? 'mint' : 'gray'}>
                          {user.isActive
                            ? label('activeStatus')
                            : label('inactiveStatus')}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            clearMessages();
                            setEditing(user);
                          }}
                          className="min-h-10 rounded-md border border-hairline-strong px-3 text-xs font-medium text-charcoal hover:bg-surface"
                        >
                          {label('edit')}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="divide-y divide-hairline-soft md:hidden">
              {data.users.map((user) => (
                <div key={user.id} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{user.fullName}</p>
                      <p className="text-xs text-steel">{user.email}</p>
                    </div>
                    <Badge tone={user.role === 'OWNER' ? 'sky' : 'gray'}>
                      {user.role === 'OWNER' ? label('owner') : label('staff')}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-steel">
                    <span>{user.branchName}</span>
                    <span>·</span>
                    <span>
                      {user.preferredLang === 'mm'
                        ? label('myanmar')
                        : label('english')}
                    </span>
                    <Badge tone={user.isActive ? 'mint' : 'gray'}>
                      {user.isActive
                        ? label('activeStatus')
                        : label('inactiveStatus')}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearMessages();
                      setEditing(user);
                    }}
                    className="mt-3 min-h-10 rounded-md border border-hairline-strong px-3 text-xs font-medium text-charcoal hover:bg-surface"
                  >
                    {label('edit')}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {tab === 'preferences' ? (
        <section className="rounded-lg border border-hairline bg-canvas p-5">
          <h2 className="flex items-center gap-2 font-semibold text-ink">
            <Globe2 size={18} />
            {label('language')}
          </h2>
          <p className="mt-1 text-sm text-steel">{label('languageHint')}</p>
          <div className="mt-4 max-w-xs">
            <label className="text-xs font-medium text-steel">
              {label('defaultLanguage')}
              <select
                value={language}
                onChange={(event) =>
                  setLanguage(event.target.value === 'mm' ? 'mm' : 'en')
                }
                className="mt-1 block h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="en">{label('english')}</option>
                <option value="mm">{label('myanmar')}</option>
              </select>
            </label>
          </div>
          <button
            type="button"
            onClick={saveLanguage}
            disabled={pending}
            className="mt-4 min-h-11 rounded-md bg-primary px-4 text-sm font-medium text-white disabled:bg-hairline disabled:text-steel"
          >
            {label('saveLanguage')}
          </button>
        </section>
      ) : null}

      {createOpen ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-primary/30 sm:items-center sm:p-4">
          <form
            action={saveNewBranch}
            className="w-full max-w-lg space-y-3 rounded-t-xl bg-canvas p-5 sm:rounded-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{label('newBranch')}</h2>
                <p className="mt-1 text-sm text-steel">
                  {label('newBranchHint')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-md p-2 text-steel hover:bg-surface"
                aria-label={label('close')}
              >
                <X size={18} />
              </button>
            </div>
            <label className="block text-xs font-medium text-steel">
              {label('branchCode')}
              <input
                name="code"
                required
                maxLength={8}
                placeholder="MAIN"
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 font-mono text-sm uppercase text-ink"
              />
            </label>
            <label className="block text-xs font-medium text-steel">
              {label('branchName')}
              <input
                name="name"
                required
                maxLength={120}
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
              />
            </label>
            <label className="block text-xs font-medium text-steel">
              {label('address')}
              <input
                name="address"
                maxLength={500}
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
              />
            </label>
            <label className="block text-xs font-medium text-steel">
              {label('phone')}
              <input
                name="phone"
                maxLength={40}
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
              />
            </label>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="min-h-11 flex-1 rounded-md border border-hairline-strong bg-canvas text-sm font-medium text-charcoal hover:bg-surface"
              >
                {label('cancel')}
              </button>
              <button
                type="submit"
                disabled={pending}
                className="min-h-11 flex-1 rounded-md bg-primary text-sm font-medium text-white disabled:bg-hairline disabled:text-steel"
              >
                {label('createBranch')}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {editing ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-primary/30 sm:items-center sm:p-4">
          <form
            action={saveUser}
            className="w-full max-w-lg space-y-3 rounded-t-xl bg-canvas p-5 sm:rounded-lg"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{label('editUser')}</h2>
                <p className="mt-1 text-sm text-steel">
                  {label('editUserHint')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-md p-2 text-steel hover:bg-surface"
                aria-label={label('close')}
              >
                <X size={18} />
              </button>
            </div>

            <label className="block text-xs font-medium text-steel">
              {label('fullName')}
              <input
                name="fullName"
                required
                maxLength={160}
                defaultValue={editing.fullName}
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
              />
            </label>

            <label className="block text-xs font-medium text-steel">
              {label('email')}
              <input
                value={editing.email}
                readOnly
                className="mt-1 h-11 w-full rounded-md border border-hairline bg-surface px-3 text-sm text-steel"
              />
            </label>

            <label className="block text-xs font-medium text-steel">
              {label('role')}
              {editing.isSelf ? (
                <>
                  <input type="hidden" name="role" value="OWNER" />
                  <input
                    value={label('owner')}
                    readOnly
                    className="mt-1 h-11 w-full rounded-md border border-hairline bg-surface px-3 text-sm text-steel"
                  />
                </>
              ) : (
                <select
                  name="role"
                  defaultValue={editing.role}
                  className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
                >
                  <option value="OWNER">{label('owner')}</option>
                  <option value="STAFF">{label('staff')}</option>
                </select>
              )}
            </label>

            <label className="block text-xs font-medium text-steel">
              {label('assignedBranch')}
              <select
                name="branchId"
                defaultValue={editing.branchId}
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
              >
                {data.branches
                  .filter((branch) => branch.isActive || branch.id === editing.branchId)
                  .map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-steel">
              {label('preferredLang')}
              <select
                name="preferredLang"
                defaultValue={editing.preferredLang}
                className="mt-1 h-11 w-full rounded-md border border-hairline-strong bg-canvas px-3 text-sm text-ink"
              >
                <option value="en">{label('english')}</option>
                <option value="mm">{label('myanmar')}</option>
              </select>
            </label>

            {editing.isSelf ? (
              <>
                <input type="hidden" name="isActive" value="true" />
                <p className="rounded-md bg-tint-cream px-3 py-2 text-xs text-charcoal">
                  {label('cannotSelf')}
                </p>
              </>
            ) : (
              <label className="flex items-center gap-2 text-sm text-charcoal">
                <input
                  type="checkbox"
                  name="isActive"
                  defaultChecked={editing.isActive}
                />
                {label('activeStatus')}
              </label>
            )}

            {editing.role === 'OWNER' && data.activeOwnerCount <= 1 ? (
              <p className="rounded-md bg-tint-peach px-3 py-2 text-xs text-[#793400]">
                {label('lastOwnerHint')}
              </p>
            ) : null}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-11 flex-1 rounded-md border border-hairline-strong bg-canvas text-sm font-medium text-charcoal hover:bg-surface"
              >
                {label('cancel')}
              </button>
              <button
                type="submit"
                disabled={pending}
                className="min-h-11 flex-1 rounded-md bg-primary text-sm font-medium text-white disabled:bg-hairline disabled:text-steel"
              >
                {label('save')}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
