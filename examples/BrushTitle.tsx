import { useEffect, useRef } from "react";
import { mountTitle, writeOn, type TitleOpts } from "@vijayaraaghavanks/kiseki";

type Props = TitleOpts & {
  text: string;
  play?: boolean;    // false = stay blank until it turns true, then write on
  delay?: number;
  duration?: number;
  className?: string;
};

/** A title painted in the brush face. The real text stays readable to screen readers. */
export default function BrushTitle({ text, play = true, delay = 0, duration = 1600, className, size, ink, seed, big, vertical }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const show = mountTitle(ref.current!, text, { size, ink, seed, big, vertical });
    if (!play) return show(0);
    return writeOn(show, duration, delay);
  }, [text, play, delay, duration, size, ink, seed, big, vertical]);
  return (
    <span className={className} style={{ display: "inline-block", position: "relative" }}>
      <canvas ref={ref} aria-hidden="true" style={{ display: "block" }} />
      <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" }}>{text}</span>
    </span>
  );
}
