import { useEffect, useRef } from 'react';
import { flush, track } from '../track.js';

const MILESTONES = [25, 50, 75, 100];

let apiPromise = null;
function loadYouTubeApi() {
  if (!apiPromise) {
    apiPromise = new Promise(resolve => {
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(script);
    });
  }
  return apiPromise;
}

// Plain YouTube embed plus play / progress / watch-time events.
// If the YouTube API is blocked, the video still plays, just untracked.
export default function TrackedVideo({ slug, name, videoId, page, title }) {
  const iframeRef = useRef(null);

  useEffect(() => {
    const testimonial = { slug, name };
    const reached = new Set();
    let cancelled = false;
    let player = null;
    let started = false;
    let playingSince = null;
    let unsentMs = 0;
    let poll = null;

    function reach(percent) {
      for (const m of MILESTONES) {
        if (percent >= m && !reached.has(m)) {
          reached.add(m);
          track('video_progress', page, testimonial, m);
        }
      }
    }

    function checkProgress() {
      const duration = player.getDuration();
      // 100 is only reported by the ENDED state
      if (duration > 0) reach(Math.min(99, (player.getCurrentTime() / duration) * 100));
    }

    // Sends only the seconds watched since the last report, so rows can be summed
    function reportWatchTime() {
      if (playingSince !== null) {
        const now = Date.now();
        unsentMs += now - playingSince;
        playingSince = now;
      }
      const seconds = Math.floor(unsentMs / 1000);
      if (seconds < 1) return;
      unsentMs -= seconds * 1000;
      track('video_watch', page, testimonial, seconds);
    }

    function stopClock() {
      if (playingSince !== null) unsentMs += Date.now() - playingSince;
      playingSince = null;
      clearInterval(poll);
      poll = null;
    }

    function onStateChange({ data }) {
      if (cancelled) return;
      const { PLAYING, PAUSED, ENDED } = window.YT.PlayerState;
      if (data === PLAYING) {
        if (!started) {
          started = true;
          track('video_play', page, testimonial);
        }
        if (playingSince === null) {
          playingSince = Date.now();
          poll = setInterval(checkProgress, 1000);
        }
        return;
      }
      stopClock();
      if (data === ENDED) reach(100);
      if (data === PAUSED || data === ENDED) reportWatchTime();
    }

    function onLeave() {
      if (document.visibilityState !== 'hidden') return;
      reportWatchTime();
      flush();
    }
    function onPageHide() {
      reportWatchTime();
      flush();
    }

    loadYouTubeApi().then(YT => {
      if (cancelled) return;
      player = new YT.Player(iframeRef.current, { events: { onStateChange } });
    });
    document.addEventListener('visibilitychange', onLeave);
    window.addEventListener('pagehide', onPageHide);

    return () => {
      cancelled = true;
      stopClock();
      reportWatchTime();
      document.removeEventListener('visibilitychange', onLeave);
      window.removeEventListener('pagehide', onPageHide);
      // No player.destroy(): it would remove the iframe that React owns
    };
  }, [slug, name, videoId, page]);

  return (
    <iframe
      ref={iframeRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
      src={`https://www.youtube.com/embed/${videoId}?enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`}
      title={title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  );
}
