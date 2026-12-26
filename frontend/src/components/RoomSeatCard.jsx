import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Crown, Lock, Mic, MicOff, Unlock, Video, VideoOff, Volume2 } from 'lucide-react';
import { LangBadge, StatusPill } from './Badge';

function SeatVideo({ stream, muted = false, mirror = false }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && stream) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted={muted}
      className={`w-full h-full object-cover ${mirror ? 'scale-x-[-1]' : ''}`}
    />
  );
}

export default function RoomSeatCard({
  member,
  isHost,
  isOnline,
  isSpeaking,
  micOn,
  videoOn,
  stream,
}) {
  const isMe = member.is_me;
  const showVideo = Boolean(videoOn && stream && stream.getVideoTracks().some((t) => t.enabled));

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={`obs-card p-4 flex flex-col justify-between transition-all duration-150 ${
        isSpeaking
          ? 'border-easy/60 ring-1 ring/45'
          : isMe
            ? 'border-accent/55 dark:border-accent/50'
            : ''
      }`}
    >
      <div className="flex items-start gap-3 mb-3">
        <div
          className={`relative w-11 h-11 rounded-[12px] overflow-hidden shrink-0 flex items-center justify-center font-mono font-semibold text-xs border ${
            isSpeaking
              ? 'bg-easy/15 border-easy/50 text-easy'
              : 'bg-slate-100 dark:bg-surface border-slate-200 dark:border-border/45 text-slate-800 dark:text-text'
          }`}
        >
          {showVideo ? (
            <SeatVideo stream={stream} muted={isMe} mirror={isMe} />
          ) : (
            <span>{member.name?.slice(0, 2).toUpperCase()}</span>
          )}
          {!isMe && !showVideo && stream && <SeatVideo stream={stream} muted={false} />}
          <span
            className={`absolute bottom-1 right-1 w-2 h-2 rounded-full ring-2 ring-card dark:ring ${
              isSpeaking ? 'bg-easy animate-pulse' : isOnline ? 'bg-easy' : 'bg'
            }`}
          />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm font-semibold text-slate-900 dark:text-text truncate tracking-tight">
                {member.name}
              </span>
              {isMe && <span className="text-[11px] font-medium text-accent-text dark:text-accent-text">You</span>}
              {isHost && <Crown className="w-3.5 h-3.5 text-medium shrink-0" strokeWidth={1.5} title="Room Host" />}
            </div>
            <StatusPill status={member.status} />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
            <span className="text-[11px] font-mono text-text-muted">@{member.username}</span>
            <LangBadge language={member.preferred_language} />
            <span
              className={`inline-flex items-center justify-center w-5 h-5 rounded-[6px] border ${
                micOn
                  ? 'bg-easy/12 border-easy/30 text-easy'
                  : 'bg-slate-100 dark:bg-surface border-slate-200 dark:border-border/40 text-text-muted'
              }`}
            >
              {micOn ? <Mic className="w-2.5 h-2.5" strokeWidth={1.5} /> : <MicOff className="w-2.5 h-2.5" strokeWidth={1.5} />}
            </span>
            <span
              className={`inline-flex items-center justify-center w-5 h-5 rounded-[6px] border ${
                videoOn
                  ? 'bg-accent/12 border-accent/35 text-accent-text'
                  : 'bg-slate-100 dark:bg-surface border-slate-200 dark:border-border/40 text-text-muted'
              }`}
            >
              {videoOn ? <Video className="w-2.5 h-2.5" strokeWidth={1.5} /> : <VideoOff className="w-2.5 h-2.5" strokeWidth={1.5} />}
            </span>
            {isSpeaking && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-easy bg-easy/12 border border-easy/30 px-1.5 py-0.5 rounded-full">
                <Volume2 className="w-2.5 h-2.5" strokeWidth={1.5} /> Speaking
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Blind Approach Lock State */}
      <div className="rounded-[10px] border border-slate-200 dark:border-border/35 bg-slate-50 dark:bg-surface p-3 text-xs">
        {!member.approach_submitted && (
          <div className="text-text-muted">Thinking solo — hasn&apos;t locked an approach yet.</div>
        )}
        {member.approach_locked && (
          <div className="flex items-center gap-2 text-slate-700 dark:text-text-muted font-medium">
            <Lock className="w-3.5 h-3.5 text-accent-text shrink-0" strokeWidth={1.5} />
            <span>Approach sealed. Lock yours below to compare.</span>
          </div>
        )}
        {member.approach_submitted && !member.approach_locked && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-easy font-medium">
              <span className="inline-flex items-center gap-1">
                <Unlock className="w-3.5 h-3.5" strokeWidth={1.5} /> Unlocked
              </span>
              <span className="font-mono text-[11px] text-text-muted">
                {member.time_complexity || 'O(?)'} · {member.space_complexity || 'O(?)'}
              </span>
            </div>
            <p className="text-slate-700 dark:text-text leading-relaxed">{member.approach_note}</p>
            {member.stuck_point && (
              <p className="text-medium bg-medium/10 border border-medium/25 rounded-[7px] px-2 py-1 mt-1 text-[11px]">
                <span className="font-medium">Question:</span> {member.stuck_point}
              </p>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
