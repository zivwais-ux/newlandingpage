import { InPageLinks } from "@/components/InPageLinks";
import { Reveal } from "@/components/Reveal";
import { StructuredData } from "@/components/StructuredData";
import { About } from "@/components/sections/About";
import { Build } from "@/components/sections/Build";
import { Clients } from "@/components/sections/Clients";
import { Faq } from "@/components/sections/Faq";
import { Footer } from "@/components/sections/Footer";
import { Hero } from "@/components/sections/Hero";
import { How } from "@/components/sections/How";
import { Pain } from "@/components/sections/Pain";
import { Plans } from "@/components/sections/Plans";
import { Testimonials } from "@/components/sections/Testimonials";
import { validateContent } from "@/lib/content";

export default function Home() {
  // תוכן לא תקין מכשיל את הבנייה כאן, לפני שהדף יוצא לאוויר.
  validateContent();
  return (
    <>
      <Hero />
      <main id="main">
        <Clients />
        <Pain />
        <Build />
        <How />
        <About />
        <Plans />
        <Testimonials />
        <Faq />
      </main>
      <Footer />
      <Reveal />
      <InPageLinks />
      <StructuredData />
    </>
  );
}
