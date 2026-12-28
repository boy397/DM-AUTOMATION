// Everything below the hero on the landing page. Split into its own chunk and mounted just
// after first paint (see DeferredHomeSections in App.tsx) so the hero renders and becomes
// interactive without first building ~1,000 DOM nodes of off-screen animated sections.
import { ScrollRevealStatement } from './ScrollRevealStatement'
import { CreatorSpotlight } from './CreatorSpotlight'
import { FeatureShowcase } from './FeatureShowcase'
import { TrustSection } from './TrustSection'
import { Features } from './Features'
import { HowItWorks } from './HowItWorks'
import { FeatureBreakdown } from './FeatureBreakdown'
import { Testimonials } from './Testimonials'
import { FAQ } from './FAQ'
import { Footer } from './Footer'

export default function HomeSections() {
  return (
    <>
      <ScrollRevealStatement />
      <CreatorSpotlight />
      <FeatureShowcase />
      <TrustSection />
      <Features />
      <HowItWorks />
      <FeatureBreakdown />
      <Testimonials />
      <FAQ />
    </>
  )
}

export { Footer }
