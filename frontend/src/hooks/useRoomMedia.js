import { useCallback, useEffect, useRef, useState } from 'react';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }];

/**
 * Manages WebRTC peer-to-peer mic/video streams and real-time voice activity
 * detection (speaking glow) over the room WebSocket.
 */
export function useRoomMedia({ wsRef, myUserId, onlineIds = [] }) {
  const [micOn, setMicOn] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const [mediaError, setMediaError] = useState('');
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({}); // userId -> MediaStream
  const [mediaStates, setMediaStates] = useState({}); // userId -> { mic_on, video_on }
  const [speakingMap, setSpeakingMap] = useState({}); // userId -> bool

  const localStreamRef = useRef(null);
  const peersRef = useRef({}); // userId -> RTCPeerConnection
  const audioCtxRef = useRef(null);
  const vadTimerRef = useRef(null);
  const lastSpeakingRef = useRef(false);

  const sendSignal = useCallback((payload) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, [wsRef]);

  const stopVAD = useCallback(() => {
    if (vadTimerRef.current) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (lastSpeakingRef.current && myUserId) {
      lastSpeakingRef.current = false;
      setSpeakingMap((prev) => ({ ...prev, [myUserId]: false }));
      sendSignal({ type: 'speaking', is_speaking: false });
    }
  }, [myUserId, sendSignal]);

  const startVAD = useCallback((stream) => {
    stopVAD();
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);
      audioCtxRef.current = ctx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      vadTimerRef.current = setInterval(() => {
        const audioTrack = stream.getAudioTracks()[0];
        if (!audioTrack || !audioTrack.enabled) {
          if (lastSpeakingRef.current) {
            lastSpeakingRef.current = false;
            setSpeakingMap((prev) => ({ ...prev, [myUserId]: false }));
            sendSignal({ type: 'speaking', is_speaking: false });
          }
          return;
        }
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) sum += data[i];
        const avg = sum / data.length;
        const speakingNow = avg > 18;
        if (speakingNow !== lastSpeakingRef.current) {
          lastSpeakingRef.current = speakingNow;
          setSpeakingMap((prev) => ({ ...prev, [myUserId]: speakingNow }));
          sendSignal({ type: 'speaking', is_speaking: speakingNow });
        }
      }, 140);
    } catch {
      // Ignore AudioContext restriction if browser suspends it
    }
  }, [myUserId, sendSignal, stopVAD]);

  const ensurePeerConnection = useCallback((remoteUserId) => {
    if (peersRef.current[remoteUserId]) return peersRef.current[remoteUserId];

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal({
          type: 'webrtc_ice',
          to_user_id: remoteUserId,
          payload: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      const [stream] = event.streams;
      if (stream) {
        setRemoteStreams((prev) => ({ ...prev, [remoteUserId]: stream }));
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        delete peersRef.current[remoteUserId];
      }
    };

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current);
      });
    }

    peersRef.current[remoteUserId] = pc;
    return pc;
  }, [sendSignal]);

  const renegotiateWithPeers = useCallback(async () => {
    for (const uid of onlineIds) {
      if (!uid || uid === myUserId) continue;
      try {
        const pc = ensurePeerConnection(uid);
        if (localStreamRef.current) {
          const senders = pc.getSenders();
          localStreamRef.current.getTracks().forEach((track) => {
            const existing = senders.find((s) => s.track && s.track.kind === track.kind);
            if (existing) {
              existing.replaceTrack(track);
            } else {
              pc.addTrack(track, localStreamRef.current);
            }
          });
        }
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({ type: 'webrtc_offer', to_user_id: uid, payload: offer });
      } catch {
        // Ignore individual peer negotiation hiccups
      }
    }
  }, [ensurePeerConnection, myUserId, onlineIds, sendSignal]);

  const handleSignalMessage = useCallback(async (data) => {
    if (data.event === 'media_state') {
      setMediaStates((prev) => ({
        ...prev,
        [data.user_id]: { mic_on: data.mic_on, video_on: data.video_on },
      }));
      return true;
    }
    if (data.event === 'speaking') {
      setSpeakingMap((prev) => ({ ...prev, [data.user_id]: data.is_speaking }));
      return true;
    }
    if (data.event === 'webrtc_offer') {
      const fromId = data.from_user_id;
      try {
        const pc = ensurePeerConnection(fromId);
        await pc.setRemoteDescription(new RTCSessionDescription(data.payload));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: 'webrtc_answer', to_user_id: fromId, payload: answer });
      } catch {
        // ignore SDP race
      }
      return true;
    }
    if (data.event === 'webrtc_answer') {
      const pc = peersRef.current[data.from_user_id];
      if (pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(data.payload));
        } catch {
          // ignore
        }
      }
      return true;
    }
    if (data.event === 'webrtc_ice') {
      const pc = peersRef.current[data.from_user_id];
      if (pc && data.payload) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(data.payload));
        } catch {
          // ignore
        }
      }
      return true;
    }
    return false;
  }, [ensurePeerConnection, sendSignal]);

  const toggleMic = async () => {
    setMediaError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Mic requires localhost or HTTPS. You can test speaking glow using the Pulse button.');
      return;
    }

    if (micOn) {
      localStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
      setMicOn(false);
      setSpeakingMap((prev) => ({ ...prev, [myUserId]: false }));
      sendSignal({ type: 'media_state', mic_on: false, video_on: videoOn });
      sendSignal({ type: 'speaking', is_speaking: false });
      return;
    }

    try {
      let stream = localStreamRef.current;
      const existingAudio = stream?.getAudioTracks()[0];
      if (existingAudio) {
        existingAudio.enabled = true;
      } else {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!stream) {
          stream = audioStream;
          localStreamRef.current = stream;
          setLocalStream(stream);
        } else {
          audioStream.getAudioTracks().forEach((t) => stream.addTrack(t));
          setLocalStream(new MediaStream(stream.getTracks()));
        }
        startVAD(stream);
        await renegotiateWithPeers();
      }
      setMicOn(true);
      sendSignal({ type: 'media_state', mic_on: true, video_on: videoOn });
    } catch {
      setMediaError('Microphone access denied. Check browser site permissions.');
    }
  };

  const toggleVideo = async () => {
    setMediaError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError('Camera requires localhost or HTTPS.');
      return;
    }

    if (videoOn) {
      localStreamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = false;
      });
      setVideoOn(false);
      sendSignal({ type: 'media_state', mic_on: micOn, video_on: false });
      return;
    }

    try {
      let stream = localStreamRef.current;
      const existingVideo = stream?.getVideoTracks()[0];
      if (existingVideo) {
        existingVideo.enabled = true;
      } else {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
        if (!stream) {
          stream = camStream;
          localStreamRef.current = stream;
          setLocalStream(stream);
        } else {
          camStream.getVideoTracks().forEach((t) => stream.addTrack(t));
          setLocalStream(new MediaStream(stream.getTracks()));
        }
        await renegotiateWithPeers();
      }
      setVideoOn(true);
      sendSignal({ type: 'media_state', mic_on: micOn, video_on: true });
    } catch {
      setMediaError('Camera access denied or no webcam found.');
    }
  };

  const pulseSpeakingTest = () => {
    if (!myUserId) return;
    setSpeakingMap((prev) => ({ ...prev, [myUserId]: true }));
    sendSignal({ type: 'speaking', is_speaking: true });
    setTimeout(() => {
      setSpeakingMap((prev) => ({ ...prev, [myUserId]: false }));
      sendSignal({ type: 'speaking', is_speaking: false });
    }, 1800);
  };

  // Cleanup tracks & peer connections on unmount
  useEffect(() => {
    return () => {
      stopVAD();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      Object.values(peersRef.current).forEach((pc) => pc.close());
      peersRef.current = {};
    };
  }, [stopVAD]);

  return {
    micOn,
    videoOn,
    mediaError,
    localStream,
    remoteStreams,
    mediaStates,
    speakingMap,
    toggleMic,
    toggleVideo,
    pulseSpeakingTest,
    handleSignalMessage,
  };
}
