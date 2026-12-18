import { usePond } from "../context/PondContext";

export default function PondBackground() {
  const { pondCanvasRef, snapCanvasRef } = usePond();

  const handleTransitionEnd = () => {
    snapCanvasRef.current?.classList.remove("show", "wipe");
  };

  return (
    <>
      <canvas
        ref={pondCanvasRef}
        id="pond"
        className="pond-canvas"
        aria-hidden="true"
      />
      <canvas
        ref={snapCanvasRef}
        id="snap"
        className="pond-snap"
        aria-hidden="true"
        onTransitionEnd={handleTransitionEnd}
      />
    </>
  );
}
