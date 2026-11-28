// Privacy policy - explains what personal data the game stores, why, and the player's rights
import BackButton from '../components/BackButton'

const SECTIONS = [
  {
    title: 'What we store',
    items: [
      'Account: username, email address, a bcrypt hash of your password and of your security answer (never the real values), your chosen security question, and when you joined / last logged in.',
      'Game data: profile settings, bananas, XP, levels, answers, scores, achievements, shop items, friends and friend challenges.',
      'Guests: only a random guest name and game data - no email or password.',
    ],
  },
  {
    title: 'What we do NOT store',
    items: [
      'No IP addresses, location, device fingerprints or tracking cookies.',
      'No advertising or analytics trackers.',
      'Your login token is kept in your browser’s local storage only, so the game knows you are logged in.',
    ],
  },
  {
    title: 'Why we store it',
    items: [
      'To let you log in, save your progress and recover your account.',
      'To show leaderboards and let friends compare scores - only if you allow it in the Privacy centre.',
    ],
  },
  {
    title: 'Who can see it',
    items: [
      'Other players can see your display name, avatar, level and scores - unless you switch off “Show me on leaderboards” and “Public profile”.',
      'Friends you have accepted can always see your profile and appear with you on the Friends leaderboard.',
      'Your email address is never shown to anyone.',
      'The UoB Banana API only receives a normal request for a puzzle - none of your personal data is sent to it.',
    ],
  },
  {
    title: 'How long we keep it',
    items: [
      'Registered accounts: until you delete them.',
      'Guest accounts: deleted automatically after 30 days without use.',
    ],
  },
  {
    title: 'Your rights',
    items: [
      'Access: download all your data as a JSON file from Settings → Privacy centre.',
      'Rectification: change your name, avatar, password and security question at any time.',
      'Erasure: delete your account and every related record permanently from the Privacy centre.',
      'Objection: hide yourself from leaderboards and make your profile private.',
    ],
  },
  {
    title: 'Security',
    items: [
      'Passwords and security answers are hashed with bcrypt; logins use signed, expiring JSON Web Tokens.',
      'Repeated wrong passwords or security answers are temporarily blocked.',
      'Changing or resetting your password logs out all other devices.',
    ],
  },
]

export default function PrivacyPolicy() {
  return (
    <div className="relative min-h-screen px-4 py-10">
      <div className="vines" />
      <article className="glass relative z-10 mx-auto max-w-3xl rounded-3xl p-8">
        <BackButton fallback="/" className="mb-4" />
        <h1 className="text-outline text-4xl font-bold text-banana-300">🔐 Privacy policy</h1>
        <p className="mt-1 text-white/70">
          Monkey Quest is a university project (CIS046-3 Software For Enterprise). This page explains, in plain words,
          how your personal data is handled. It follows the principles of the UK GDPR: data minimisation, purpose
          limitation and your right to access and erase your data.
        </p>
        {SECTIONS.map((s) => (
          <section key={s.title} className="mt-6">
            <h2 className="mb-2 text-xl font-bold">{s.title}</h2>
            <ul className="list-disc space-y-1 pl-5 text-white/80">
              {s.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-8 text-sm text-white/50">Last updated: November 2026</p>
      </article>
    </div>
  )
}
