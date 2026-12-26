import { useEffect, useRef } from 'react';
import { Crown, Mic, MicOff, Video, VideoOff, Volume2 } from 'lucide-react';
import { LangBadge, StatusPill } from './Badge';

function VideoElement({ stream, muted = false, mirror = false }) {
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

/**
 * Side-corner live participant & voice/video dock.
 * Highlights active speakers with an animated emerald/cyan glowing border and sound bars.
 */
export default function SquadVideoCorner({
  members = [],
  hostUserId,
  onlineIds = [],
  micOn,
  videoOn,
  mediaError,
  localStream,
  remoteStreams,
  mediaStates,
  speakingMap,
  onToggleMic,
  onToggleVideo,
  onPulseSpeak,
  compact = false,
}) {
  return (
    <div className="flex flex-col h-full">
      {/* Member Tiles */}
      <div className={`grid ${compact ? 'grid-cols-2 gap-2.5' : 'grid-cols-2 gap-3'} flex-1 content-start`}>
        {members.map((member) => {
          const isMe = member.is_me;
          const isSpeaking = Boolean(speakingMap[member.user_id]);
          const peerMedia = isMe ? { mic_on: micOn, video_on: videoOn } : mediaStates[member.user_id] || {};
          const stream = isMe ? localStream : remoteStreams[member.user_id];
          const showVideo = Boolean(peerMedia.video_on && stream && stream.getVideoTracks().some((t) => t.enabled));
          const isOnline = isMe || onlineIds.includes(member.user_id);
          const isHost = member.user_id === hostUserId;

          return (
            <div
              key={member.user_id}
              className={`relative rounded-2xl overflow-hidden border transition-all duration-200 ${
                isSpeaking
                  ? 'border-emerald-400 ring-2 ring-emerald-400/70 shadow-[0_0_24px_-4px_rgba(16,185,129,0.75)]'
                  : 'border-slate-200 dark:border-foreground/10'
              } ${compact ? 'aspect-[4/3]' : 'aspect-[4/3]'} bg-bg text-primary-foreground`}
            >
              {/* Video or Monogram Avatar */}
              {showVideo ? (
                <VideoElement stream={stream} muted={isMe} mirror={isMe} />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-accent relative">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm tracking-tight transition-transform ${
                      isSpeaking
                        ? 'scale-110 bg-emerald-500 text-primary-foreground shadow-[0_0_20px_rgba(16,185,129,0.8)]'
                        : 'bg-foreground/10 text-cyan-300 border border-foreground/15'
                    }`}
                  >
                    {member.name?.slice(0, 2).toUpperCase()}
                  </div>
                  {isSpeaking && (
                    <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-400/60 text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                      <Volume2 className="w-2.5 h-2.5 animate-pulse" />
                      Speaking
                    </div>
                  )}
                </div>
              )}

              {/* Hidden audio element for remote voice when camera is off */}
              {!isMe && !showVideo && stream && (
                <VideoElement stream={stream} muted={false} />
              )}

              {/* Top Row: Host / Speaking dot / Media Icons */}
              <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                <div className="flex items-center gap-1">
                  <span
                    className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-400' : 'bg-slate-500'}`}
                    title={isOnline ? 'Online' : 'Offline'}
                  />
                  {isHost && <Crown className="w-3 h-3 text-amber-400 drop-shadow" />}
                </div>
                <div className="flex items-center gap-1">
                  <span
                    className={`p-1 rounded-md  ${
                      peerMedia.mic_on ? 'bg-emerald-500/80 text-primary-foreground' : 'bg-overlay/55 text-slate-300'
                    }`}
                  >
                    {peerMedia.mic_on ? <Mic className="w-2.5 h-2.5" /> : <MicOff className="w-2.5 h-2.5" />}
                  </span>
                  <span
                    className={`p-1 rounded-md  ${
                      peerMedia.video_on ? 'bg-cyan-500/80 text-primary-foreground' : 'bg-overlay/55 text-slate-300'
                    }`}
                  >
                    {peerMedia.video_on ? <Video className="w-2.5 h-2.5" /> : <VideoOff className="w-2.5 h-2.5" />}
                  </span>
                </div>
              </div>

              {/* Bottom Nameplate */}
              <div className="absolute bottom-0 inset-x-0 px-2.5 py-1.5 bg-overlay/75 flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold truncate">
                  {member.name} {isMe && <span className="text-cyan-300">(You)</span>}
                </span>
                {!compact && <StatusPill status={member.status} />}
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact User Roster List */}
      <div className="mt-3 space-y-1.5">
        {members.map((member) => {
          const isSpeaking = Boolean(speakingMap[member.user_id]);
          return (
            <div
              key={`row-${member.user_id}`}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition ${
                isSpeaking
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 text-emerald-800 dark:text-emerald-200 shadow-[0_0_12px_-3px_rgba(16,185,129,0.5)]'
                  : 'bg-slate-50 dark:bg-foreground/[0.03] border-slate-200/70 dark:border-border text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isSpeaking ? 'bg-emerald-500 animate-ping' : onlineIds.includes(member.user_id) || member.is_me ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                />
                <span className="font-semibold truncate">@{member.username}</span>
                {isSpeaking && (
                  <span className="text-[9px] font-bold uppercase text-emerald-600 dark:text-emerald-300">
                    live
                  </span>
                )}
              </div>
              <LangBadge language={member.preferred_language} />
            </div>
          );
        })}
      </div>

      {mediaError && (
        <div className="mt-2.5 p-2 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-[11px] text-amber-800 dark:text-amber-300 leading-snug">
          {mediaError}
        </div>
      )}

      {/* Mic / Video Controls */}
      <div className="mt-3 pt-3 border-t border-slate-200 dark:border-foreground/10 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleMic}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
            micOn
              ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-primary-foreground'
              : 'bg-card dark:bg-foreground/[0.06] border-slate-200 dark:border-foreground/15 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-foreground/10'
          }`}
        >
          {micOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
          {micOn ? 'Mic On' : 'Mic Off'}
        </button>

        <button
          type="button"
          onClick={onToggleVideo}
          className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
            videoOn
              ? 'bg-cyan-600 hover:bg-cyan-500 border-cyan-500 text-primary-foreground'
              : 'bg-card dark:bg-foreground/[0.06] border-slate-200 dark:border-foreground/15 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-foreground/10'
          }`}
        >
          {videoOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
          {videoOn ? 'Cam On' : 'Cam Off'}
        </button>

        {onPulseSpeak && (
          <button
            type="button"
            onClick={onPulseSpeak}
            title="Test speaking highlight glow"
            className="p-2 rounded-xl border border-emerald-300/60 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition"
          >
            <Volume2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
