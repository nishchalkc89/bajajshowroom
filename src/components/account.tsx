import { useState } from 'react';
import { toast } from 'sonner';
import { Camera, Eye, EyeOff, Lock } from 'lucide-react';
import { Button, Dialog, Input } from './ui';
import { Avatar, Field } from './shared';
import { friendly, supabase } from '@/lib/supabase';
import { useAction, useApp } from '@/lib/data';
import { IMAGES, pickFiles, uploadFile } from '@/lib/files';

export const PasswordInput = ({ value, onChange, placeholder = 'Enter your password', autoComplete = 'current-password', className }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string; className?: string }) => {
  const [show, setShow] = useState(false);
  return <Input required icon={<Lock />} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={autoComplete} className={className}
    end={<button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)} className="text-slate">{show ? <EyeOff /> : <Eye />}</button>} />;
};

/** Returns true when the new password was saved. */
export async function savePassword(a: string, b: string) {
  if (a.length < 8) return void toast.error('The password needs at least 8 characters.');
  if (a !== b) return void toast.error('The two passwords are different.');
  const { error } = await supabase.auth.updateUser({ password: a });
  if (error) return void toast.error(friendly(error));
  toast.success('Password changed');
  return true;
}

export function PasswordDialog({ onClose }: { onClose: () => void }) {
  const [old, setOld] = useState('');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const { data } = await supabase.auth.getUser();
    const { error } = await supabase.auth.signInWithPassword({ email: data.user?.email || '', password: old });
    if (error) toast.error('The current password is wrong.');
    else if (await savePassword(a, b)) onClose();
    setBusy(false);
  };
  return (
    <Dialog open onClose={onClose} title="Change password">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label="Current password"><PasswordInput value={old} onChange={setOld} /></Field>
        <Field label="New password"><PasswordInput value={a} onChange={setA} placeholder="At least 8 characters" autoComplete="new-password" /></Field>
        <Field label="New password again"><PasswordInput value={b} onChange={setB} placeholder="Repeat the new password" autoComplete="new-password" /></Field>
        <div className="flex justify-end gap-3"><Button variant="line" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save password</Button></div>
      </form>
    </Dialog>
  );
}

export function ProfileDialog({ onClose }: { onClose: () => void }) {
  const { profile } = useApp();
  const [name, setName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone || '');
  const [avatar, setAvatar] = useState(profile.avatar_path || '');
  const [act, busy] = useAction();
  const photo = async () => {
    const [f] = await pickFiles(IMAGES, false);
    const up = f && (await uploadFile(f, `avatars/${profile.id}`));
    if (up) setAvatar(up.path);
  };
  return (
    <Dialog open onClose={onClose} title="My profile">
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act('ml_update_my_profile', { full_name: name, phone, avatar_path: avatar }, 'Profile saved')) window.location.reload(); }}>
        <div className="flex items-center gap-4"><Avatar name={name} path={avatar} className="size-20 text-2xl" /><Button variant="line" onClick={photo}><Camera className="size-5" /> Change photo</Button></div>
        <Field label="Full name" required><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        <p className="text-slate">Username: <b>{profile.username}</b>. Only the owner can change usernames, roles and branches.</p>
        <div className="flex justify-end gap-3"><Button variant="line" onClick={onClose}>Cancel</Button><Button type="submit" busy={busy}>Save</Button></div>
      </form>
    </Dialog>
  );
}
