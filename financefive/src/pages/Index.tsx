import HeroSection from "@/components/landing/HeroSection";
import AdaptiveSection from "@/components/landing/AdaptiveSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import PricingSection from "@/components/landing/PricingSection";
import FooterSection from "@/components/landing/FooterSection";

const Index = () => (
  <div className="min-h-screen">
    <HeroSection />
    <AdaptiveSection />
    <FeaturesSection />
    <PricingSection />
    <FooterSection />
  </div>
);

export default Index;
