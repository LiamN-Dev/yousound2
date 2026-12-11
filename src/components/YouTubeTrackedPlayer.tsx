import React, { useEffect, useRef } from 'react';

export type TrackedYouTubeVideo = {
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  description?: string;
  categoryId?: string;
  tags?: string[];
};

type WatchEventName = 'open' | 'play' | 'progress' | 'pause' | 'ended';
type YouTubePlayer = { destroy: () => void; mute?: () => void; playVideo?: () => void };
type YouTubeApi = {
  Player: new (element: HTMLElement, options: {
    videoId: string;
    playerVars?: Record<string, string | number>;
    events: {
      onReady?: () => void;
      onError?: () => void;
      onStateChange: (event: { data: number }) => void;
    };
  }) => YouTubePlayer;
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number; BUFFERING: number };
};

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<YouTubeApi> | null = null;

function loadYouTubeIframeApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  const pending = new Promise<YouTubeApi>((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error('YouTube player API did not initialize.'));
    };
    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('YouTube player API timed out.'));
    }, 10000);

    window.onYouTubeIframeAPIReady = () => {
      try {
        if (typeof previousCallback === 'function') previousCallback();
      } finally {
        finish();
      }
    };

    let script = document.querySelector<HTMLScriptElement>('script[data-youtube-iframe-api="true"]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.dataset.youtubeIframeApi = 'true';
      script.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        reject(new Error('YouTube player API could not be loaded.'));
      };
      document.head.appendChild(script);
    }
  });

  const tracked = pending.catch(error => {
    youtubeApiPromise = null;
    throw error;
  });
  youtubeApiPromise = tracked;
  return tracked;
}

