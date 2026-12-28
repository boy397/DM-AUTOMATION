import { AlertCircle, Instagram, MessageCircle, Zap } from 'lucide-react'
import { Footer } from '@/components/Footer'
import { PageHeader } from '@/components/PageHeader'
import { PermissionCard, ReviewerPermission } from '@/components/reviewer/PermissionCard'
import { ReviewerTestStep, TestStepCard } from '@/components/reviewer/TestStepCard'

const REVIEW_PERMISSIONS: ReviewerPermission[] = [
  {
    permission: 'instagram_business_basic',
    reason:
      'Reads the connected Instagram Professional account profile (username, account ID, and media) so creators can view their connected account and posts in the dashboard.',
  },
  {
    permission: 'instagram_business_manage_comments',
    reason:
      'Receives real-time comment webhook notifications for keyword matching and posts an automated public comment reply when configured by the creator.',
  },
  {
    permission: 'instagram_business_manage_messages',
    reason:
      'Sends automated private Instagram Direct Messages (private replies to comments and DM keyword replies) to users who interact with the creator.',
  },
]

const TEST_STEPS: ReviewerTestStep[] = [
  {
    step: '01',
    icon: <Instagram className="w-6 h-6" />,
    title: 'Connect Instagram Professional Account',
    detail:
      'Go to Dashboard > Settings > click "Connect Instagram". You will be redirected to Instagram\'s official OAuth screen. Grant DM-GENIE the requested Instagram Business permissions.',
    permissions: [
      'instagram_business_basic',
      'instagram_business_manage_comments',
      'instagram_business_manage_messages',
    ],
  },
  {
    step: '02',
    icon: <Zap className="w-6 h-6" />,
    title: 'Configure Keyword Trigger & Public Reply',
    detail:
      'Go to Dashboard > Auto-Replies > click "Add Trigger". Enter a keyword (e.g. "link") and a DM reply message (e.g. "Here is the link: https://example.com"). Optionally set a Public Comment Reply in Settings (e.g. "Sent you a DM!").',
    note: 'The trigger is now active and your Instagram account is subscribed to real-time comment and message webhooks.',
  },
  {
    step: '03',
    icon: <MessageCircle className="w-6 h-6" />,
    title: 'Test the End-to-End Comment-to-DM Flow',
    detail:
      'Comment the configured keyword (e.g. "link") on a post on your connected Instagram account from a second Instagram account. Within seconds, DM-GENIE receives the comment webhook, sends the private DM, posts the configured public comment reply, and logs the event in Dashboard > Activity.',
    note: 'If the commenter has restricted DMs, DM-GENIE logs the status and posts the configured fallback public comment reply.',
  },
]

export default function ReviewerDemo() {
  return (
    <div className="premium-gradient min-h-screen text-foreground">
      <PageHeader />

      <main className="max-w-4xl mx-auto px-6 pb-16 pt-36">
        <div className="mb-12">
          <div className="inline-flex items-center gap-2 bg-accent-blue/10 text-accent-blue text-sm font-semibold px-4 py-2 rounded-full mb-6">
            Meta App Review — Reviewer Guide
          </div>
          <h1 className="tracking-[-0.03em] leading-[1.08] text-4xl md:text-5xl font-semibold text-foreground mb-4">
            How DM-GENIE <span className="type-accent pr-1">Works</span>
          </h1>
          <p className="text-muted-foreground text-lg leading-relaxed max-w-2xl">
            This page is provided for Meta App Review. It explains what DM-GENIE does, which
            Instagram Business permissions are used, and provides a step-by-step test flow for reviewers.
          </p>
        </div>

        <section className="mb-14 p-6 bg-card border border-border rounded-card shadow-rest">
          <h2 className="text-xl font-semibold text-foreground mb-4">What is DM-GENIE?</h2>
          <p className="text-muted-foreground leading-relaxed mb-4">
            DM-GENIE is a customer engagement tool for Instagram creators and businesses. It enables
            Professional accounts to automatically reply to comments and send Instagram Direct Messages
            when a user comments a specific keyword on their posts or reels.
          </p>
          <p className="text-muted-foreground leading-relaxed mb-4">
            <strong className="text-foreground">Example use case:</strong> A business posts &quot;Comment
            LINK below to get our catalogue&quot;. When a user comments &quot;LINK&quot;, DM-GENIE receives
            the comment webhook, sends them a private DM with the catalogue URL, and optionally posts
            a public comment reply confirming the DM was sent.
          </p>
          <p className="text-muted-foreground leading-relaxed">
            All messaging and comment handling is performed via the official{' '}
            <strong className="text-foreground">Instagram API with Instagram Login</strong>. DM-GENIE
            does not use any unofficial methods or third-party scraping tools.
          </p>
        </section>

        <section className="mb-14">
          <h2 className="text-2xl font-semibold text-foreground mb-6">Permissions &amp; Why They Are Needed</h2>
          <div className="space-y-4">
            {REVIEW_PERMISSIONS.map((item) => (
              <PermissionCard key={item.permission} {...item} />
            ))}
          </div>
        </section>

        <section className="mb-14">
          <h2 className="text-2xl font-semibold text-foreground mb-8">Step-by-Step Test Flow</h2>
          <div className="space-y-8">
            {TEST_STEPS.map((item) => (
              <TestStepCard key={item.step} {...item} />
            ))}
          </div>
        </section>

        <div className="p-6 bg-amber-500/10 border border-amber-500/20 rounded-card mb-10">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-amber-700 dark:text-amber-400 mb-2">Test Account Requirements</h3>
              <ul className="text-sm text-amber-600/80 dark:text-amber-400/80 space-y-1 leading-relaxed">
                <li>• The Instagram account must be a <strong>Professional account</strong> (Business or Creator).</li>
                <li>• No Facebook Page link is required—DM-GENIE connects directly via <strong>Instagram Login</strong>.</li>
                <li>• The test commenter account must have DMs open for the private DM delivery test.</li>
                <li>• Use the provided test credentials on the sign-in page to log in and test end-to-end.</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="text-center">
          <p className="text-muted-foreground text-sm">
            Questions during review?{' '}
            <a href="mailto:support@dmgennie.in" className="text-accent-blue hover:underline font-semibold">
              support@dmgennie.in
            </a>
          </p>
        </div>
      </main>

      <Footer />
    </div>
  )
}
