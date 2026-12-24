"use client";

import { MotionConfig, motion, useScroll, useSpring } from "framer-motion";
import { Navbar } from "./navbar";
import { Hero } from "./hero";
import { Marquee } from "./marquee";
import { ProductPreview } from "./product-preview";
import { HowItWorks } from "./how-it-works";
import { Personalization } from "./personalization";
import { McpIntegration } from "./mcp-integration";
import { FinalCta } from "./final-cta";
import { Footer } from "./footer";

export function LandingPage() {
  const { scrollYProgress } = useScroll();
  const progressScaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    mass: 0.4,
  });

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-white font-sans text-neutral-950">
        <motion.div
          aria-hidden
          style={{ scaleX: progressScaleX }}
          className="fixed inset-x-0 top-0 z-[70] h-[3px] origin-left bg-[#F47745]"
        />
        <Navbar />
        <main>
          <Hero />
          <Marquee />
          <ProductPreview />
          <HowItWorks />
          <Personalization />
          <McpIntegration />
          <FinalCta />
        </main>
        <Footer />
      </div>
    </MotionConfig>
  );
}