export const YouTubeTrackedPlayer: React.FC<{
  video: TrackedYouTubeVideo;
  className?: string;
  muted?: boolean;
}> = ({ video, className = 'h-full w-full', muted = false }) => {
  const [accessChecking, setAccessChecking] = React.useState(true);
  const [blocked, setBlocked] = React.useState(false);
  const [blockMessage, setBlockMessage] = React.useState('');
  const [accessError, setAccessError] = React.useState('');
  const playerMountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const openedRef = useRef(false);
  const playingRef = useRef(false);
  const lastTickRef = useRef(0);
  const progressTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    setAccessChecking(true);
    setBlocked(false);
    setBlockMessage('');
    setAccessError('');
    fetch('/api/youtube-mode/video-access/' + encodeURIComponent(video.videoId), {
      credentials: 'same-origin', cache: 'no-store',
    }).then(async response => {
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not verify video access.');
      return data;
    }).then(data => {
      if (active) setBlocked(data?.blocked === true);
    }).catch(() => {
      if (active) setAccessError('YouSound could not verify whether this video is allowed. Reopen the video to try again.');
    }).finally(() => {
      if (active) setAccessChecking(false);
    });
    return () => { active = false; };
  }, [video.videoId]);

  useEffect(() => {
    if (accessChecking || blocked || accessError) return;
    const timer = window.setInterval(() => {
      fetch('/api/youtube-mode/video-access/' + encodeURIComponent(video.videoId), { credentials: 'same-origin', cache: 'no-store' })
        .then(async response => {
          const data = await response.json().catch(() => ({}));
          if (!response.ok || !data.success) throw new Error(data.error || 'Could not verify video access.');
          return data;
        })
        .then(data => { if (data?.blocked === true) setBlocked(true); })
        .catch(() => setAccessError('YouSound could not verify whether this video is still allowed. Playback has been stopped.'));
    }, 15000);
    return () => window.clearInterval(timer);
  }, [video.videoId, accessChecking, blocked, accessError]);

  useEffect(() => {
    if (accessChecking || blocked || accessError) return;
    let cancelled = false;
    const trackedVideo = video;
    openedRef.current = false;
    playingRef.current = false;
    lastTickRef.current = 0;
    // YouTube's IFrame API owns its child iframe. Clear any previous fallback iframe
    // before creating a fresh player inside this React-owned container.
    playerMountRef.current?.replaceChildren();

    const send = (event: WatchEventName, watchedSeconds = 0, keepalive = false) => {
      const current = trackedVideo;
      void fetch('/api/youtube-mode/watch-event', {
        method: 'POST',
        credentials: 'same-origin',
        keepalive,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event,
          watchedSeconds: Math.min(60, Math.max(0, Math.floor(watchedSeconds))),
          video: {
            videoId: current.videoId,
            title: current.title,
            channelId: current.channelId,
            channelTitle: current.channelTitle,
            description: current.description || '',
            categoryId: current.categoryId || '',
            tags: Array.isArray(current.tags) ? current.tags.slice(0, 20) : [],
          },
        }),
      }).then(async response => {
        const data = await response.json().catch(() => ({}));
        if (data?.autoBlocked) {
          setBlocked(true);
          setBlockMessage(data.accountLocked
            ? 'Your account is now locked after exceeding the configured weekly YouTube warning threshold. An administrator has been notified.'
            : (data.warningMessage || 'This video was blocked by safety screening. This warning counts toward the configured weekly allowance; further confirmed violations after that allowance can lock your account.'));
        }
      }).catch(() => undefined);
    };

    const flush = (event: 'progress' | 'pause' | 'ended', keepalive = false) => {
      if (!playingRef.current) return;
      const now = Date.now();
      const seconds = lastTickRef.current ? Math.floor((now - lastTickRef.current) / 1000) : 0;
      lastTickRef.current = now;
      if (seconds > 0) send(event, seconds, keepalive);
      if (event !== 'progress') playingRef.current = false;
    };

    const playerUrl = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(trackedVideo.videoId) +
      '?autoplay=1&controls=1&rel=0&playsinline=1&enablejsapi=1&mute=' + (muted ? '1' : '0') + '&origin=' + encodeURIComponent(window.location.origin);
    const recordOpen = () => {
      if (cancelled || openedRef.current) return;
      openedRef.current = true;
      send('open', 0);
    };
    const mountFallbackIframe = () => {
      if (cancelled || !playerMountRef.current) return;
      const iframe = document.createElement('iframe');
      iframe.title = trackedVideo.title || 'YouTube video';
      iframe.src = playerUrl;
      iframe.className = 'h-full w-full border-0';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;
      iframe.addEventListener('load', recordOpen, { once: true });
      playerMountRef.current.replaceChildren(iframe);
    };

    loadYouTubeIframeApi().then(api => {
      if (cancelled || !playerMountRef.current) return;
      // The YouTube IFrame API replaces its target element with an iframe.
      // Keep that target one level below the React-owned mount node.
      const playerTarget = document.createElement('div');
      playerTarget.className = 'h-full w-full';
      playerMountRef.current.replaceChildren(playerTarget);
      playerRef.current = new api.Player(playerTarget, {
        videoId: trackedVideo.videoId,
        playerVars: { autoplay: 1, controls: 1, rel: 0, playsinline: 1, modestbranding: 1, mute: muted ? 1 : 0, origin: window.location.origin },
        events: {
          onReady: () => {
            recordOpen();
            // Shorts start muted so browsers allow hands-free autoplay while scrolling.
            if (muted) {
              playerRef.current?.mute?.();
              playerRef.current?.playVideo?.();
            }
          },
          onError: () => {
            if (cancelled) return;
            playerRef.current?.destroy();
            playerRef.current = null;
            mountFallbackIframe();
          },
          onStateChange: event => {
            if (cancelled) return;
            if (event.data === api.PlayerState.PLAYING) {
              if (!playingRef.current) {
                playingRef.current = true;
                lastTickRef.current = Date.now();
                send('play', 0);
                if (progressTimerRef.current !== null) window.clearInterval(progressTimerRef.current);
                progressTimerRef.current = window.setInterval(() => flush('progress'), 15000);
              }
              return;
            }

            if (event.data === api.PlayerState.PAUSED || event.data === api.PlayerState.ENDED || event.data === api.PlayerState.BUFFERING) {
              if (progressTimerRef.current !== null) {
                window.clearInterval(progressTimerRef.current);
                progressTimerRef.current = null;
              }
              if (event.data === api.PlayerState.ENDED) flush('ended', true);
              else flush('pause', true);
            }
          },
        },
      });
    }).catch(() => {
      // Fall back to a plain iframe if the monitoring API is blocked by a browser or network filter.
      mountFallbackIframe();
    });

    return () => {
      cancelled = true;
      if (progressTimerRef.current !== null) {
        window.clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      flush('pause', true);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [video.videoId, accessChecking, blocked, accessError]);

  if (accessChecking) return <div className={className + ' flex items-center justify-center bg-black text-xs text-slate-300'}>Checking video permissions…</div>;
  if (accessError) return <div className={className + ' flex items-center justify-center bg-[#101827] p-6 text-center text-xs text-amber-100'}>{accessError}</div>;
  if (blocked) return <div className={className + ' flex flex-col items-center justify-center gap-2 bg-[#101827] p-6 text-center text-white'}><span className="text-sm font-semibold">Video blocked by YouSound</span><span className="max-w-sm text-xs leading-5 text-slate-300">{blockMessage || 'This video was blocked by YouSound safety screening. It cannot be played here.'}</span></div>

  return <div ref={playerMountRef} className={className} />;
};
