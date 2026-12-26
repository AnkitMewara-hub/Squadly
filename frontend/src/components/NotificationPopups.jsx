import { Check, DoorOpen, Mail, UserCheck, X } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { DifficultyBadge, LangBadge } from './Badge';

export default function NotificationPopups() {
  const {
    invites,
    joinRequests,
    toasts,
    dismissToast,
    acceptInvite,
    declineInvite,
    approveJoinRequest,
    declineJoinRequest,
  } = useNotifications();

  if (invites.length === 0 && joinRequests.length === 0 && toasts.length === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-3 w-[calc(100vw-2.5rem)] max-w-sm pointer-events-none">
      {/* Real-time Incoming Join-Approval Popups (for Room Host) */}
      {joinRequests.map((req) => (
        <div
          key={`req-${req.id}`}
          className="pointer-events-auto animate-popup rounded-2xl bg-card dark:bg-bg border border-cyan-400/50 dark:border-cyan-500/40  overflow-hidden"
        >
          <div className="h-1 w-full bg-accent" />
          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                    Join Request · Approval Required
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-foreground leading-tight mt-0.5">
                    {req.requester_name}{' '}
                    <span className="font-mono text-xs font-medium text-slate-500 dark:text-slate-400">
                      @{req.requester_username}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => declineJoinRequest(req.id)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-foreground/10"
                title="Decline"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 p-2.5 rounded-xl bg-slate-50 dark:bg-foreground/[0.04] border border-slate-200/80 dark:border-foreground/10 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <div className="text-slate-500 dark:text-slate-400 text-[11px]">
                  Wants to join Room{' '}
                  <span className="font-mono font-bold text-indigo-600 dark:text-cyan-300">{req.room_code}</span>
                </div>
                <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {req.problem_title}
                </div>
              </div>
              <LangBadge language={req.requester_language} />
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3.5">
              <button
                type="button"
                onClick={() => declineJoinRequest(req.id)}
                className="py-2 rounded-xl border border-slate-200 dark:border-foreground/15 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-foreground/10 transition"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => approveJoinRequest(req.id)}
                className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
              >
                <Check className="w-3.5 h-3.5" />
                Approve & Let In
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* Real-time Incoming Squad Invite Popups (for Invitee) */}
      {invites.map((inv) => (
        <div
          key={`inv-${inv.id}`}
          className="pointer-events-auto animate-popup rounded-2xl bg-card dark:bg-bg border border-indigo-400/60 dark:border-indigo-500/40  overflow-hidden"
        >
          <div className="h-1 w-full bg-accent" />
          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                    Squad Room Invite
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-foreground leading-tight mt-0.5">
                    {inv.inviter_name}{' '}
                    <span className="font-normal text-xs text-slate-500 dark:text-slate-400">
                      invited you
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => declineInvite(inv.id)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-foreground/10"
                title="Decline"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 p-2.5 rounded-xl bg-slate-50 dark:bg-foreground/[0.04] border border-slate-200/80 dark:border-foreground/10 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-navy text-cyan-300 dark:bg-cyan-500/20">
                  {inv.room_code}
                </span>
                <div className="flex items-center gap-1.5">
                  <DifficultyBadge difficulty={inv.difficulty} />
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {inv.member_count}/{inv.max_members}
                  </span>
                </div>
              </div>
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                {inv.problem_title}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{inv.pattern_name}</div>
            </div>

            <div className="grid grid-cols-2 gap-2 mt-3.5">
              <button
                type="button"
                onClick={() => declineInvite(inv.id)}
                className="py-2 rounded-xl border border-slate-200 dark:border-foreground/15 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-foreground/10 transition"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={() => acceptInvite(inv.id)}
                className="py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition"
              >
                <DoorOpen className="w-3.5 h-3.5" />
                Accept & Join
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* Crisp Status Toasts */}
      {toasts.map((toast) => {
        const toneCls = {
          success: 'border-emerald-400/50 bg-card dark:bg-bg text-slate-900 dark:text-foreground',
          warning: 'border-orange-400/50 bg-card dark:bg-bg text-slate-900 dark:text-foreground',
          error: 'border-rose-400/50 bg-card dark:bg-bg text-rose-700 dark:text-rose-300',
          info: 'border-slate-200 dark:border-foreground/15 bg-card dark:bg-bg text-slate-800 dark:text-slate-100',
        }[toast.tone] || 'border-slate-200 bg-card text-slate-800';

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-popup flex items-center justify-between gap-3 px-4 py-3 rounded-xl border  text-xs font-medium ${toneCls}`}
          >
            <span>{toast.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action.onClick();
                    dismissToast(toast.id);
                  }}
                  className="font-bold text-indigo-600 dark:text-cyan-400 hover:underline"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
