"use client";

import { MotionConfig } from "framer-motion";
import { Navbar } from "./navbar";
import { Hero } from "./hero";
import { ProductPreview } from "./product-preview";
import { HowItWorks } from "./how-it-works";
import { Personalization } from "./personalization";
import { McpIntegration } from "./mcp-integration";
import { FinalCta } from "./final-cta";
import { Footer } from "./footer";
import { OpeningIntro } from "@/components/layout/opening-intro";

export function LandingPage() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-white font-sans text-neutral-950">
        <OpeningIntro tone="ivory" />
        <Navbar />
        <main>
          <Hero />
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
