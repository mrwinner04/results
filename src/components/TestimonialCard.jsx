import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { track } from '../track.js';
import TrackedVideo from './TrackedVideo.jsx';

export default function TestimonialCard({ slug, videoId, name, company }) {
  const cardRef = useRef(null);

  // Count the card as seen once, when half of it is on screen
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      track('card_view', 'home', { slug, name });
    }, { threshold: 0.5 });
    observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, [slug, name]);

  const trackClick = () => track('card_click', 'home', { slug, name });

  return (
    <div
      ref={cardRef}
      style={{
        background: '#0a0a0a',
        border: '2px solid #222',
        borderRadius: '0.5rem',
        overflow: 'hidden',
        transition: 'border-color 0.2s',
        display: 'flex',
        flexDirection: 'column',
      }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = '#37ca37'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = '#222'; }}
    >
      {/* 16:9 YouTube embed */}
      <div style={{ position: 'relative', paddingTop: '56.25%', background: '#111' }}>
        <TrackedVideo slug={slug} name={name} videoId={videoId} page="home" title={`${name} testimonial`} />
      </div>

      {/* Info + button */}
      <div style={{
        padding: '1rem 1.25rem 1.25rem',
        borderTop: '2px solid #222',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
      }}>
        <div>
          <p style={{
            fontFamily: 'Montserrat, Arial, sans-serif',
            fontWeight: '700',
            fontSize: '0.95rem',
            color: '#fff',
          }}>
            {name}
          </p>
          <p style={{
            fontFamily: 'Lato, Arial, sans-serif',
            fontSize: '0.8rem',
            color: '#37ca37',
            marginTop: '0.2rem',
          }}>
            {company}
          </p>
        </div>

        <Link
          to={`/testimonial/${slug}`}
          onClick={trackClick}
          onAuxClick={e => { if (e.button === 1) trackClick(); }}
          style={{
            flexShrink: 0,
            fontFamily: 'Montserrat, Arial, sans-serif',
            fontWeight: '700',
            fontSize: '0.75rem',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: '#000',
            background: '#37ca37',
            border: '2px solid #37ca37',
            borderRadius: '0.35rem',
            padding: '0.45rem 0.9rem',
            textDecoration: 'none',
            transition: 'background 0.15s, color 0.15s',
            whiteSpace: 'nowrap',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#37ca37'; }}
          onMouseLeave={e => { e.currentTarget.style.background = '#37ca37'; e.currentTarget.style.color = '#000'; }}
        >
          Пълната История →
        </Link>
      </div>
    </div>
  );
}
