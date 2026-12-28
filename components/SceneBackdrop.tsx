export default function SceneBackdrop() {
  return (
    <div aria-hidden className="scene-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="scene-grid" />
      <div className="scene-orb scene-orb-gold" />
      <div className="scene-orb scene-orb-blue" />
      <div className="scene-orb scene-orb-rose" />
      <div className="scene-ring scene-ring-one" />
      <div className="scene-ring scene-ring-two" />
    </div>
  );
}
