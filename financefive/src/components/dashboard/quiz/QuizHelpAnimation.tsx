import { useEffect, useState } from "react";
import owlImg from "@/assets/animal-owl.png";
import hawkImg from "@/assets/animal-hawk.png";
import tigressImg from "@/assets/animal-tigress.png";

export type AnimationStyle = "fly" | "grab" | "pounce" | "generic";

interface QuizHelpAnimationProps {
  animationStyle: AnimationStyle;
  avatarImageUrl: string | null;
  targetRef: HTMLElement | null;
  onComplete: () => void;
}

// Keyword-based mapping for known animals
const KNOWN_ANIMALS: { keyword: string; style: AnimationStyle; image: string }[] = [
  { keyword: "coruja", style: "fly", image: owlImg },
  { keyword: "gaviao", style: "grab", image: hawkImg },
  { keyword: "gavião", style: "grab", image: hawkImg },
  { keyword: "tigresa", style: "pounce", image: tigressImg },
  { keyword: "tigre", style: "pounce", image: tigressImg },
];

export function resolveAnimalForAvatar(avatarName: string): { style: AnimationStyle; image: string | null } {
  const lower = avatarName.toLowerCase();
  for (const animal of KNOWN_ANIMALS) {
    if (lower.includes(animal.keyword)) {
      return { style: animal.style, image: animal.image };
    }
  }
  return { style: "generic", image: null };
}

const QuizHelpAnimation = ({ animationStyle, avatarImageUrl, targetRef, onComplete }: QuizHelpAnimationProps) => {
  const [phase, setPhase] = useState<"enter" | "impact" | "exit">("enter");
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (targetRef) {
      setTargetRect(targetRef.getBoundingClientRect());
    }
  }, [targetRef]);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase("impact"), 600);
    const t2 = setTimeout(() => setPhase("exit"), 1000);
    const t3 = setTimeout(() => onComplete(), 1500);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [onComplete]);

  if (!targetRect) return null;

  const centerX = targetRect.left + targetRect.width / 2 - 40;
  const centerY = targetRect.top + targetRect.height / 2 - 40;

  const getAnimationStyle = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      position: "fixed",
      width: 80,
      height: 80,
      zIndex: 9999,
      pointerEvents: "none",
      transition: "all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)",
    };

    if (animationStyle === "fly") {
      if (phase === "enter") return { ...base, left: -100, top: -100, opacity: 0, transform: "rotate(-30deg) scale(0.5)" };
      if (phase === "impact") return { ...base, left: centerX, top: centerY, opacity: 1, transform: "rotate(0deg) scale(1.2)" };
      return { ...base, left: centerX, top: centerY - 60, opacity: 0, transform: "rotate(15deg) scale(0.8)" };
    }

    if (animationStyle === "grab") {
      if (phase === "enter") return { ...base, left: centerX, top: -100, opacity: 0, transform: "rotate(-10deg) scale(0.6)" };
      if (phase === "impact") return { ...base, left: centerX, top: centerY, opacity: 1, transform: "rotate(5deg) scale(1.3)" };
      return { ...base, left: window.innerWidth + 100, top: -100, opacity: 0, transform: "rotate(30deg) scale(0.5)" };
    }

    if (animationStyle === "pounce") {
      if (phase === "enter") return { ...base, left: -100, top: centerY + 50, opacity: 0, transform: "scale(0.4)" };
      if (phase === "impact") return { ...base, left: centerX, top: centerY - 20, opacity: 1, transform: "scale(1.4)" };
      return { ...base, left: centerX + 100, top: centerY + 80, opacity: 0, transform: "scale(0.6) rotate(20deg)" };
    }

    // Generic: zoom in from center
    if (phase === "enter") return { ...base, left: centerX, top: centerY, opacity: 0, transform: "scale(0) rotate(-180deg)" };
    if (phase === "impact") return { ...base, left: centerX, top: centerY, opacity: 1, transform: "scale(1.3) rotate(0deg)" };
    return { ...base, left: centerX, top: centerY - 40, opacity: 0, transform: "scale(0.5) rotate(180deg)" };
  };

  const getOverlayColor = () => {
    if (animationStyle === "fly") return "hsl(262 47% 47% / 0.3)";
    if (animationStyle === "grab") return "hsl(45 100% 51% / 0.3)";
    if (animationStyle === "pounce") return "hsl(4 82% 63% / 0.3)";
    return "hsl(235 85% 50% / 0.3)";
  };

  const getTargetOverlayStyle = (): React.CSSProperties => {
    if (phase !== "impact" && phase !== "exit") return { opacity: 0 };
    return {
      position: "fixed",
      left: targetRect.left,
      top: targetRect.top,
      width: targetRect.width,
      height: targetRect.height,
      zIndex: 9998,
      pointerEvents: "none",
      borderRadius: 12,
      transition: "all 0.4s ease",
      background: `radial-gradient(circle, ${getOverlayColor()}, transparent)`,
      boxShadow: `0 0 30px ${getOverlayColor()}`,
      opacity: phase === "exit" ? 0 : 1,
    };
  };

  // Use known animal image or the avatar's own image
  const imgSrc = avatarImageUrl || owlImg;

  return (
    <>
      <div style={getTargetOverlayStyle()} />
      <img
        src={imgSrc}
        alt="ajuda"
        style={getAnimationStyle()}
        className="drop-shadow-2xl rounded-full object-cover"
      />
    </>
  );
};

export default QuizHelpAnimation;
