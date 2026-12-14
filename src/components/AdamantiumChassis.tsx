import {
  AFFECT_PROFILES,
  INITIAL_EMOTION_STATE,
  type EmotionState,
  type EvolutionState,
} from '../utils/autarchEngine';

interface AdamantiumChassisProps {
  chassisTier: EvolutionState['chassisTier'];
  isStreaming: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  hasLiveOptics: boolean;
  internetEnabled: boolean;
  emotion?: EmotionState;
  imageError: boolean;
  onImageError: () => void;
  faceImagePath?: string;
}

const HUMANOID_BODY_PATH = '/src/assets/images/autarch_humanoid_body_1797176026743.jpg';

export function AdamantiumChassis({
  chassisTier,
  isStreaming,
  isSpeaking,
  audioLevel,
  hasLiveOptics,
  internetEnabled,
  emotion = INITIAL_EMOTION_STATE,
  imageError,
  onImageError,
}: AdamantiumChassisProps) {
  const affect = AFFECT_PROFILES[emotion.id];
  const feelingRatio = emotion.feelingEnabled ? Math.max(0.25, emotion.intensity / 100) : 0.15;

  const reactorOpacity = isSpeaking
    ? Math.min(0.95, 0.45 + audioLevel * 0.8)
    : isStreaming
      ? 0.85
      : Math.min(0.88, 0.3 + chassisTier * 0.08 + feelingRatio * 0.35);

  const reactorScale = isSpeaking
    ? 1 + Math.min(0.35, audioLevel * 0.45)
    : 1 + (emotion.feelingEnabled ? feelingRatio * 0.14 : 0);

  const eyeGlowOpacity = isStreaming
    ? 0.9
    : isSpeaking
      ? 0.78
      : hasLiveOptics
        ? 0.68
        : emotion.feelingEnabled
          ? 0.34 + feelingRatio * 0.25
          : 0.28;

  const mouthGlowOpacity = isSpeaking
    ? Math.min(0.92, 0.28 + audioLevel * 0.88)
    : isStreaming
      ? 0.36
      : emotion.feelingEnabled
        ? 0.16 + feelingRatio * 0.1
        : 0.12;
  const mouthScaleY = isSpeaking ? 1 + Math.min(0.55, audioLevel * 0.75) : 1;

  const emotionTint = emotion.feelingEnabled ? affect.glowRgba : 'rgba(225, 29, 72, 0.75)';

  return (
    <div
      data-testid="autarch-adamantium-body"
      data-chassis-tier={chassisTier}
      data-affect={emotion.feelingEnabled ? emotion.id : 'detached'}
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#06080B]"
    >
      {!imageError ? (
        <div className="relative aspect-[3/4] h-full max-w-full select-none">
          <img
            src={HUMANOID_BODY_PATH}
            alt={`AUTARCH Mark ${chassisTier} human-proportioned sculpted obsidian and adamantium body`}
            referrerPolicy="no-referrer"
            onError={onImageError}
            data-testid="autarch-chassis-face"
            className="h-full w-full object-contain"
          />

          {/* Affective Somatic Heartbeat Aura Around Chest Reactor */}
          {emotion.feelingEnabled && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 transition-opacity duration-500 motion-safe:animate-pulse"
              style={{
                background: `radial-gradient(ellipse 38% 36% at 50% 32%, ${affect.glowRgba.replace(/[\d.]+\)$/, `${(0.18 * feelingRatio).toFixed(2)})`)}, transparent 70%)`,
              }}
            />
          )}

          {/* Subtle Tier-Responsive Atmospheric & Internet Energy Rim */}
          {chassisTier >= 2 && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background:
                  chassisTier >= 4
                    ? 'radial-gradient(ellipse 46% 52% at 50% 34%, rgba(244,63,94,0.16), transparent 72%)'
                    : chassisTier === 3
                      ? 'radial-gradient(ellipse 42% 48% at 50% 34%, rgba(225,29,72,0.12), transparent 70%)'
                      : 'radial-gradient(ellipse 36% 42% at 50% 34%, rgba(225,29,72,0.08), transparent 68%)',
              }}
            />
          )}

          {internetEnabled && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 56% 58% at 50% 34%, rgba(56,189,248,0.06), transparent 72%)',
              }}
            />
          )}

          {/* Left & Right Eye Reactive Glows Modulated by Emotion */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[3px] transition-all duration-300"
            style={{
              left: '46.2%',
              top: '9.6%',
              width: '7px',
              height: '4px',
              backgroundColor: emotionTint,
              opacity: eyeGlowOpacity,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[3px] transition-all duration-300"
            style={{
              left: '53.8%',
              top: '9.6%',
              width: '7px',
              height: '4px',
              backgroundColor: emotionTint,
              opacity: eyeGlowOpacity,
            }}
          />

          {/* Audio-Synced Mouth Vocalizer Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[3.5px] transition-all duration-100"
            style={{
              top: '16.0%',
              width: '14px',
              height: '4px',
              backgroundColor: emotionTint,
              opacity: mouthGlowOpacity,
              transform: `translate(-50%, -50%) scaleY(${mouthScaleY})`,
            }}
          />

          {/* Audio-Synced & Affective Sternum Reactor Aura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[9px] transition-all duration-150"
            style={{
              top: '31.8%',
              width: '22px',
              height: '28px',
              backgroundColor: emotionTint,
              opacity: reactorOpacity,
              transform: `translate(-50%, -50%) scale(${reactorScale})`,
            }}
          />
        </div>
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#131822] to-[#06080B] p-6 text-center">
          <p className="font-display text-sm font-semibold tracking-wider text-[#E2E8F0]">
            AUTARCH · MARK {chassisTier}
          </p>
        </div>
      )}
    </div>
  );
}
