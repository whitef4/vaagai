type IconProps = {
  className?: string
}

const TractorIcon = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="7.5" cy="17.5" r="2.5" />
    <circle cx="17.5" cy="17.5" r="3.5" />
    <path d="M4 17.5V13h7.2l2.6 2.2H21v2.3M11.2 13V8h3.8l1.5 2.2H21" />
  </svg>
)

const LeafIcon = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
    <path d="M5 13c4.5-7.5 13-8 14-8 0 1-.2 9.5-8 14-3 1.7-6 .8-7-1.8-.6-1.6-.2-3 1-4.2z" />
    <path d="M7 16c2.5-2 5-4.2 7-7" />
  </svg>
)

const HandshakeIcon = ({ className = 'h-5 w-5' }: IconProps) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M8 12l3 3a2.1 2.1 0 003 0l2-2" />
    <path d="M3.5 10.5l3-3a2 2 0 012.8 0l1.7 1.7m9.5 1.3l-3-3a2 2 0 00-2.8 0l-4.6 4.6a2 2 0 000 2.8l1.1 1.1" />
    <path d="M2 14l2.2 2.2a1.8 1.8 0 002.6 0L9 14m13 0l-2.2 2.2a1.8 1.8 0 01-2.6 0L15 14" />
  </svg>
)

const values = [
  {
    title: 'Farmer-First',
    description: 'We source directly from rural farming communities and ensure fair returns.',
    icon: <TractorIcon />,
  },
  {
    title: 'Organic Integrity',
    description: 'Every batch focuses on natural processing and traceable quality.',
    icon: <LeafIcon />,
  },
  {
    title: 'Local Trust',
    description: 'Built for Tamil Nadu families with reliable products and transparent sourcing.',
    icon: <HandshakeIcon />,
  },
]

export const AboutPageStep11 = () => {
  return (
    <section className="space-y-6">
      <header className="rounded-3xl border border-brand-300/40 bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">About Vaagay the farm fresh</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Connecting rural farmers to urban homes with clean, farm-fresh organic essentials.
        </p>
      </header>

      <article className="grid gap-6 rounded-3xl border border-brand-300/40 bg-white p-5 shadow-sm lg:grid-cols-[1.1fr_minmax(0,1fr)] sm:p-6">
        <div className="space-y-3 text-sm leading-relaxed text-zinc-700">
          <h2 className="text-xl font-semibold text-zinc-900">Our Story</h2>
          <p>
            Founded in 2025, Vaagay started with a clear mission: make authentic Indian organic products
            accessible to families without compromising farmer livelihoods.
          </p>
          <p>
            Today we serve customers across Erode, Salem, Coimbatore, Chennai, and Nagercoil through
            curated oils, pantry staples, and eco-friendly essentials.
          </p>
          <p>
            We focus on responsible sourcing, transparent quality, and long-term relationships between
            producers and consumers.
          </p>
        </div>
        <img
          src="https://picsum.photos/seed/vaagay-about-story/960/720"
          alt="Organic farming story"
          loading="lazy"
          decoding="async"
          className="h-full w-full rounded-2xl object-cover"
        />
      </article>

      <article className="rounded-3xl border border-brand-300/40 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-xl font-semibold text-zinc-900">Mission</h2>
        <p className="mt-2 text-sm text-zinc-700">
          Build a trusted farm-to-home ecosystem that empowers farmers, promotes healthier eating,
          and brings organic choices into everyday Indian kitchens.
        </p>
      </article>

      <section className="grid gap-4 md:grid-cols-3">
        {values.map((value) => (
          <article key={value.title} className="rounded-2xl border border-brand-300/40 bg-white p-4 shadow-sm">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-300/20 text-brand-700">
              {value.icon}
            </span>
            <h3 className="mt-2 text-lg font-semibold text-zinc-900">{value.title}</h3>
            <p className="mt-1 text-sm text-zinc-700">{value.description}</p>
          </article>
        ))}
      </section>
    </section>
  )
}
