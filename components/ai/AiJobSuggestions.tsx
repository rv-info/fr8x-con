'use client';

/**
 * Curated job requirement examples. These are static templates, not AI output.
 */

interface AiJobSuggestionsProps {
  onAppend: (text: string) => void;
}

const SUGGESTION_TEMPLATES = [
  'Strong communication and negotiation skills required.',
  'Experience with freight management software (TMS/WMS) preferred.',
  'Knowledge of Incoterms 2020 and international trade documentation essential.',
  'Ability to manage multiple shipments simultaneously under tight deadlines.',
  'Familiarity with customs clearance procedures and trade compliance regulations.',
];

export function AiJobSuggestions({ onAppend }: AiJobSuggestionsProps) {
  if (!onAppend) return null;

  return (
    <div
      style={{
        marginTop: 8,
        padding: '10px 12px',
        background: 'var(--surface-secondary, #F9FAFB)',
        border: '1px solid #D9E0E8',
        borderRadius: 8,
      }}
    >
      <p
        style={{
          fontSize: 'var(--fr8x-font-size, 13px)',
          fontWeight: 600,
          color: '#526174',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          margin: '0 0 8px 0',
        }}
      >
        Suggested requirement points
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {SUGGESTION_TEMPLATES.map((text, i) => (
          <button
            key={i}
            type="button"
            onClick={() => onAppend(text)}
            style={{
              textAlign: 'left',
              background: 'var(--surface-primary, #FFFFFF)',
              border: '1px solid var(--border-interactive, #D1D5DB)',
              borderRadius: 6,
              padding: '6px 10px',
              fontSize: 'var(--fr8x-font-size, 13px)',
              color: 'var(--text-primary, #1F2937)',
              cursor: 'pointer',
              lineHeight: 1.4,
            }}
          >
            + {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default AiJobSuggestions;
